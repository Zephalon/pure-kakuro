# Development

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Development server on <http://localhost:3000> |
| `npm run build` | Static export to `out/`, including the service worker |
| `npm test` | Unit tests (Vitest) |
| `npm run typecheck` | TypeScript check |
| `npm run lint` | ESLint |

Before finishing a change: `npm run typecheck && npm run lint && npm test && npm run build`.

## Structure

- `src/engine/` – puzzle logic in plain TypeScript: model, solver, difficulty rating, generator, puzzle codes, scoring. No React, no browser APIs, fully unit-tested.
- `src/game/` – game state as a reducer, saving, the ledger of rated puzzles, handwriting, the generator worker
- `src/settings/` – settings store; scoring and the comforts that change the sheet are off by default, the two that only point at the rules (wrong full sums, spent notes) are on
- `src/lib/` – small shared helpers (local storage store)
- `src/pwa/` – service worker registration and install prompt
- `src/i18n/` – dictionaries, language detection, provider
- `src/components/` – UI components with CSS Modules; `GameScreen` puts them together
- `src/app/` – Next.js App Router entry, design tokens in `globals.css`
- `scripts/build-sw.mjs` – writes the offline service worker after the build
- `public/` – app icons

## Rules of the codebase

- **Static export.** `output: "export"`: nothing may need a server at request time.
- **Purism.** The app never solves unasked. Help (combinations, check, hint) only happens on request and is counted. Nothing is marked against the solution, no digits are dimmed. The two default comforts check entries against the rules only, and can be switched off.
- **Engine.** Every change in `src/engine/` comes with unit tests.
- **Strings.** Every user-facing string goes into both dictionaries in `src/i18n/dictionaries/`. The app name is never translated.
- **Tokens.** Colors, radii and fonts come from the tokens in `src/app/globals.css`, each defined once with `light-dark()`. Components do not hard-code them.

## What is stored

Everything lives in the browser's local storage, on this device only.

| Key | Content |
| --- | --- |
| `pure-kakuro:game` | The running game, written after every move. It carries a version number; `src/game/storage.ts` converts older saves step by step. |
| `pure-kakuro:settings` | Settings |
| `pure-kakuro:ledger` | Rated puzzles: code, size, level, petals, points, date. It outlasts every new game, and it is kept while scoring is switched off. |

When the shape of the game state changes, add a conversion from the previous shape to `STEPS` in `src/game/storage.ts` (the save version follows from their number) and test it in `src/game/state.test.ts`.

## Scoring in short

Worth = (width − 1) × (height − 1) × level factor (1, 2, 3). A sheet has 20 petals, each worth 5 % of it. Combinations cost one petal, a check two, a hint three. Points are the worth that is left when the puzzle is solved. A printed solution leaves nothing, and every code is rated once. A puzzle started with the advanced options of the new game dialog (a code or a size of one's own) is never rated (`GameState.unrated`) and plays as if scoring were off. The numbers live in `src/engine/score.ts`; the reasoning is in [konzepte/punktekonzept.html](konzepte/punktekonzept.html) (German).

## Offline and hosting

`npm run build` produces static files that any web server can host at the root of a domain. The service worker stores all of them on first visit; its cache name is a hash of the files, so any change offers an update.

The service worker is not active in `npm run dev`. To try offline behaviour, build and serve `out/` locally, for example with `python3 -m http.server --directory out`.

## Icons

`public/icon.svg` is the source: the disc at night with 和, the character of the seal, drawn as strokes. `src/components/Seal.tsx` uses the same strokes. The three PNGs are renderings of the SVG without its rounded corners, so they fill their square and work as maskable icons: `icon-512.png` rendered at 512 px, `icon-192.png` and `apple-icon.png` (180 px) scaled down from it. `favicon.ico` holds the SVG with its rounded corners at 16, 32 and 48 px. There is no script for any of this; after changing the SVG, render them again.

## Not checked yet

Contrast in both themes, Safari and Firefox, real touch gestures, the icon on a real home screen. The concepts list these under “Offen”.
