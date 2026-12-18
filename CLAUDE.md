@AGENTS.md

# Pure Kakuro

Concepts and decisions (German): `docs/konzepte/` – product in `konzept.html`, look and motion in `layoutkonzept.html`, scoring in `punktekonzept.html`. Developer notes: `docs/development.md`.

- The app is a static export (`output: "export"`). Nothing may need a server at request time.
- `src/engine/` is plain TypeScript without React or browser APIs. Every engine change comes with unit tests.
- Every user-facing string goes into both dictionaries in `src/i18n/dictionaries/`. The app name is never translated.
- Colors, radii and fonts come from the tokens in `src/app/globals.css`. Do not hard-code them in components.
- Purism rule: the app never solves unasked. Help (combinations, check, hint) only happens on request and counts as an aid. No marking against the solution, no dimmed digits. Two comforts are on by default and can be switched off; both only read the rules, never the solution: a full sum that does not add up is marked, and notes whose digit is already entered in the row or column are struck through.
- The service worker (`scripts/build-sw.mjs`) caches every file in `out/` and only exists in the built app. Test offline behaviour against a served `out/`, not `npm run dev`.
- Before finishing: `npm run typecheck && npm run lint && npm test && npm run build`.
