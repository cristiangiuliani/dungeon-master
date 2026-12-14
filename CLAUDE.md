# CLAUDE.md

Guidance for Claude Code when working in this repository.

## Project
**Dungeon Master**: an unofficial virtual game master for HeroQuest-compatible board games. It replaces the official companion app (retired December 2026). Players use the **physical board, miniatures and dice**; the app runs on one shared tablet, hides the map, reveals it as heroes explore, and drives traps, treasure, searches and monster turns.

**[DESIGN.md](DESIGN.md) is the source of truth for game rules and features.** Read the relevant section before implementing a feature; if a rule is missing or ambiguous, ask instead of inventing one, then update DESIGN.md with the decision.

Before deciding or changing any game rule, run the `rules-lookup` skill: DESIGN.md, then the local First Light rulebook text in `rules/` (git-ignored, a personal copy of the official PDF: never commit it or copy its text into the app), then the original rules and the web, then ask the user.

## Commands
- `npm run dev`: dev server (exposed on the LAN for tablet testing; `vite.config.ts` denies `rules/`, `temp/` and `.claude/`, keep it so)
- `npm test`: run all tests once (`npm run test:watch` for watch mode)
- `npm run typecheck`, `npm run lint`, `npm run build`
- `npm run quest:compile -- <draft> [--seed N] [--out <file>]`: compiles a quest draft into a `.quest.json` (`--board` lists rooms and type ids, the same summary as the app's AI prompt); used by the `generate-quest` skill, which writes to `generated-quests/`: the app loads every `.quest.json` there (`data/generatedQuests.ts`)

Before considering a task done, run `npm run typecheck && npm run lint && npm test` (the `test-gate` skill also runs the build).

## Stack
TypeScript (strict) + React 19 + Vite, Zustand (app state), Dexie (IndexedDB), CSS Modules, Vitest, oxlint. Frontend only: no backend, data stays on the device.

## Architecture
Layout under `src/`:
- `engine/`: game rules as **pure TypeScript**: no React, no Zustand, no Dexie, no DOM, no `Math.random()` or `Date.now()` directly (inject randomness/time so tests are deterministic). This is where movement, line of sight, reveal, searches, traps, spells, potions, weapons, monster AI, the quest editor's edits and validation, and the file formats for export and import (quests, heroes, saved games), the compiler that turns a quest draft (written by an AI model) into a quest, and the prompt that asks a chat model for a draft live.
- `data/`: static data: the board layout and the default rules pack (monsters, traps, spells, potions, weapons, hero classes). Editable data, never hard-coded in engine logic.
- `db/`: Dexie database and persistence. A saved game stores its whole setup (quest, heroes, rules, seed) plus the action log, and is resumed by replaying it. The hero roster and the quests made in the editor are stored here too. **A rule change that makes old logs invalid needs a log upgrade** (`db/migrations.ts` plus a new Dexie version), so games in progress can still be resumed.
- `store/`: Zustand stores that wrap the engine for the UI.
- `ui/`: React components; the map is rendered in **SVG**.

Outside `src/`, `scripts/` holds Node scripts that load the engine through Vite (no build step), such as `compile-draft.mjs` behind `npm run quest:compile`.

Key principles:
- **A game is an action log.** The engine is a reducer `(state, action) => newState`; the current state is derived by replaying the log. Undo = drop the last action. Never mutate state in place.
- **Hero movement is tracked step by step**, every step is evaluated immediately (traps, reveals, blocked squares). Monsters only get a destination square.
- **Dice are always physical.** The app never rolls combat dice; players enter results (movement points, damage dealt/taken).
- Board coordinates: 26 columns × 19 rows.

## Conventions
- **English everywhere**: code, comments, UI texts, commit messages, docs.
- Comments only for domain logic and non-obvious decisions, not for language syntax.
- Every engine rule gets Vitest scenario tests, named after the rule (e.g. `"hero stops on a hidden trap"`).
- Tests live next to the code as `*.test.ts`.

## Content and trademarks
- Never use "HeroQuest" in the app name, UI branding or assets, and never ship official artwork, quest texts or card texts. "Compatible with HeroQuest" is the only allowed mention.
- Official stats and content belong in the editable rules pack, entered by the user.

## Workflow
- Wait for the user's explicit OK before starting a new feature or module.
- Commit only when asked; commit messages in English.
- Before every commit, run the `docs-check` skill (docs up to date) and then the `test-gate` skill (all checks pass). If `test-gate` fails, do not commit: stop and ask the user.
- Project subagents live in `.claude/agents/`, each with an empty context and a narrow job: `code-reviewer` reviews code and security; `rules-reviewer` checks that the game rules in the code match DESIGN.md and that DESIGN.md matches the rulebook in `rules/`. Both are read-only and report findings; when a change touches the engine or DESIGN.md, run both in parallel.
- A project hook (`.claude/settings.json` → `.claude/hooks/check-before-commit.sh`) also runs every check before any `git commit` and blocks it on failure.
