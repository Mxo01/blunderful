# Blunderful

A blunderful look at your chess.com games.

chess.com pays for unlimited game review. Lichess does the same analysis for free, but you can
only import games one at a time and there is nowhere that shows your chess.com history next to
the numbers that explain _why_ you lose. Blunderful fills that gap: you type a username, it reads
that player's public games, and it renders the history with KPIs and charts. Every game carries
one click to a real engine review on Lichess.

No account, no backend, no paywall.

## Architecture

A static single-page app with one very small moving part: a proxy. The browser reads the public
chess.com API through it, caches the raw monthly archives in `localStorage`, and computes every
number on the client. There is no database and no user account.

### Why there is a proxy

chess.com's PubAPI answers **403 to any browser user agent**, and a 403 carries no CORS headers,
so the browser reports it as a CORS failure. Requests are only accepted from clients that
identify themselves. A browser cannot set its own `User-Agent`, so the app always talks to a
proxy that can:

- locally, the Vite dev server (`/chesscom` → `https://api.chess.com/pub`, see `vite.config.ts`);
- in production, the 30-line Pages Function in `functions/chesscom/`.

`VITE_CHESSCOM_BASE` overrides the base path at build time.

```mermaid
flowchart LR
  U[username] --> R["/u/:username"]
  R --> S[sync: archives → months]
  S -->|cache miss| P["/chesscom proxy"]
  S -->|cache hit| L[(localStorage)]
  P --> A[chess.com PubAPI]
  A --> N[normalize: PGN → Game]
  L --> N
  N --> T[stats: KPIs + series]
  T --> D[dashboard / history]
  D -->|Analyse| X["lichess.org/analysis/pgn/…"]
```

### Layers

| Path                            | Job                                                                                                                         |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `src/lib/chesscom/types.ts`     | The wire shape of the API and the normalized `Game` the app uses.                                                           |
| `src/lib/chesscom/client.ts`    | HTTP only: proxy base path, serial requests, retry with backoff on 429/5xx, 404 means "no such player".                     |
| `src/lib/chesscom/normalize.ts` | Raw game → `Game`: colour, outcome, opening, SAN moves, and seconds-per-move from the `%clk` PGN comments.                  |
| `src/lib/chesscom/sync.ts`      | Walks the monthly archives, uses the cache when it is fresh, dedupes by `uuid`.                                             |
| `src/lib/chesscom/stats.ts`     | Pure functions: KPIs, rating series, openings, opponent buckets, weekday/hour, accuracy, cumulative balance, time pressure. |
| `src/lib/lichess.ts`            | Builds the analysis URL. This is the one piece with a trap in it.                                                           |
| `src/lib/storage.ts`            | `localStorage` cache: current month 10 minutes, past months 30 days.                                                        |
| `src/lib/github.ts`             | The star count: one anonymous call to the public GitHub API, cached an hour in `localStorage`, `null` when unavailable.     |
| `src/app/`                      | Router, shell, and `useGamesSync`, the single owner of sync state, shared with pages through the router outlet.             |
| `src/features/<area>/`          | One folder per surface: `landing`, `dashboard`, `history`. A feature never imports from another feature.                    |
| `src/components/ui/`            | Vendored shadcn primitives. `src/components/app/` holds shared app components.                                              |

### The Lichess hand-off

Lichess builds an analysis board straight from a URL, so no import and no API call are involved:

```
https://lichess.org/analysis/pgn/<move>_<move>_…/#<ply>
```

Every SAN token is encoded on its own. A mating `#` (`Qxf7#`) would otherwise start the URL
fragment and silently truncate the game, and `+` would decode as a space, and Lichess answers 200
either way, so the only symptom is a board missing its last move. Below the last ply anchor the
board opens at the final position instead of the start.

Two cases fall back to the chess.com game page instead: a game that started from a custom
position (a `SetUp "1"` PGN, where a move list alone would open the wrong board), and a game too
long to fit in a URL. The parser is checked by replaying real games through `chess.js` in strict
mode: 46 of 46 replay exactly.

### The landing demo

The landing shows no mock. It replays a real, public-domain game (Anderssen–Kieseritzky, 1851)
on a real board, and the button under it builds the same analysis URL the app builds for your
games, so the link follows the ply you are looking at. A screenshot would go stale and lie;
this cannot.

