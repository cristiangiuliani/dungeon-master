# Engine

The game rules as **pure TypeScript**: no React, no Zustand, no Dexie, no DOM, no `Math.random()` or `Date.now()` directly (inject randomness and time, so tests are deterministic).

- **The rules come from the docs**, not from memory: run `rules-lookup` before deciding or changing one, and read only the `docs/` file of the topic (`docs/rules/` for play, `docs/quest-editor.md`, `docs/quest-generation.md`).
- The engine is a reducer `(state, action) => newState`, replayed from the action log. Never mutate state in place: undo and resumed games depend on it.
- **Hero movement is tracked step by step**, every step is evaluated immediately (traps, reveals, blocked squares). Monsters only get a destination square.
- **A rule change that makes old logs replay differently breaks saved games**: see Architecture in the root `CLAUDE.md`, under `db/`.
- **No text for the players here**: a refusal or a message is `msg(key, values)` (`messages.ts`, English source there; the UI translates it with `say`). Only errors sent to an AI model (drafts) and log replay failures use `english(message)`.
- Stats and content (monsters, spells, weapons...) are editable data in `src/data/`, never hard-coded here.
- Every rule gets Vitest scenario tests, named after the rule (e.g. `"hero stops on a hidden trap"`), next to the code as `*.test.ts`; `testUtils.ts` builds the games for them.
- Never name a folder `rules/` or `temp/`: the dev server refuses to serve those paths (`vite.config.ts`), and git ignores `temp/`.
