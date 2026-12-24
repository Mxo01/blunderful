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
number on the client. There is no database and no user account. A service worker and manifest make
the installed app work offline after a first visit.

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
  TB[TopBar Learn link] --> LN["/learn · daily puzzle + lessons"]
  LN -->|daily puzzle| DP["lichess.org/api/puzzle/daily"]
  LN -->|daily solve| LS[("localStorage: progress, daily solve + mute")]
  LN --> LP["/learn/:lessonId lessons"]
  LP -->|progress + mute| LS
  SW[public/sw.js] -->|network-first + cache| C[(Cache Storage)]
```

### Layers

| Path                                           | Job                                                                                                                                                             |
| ---------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/lib/chesscom/types.ts`                    | The wire shape of the API and the normalized `Game` the app uses.                                                                                               |
| `src/lib/chesscom/client.ts`                   | HTTP only: proxy base path, retry with backoff on 429/5xx, 404 means "no such player".                                                                          |
| `src/lib/chesscom/normalize.ts`                | Raw game → `Game`: colour, outcome, opening, SAN moves, and seconds-per-move from the `%clk` PGN comments.                                                      |
| `src/lib/chesscom/sync.ts`                     | Walks the monthly archives, uses the cache when it is fresh, fetches misses newest first (≤3 in flight, 300 ms between starts, abort-aware), dedupes by `uuid`. |
| `src/lib/chesscom/stats.ts`                    | Pure functions: KPIs, rating series, openings, opponent buckets, weekday/hour, accuracy, cumulative balance, time pressure.                                     |
| `src/lib/lichess.ts`                           | Builds the analysis URL. This is the one piece with a trap in it.                                                                                               |
| `src/lib/storage.ts`                           | `localStorage` cache: current month 10 minutes, past months 30 days.                                                                                            |
| `src/lib/github.ts`                            | The star count: one anonymous call to the public GitHub API, cached an hour in `localStorage`, `null` when unavailable.                                         |
| `src/lib/learn/`                               | The Learn domain: lesson types, arrows, piece guide, validator, lessons (Basics and Strategies), progress and sounds.                                           |
| `src/lib/learn/daily-puzzle.ts`                | Lichess daily puzzle: fetch, payload validation and full-solution replay with `chess.js`; solve record in `localStorage`.                                       |
| `src/lib/learn/content/strategy-lessons.ts`    | Composes the 22 Strategies lessons (existing four, 5 endgames, 7 tactics, 6 extra motifs) from the sibling `strategy-*.ts` files, tagged `track: "strategies"`. |
| `scripts/build-openings.ts`                    | Deterministic dataset build: downloads the pinned `a-e.tsv` files, replays each line with `chess.js` and emits the JSON and its credits.                        |
| `public/openings/`                             | Generated openings JSON (compact, loaded on demand) and its `CREDITS.md`.                                                                                       |
| `src/lib/openings/`                            | Dataset loading, validation and filtering, EPD index and transposition lookups, first-move preview and move context. No SRS.                                    |
| `src/lib/openings/recommend.ts`                | Pure matching of chess.com opening names to the dataset and ranking of weak openings to drill.                                                                  |
| `src/features/openings/`                       | Browse, opening detail, stateless drill, mini board preview, hint callout and shared loading and error states.                                                  |
| `src/features/dashboard/openings-to-drill.tsx` | The dashboard "Openings to drill" card: loads the openings library and links up to three weak openings to the drill.                                            |
| `src/features/learn/daily-puzzle.tsx`          | The daily puzzle player on `/learn`: loading, error and solved states, Start gate, drag and click/tap moves, auto-replies and the solve timer.                  |
| `src/features/learn/lesson-carousel.tsx`       | The Learn lesson carousel: snap scrolling, active card emphasis, `scrollend` settle and prev/next buttons.                                                      |
| `public/manifest.webmanifest`                  | PWA manifest: name, start URL, standalone display and theme colours.                                                                                            |
| `public/icons/`                                | Install icons: 192 and 512 px, maskable 512 px and the Apple touch icon.                                                                                        |
| `public/sw.js`                                 | Production service worker: precached shell, network-first caching with offline fallback and versioned cache cleanup.                                            |
| `src/app/`                                     | Router, shell, and `useGamesSync`, the single owner of sync state, shared with pages through the router outlet.                                                 |
| `src/features/<area>/`                         | One folder per surface: `landing`, `dashboard`, `history`, `learn`, `openings`. A feature never imports from another feature.                                   |
| `src/components/ui/`                           | Vendored shadcn primitives. `src/components/app/` holds shared app components.                                                                                  |
| `src/components/app/top-bar.tsx`               | The shared header on every page: brand, Learn link and theme switch.                                                                                            |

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