The closing block is where the app points outward: the star count, a bug report on the GitHub issue
form, Reddit and X share intents, a Lichess donation and Buy Me a Coffee. All of them are plain
links, so nothing fires unless you click.

## Stack

React 19, TypeScript strict, Tailwind CSS 4, shadcn/ui (Radix), Recharts, `chess.js` and
`react-chessboard` (MIT, for the playable demo on the landing), built and checked by
[Vite+](https://viteplus.dev): `vp dev`, `vp build`, and `vp check` for format, lint (Oxlint) and
types in one pass. There is no ESLint or Prettier config file; both live in `vite.config.ts`.

The dashboard routes are lazy-loaded: Recharts is half a megabyte and has no business in front of
the landing page.

## Commands

```bash
npm install
npm run dev      # vp dev, http://localhost:5173
npm run build    # vp build
npm run check    # vp check: formatting, lint, type check
npm run format   # vp fmt --fix
```

The git hook runs `vp check` and a gitleaks scan on every commit, so `gitleaks` must be on the
PATH (`brew install gitleaks`).

## Deploying

Cloudflare Pages builds this repository on every push to `main`, and every pull request gets its
own preview deployment. Nothing to run by hand.

- Project: `blunderful-chess`, live at <https://blunderful-chess.pages.dev>.
- Build command `npm run build`, output directory `dist`, `NODE_VERSION=22`.
- `public/_redirects` carries `/* /index.html 200`, so refreshing `/u/erik/games` serves the app
  instead of a 404.
- `functions/chesscom/[[path]].ts` answers at `/chesscom/*` on the same origin, so in production
  there is no CORS at all. The Vite dev proxy does the same job locally.

The repository deliberately has no `wrangler.toml`: when the file exists, Pages reads the build
settings from it, finds no build command, skips the build and then fails on the missing output
directory. The build settings live in Cloudflare, not in the repo.

## Where to change what

- A new chart: add the pure function to `stats.ts`, render it in `features/dashboard/charts.tsx`,
  wire it in `features/dashboard/page.tsx`.
- A new KPI: extend `Kpis` and `computeKpis`, then add a `KpiCard`.
- A new filter or column: `features/history/page.tsx`, the `Game` type already carries the data.
- Sync behaviour (months, cache TTL, backoff): `sync.ts` and `storage.ts`.

## Limits, honestly

- Chess.com only exposes public games. Nothing private, no chat, no conditional moves.
- Chess.com blocks browser user agents, hence the proxy. If it starts blocking datacenter IPs
  too, the proxy needs a cache in front of it (the Function sets `Cache-Control`, but edge caching
  of the upstream response is not configured yet).
- `accuracies` is present on roughly half the games; the cards say how many they are based on.
- The star count comes from the anonymous GitHub API, 60 requests an hour per IP, which is why it
  is cached for an hour.
- Time pressure needs the `%clk` comments in the PGN. Games without them are simply excluded.
- Twelve months is a lot of games for an active player: the first sync is serial and takes a
  while, later visits read the cache.
- There is no engine in the app by design. Lichess runs it, better and for free.

## Quality

- **Unit tests**: 36 files, 406 tests, `vp test run --coverage` gated at **100% on statements,
  branches, functions and lines**. The only exclusions are the vendored shadcn primitives,
  `main.tsx` and the test helpers.
- **CI** (`.github/workflows/ci.yml`): on every pull request into `main` it runs the production
  audit, `vp check`, the coverage gate and the build. Nothing runs on a feature push or on
  `main`.
- **Secret scan** (`.github/workflows/gitleaks.yml`): gitleaks with the pinned binary scans every
  commit on every push and pull request.
- **Deploy** (`.github/workflows/deploy.yml`): a push to `main` builds and publishes to
  Cloudflare Pages. It needs two repository secrets:
  - `CLOUDFLARE_API_TOKEN`, a token with the _Cloudflare Pages: Edit_ permission;
  - `CLOUDFLARE_ACCOUNT_ID`, the account id shown in the Pages URL.

End-to-end tests (Playwright) are the next slice, tracked separately.
