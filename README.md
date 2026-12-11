# Pure Kakuro

A Kakuro app that leaves the thinking to the player. Installable web app, works offline, built with Next.js and TypeScript. No server, no account.

**Play it:** <https://kakuro.addictivity.de/>

| Playing | With scoring | Solved |
| --- | --- | --- |
| ![A half-filled 8 × 8 puzzle on a phone, with the combinations for the selected cell on slips above the keys](docs/screenshots/play.jpg) | ![The same puzzle with scoring switched on: prices under the three requests and the tally of what has been asked for](docs/screenshots/scoring.jpg) | ![The solved puzzle: the disc stands behind the sheet, the twig is in bloom, the result lies next to the seal](docs/screenshots/solved.jpg) |

![A 10 × 10 puzzle on a wide screen at night, with the keys in a dock at the right edge](docs/screenshots/wide-night.jpg)

## What it does

- **Puzzles without end.** They are generated on the device in five sizes from 6 × 6 to 14 × 14 and three levels. Every puzzle has one solution and a code to play it again.
- **Help only on request.** Combinations, a check and a hint exist, but the app never offers them, never marks an error by itself and never dims a digit. Each request is counted and shown as a fallen petal.
- **Notes two ways.** Small digits in the cell, or handwriting straight on the sheet.
- **A sheet on water.** The board lies over a vermilion disc that rises as the grid fills. Controls are frosted glass and appear only when they are needed. Light and dark theme.
- **Scoring, if wanted.** Off by default. Switched on, every puzzle has a worth that is known before the first move, and every aid takes a fixed share of it.
- **Offline and on paper.** Installable, fully usable without a network, and printable as an empty puzzle or with the current state, notes and solution.
- **German and English.**

## Getting started

```sh
npm install
npm run dev
```

The development server runs on <http://localhost:3000>. `npm run build` writes the static app to `out/`; any web server can host it.

## Documentation

- [docs/development.md](docs/development.md) – commands, structure, rules of the codebase, storage, offline behaviour, hosting, icons
- [docs/konzepte/](docs/README.md#concepts) – the three concepts the app is built from (German), each with a clickable prototype or mock-ups and a list of what is decided and what is still open

## Status

Playable and feature-complete for a first release. Open: contrast measurements, tests in Safari and Firefox and with real touch gestures, a host. Details are in the “Offen” sections of the concepts.
