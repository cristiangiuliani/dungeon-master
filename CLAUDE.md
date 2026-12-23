# CLAUDE.md

Guidance for Claude Code when working in this repository.

## Project
**Quest Chronicler** (the name players see; the repository, the local database and the file formats keep the first name, `dungeon-master`, so that the data already in a browser and the exported files still open): an unofficial virtual game master for HeroQuest-compatible board games. It replaces the official companion app (retired December 2026). Players use the **physical board, miniatures and dice**; the app runs on one shared tablet, hides the map, reveals it as heroes explore, and drives traps, treasure, searches and monster turns.

**The design docs are the source of truth for game rules and features**: [DESIGN.md](DESIGN.md) holds the core decisions and the index of `docs/`, one file per topic (game rules in `docs/rules/`, the editor, quest generation, the screens); [docs/ui.md](docs/ui.md) for the look of the app (identity, colours, fonts, components, board, figures). Read only the file of the topic before implementing a feature; if a rule is missing or ambiguous, ask instead of inventing one, then write the decision in that file.

Before deciding or changing any game rule, run the `rules-lookup` skill: the design docs, then the local First Light rulebook text in `rules/` (git-ignored, a personal copy of the official PDF: never commit it or copy its text into the app), then the original rules and the web, then ask the user.

## Commands
- `npm run dev`: dev server (exposed on the LAN for tablet testing; `vite.config.ts` denies `rules/`, `temp/` and `.claude/`, keep it so)
- `npm test`: run all tests once (`npm run test:watch` for watch mode)
- `npm run typecheck`, `npm run lint`, `npm run build`
- `npm run quest:compile -- <draft> [--seed N] [--out <file>]`: compiles a quest draft into a `.quest.json` (`--board` prints rooms, type ids and the voice of the texts, the same as in the app's AI prompt); used by the `quest-writer` agent, which writes to `generated-quests/`: the app loads every `.quest.json` there (`data/generatedQuests.ts`)
- `npm run worker:deploy`: deploys the AI proxy (`worker/`, Cloudflare Worker); `npm run worker:dev` runs it locally with keys in `worker/.dev.vars` (git-ignored, see `worker/.dev.vars.example`), but the Workers runtime needs macOS 13.5+
- `npm run i18n`: which interface texts each language must translate again (`-- --lang <code>` lists them, `-- --done <code>` records a language as translated)
- `npm run check`: every check (typecheck, lint, tests, build) with compact output: one line on success, only the failing check's output on failure (`scripts/check.sh`)

Before considering a task done, run `npm run check` (the `test-gate` skill).

## Publishing
**A push to `main` publishes the app**: `.github/workflows/ci.yml` runs `npm run check` on every push and, on `main`, deploys `dist` to Firebase Hosting (`firebase.json`): site `quest-chronicler`, https://quest-chronicler.web.app, in the project `dungeon-master-board`. Only `dist` is published. GitHub signs in to Google Cloud without a key (Workload Identity Federation): the restriction to `main` of this repository is the condition of the provider in Google Cloud (claims `repository_id` and `ref`), not in the workflow. The ids are in the repository variables `FIREBASE_PROJECT_ID`, `GCP_WORKLOAD_IDENTITY_PROVIDER` and `GCP_SERVICE_ACCOUNT`.

**The AI proxy** (`worker/`, docs/quest-generation.md) is deployed by the `deploy-worker` job on `main`, only when the repository variable `AI_PROXY_URL` (the Worker's address, also given to the app's build as `VITE_AI_PROXY_URL`) is set; it uses the secret `CLOUDFLARE_API_TOKEN` and the variable `CLOUDFLARE_ACCOUNT_ID`. One-time setup by the user: a Cloudflare account; `npx wrangler kv namespace create LIMITS` and its id in `worker/wrangler.toml` (done); the keys of the AI services with `npx wrangler secret put GEMINI_API_KEY --config worker/wrangler.toml` (and `GROQ_API_KEY`, `OPENROUTER_API_KEY`), and `TOKEN_KEY`, a long random text that signs its tickets and answers (`openssl rand -hex 32`), never in the repository; the account is fixed by `account_id` in `worker/wrangler.toml`; the token and the variables on GitHub. Its allowed origins are `ALLOWED_ORIGINS` in `worker/wrangler.toml`.

The version shown in the home screen is the one in `package.json`. **Every commit raises the patch version** (`npm version patch --no-git-tag-version`, in the same commit); minor and major versions only when the user says so. Tag `v<x.y.z>` once it is online.

## Stack
TypeScript (strict) + React 19 + Vite, Zustand (app state), Dexie (IndexedDB), CSS Modules, Vitest, oxlint; fonts from `@fontsource`. Frontend only: no backend, data stays on the device; the one exception is the AI proxy in `worker/` (Cloudflare Worker), which holds the AI services' keys and no player data.

## Architecture
Layout under `src/`:
- `engine/`: the game rules, pure TypeScript. `board/` (layout, coordinates, line of sight), `game/` (the reducer and what happens in play: movement, reveal, searches, traps, spells, potions, weapons, monster AI, end of the quest), `quest/` (the quest model, the editor's edits and validation, the compiler that turns a draft written by an AI model into a quest, the prompt that asks a chat model for one), `files/` (export and import of quests, heroes and saved games).
- `data/`: static data: the board layout and the default rules pack (monsters, traps, spells, potions, weapons, hero classes). Editable data, never hard-coded in engine logic.
- `db/`: Dexie database and persistence. A saved game stores its whole setup (quest, heroes, rules, seed) plus the action log, and is resumed by replaying it. The hero roster and the quests made in the editor are stored here too. **A rule change that makes old logs invalid needs a log upgrade** (`db/migrations.ts` plus a new Dexie version), so games in progress can still be resumed. For now, also after version 1.0, the user prefers to let old games go instead (see DESIGN.md, Technical choices); say which games a change breaks.
- `store/`: Zustand stores that wrap the engine for the UI.
- `i18n/`: the interface texts, one catalogue per language (`en.ts` the source, the others typed like it), the language of the app (`useT()`, chosen by hand or from the browser) and the translated names of the default rules pack; `translations.json` records what each translation was made from (`npm run i18n`, the `translate` skill).
- `ai/`: the app's side of the AI proxy: the protocol shared with `worker/`, and the loop that asks for a draft, sends the errors back for repair and moves to the next service.
- `ui/`: React components. `game/` (the game screen, its map and popups), `editor/` (the quest editor), `menu/` (home, new game, quests), `art/` (the drawings and board shapes, shared by game and editor).

`src/engine/CLAUDE.md` and `src/ui/CLAUDE.md` hold the rules that apply only there: read them before working in those folders. Most features cross several folders: follow the change wherever it goes.

Outside `src/`, `worker/` is the AI proxy (a Cloudflare Worker that imports the prompt and the board from `src/`; its tests run with the others), and `scripts/` holds Node scripts that load the engine through Vite (no build step), such as `compile-draft.mjs` behind `npm run quest:compile`.

Key principles:
- **A game is an action log.** The current state is derived by replaying the log. Undo = drop the last action.
- **Dice are always physical.** The app never rolls combat dice; players enter results (movement points, damage dealt/taken).
- Board coordinates: 26 columns × 19 rows.

## Conventions
- **English everywhere**: code, comments, commit messages, docs. UI texts are written in English in `src/i18n/en.ts` and translated into the other languages there (the `translate` skill), never in components; the engine returns `msg(key, values)` from `engine/messages.ts`, never text.
- Comments only for domain logic and non-obvious decisions, not for language syntax.
- Tests live next to the code as `*.test.ts`.

## Content and trademarks
- Never use "HeroQuest" in the app name, UI branding or assets, and never ship official artwork, quest texts or card texts. "Compatible with HeroQuest" is the only allowed mention.
- Official stats and content belong in the editable rules pack, entered by the user.

## Workflow
- Wait for the user's explicit OK before starting a new feature or module.
- Commit and push only when asked (a push to `main` goes online); commit messages in English.
- Before every commit, in this order:
  1. the `docs-check` skill (docs up to date);
  2. the reviewer agents, in parallel, on the pending changes, told it is the pre-commit sequence (they skip the checks):
     - when the change touches `src/engine/`, `src/data/`, DESIGN.md or `docs/` except `docs/ui.md`: `code-reviewer` and `rules-reviewer`;
     - when it touches `src/ui/`, `src/index.css` or `docs/ui.md`: `ui-reviewer`;
  3. fix what they find, or ask the user about it;
  4. raise the patch version (see Publishing), unless the user asked for a minor or major one;
  5. commit: the project hook runs `npm run check` and blocks the commit if a check fails; then do not commit, stop and ask the user (the `test-gate` skill says how).
- Skills work in the main conversation, where the user's decisions are known: `rules-lookup` before deciding a rule, `ui-style` before any UI or graphics change, `docs-check` before a commit, `test-gate` to run the checks, `generate-quest` (asks the questions, then launches `quest-writer`), `translate` after a change to the English texts (launches `translator`, one per language). Subagents in `.claude/agents/` start with an empty context. `quest-writer` writes a quest in `generated-quests/` from a brief; `translator` translates the interface texts into one language. The others only review, read-only: `code-reviewer` (code and security), `rules-reviewer` (code against the design docs, the design docs against the rulebook) and `ui-reviewer` (UI and graphics against `docs/ui.md`). The first two read the rulebook as `.claude/skills/rules-lookup/reading-the-rulebook.md` says.
- A project hook (`.claude/settings.json` → `.claude/hooks/check-before-commit.sh`) runs `scripts/check.sh` before any `git commit` and blocks it on failure: do not run the checks again by hand just before committing.