### Offline: manifest and service worker

`public/manifest.webmanifest` gives the app a standalone install (name, start URL, theme colours)
and `public/icons/` holds the 192 and 512 px icons, the maskable 512 px icon and the Apple touch
icon; `index.html` links the manifest and the touch icon and sets the theme colour. `src/main.tsx`
registers `public/sw.js` only in a production build (`import.meta.env.PROD`), on `load`, with
`updateViaCache: "none"`; the dev server never runs a service worker.

The worker precaches the shell (`/index.html`, the manifest, favicon and icons) into a versioned
cache and stores same-origin GET responses in a second versioned cache. Both are network-first:
a fresh response is served and stored, and the cache is the offline fallback. Every navigation
request is answered with the cached shell, so routes the browser has visited open offline, and
games already synced in `localStorage` keep the dashboard and history working without a
connection. `/chesscom` requests and every cross-origin request (the Lichess daily puzzle, the
GitHub star count, external links) bypass the worker, as do non-GET and range requests (caching
partial audio content breaks playback). When the network fails and nothing is cached, the worker
answers with a plain 503. Bumping `VERSION` in `public/sw.js` starts fresh caches; `activate`
deletes any cache outside the current pair and the new worker claims open tabs.

### The Learn section

`/learn` puts the daily puzzle first, then the lessons in two carousels, Basics and Strategies.

The daily puzzle (`src/features/learn/daily-puzzle.tsx`) fetches Lichess's daily puzzle from
`https://lichess.org/api/puzzle/daily` — anonymous, no account and no token — through
`src/lib/learn/daily-puzzle.ts`. The payload is validated before anything is shown: id, rating,
plays, FEN and a full replay of the solution move by move with `chess.js`; a solution that does
not fit the position is rejected. The card has loading, error (network and unreadable payload get
different messages, both with Retry) and solved states. Before playing, the board shows the puzzle
position but is not interactive and the clock is not running; pressing "Start puzzle" starts the
timer and unlocks moves. You play the side to move by drag or by click/tap, the scripted opponent
replies after a short pause, the last move is drawn as an arrow, and a wrong or illegal move says
so. Only the puzzle's rating and play count are shown: Lichess sends no percentile or solve-time
distribution and the app invents none. Solving writes `{ solved: true, elapsedSeconds }` measured
from the Start press for the local calendar day under `blunderful:v1:daily-puzzle`; on the same
day the card shows the saved time and a "Continue to lessons" link to `#basics` instead of
fetching again.

Lessons are data rendered by one generic interactive player. Each lesson is a typed `Lesson`
(`src/lib/learn/types.ts`); its steps carry the position (`fen`), the `prompt`, the move `line`,
optional `hints`, a `wrong` map of SAN move to explanation, the `success` text, and an optional
`movesFrom` square for legal-move arrows. A step with an empty `line` is an explanation slide: it
shows its prompt and key point with a Continue button and no step counter or progress bar.
Exercise steps (non-empty `line`) carry the `Step X of N` counter and progress bar, where `N` is
the lesson's exercise count and `X` is the number of exercise steps up to and including the
current step, so explanation slides are skipped in the numbering and lesson cards show the
exercise count, not the total step count. In `line`, learner moves sit at even indexes and
opponent replies at odd indexes; the final learner move may be an array of accepted SAN
alternatives. A lesson also has an optional `track`, `"basics"` or `"strategies"`. Six content
files hold the 33 lessons:

- six piece lessons (king, queen, rook, bishop, knight, pawn), each tagged with its `piece`, in
  `src/lib/learn/content/piece-lessons.ts`;
- five basics lessons (capturing, castling, en passant and promotion, check/checkmate and
  stalemate, the back-rank mate) in `src/lib/learn/lessons.ts`, which also aggregates everything
  for `findLesson` and `lessonsForPiece`;
