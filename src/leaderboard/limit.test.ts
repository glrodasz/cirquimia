import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { onRequest as apiMiddleware } from '../../functions/api/_middleware';
import { fetchBoard, renameScore as sendRename, uploadCard as sendCard } from './client';
import { addressKey, LIMITS, LIMIT_WINDOW_MS, tooMany } from './limit';
import { listScores, renameScore, type D1Database, type D1Statement } from './server';
import { serveShare, uploadCard } from './shares';

const ORIGIN = 'https://cirquimia.pages.dev';
const HOUR = 60 * 60 * 1000;

/** A D1 stand-in that counts the reads of the board and of the cards; `cardAge` is how old the card's score is. */
function countingD1(cardAge = 0) {
  const seen = { queries: 0 };
  const statement = (sql: string): D1Statement => ({
    bind: () => statement(sql),
    first: async <T>() => {
      seen.queries++;
      return (sql.includes('i.image') ? { image: [0xff, 0xd8, 0xff], locale: 'es', created_at: Date.now() - cardAge } : null) as T | null;
    },
    all: async <T>() => {
      seen.queries++;
      return { results: [] as T[] };
    },
    run: async () => ({ meta: { changes: 0 } }),
  });
  const db: D1Database = { prepare: statement, batch: async () => [] };
  return { db, seen };
}

function fakeEdge() {
  const stored = new Map<string, Response>();
  vi.stubGlobal('caches', {
    default: {
      match: async (key: string) => stored.get(key)?.clone(),
      put: async (key: string, res: Response) => void stored.set(key, res),
    },
  });
  return stored;
}

const request = (path: string, ip: string, init: RequestInit = {}) =>
  new Request(ORIGIN + path, { ...init, headers: { 'CF-Connecting-IP': ip, ...init.headers } });

beforeEach(() => void vi.useFakeTimers({ now: Date.UTC(2026, 11, 24, 12) }));
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('limits per address', () => {
  it('blocks past the limit with a 429, one address and kind at a time, until the window ends', async () => {
    const req = request('/', '10.0.0.1');
    for (let i = 0; i < LIMITS.rename; i++) expect(tooMany(req, 'rename')).toBeNull();
    const blocked = tooMany(req, 'rename')!;
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get('Retry-After')).toBe('600');
    expect(await blocked.json()).toEqual({ error: 'too-many' });
    expect(tooMany(request('/', '10.0.0.2'), 'rename')).toBeNull();
    expect(tooMany(req, 'upload')).toBeNull();
    vi.advanceTimersByTime(LIMIT_WINDOW_MS);
    expect(tooMany(req, 'rename')).toBeNull();
  });

  it('counts an IPv6 /64 as one address', () => {
    expect(addressKey('1.2.3.4')).toBe('1.2.3.4');
    expect(addressKey('2001:db8:1:2:aaaa:bbbb:cccc:dddd')).toBe('2001:db8:1:2');
    expect(addressKey('2001:db8:1:2::9')).toBe('2001:db8:1:2');
    expect(addressKey('2001:db8::1')).toBe(addressKey('2001:db8::a:b:c:d'));
    expect(addressKey('2001:db8:1:3::9')).not.toBe(addressKey('2001:db8:1:2::9'));
  });

  it('stops every open endpoint before it touches D1', async () => {
    const { db, seen } = countingD1();
    const env = { DB: db };
    const post = { method: 'POST', body: 'x' };
    const cases: [number, () => Promise<Response>][] = [
      [LIMITS.board, () => listScores({ request: request('/api/scores?mine=1', '10.0.1.1'), env })],
      [LIMITS.rename, () => renameScore({ request: request('/api/scores', '10.0.1.1', { method: 'PATCH', body: '{}' }), env })],
      [LIMITS.upload, () => uploadCard({ request: request('/api/shares', '10.0.1.1', post), env })],
      [LIMITS.share, () => serveShare({ request: request('/s/abcDEF23', '10.0.1.1'), env }, 'abcDEF23')],
    ];
    for (const [limit, send] of cases) {
      for (let i = 0; i < limit; i++) expect((await send()).status).not.toBe(429);
      const before = seen.queries;
      expect((await send()).status).toBe(429);
      expect(seen.queries).toBe(before);
    }
  });
});

describe('edge cache', () => {
  it('serves the public board without D1, whatever else the address says', async () => {
    fakeEdge();
    const { db, seen } = countingD1();
    const get = (query: string) => listScores({ request: request(`/api/scores?${query}`, '10.0.2.1'), env: { DB: db } });
    const first = await (await get('period=week')).json();
    for (let i = 0; i < LIMITS.board + 10; i++) {
      const res = await get(`period=week&device=all&x=${i}`);
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual(first);
    }
    expect(seen.queries).toBe(1);
    await get('period=week&mode=horde');
    await get('period=week&device=mobile');
    expect(seen.queries).toBe(3);
  });

  it("never stores a player's own board", async () => {
    const stored = fakeEdge();
    const { db, seen } = countingD1();
    for (let i = 0; i < 2; i++) await listScores({ request: request('/api/scores?mine=7', '10.0.2.2'), env: { DB: db } });
    expect(seen.queries).toBe(2);
    expect(stored.size).toBe(0);
  });

  it('stores a card only once it can no longer be replaced', async () => {
    const stored = fakeEdge();
    const card = (db: D1Database, v: number) => serveShare({ request: request(`/s/abcDEF23.jpg?v=${v}`, '10.0.2.3'), env: { DB: db } }, 'abcDEF23.jpg');
    const fresh = countingD1(HOUR / 2);
    await card(fresh.db, 1);
    await card(fresh.db, 1);
    expect(fresh.seen.queries).toBe(2);
    expect(stored.size).toBe(0);

    const old = countingD1(HOUR + 1);
    await card(old.db, 1);
    const again = await card(old.db, 2);
    expect(old.seen.queries).toBe(1);
    expect(again.headers.get('Content-Type')).toBe('image/jpeg');
    expect(new Uint8Array(await again.arrayBuffer())).toEqual(new Uint8Array([0xff, 0xd8, 0xff]));
  });
});

describe('a blocked game', () => {
  const blocked = () => {
    const req = request('/', '10.0.3.1');
    for (;;) {
      const res = tooMany(req, 'board');
      if (res) return res;
    }
  };

  it('is told so on itch.io too: the 429 carries the CORS headers', async () => {
    const itch = 'https://html-classic.itch.zone';
    const res = await apiMiddleware({ request: request('/api/scores', '10.0.3.1', { headers: { Origin: itch } }), next: async () => blocked() });
    expect(res.status).toBe(429);
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe(itch);
  });

  it('gets a failure it can show, never an exception', async () => {
    vi.stubGlobal('fetch', async () => blocked());
    expect(await fetchBoard('today')).toBe('too-many');
    expect(await sendRename('run', 'AB')).toBe('too-many');
    expect(await sendCard('run', new Blob(['x']))).toBe(false);
  });
});
