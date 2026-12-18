# Dungeon Master

Unofficial virtual game master for HeroQuest-compatible board games. See [DESIGN.md](DESIGN.md), the index of the design docs in `docs/`: rules and features, and [docs/ui.md](docs/ui.md) for the look.

## Requirements
- Node.js 22+

## Scripts
| Command | Description |
|---|---|
| `npm run dev` | Start the dev server (also reachable from other devices on the local network) |
| `npm run build` | Type-check and build for production |
| `npm run typecheck` | Type-check only |
| `npm run lint` | Lint with oxlint |
| `npm test` | Run the tests once |
| `npm run test:watch` | Run the tests in watch mode |
| `npm run preview` | Serve the production build |
| `npm run quest:compile -- <draft>` | Compile a quest draft (written by an AI model) into a quest file in `generated-quests/`, which the app loads by itself; `--board` prints the rooms, the type ids and the voice of the texts |

Games are saved automatically in the browser (IndexedDB) on the device where they are played.