- 22 Strategies lessons, each tagged `track: "strategies"`, composed in
  `src/lib/learn/content/strategy-lessons.ts`:
  - four foundations (fork, pin, skewer, discovered attack) in that same file;
  - five endgames (opposition, king and queen mate, king and rook mate, ladder mate, promotion
    race) in `src/lib/learn/content/strategy-endgames.ts`;
  - seven tactics (deflection, decoy, removing the defender, overloading, zwischenzug, double
    check, smothered mate) in `src/lib/learn/content/strategy-tactics.ts`;
  - six extra motifs (interference, clearance sacrifice, X-ray, Greek gift, Anastasia's mate,
    windmill) in `src/lib/learn/content/strategy-extras.ts`.

`validateLessons` (`src/lib/learn/validate.ts`) is pure and runs against the shipped lessons in
tests: unique ids, non-blank text, valid FENs, legal SAN for the line, alternatives only on the
final learner move, `wrong` keys that are legal at a learner position, and a `movesFrom` square
holding a piece of the side to move with at least one arrow. `arrowsFromPosition`
(`src/lib/learn/arrows.ts`) turns a square into arrows, skipping castling moves and flagging
captures; the player draws quiet arrows blue, captures red and the hint arrow burnt
orange/brown (`#c2410c`), as does the openings drill hint. Completed
lessons persist in `localStorage` under `blunderful:v1:learn` (`src/lib/learn/progress.ts`).
Pieces move by drag and drop or by click/tap: clicking a movable piece selects it and marks its
legal destinations Lichess-style (dots on empty squares, rings around capturable pieces, the
selected square highlighted), and clicking a marked destination plays the move through the same
validation, feedback, sound and auto-reply path. Clicking the same piece or a non-legal square
deselects and Escape clears the selection; both mouse and touch work.

`/learn` shows Basics (carrying `id="basics"`, the anchor "Continue to lessons" points at) and
Strategies in two carousels built by `src/features/learn/lesson-carousel.tsx`. The track scrolls
with `snap-x snap-mandatory` and each card carries `snap-start snap-always`; every card is always
a uniform square at a fixed size (300 px on mobile, 420 px from the `sm` breakpoint up). The
hovered, focused or active card is emphasised only by a colour, border and shadow change, with no
widening or width/height transition, and the full summary shows from `sm` up. Basics and
Strategies cards preview a curated centred example position in ranks 1–4 with a burnt
orange/brown hint-style arrow drawing its solution move, on a non-interactive board, and every
card labels the lesson with its exercise count. Prev/next
buttons step one card, a manual swipe settles onto the nearest card on `scrollend` (with a timer
fallback), snapping is turned off during a programmatic scroll, and `prefers-reduced-motion` makes
the scroll instant.
`/learn/pieces` is a mobile-first, single-screen carousel of the six pieces, built from
`PIECE_GUIDE` (`src/lib/learn/pieces.ts`) and the white 3D Staunton images in
`public/pieces/staunton`. The TopBar (`src/components/app/top-bar.tsx`) carries the Learn link on
every page. Sounds are two bundled CC0 recordings in `public/sounds`, played through an
`HTMLAudioElement` on moves and captures; the mute toggle persists under
`blunderful:v1:learn:sound` (`src/lib/learn/sound.ts`).

### The Openings section

Openings come from `lichess-org/chess-openings` (CC0 1.0, pinned commit
`48a8c0e733facfdc9a3723fe882e51ec28014074`). A deterministic build script,
`vpx scripts/build-openings.ts`, downloads the five `a-e.tsv` volumes and emits the compact
local `public/openings/openings.json` (3,865 openings, each with `eco`, `name`, `pgn`, plus
`uci` and `epd` replayed and computed with `chess.js`) and `public/openings/CREDITS.md`. The
JSON is loaded lazily by a local fetch of `/openings/openings.json` on the openings routes and
the dashboard card only: it is never in the main bundle and the app never goes online for it at
runtime.

`/learn/openings`, reachable from the Openings button on `/learn`, offers search, ECO volume
filter chips labelled by volume name, and family grouping by the name before the first colon.
Curated full-bleed cards preview the position after the opening's first move (`firstMoveFen`)
with a static mini board, and results load 36 per batch through an `IntersectionObserver` (no
Show more button; without the observer all results load at once).
`/learn/openings/:openingId` steps through the main line on the board with generated move
context for each ply and offers "Drill this opening". Transpositions show up along the line: the
detail page indexes the dataset by final `epd` (`indexOpeningsByEpd`) and checks every step's
resulting position (`lineTranspositions`) against it. A move that reaches another opening's final
position is flagged in the move list, and selecting that ply lists the targets under "Transposes
to", each opening the target at `/learn/openings/<id>`. 3,845 of the 3,865 dataset openings pass
through another opening's final `epd` at an intermediate ply; all 3,865 final `epd` values are
distinct, so the older final-position "Transpositions" lookup (`transpositions`) is kept but
finds no siblings in the current dataset. `/learn/openings/drill` is stateless practice: the
learner plays White or Black, the opponent auto-replies, hints draw a burnt orange/brown arrow, moves work by
click-to-move and drag, sounds play as in the lessons, and completion offers Next opening, Drill
again or Browse. There is no spaced repetition and no `localStorage` tracking for openings.

