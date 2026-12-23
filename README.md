# Quest Chronicler

An unofficial **virtual game master** for HeroQuest-compatible board games. Compatible with HeroQuest; not affiliated with or endorsed by its publishers.

The official companion app is being retired in December 2026. Quest Chronicler takes its place: every player is a hero, and the app plays the part of the master.

**Play it at [quest-chronicler.web.app](https://quest-chronicler.web.app).**

## How it works
You still play on the **physical board**, with your own miniatures and dice. The app runs on one tablet or PC in the middle of the table and:

- **hides the map** and reveals rooms and corridors as the heroes explore them;
- follows each hero **square by square**, so hidden traps spring and new areas appear at the right moment;
- handles **searches** for treasure, traps and secret doors;
- plays the **monsters**: it decides where they go and whom they attack, and tells you where to place and move the miniatures;
- keeps track of body and mind points, spells, potions and weapons.

Dice are always rolled by hand: you enter the results, the app applies the rules.

## Features
- **Quest editor**: build your own quests on the board, with rooms, monsters, furniture, traps, notes and objectives.
- **AI-written quests**: choose theme, objective, length and difficulty and the app has a free AI service write the quest (Gemini, Groq or OpenRouter, one after the other when one is busy), or copy its prompt into any AI chat. The AI writes a short draft (rooms, monsters, story), and the app turns it into a playable quest. A few ready-made ones are in `generated-quests/`.
- **Editable rules pack**: monster, hero, spell and item stats are data you can change, not hard-coded rules.
- **Undo and saved games**: a game is a log of actions, so any step can be undone and a game can be resumed later.
- **Hero roster**: heroes are created once and reused in later games; quests, heroes and games can be exported and imported as files.
- **Your language**: the app speaks English, Italian, Spanish, French, German, Dutch and Portuguese, picked from the browser or chosen by hand; each quest shows the flag of the language it is written in.
- **No account**: everything runs in the browser and stays on your device. The only server is a small proxy that asks the AI services for a quest; it keeps no data of yours.

The app ships no official artwork, quest texts or card texts: quests are made in the editor, and official stats are entered by the user.

## Getting started
Requires Node.js 22+.

```sh
npm install
npm run dev
```

Then open the address Vite prints (the dev server is also reachable from a tablet on the same network).

| Command | Description |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` | Type-check and build for production |
| `npm run preview` | Serve the production build |
| `npm run typecheck` | Type-check only |
| `npm run lint` | Lint with oxlint |
| `npm test` | Run the tests once (`npm run test:watch` for watch mode) |
| `npm run check` | Run every check (types, lint, tests, build) with one-line output |
| `npm run worker:deploy` | Deploy the AI proxy (`worker/`, a Cloudflare Worker; setup in CLAUDE.md, Publishing) |
| `npm run i18n` | List the interface texts each language must translate again after an English text changed |
| `npm run quest:compile -- <draft>` | Compile an AI-written quest draft into a quest file in `generated-quests/` (`--board` prints the rooms and type ids a draft can use) |

## Publishing
Every push is checked by GitHub Actions (`.github/workflows/ci.yml`); a push to `main` that passes is published on Firebase Hosting, and the AI proxy on Cloudflare Workers. Games, heroes and quests stay in the browser: to move them to another device or address, export and import them.

## Learn more
- [DESIGN.md](DESIGN.md): the core decisions, the roadmap and the index of the design docs.
- [docs/rules/](docs/rules/): how the app applies the game rules (movement, searches, traps, combat, spells, monsters, end of quest).
- [docs/quest-editor.md](docs/quest-editor.md) and [docs/quest-generation.md](docs/quest-generation.md): making quests by hand or with an AI.
- [docs/screens.md](docs/screens.md) and [docs/ui.md](docs/ui.md): the screens and the look of the app.

Built with TypeScript, React, Vite, Zustand and Dexie.
