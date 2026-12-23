# Quest Chronicler — Design Document

> Unofficial companion app, compatible with HeroQuest.

## Context
The official HeroQuest companion app is being retired in December 2026. This project is a replacement web app that acts as a **virtual game master**: all players are heroes, and the app manages the hidden map, monsters, traps, treasure and searches, while the game is still played on the **physical board with physical miniatures**.

## Rule sources
Game rules follow **HeroQuest: First Light** first; where it is silent or unclear, the original HeroQuest rules; where those are too, a web search; anything still ambiguous is decided with the user and written here.

## Core decisions
| Topic | Decision |
|---|---|
| App role | Full virtual game master (no human master) |
| Device | A single tablet/PC shared in the middle of the table |
| Map | Board grid (26×19) with fixed rooms and corridors |
| Physical vs digital | Real board and miniatures; the app tells players what to place |
| Generation | Quest drafts written by an AI model (outside the app, or through the app's own AI proxy with free services), then a procedural generator (offline, free); the app turns a draft into squares (decided with the user) |
| Monsters | The app decides their moves and gives instructions; players move the miniatures and enter results |
| Imported images | Not needed |

## Name and content
- Do not use "HeroQuest" in the app name and do not use official artwork (registered trademark). Use the app's own name, with a "compatible with…" notice.
- The app ships neither the official quest texts nor the cards: quests are created in the editor (possibly by copying them from one's own quest book, for personal use). Monster and treasure stats live in an **editable rules pack**.

## Key principle: the app must know where the heroes are
The board is physical, but to compute what heroes can see the app must know their position **and their full path**: there may be hidden traps along the way, and every square crossed may reveal new rooms or corridors. Start and end squares are not enough. Interaction: **the hero traces the squares they cross on the digital map, one by one**, while moving the miniature (see [docs/rules/turn-and-movement.md](docs/rules/turn-and-movement.md), "Step-by-step movement").

## Design docs
The rules and features are split by topic; read only the file a change concerns. **A decision taken with the user is written in the file of its topic.**

| File | What it holds |
|---|---|
| [docs/quest-editor.md](docs/quest-editor.md) | Quest editor: board, pieces, entrance and exit, notes and when they show, objective and reward, validation, quest files |
| [docs/quest-generation.md](docs/quest-generation.md) | Quest drafts written by an AI, the compiler, shuffling |
| [docs/rules/session.md](docs/rules/session.md) | Game rules: setup, saved games and hero files, state, undo, removing a monster, saving |
| [docs/rules/turn-and-movement.md](docs/rules/turn-and-movement.md) | Game rules: reveal, turn order, dice, hero turn, step-by-step movement, jumping, opening doors |
| [docs/rules/search-and-traps.md](docs/rules/search-and-traps.md) | Game rules: searches for treasure, traps and secret doors, disarming, traps springing |
| [docs/rules/combat-and-spells.md](docs/rules/combat-and-spells.md) | Game rules: line of fire, spells, attacks, weapons |
| [docs/rules/monsters.md](docs/rules/monsters.md) | Game rules: the monster turn (target, movement, instructions) |
| [docs/rules/potions.md](docs/rules/potions.md) | Game rules: potions, Heroic Brew, handing over items |
| [docs/rules/end-of-quest.md](docs/rules/end-of-quest.md) | Game rules: a hero at 0 body points, things left on the floor, end of quest |
| [docs/heroes-and-rules-pack.md](docs/heroes-and-rules-pack.md) | Hero classes and campaign; the editable rules pack (monsters; the dragon's rules) |
| [docs/screens.md](docs/screens.md) | What each screen does: game, new game, home, quest list, editor; information shown by the graphics, portraits |
| [docs/ui.md](docs/ui.md) | How the app looks: identity, colours, fonts, components, board, figures |

## To do next (First Light quest book rules, decided with the user)
All done: quest texts, victory, the dragon, healing hearth, sly storage, unthreatened movement, monsters without mind points, item exchange.

## Roadmap
1. **MVP "play one quest"**: basic rules pack, manual editor, engine with room/corridor reveal, searches, traps, hero spells, potions, weapons and ranged attacks, monster turn (nearest hero), undo, game saving.
2. **Gameplay quality**: **spellcasting monsters** (spell list per monster in the rules pack; the app decides when to use them), special items.
3. **Quest generation**: AI drafts compiled by the app, then the procedural generator.
4. **Campaign**: persistent heroes, resurrection, shop between quests.
5. **Extras** (future, not in the first version): text read aloud, music and sound effects, offline use installed on the tablet (PWA).

## Technical choices
- **Frontend only**, no backend: the app runs entirely in the tablet's browser. The one exception is the **AI proxy** (`worker/`, a Cloudflare Worker), which keeps the keys of the AI services and writes quest drafts; it stores no player data, only counters for its limits (decided with the user, see [docs/quest-generation.md](docs/quest-generation.md)).
- **TypeScript + React**, built with **Vite**.
- App state with **Zustand**; the game engine is a pure reducer (state + action → new state).
- Styles with **CSS Modules**; engine tests with **Vitest**; IndexedDB through **Dexie**.
- **Language**: code, comments, commits and docs in English. **The interface is multilingual** (decided with the user, 2026-12-23): English, Italian, Spanish and French for now, then the other languages of quest generation (Deutsch, Nederlands, Português). On the first visit the app takes the first browser language it has, else English; a language chosen by hand (home and game menu) is kept on the device. The interface is friendly: every language addresses the player informally (tu, du...). Some words stay in English in every language, chosen by the user ("quest"; the list is `KEEP_IN_ENGLISH` in `src/i18n/glossary.ts`, checked by a test). Quests are not translated: each keeps the language it was written in, shown as a flag. The names of the default rules pack are shown translated, a name changed by the user as written. The engine returns its messages as codes with values (`engine/messages.ts`), written in the players' language by the UI; the errors sent back to an AI model stay in English. How the translations are kept up to date: `.claude/skills/translate/SKILL.md`.
- **SVG map** (26×19 squares, each one tappable, scalable on tablets).
- **Game engine separate from the UI**: rules, line of sight, movement and monster AI as pure, testable functions (automated scenario tests: "the hero steps on the trap in C5 and stops there").
- **Data stored on the device only** in IndexedDB; JSON format for quests, heroes and games (exported and imported as files).
- The game is an **action log**: state is recomputed from the actions, so undo and resuming a game come naturally.
- Random choices (e.g. ties between monster targets) use a seeded generator: the seed is stored with the game, so replaying the log always gives the same result.
- **Rule changes and saved games** (decided with the user): a rule change may stop old games from replaying, also after version 1.0; they are not upgraded: the app says they cannot be resumed, and the players delete them. Storing a rules version with each game, so old games keep the rules they started with, is a future option.
- Default rules pack prefilled with the base-game stats of heroes and monsters (editable later).
- Published on static hosting (**Firebase Hosting**) since version 1.0: every push to `main` that passes the checks goes online (decided with the user). Games and quests still stay in the browser of each device.
- Board layout rebuilt as data, to be checked against the physical board.
- **First step**: project setup, board layout, map with fog of war, hero movement square by square with reveal.

## Design checks
- Copy 1–2 quests from one's own quest book (on paper) and check that every element can be represented in the editor.
- Walk through a full hero turn + monster turn following the rules in `docs/rules/`, to find missing steps.
- List the house rules / expansions the rules pack must support.
