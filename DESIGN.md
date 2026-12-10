# Dungeon Master — Design Document

> Unofficial companion app, compatible with HeroQuest.

## Context
The official HeroQuest companion app is being retired in December 2026. This project is a replacement web app that acts as a **virtual game master**: all players are heroes, and the app manages the hidden map, monsters, traps, treasure and searches, while the game is still played on the **physical board with physical miniatures**.

## Core decisions
| Topic | Decision |
|---|---|
| App role | Full virtual game master (no human master) |
| Device | A single tablet/PC shared in the middle of the table |
| Map | Board grid (26×19) with fixed rooms and corridors |
| Physical vs digital | Real board and miniatures; the app tells players what to place |
| Generation | Procedural generator (offline, free), no LLM |
| Monsters | The app decides their moves and gives instructions; players move the miniatures and enter results |
| Imported images | Not needed |

## Name and content
- Do not use "HeroQuest" in the app name and do not use official artwork (registered trademark). Use the app's own name, with a "compatible with…" notice.
- The app ships neither the official quest texts nor the cards: quests are created in the editor (possibly by copying them from one's own quest book, for personal use). Monster and treasure stats live in an **editable rules pack**.

## Key principle: the app must know where the heroes are
The board is physical, but to compute what heroes can see the app must know their position **and their full path**: there may be hidden traps along the way, and every square crossed may reveal new rooms or corridors. Start and end squares are not enough. Interaction: **the hero traces the squares they cross on the digital map, one by one**, while moving the miniature (see module 3, "Step-by-step movement").

## Functional modules

### 1. Quest editor
- 26×19 grid with the fixed board layout (predefined rooms and corridors, as on the physical board).
- Tools: doors (normal/secret), blocked squares/rubble, furniture (table, throne, chest, cupboard…), monsters, traps (pit, spear, falling block), specific treasure/items in a piece of furniture, stairs (entrance/exit).
- The quest's **wandering monster** type.
- Texts: narrative introduction, objective, per-room notes (read when the room is revealed), victory condition.
- Save, duplicate, validate (e.g. "the exit stairs are missing").

### 2. Procedural generator
- Parameters: number of heroes, difficulty, length, theme (undead, orcs, mixed), objective (kill the boss / retrieve the item / escape).
- Picks a path of connected rooms, places doors, distributes monsters within a difficulty "budget", traps in corridors, treasure.
- The result opens in the editor for manual tweaks.

### 3. Game engine (session)
- **Setup**: choose quest and heroes; the app shows what to place at the start (stairs, heroes).
- **Reveal**: when a hero enters a room → the whole room is revealed; in corridors → straight line of sight up to walls/closed doors. The app highlights **what to place** on the board (doors, monsters, furniture).
- **Turn order**: heroes play one at a time in a fixed order (left to right from whoever holds the app, chosen at the start), then all the monsters.
- **Dice**: always physical only. In combat the app does not ask for skulls and shields: players enter the resulting **damage** directly.
- **Hero turn**: movement + one action (attack, search, spell, disarm) in any order; the app tracks what has already been done. Actions are driven by buttons:
  - **Step-by-step movement**:
    - The hero enters the movement dice result → the app knows the available steps.
    - The path is traced **square by square** (successive taps or dragging a finger); only adjacent, reachable squares are accepted (no walls, closed doors or monsters; no diagonals), and the app shows the remaining steps.
    - **Other heroes**: a hero may move through another hero's square but may not stop there; "end movement" is disabled while standing on a teammate.
    - **Monsters**: can never be crossed. Since monsters always appear during a reveal (see below), the square the hero stands on at that moment is always a valid place to stop, even if adjacent to the monster.
    - **Each step is evaluated immediately**, not at the end of the movement:
      - hidden trap on the square → it springs, movement stops there, the app shows the effect (damage, pit, falling block…) and what to place;
      - new areas in sight → revealed at that moment (whole room or corridor section), with instructions on what to place (monsters included); the hero may stop there or continue with the remaining steps, but the squares of the newly revealed monsters are blocked from then on;
      - known trap on the square → the app asks whether to jump over it or avoid it, according to the rules.
    - "Undo last step" (only while that step has not revealed or triggered anything) and "end movement" buttons.
    - The path is stored in the game log (to undo mistakes and to resume the session).
  - **Search (common rules)**: only allowed when no monster is in sight (otherwise the button is disabled with an explanation). The area is computed by the app: the hero's room or the corridor section they can see.
  - **Search for treasure** (once per hero per room):
    - if the quest defines specific treasure in the room, the first hero who searches finds it;
    - otherwise the app says "draw a treasure card" (**physical deck**) and asks what was drawn: gold (amount → hero sheet), potion/item (→ equipment), hazard, wandering monster;
    - wandering monster → the app shows the square adjacent to the hero where the quest's wandering monster must be placed; it attacks immediately and then acts in the monsters' turn like any other monster (so it can attack again in the same round, as in the original rules);
    - trapped furniture (e.g. a chest) → springs during the treasure search, unless it was found and disarmed beforehand.
  - **Search for traps and secret doors** (once per hero per area): reveals all of them in the area, with instructions on what to place.
  - **Disarm trap**: the Dwarf always succeeds; other heroes only with a tool kit, failing on a skull on the die (result entered); on failure the trap springs.
  - Search details: treasure can only be searched for in rooms; a corridor search covers the corridor squares the hero can see (moving to another square allows a new search). As at the table, where the game master just points at it, a trap found by searching flashes on the map until the next action and then disappears: players must remember it. A hero who steps on a known, armed trap springs it. Disarmed traps stay visible. Once sprung, a trap leaves what it leaves at the table, set per trap type in the rules pack: a pit stays, a falling block becomes rubble (the hero under it can step out, nobody can enter), a spear trap is removed. A trapped piece of furniture springs on the searching hero, who finds nothing that time. A wandering monster with no free square next to the hero appears on the nearest free square and does not attack.
  - Open door.
  - **Spell** (Wizard and Elf): spell groups are chosen in the app at the start of the quest; each spell can be cast once per quest and is then shown as "used". Effects (healing, damage…) are entered manually.
  - **Attack** → the hero picks the target monster, rolls the physical dice (hero attack and monster defense) and enters the damage dealt; the app updates the monster's body points and, at 0, reminds players to remove the miniature.
- **Monster turn**: only already revealed monsters act (those in undiscovered areas stay put). For each one the app chooses:
  - **target**: the nearest hero; on ties, a random one;
  - **movement**: if it can reach the target it moves adjacent and attacks; otherwise it moves as close as possible to the nearest hero, without passing through monsters or heroes.
  - if other figures block every path to the heroes, it still moves to the reachable square closest to the nearest hero (distance measured as if figures were not there).

  The app instructs "Move Orc 2 to the highlighted square, attack the Elf with 3 dice" (only the **destination square** is shown, not the path; traps do not affect monsters); players roll the dice (monster attack and hero defense) and enter the damage taken by the hero.
- **Hero at 0 body points**: if they have a healing potion the app offers to drink it; otherwise the hero dies, the app reminds players to remove the miniature, and gold and items stay on that square for other heroes to pick up.
- **End of quest**: victory when the objective is achieved and all surviving heroes are back on the stairs; defeat if all heroes die.
- **State**: body/mind points of heroes and monsters, killed monsters (to remove from the board), searched rooms, discovered traps.
- **Mind points**: kept on the hero sheet; used only by effects that involve them (some traps and spells), entered manually.
- **Undo last action**: to fix input mistakes (e.g. wrong damage), even after the turn has passed, thanks to the game log.
- Automatic saving of the game (it can be interrupted and resumed).
  - Saved on the device after every action (setup with quest, heroes, rules and seed, plus the action log); the latest game is resumed when the app opens. For now there is one saved game: "Restart quest" replaces it, after a confirmation.

### 4. Heroes and campaign
- Classes: the four basic ones (Barbarian, Dwarf, Elf, Wizard), with stats in the rules pack; more classes (expansions) can be added.
- Hero sheet: class, body/mind points, attack/defense, gold, equipment, spells.
- **Persistent heroes**: gold, equipment and spells carry over from one quest to the next.
- **Dead hero**: can be resurrected for free at the start of the next quest. They come back with their sheet (stats and spells), but without the gold and items left on the square where they died: those belong to whoever picked them up.
- **Campaign**: an ordered sequence of quests played by the same party; the app remembers the progress.
- **Shop** between quests: buy equipment from the rules pack list with the hero's gold.

### 5. Rules pack (editable data)
- Monsters (movement, attack, defense, body, mind), treasure card types (to record what was drawn), traps, spells, equipment with prices, hero classes. This keeps protected content out of the app and supports expansions and house rules.

## Roadmap
1. **MVP "play one quest"**: basic rules pack, manual editor, engine with room/corridor reveal, searches, traps, hero spells, monster turn (nearest hero), undo, game saving.
2. **Gameplay quality**: **spellcasting monsters** (spell list per monster in the rules pack; the app decides when to use them), special items.
3. **Procedural generator**.
4. **Campaign**: persistent heroes, resurrection, shop between quests.
5. **Extras** (future, not in the first version): export/import of quests and heroes as files (also to move data between devices), text read aloud, music and sound effects, offline use installed on the tablet (PWA).

## Technical choices
- **Frontend only**, no backend: the app runs entirely in the tablet's browser.
- **TypeScript + React**, built with **Vite**.
- App state with **Zustand**; the game engine is a pure reducer (state + action → new state).
- Styles with **CSS Modules**; engine tests with **Vitest**; IndexedDB through **Dexie**.
- **Language**: code, comments, commits and app texts in English.
- **SVG map** (26×19 squares, each one tappable, scalable on tablets).
- **Game engine separate from the UI**: rules, line of sight, movement and monster AI as pure, testable functions (automated scenario tests: "the hero steps on the trap in C5 and stops there").
- **Data stored on the device only** in IndexedDB; JSON format for quests, heroes and games (ready for future export/import).
- The game is an **action log**: state is recomputed from the actions, so undo and resuming a game come naturally.
- Random choices (e.g. ties between monster targets) use a seeded generator: the seed is stored with the game, so replaying the log always gives the same result.
- Default rules pack prefilled with the base-game stats of heroes and monsters (editable later).
- Used **locally** on the computer at first; published on static hosting later.
- Board layout rebuilt as data, to be checked against the physical board.
- **First step**: project setup, board layout, map with fog of war, hero movement square by square with reveal.

## Design checks
- Copy 1–2 quests from one's own quest book (on paper) and check that every element can be represented in the editor.
- Walk through a full hero turn + monster turn following module 3, to find missing steps.
- List the house rules / expansions the rules pack must support.