The dashboard carries an "Openings to drill" card
(`src/features/dashboard/openings-to-drill.tsx`) backed by the pure matcher and ranking in
`src/lib/openings/recommend.ts`. It loads the same dataset lazily once at least 20 games are
synced, matches each game's chess.com opening name (the ECOUrl slug, turned into words by
`normalize.ts`) to a dataset opening by token prefix — case-insensitive, accents and apostrophes
stripped, `defence` normalised to `defense` — and never guesses an unmatched name. An opening
needs at least 3 matched games to qualify, and only openings scoring below even (win 100, draw
50, loss 0) are suggested. Suggestions rank by need — games × percentage points dropped below an
even score — then by game count, and the card lists up to three, each showing its score and game
count and linking to `/learn/openings/drill?opening=<id>`, where the drill route opens that
opening. The card says so honestly when there are too few games, no name matched the library, or
nothing is weak; loading and load failure (with Try again) have their own states.

## Stack

React 19, TypeScript strict, Tailwind CSS 4, shadcn/ui (Radix), Recharts, `chess.js` and
`react-chessboard` (MIT, for the playable demo on the landing), built and checked by
[Vite+](https://viteplus.dev): `vp dev`, `vp build`, and `vp check` for format, lint (Oxlint) and
types in one pass. There is no ESLint or Prettier config file; both live in `vite.config.ts`.

The dashboard routes are lazy-loaded: Recharts is half a megabyte and has no business in front of
the landing page. The Learn and openings routes are lazy too.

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
- `public/sw.js`, `public/manifest.webmanifest` and `public/icons/` are copied to the output as-is
  and served from the site root (`/sw.js`), so the service worker needs no Pages configuration; it
  registers only in production builds.

The repository deliberately has no `wrangler.toml`: when the file exists, Pages reads the build
settings from it, finds no build command, skips the build and then fails on the missing output
directory. The build settings live in Cloudflare, not in the repo.

## Where to change what

- A new chart: add the pure function to `stats.ts`, render it in `features/dashboard/charts.tsx`,
  wire it in `features/dashboard/page.tsx`.
- A new KPI: extend `Kpis` and `computeKpis`, then add a `KpiCard`.
- A new filter or column: `features/history/page.tsx`, the `Game` type already carries the data.
- Sync behaviour (months, cache TTL, backoff, worker count and request spacing): `sync.ts` and
  `storage.ts`.
- A new lesson: add a `Lesson` to `src/lib/learn/content/piece-lessons.ts`,
  `src/lib/learn/lessons.ts` (Basics) or a content file composed in
  `src/lib/learn/content/strategy-lessons.ts` (`track: "strategies"`); add a preview example to
  `PREVIEW_EXAMPLES` in `src/features/learn/lesson-preview.tsx` when the lesson needs a curated
  card position, and the lesson tests run `validateLessons` over all of them.
- Daily puzzle behaviour (payload validation, solve record, timer):
  `src/lib/learn/daily-puzzle.ts` and `src/features/learn/daily-puzzle.tsx`.
- Lesson carousel layout, snapping and prev/next: `src/features/learn/lesson-carousel.tsx`.
- A piece's guide text or value: `src/lib/learn/pieces.ts` (`PIECE_GUIDE`, `PIECE_VALUES`).
- Board sounds or mute behaviour: `src/lib/learn/sound.ts` and `public/sounds`.
- Offline behaviour or the cached shell: `public/sw.js` (bump `VERSION` when the strategy
  changes), `public/manifest.webmanifest`, `public/icons/`; registration lives in
  `src/main.tsx`.
- Regenerate the openings dataset: run `vpx scripts/build-openings.ts`; the output is
  deterministic and rewrites `public/openings/openings.json` and `public/openings/CREDITS.md`.
- Add a field to the openings JSON or change its structure: `scripts/build-openings.ts`,
  `src/lib/openings/types.ts` and the parser in `src/lib/openings/dataset.ts`.
- Change the browse card preview (first-move FEN or mini board): `firstMoveFen` in
  `src/lib/openings/context.ts` and `src/features/openings/mini-board.tsx`, rendered by
  `src/features/openings/browse-page.tsx`.
- Change drill behaviour (auto-reply delay, hints, wrong-move feedback):
  `src/features/openings/drill-runner.tsx`; the drill keeps no stored state to migrate.
- Along-line transposition flags and links: `indexOpeningsByEpd` and `lineTranspositions` in
  `src/lib/openings/dataset.ts`, rendered by `src/features/openings/detail-page.tsx`.
- Drill recommendation thresholds, matching and ranking: `src/lib/openings/recommend.ts`; the
  card is `src/features/dashboard/openings-to-drill.tsx`.

## Credits

- **Sounds**: `move.mp3` is "Piece Placement.mp3" and `capture.mp3` is "Piece Capture.mp3" by
  el_boss (Freesound IDs [546119](https://freesound.org/people/el_boss/sounds/546119/) and
  [546120](https://freesound.org/people/el_boss/sounds/546120/)), CC0 1.0, bundled in
  `public/sounds`. Details in [`public/sounds/CREDITS.md`](public/sounds/CREDITS.md).
- **3D pieces**: the Staunton white set by James Clarke (clarkerubber,
  [Staunton-Pieces](https://github.com/clarkerubber/Staunton-Pieces)), MIT, sourced from
  `lichess-org/lila` `public/images/staunton/piece/Basic` and bundled in
  `public/pieces/staunton`. Details in [`public/pieces/CREDITS.md`](public/pieces/CREDITS.md).
- **Openings**: the `lichess-org/chess-openings` collection,
  [repository](https://github.com/lichess-org/chess-openings), CC0 1.0, pinned at commit
  `48a8c0e733facfdc9a3723fe882e51ec28014074` (see `COPYING.txt` in the source repository).
  `uci` and `epd` were computed at build time with `chess.js`. Details in
  [`public/openings/CREDITS.md`](public/openings/CREDITS.md).

## Limits, honestly

- Chess.com only exposes public games. Nothing private, no chat, no conditional moves.
- Chess.com blocks browser user agents, hence the proxy. If it starts blocking datacenter IPs
  too, the proxy needs a cache in front of it (the Function sets `Cache-Control`, but edge caching
  of the upstream response is not configured yet).
- `accuracies` is present on roughly half the games; the cards say how many they are based on.
- The star count comes from the anonymous GitHub API, 60 requests an hour per IP, which is why it
  is cached for an hour.
- Time pressure needs the `%clk` comments in the PGN. Games without them are simply excluded.
- Twelve months is a lot of games for an active player: the first sync fetches up to three months
  at a time, with 300 ms between request starts, so it still takes a while; later visits read the
  cache.
- There is no engine in the app by design. Lichess runs it, better and for free. Learn has no
  engine either: answers are checked as legal SAN moves with `chess.js`.
- Learn progress, the sound mute preference and the daily puzzle solve live in this browser's
  `localStorage` only. Lessons, sounds and 3D pieces are bundled locally; the daily puzzle is the
  one network call Learn makes — an anonymous GET to `https://lichess.org/api/puzzle/daily` — so
  it needs a connection to load today's puzzle. It shows only the puzzle's rating and play count:
  Lichess's payload carries no percentile or solve-time distribution and the app adds none. The
  solve record is keyed to the local calendar day and is a personal marker, not a Lichess account
  result.
- Offline, only the cached shell and assets (so routes visited before) plus games already synced
  in `localStorage` work. Chess.com sync and the daily puzzle need the network.
- The openings dataset is about 1.2 MB, fetched the first time an openings route or the dashboard
  card loads. Opening names and PGNs are English, and explanations are generated move context and
  ECO volume descriptions, not curated prose.
- Transposition links rely on a shared four-field `epd` (with the en passant square kept only
  when a legal en passant capture exists). All 3,865 final `epd` values are distinct, so the
  final-position lookup finds nothing to show; the along-line check is what works: 3,845 of the
  3,865 dataset openings pass through another opening's final `epd` at an intermediate ply. The
  openings drill is stateless: no spaced repetition, no stored progress.

## Quality

- **Unit tests**: 71 files, 1,097 tests, `vp test run --coverage` gated at **100% on statements,
  branches, functions and lines** across 81 source files. The only exclusions are the vendored
  shadcn primitives, `main.tsx` and the test helpers.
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
