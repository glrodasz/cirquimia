/**
 * Keeps scripts away from D1 without spending D1 to do it: answers everybody shares come from Cloudflare's edge
 * cache, and the rest is counted per address in the Function's own memory. Both are per data centre (the count, per
 * running instance), so this is a brake and not an exact quota; see "Rate limits" in docs/leaderboard.md.
 */
export const LIMIT_WINDOW_MS = 10 * 60 * 1000;
/** Requests that reach D1, per address and window: room for many players behind one address. */
export const LIMITS = { board: 300, rename: 60, upload: 40, share: 300 };
/** Addresses remembered at once; past it the oldest is forgotten, so memory stays bounded. */
const MAX_TRACKED = 10_000;

const hits = new Map<string, { count: number; until: number }>();

/** An IPv6 network hands each device a whole /64 to pick addresses from, so the /64 counts as one address. */
export function addressKey(ip: string) {
  if (!ip.includes(':')) return ip;
  const [head, tail] = ip.split('::').map((part) => (part ? part.split(':') : []));
  const groups = tail ? [...head, ...Array<string>(Math.max(0, 8 - head.length - tail.length)).fill('0'), ...tail] : head;
  return groups.slice(0, 4).join(':');
}

/** Counts this request; the 429 to answer with when its address is over the limit, null when it may go on. */
export function tooMany(request: Request, kind: keyof typeof LIMITS): Response | null {
  const now = Date.now();
  const key = `${kind} ${addressKey(request.headers.get('CF-Connecting-IP') ?? 'unknown')}`;
  let hit = hits.get(key);
  if (!hit || hit.until <= now) {
    hits.delete(key); // back in at the end: the map stays sorted by age
    if (hits.size >= MAX_TRACKED) hits.delete(hits.keys().next().value!);
    hits.set(key, (hit = { count: 0, until: now + LIMIT_WINDOW_MS }));
  }
  if (++hit.count <= LIMITS[kind]) return null;
  return new Response(JSON.stringify({ error: 'too-many' }), {
    status: 429,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'Retry-After': String(Math.ceil((hit.until - now) / 1000)),
    },
  });
}

/** Cloudflare's cache for this data centre; it does not exist outside Cloudflare (tests). */
const edge = () => (globalThis as { caches?: { default?: Cache } }).caches?.default;

/** A Function's own response is never cached by its Cache-Control alone: it has to be stored and looked up here. */
export async function fromEdge(key: string): Promise<Response | undefined> {
  return edge()?.match(key).catch(() => undefined);
}

/** Stores a response for as long as its Cache-Control says, and returns it. */
export async function toEdge(key: string, res: Response): Promise<Response> {
  await edge()?.put(key, res.clone()).catch(() => {});
  return res;
}
