# Global leaderboard

Won matches against rivals (not Training, not the tutorial, not `?dev`) can enter a global board with
up to four initials, no account. The board has two tabs: **Today** (UTC day) and **All time**.

## Score

`points = damage dealt × difficulty × 600 / (seconds + 30)`, with Easy ×1, Normal ×1.5, Hard ×2, Very hard ×3, Hardcore ×4.
Damage is the health the alchemist's own strikes took off the rivals: rivals knocking each other down
score nothing for the player. Seconds are play time (the game holds still while a card is open). Rules live in `src/leaderboard/score.ts`,
shared by the game and the server.

## Horde boards

The Horde (src/horde.ts) has its own boards, picked with the Duelo / Horda selector on the ranking card. A horde
score is the wave reached (every wave before it cleared, so from wave 2 on) and the game time it took to get there:
higher wave first, then the quicker run. It is stored in the same `scores` table with `mode = 'horde'` and `wave`,
as `score = wave × 100 000 − seconds`, so the boards sort it like any score (index `scores_mode`). The run is opened
with `{mode: 'horde'}`; the server checks the damage against the golems' health of the cleared waves
(`plausibleHorde` in score.ts). It also keeps the golems brought down in `kills` (shown on the end card and the
board, not used to sort): at least every golem of the cleared waves, at most the whole wave in play, and never more
than the damage dealt could fell at `GOLEM_HP` each (`plausibleKills`). Games from before the count send none and
are saved with `kills = NULL`. Horde scores have no share card yet.

## Backend

Cloudflare Pages Functions (`functions/api/runs.ts`, `functions/api/scores.ts`, logic in
`src/leaderboard/server.ts`) on a D1 database bound as `DB`. Tables create themselves on first use.

- `POST /api/runs {rivals, difficulty}` opens a run when a ranked match starts.
- `POST /api/scores {runId, initials?, durationMs, damage, hints}` stores a won match. The game sends every ranked
  victory as soon as it ends, with the initials saved on the device (`cirquimia.initials`); a player who never gave
  any is saved as `ANON` with `anonymous = 1`, so a player really called ANON (`anonymous = 0`) stays distinct. The server recomputes the
  score with the run's own difficulty, refuses impossible numbers (under 4 s or over 30 min, more than 40 damage
  a second or 300 per rival (900 on Hardcore, whose rivals heal a lot), a duration longer than the real time since the run opened), accepts one score per run and limits submissions per address.
- `PATCH /api/scores {runId, initials, earlier?}` renames the score just saved (leaving the initials line on the victory card, or Enter; the run id is the
  proof, only within an hour of saving) and clears `anonymous`. One row written, none when the name is unchanged. The
  new initials also become the device's handle for the next matches. `earlier` (the device's own score ids, `cirquimia.myscores`)
  names the player's older wins too, but only those still anonymous and saved from the same IP hash, so nobody can sign
  someone else's. A device with no initials yet gets a signing step on its victory card: only the score and the initials
  line with Firmar, and Ver ranking / Jugar de nuevo / Compartir appear once it signs (the score is already saved as ANON).
- `GET /api/scores?period=today|week|month|all` returns the top 20, plus `me` (the best of the player's own scores, `&mine=<ids>`, with its real place) when it is lower down. Days, weeks (Monday to Sunday) and months are UTC. `&device=mobile|tablet|desktop` keeps only phones, tablets or computers (the ranking's Todos / Móvil / Tablet / Escritorio filter); the player's place is counted on that filtered board.

The board shows only Mobile / Tablet / Desktop; each row also stores OS, device (iPhone, iPad, Android
phone/tablet, Mac, PC…), browser, model and OS version where the browser offers them, screen, language,
country and the user agent. Addresses are stored only as a salted hash (`SCORE_SALT`, optional).

## Setup

The database binding lives in `wrangler.toml` (D1 `cirquimia` bound as `DB` for production and every
preview), so Pages picks it up on each deploy and the dashboard's bindings are read-only. To recreate it:

1. `npx wrangler d1 create cirquimia` and put the printed `database_id` in `wrangler.toml`.
2. Optional: `npx wrangler pages secret put SCORE_SALT --project-name cirquimia` (any random text).
3. Deploy (push or re-run the Deploy workflow).

Without the binding the game still works and the victory card says the leaderboard is unavailable.

## Rate limits

Opening runs (60) and saving scores (20) are counted in D1, per hashed address and 10 minutes. Everything else is
limited in `src/leaderboard/limit.ts` without touching D1, also per address and 10 minutes; over it the answer is a
429 with `Retry-After`:

| Request | Limit | Edge cache |
|---|---|---|
| `GET /api/scores` | 300 | the public board (no `mine`), 10 s; cached answers do not count |
| `PATCH /api/scores` | 60 | no |
| `POST /api/shares` | 40 | no |
| `GET /s/<id>`, `/s/<id>.jpg` | 300 together | cards, 1 day, once their hour of uploads is over; cached answers do not count |

Limits of this approach: the cache is per data centre and the counts live in each running instance's memory, so they
restart with it and a script spread over many addresses gets more. They protect D1, not the Functions quota (100,000
requests a day on the free plan): a blocked or cached request still runs the Function. Only a WAF rule stops
requests before that, and it needs a domain of our own, because `pages.dev` is Cloudflare's zone.

## Moderation

D1 → cirquimia → Console: `DELETE FROM scores WHERE id = 123;` (or `WHERE initials = 'XXXX'`).

## Local test

```sh
npm run build
npx wrangler pages dev dist --d1 DB=local-cirquimia
```

## Share links

A share link belongs to a saved score. Saving a score gives it a random `share_id` (8 readable characters, not the
row id, so links cannot be walked through), and the link is `/s/<share_id>`, built from that score row. Right after
sharing (the first tap on a share button or the card, or a finger heading there), the game uploads a 1200×630 JPEG
of the card (`POST /api/shares` with the run id as proof, `src/leaderboard/shares.ts`), kept in D1's `share_images`
table (~100 KB each) as the link's `og:image`. Matches nobody shares never upload a card, which spares D1 writes now
that every victory is saved; after a rename the next share uploads the card again with the new initials. An
anonymous score's preview names nobody.

Only link-preview robots (by user agent) get the page with the tags; people who open the link are redirected
straight to the game (302), and an in-app browser that looks like a robot is sent on by the page's instant
redirect. A score whose card never arrived still has a link, with the game's own picture as preview.
Matches without a ranking (offline, no run) share the plain site link.

Cards are pruned on every upload (`pruneCards`): the cards of the all-time top 100, this month's top 100 and
today's top 100 (UTC) stay while they are on those lists, every other card is deleted once it is 7 days old. The
weekly board needs no rule of its own: a week never reaches back past the 7 days. So the table holds at most 300 kept
cards plus a week of uploads. A pruned link still works (the score row stays, so it still replays the match); its preview falls
back to the game's own picture (`/og/<locale>.jpg`), and `/s/<id>.jpg` redirects there. If storage ever grows
anyway, `share_images` can move to an R2 bucket without changing the URLs.
