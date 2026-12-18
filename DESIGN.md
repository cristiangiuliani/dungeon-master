# Dungeon Master — Design Document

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
| Generation | Quest drafts written by an AI model outside the app, then a procedural generator (offline, free); the app turns a draft into squares (decided with the user) |
| Monsters | The app decides their moves and gives instructions; players move the miniatures and enter results |
| Imported images | Not needed |

## Name and content
- Do not use "HeroQuest" in the app name and do not use official artwork (registered trademark). Use the app's own name, with a "compatible with…" notice.
- The app ships neither the official quest texts nor the cards: quests are created in the editor (possibly by copying them from one's own quest book, for personal use). Monster and treasure stats live in an **editable rules pack**.

## Key principle: the app must know where the heroes are
The board is physical, but to compute what heroes can see the app must know their position **and their full path**: there may be hidden traps along the way, and every square crossed may reveal new rooms or corridors. Start and end squares are not enough. Interaction: **the hero traces the squares they cross on the digital map, one by one**, while moving the miniature (see module 3, "Step-by-step movement").

## Functional modules

### 1. Quest editor
- Reached from the quest list (see Quest list and editor screens): the quests made on the device can be edited; the built-in and generated ones cannot be changed, only duplicated, and the copy edited (decided with the user).
- 26×19 grid with the fixed board layout (predefined rooms and corridors, as on the physical board); the whole quest is shown, nothing hidden.
- Touch first: pick a piece, then tap the board. The pieces are buttons grouped by category, one category shown at a time through tabs (Doors, Furniture, Monsters, Traps, Map: rubble, entrance and exit stairs or doors, room name and treasure; decided with the user; the notes have a tab of their own, see Quest list and editor screens); opening a tab picks its first piece, so a tap never places a piece of another category. Pieces use the colours of the quest-map symbols (monsters green, traps salmon, the falling block dark red), on the editor and the game board alike (decided with the user), each drawn with its real footprint in squares at the same scale, so their sizes compare at a glance; a "Turned" switch turns all the furniture by a quarter (decided with the user).
  - Door / secret door: tap a wall close to the edge between two squares; tapping it again removes the door, the other tool switches it between normal and secret.
  - Monster (type picked from the rules pack), rubble: tap a free square. A trap may lie under a monster, never under the stairs, furniture or rubble.
  - Furniture (type, turned or not): tap its top-left square; it must stand inside one room. The First Light pieces: table, treasure chest, bookcase, cupboard, throne, alchemist's bench, sorcerer's table, tomb, rack, fireplace, weapons rack. Footprints from the original game, **to be checked against the First Light pieces**: 3×2 table, alchemist's bench, sorcerer's table, tomb, rack; 3×1 bookcase, cupboard, fireplace, weapons rack; 1×1 chest, throne.
  - The First Light blocked-square tiles are placed as rubble: they work the same (decided with the user). The rat tiles and the Mark of Zargon / Eye of Mentor tile are left out for now.
  - Trap (type): tap a floor square, or a piece of furniture to trap it (sprung by a treasure search there).
  - Stairs: tap the top-left square of the 2×2 stairs where the heroes start; they cannot cross a wall. A new quest has them in the central room.
  - Treasure: tap a room to list, add (description, optional gold) or remove its quest treasure.
  - Erase (a tab of its own, next to the categories): removes the top thing on a square (monster, then trap, then furniture, then rubble).
- Title and the quest's **wandering monster** type. Undo of the last edits while the editor is open.
- Every change is saved at once; the "Check" tab lists the problems (overlaps, furniture across walls, untitled quest…). A quest with problems is a draft: only quests ready to play appear in the new game screen.
- Texts (First Light quest book structure; decided with the user):
  - **Short description** (optional, up to 200 characters in the editor): one or two sentences shown when choosing a quest (see New game screen).
  - **Introduction**, read aloud at the start: the app shows it before the first turn and keeps it at hand.
  - **General notes**: what holds for the whole quest (a gift at the start, a special rule of the quest); shown at the start, always at hand. Their effects are applied by the players.
  - **Lettered notes** (A, B, C… in the order they are made): as on the quest maps, a letter written on one or more squares, even far apart (the same letter may stand in two rooms). Each note says when the app shows it (decided with the user):
    - when one of its squares is seen (the default: a letter in a room shows when the room is revealed);
    - when a hero steps on one of its squares;
    - when a door next to one of its squares is opened;
    - only by hand, for moments the app cannot see ("when the last hero has passed").
    In play, any note not read yet can also be opened by hand from the "Quest" popup. Notes saved before this change (tied to a room, a door or squares) are read as a letter in the room's top-right square shown when seen, a letter by the door shown when it opens, and letters on squares shown when stepped on.
    Each note is shown once, to be read aloud, then stays in the list of notes read. What a note changes on the board (doors opened, blocked squares, monsters placed) is done by the players by hand; automatic effects may come later.
  - **Objective**: a text plus how it is achieved: finding a given room treasure, killing a given monster (the app sees both by itself), or "other" (the players tell the app). A quest needs an objective to be ready to play.
  - **Reward gold** (optional): split equally among the surviving heroes on victory, rounded down; a dead hero is out of the quest and gets no share (decided with the user).
  - **Room names** (optional, decided with the user): a name written on a room (e.g. "Library"), shown on the map when the room is revealed. Set with the room tool, together with the room's treasure.
- **Entrance and exit**: the stairs where the heroes start are the entrance; an exit (2×2 stairs) can be placed elsewhere. Without an exit, it is the entrance (decided with the user).
- **Entrance and exit doors** (First Light: arrows marked Enter and Exit on the quest map; heroes starting at a door line up outside it and ask for it to be opened; decided with the user): instead of stairs, the entrance or the exit can be a door on the edge of the board, placed on a square of the edge (not a corner). With an entrance door:
  - the heroes start outside the board; the door is open from the start, so what can be seen from the square inside it is revealed;
  - on their turn, a hero outside can only come in or pass: the first movement step brings them onto the square inside the door (it costs one step). While a monster stands on that square the hero cannot come in; past a teammate standing there they need at least 2 movement points, as they cannot stop on the teammate's square;
  - heroes outside take their turns but are not on the board (monsters ignore them); the quest does not end while someone still waits outside;
  - a hero on the square inside the entrance door can retreat, as from the entrance stairs; with an exit door, a hero on the square inside it leaves through the exit.
- **Unique titles** (decided with the user): a quest created, duplicated or imported whose title is already used (by a quest of the device or a built-in one, case ignored) gets " (copy)", then " (copy 2)", " (copy 3)"… A copy of a copy counts from the original title. Renaming in the editor is free.
- **Export and import of quests as files**, to keep a copy or move quests between devices: each quest of the device has an "Export" button that saves it as a `.quest.json` file (JSON with a format name and version). "Import" in the quest list reads one or more such files: each becomes a new quest with an id of its own, never replacing one already there, and opens as a draft if it does not pass validation. Files are checked field by field and unknown fields are dropped; a file that is not a quest, is damaged or comes from a newer version of the app is refused with the reason. Validation also guards against hand-edited or crafted files: every square on the board, only monster, trap and furniture types the app knows, no two items of a kind with the same id, a large monster on exactly two squares, furniture the size of its piece, turned or not (decided with the user); such a quest stays a draft and cannot be played. If a screen still fails while drawing, the app shows a message with a way back to the start instead of a blank page; saved data is untouched.

### 2. Quest generation: drafts, AI and procedural
- **Quest drafts** (decided with the user): AI models write good stories but place things badly on a grid, so they never write squares. A draft (`.questdraft.json`, format `dungeon-master-quest-draft`) says what the quest holds by area: title, short description, introduction, general notes, start area (a room letter or "corridor") and optional separate exit, wandering monster, reward, objective (treasure, monster or other), and for each room its name, a note read when it is revealed, monsters (type, count, the boss of a monster objective), furniture (type, optional trap inside), floor traps and a treasure (the treasure of a treasure objective is marked; a single treasure counts as marked). Doors join two areas (room–room or room–corridor), possibly secret. Monsters and traps in the corridor are placed next to a named room. Chat answers wrapped in text or a code block are read too.
- **The app compiles a draft into a quest**, with a seed so the result is repeatable: stairs on 2×2 free squares of their area, each door on a free wall square pair between its two areas, furniture against a wall when possible, never next to a door and never cutting the room's free squares in two (rotated if needed), then monsters (a large monster on two squares in a line) and floor traps on free squares, a room note as a letter on the room's top-right free square. Every room of the draft and the exit must be reachable from the start through the doors. No rubble. Errors say what to change (e.g. which areas a room touches, which types exist), so the draft can be fixed and tried again; the result must pass the editor's validation.
- **Shuffle** (decided with the user): a quest made from a draft keeps its draft. In the quest list such a quest has a "Shuffle" button that makes a **new** quest (title with " (copy)"…, as for duplicates) from the same draft with a new random seed, so a quest already played can be played again without knowing where things are. It moves **the rooms too**: each room of the draft (with its name, note and contents) goes to another room of the board, chosen at random so that rooms joined by a door still touch and each room is large enough for what it holds; then everything gets new squares. Same contents, texts and connections between rooms; the path may get longer or shorter. When no other rooms fit the draft, the rooms stay and only the squares change. The layout is always different from the shuffled quest's. It starts from the draft, so changes made in the editor are not carried over; the editor is not opened, so the players do not see the map.
- **Generated quests folder** (decided with the user): the app loads by itself every `.quest.json` in `generated-quests/` when it starts (the dev server reloads on change), with no import. They are in the quest list under "Generated", read-only like the built-in quests, with "Shuffle" and "Duplicate" (the copy goes among the device's quests), and can be picked in "New game". A file that does not read or does not pass validation is left out, and the quest list says why. The folder is committed for now; at the end of development only the good quests stay, as examples.
- **Voice of the texts** (decided with the user): generated quests are told by an old narrator, solemn and dreamlike, like a legend of distant times read aloud; the objective and the notes that matter for play stay plain. Always original words and names. The description of the voice lives in one place (`STORY_VOICE` in `engine/draftPrompt.ts`) and serves both ways below.
- **Ways to get a draft** (decided with the user, in this order):
  1. the `generate-quest` Claude Code skill: asks theme, objective, length, difficulty and language, then hands only the answers to the `quest-writer` agent, which starts from an empty context (decided with the user), writes the draft in `generated-quests/`, compiles it with `npm run quest:compile` and fixes it until it compiles, leaving a `.quest.json` next to it;
  2. **Create with AI** in the quest list, for players who do not use Claude Code, with any chat model from the tablet: "Copy AI prompt" copies a prompt (also shown on request, when the device cannot copy) that asks the chat to put the same questions as the skill first, then to answer with a draft only, and carries the rules of a good draft, the voice of the texts, the format with an example, and the board's rooms (size, areas they touch) and type ids. The player pastes the chat's answer in a box and taps "Create quest": the draft is compiled with a random seed and saved as a new quest of the device (title made unique), without opening the editor, so the map stays hidden. When it does not compile, the errors are listed and "Copy errors for the AI" copies them with a request to send the whole corrected draft. "Import quest files" also accepts draft files and compiles them the same way;
  3. further on, local models, only as a study on a separate branch. A remote API is not planned.
- **Procedural generator** (after the AI drafts, reusing the same compiler):
  - Parameters: number of heroes, difficulty, length, theme (undead, orcs, mixed), objective (kill the boss / retrieve the item / escape).
  - Picks a path of connected rooms and writes a draft: doors, monsters within a difficulty "budget", traps in corridors, treasure.
  - The result opens in the editor for manual tweaks.

### 3. Game engine (session)
- **Setup**: choose quest and heroes; the app shows what to place at the start (stairs, heroes).
  - The app opens on the home screen, with the saved games (quest, heroes, round or how it ended, last played): see Home, quest list and editor screens.
  - **Export and import of saved games**: "Export" saves a game as a `.game.json` file (its whole setup, the board as its text layout, and the action log). "Import" in the home screen reads one or more such files: every field is checked, the board must be the app's, the quest must pass validation against the game's own rules pack and the party must be one the app could have started, then the whole log is replayed; a game that cannot be replayed by this version of the app is refused. Each imported game is added as a new one, never replacing a game on the device, and shows as last played.
  - New game: pick a quest (the quests ready to play made in the editor, then the generated ones, then the built-in ones), then 1 to 4 heroes (at most one per stairs square) from the **hero roster** saved on the device: each hero has a name and a class, is created once and reused in later games. The roster starts with one hero per base class (Barbarian, Dwarf, Elf, Wizard), also added to rosters saved before they existed; they can be deleted like any other. Deleting a roster hero never changes games already started.
  - **Export and import of heroes**: "Export heroes" saves the whole roster (names, classes and portraits) as a `.heroes.json` file; "Import heroes" adds the heroes of one or more such files to the roster, a name already there getting " (copy)", " (copy 2)"… as for quests. A file with a class the app does not know is refused.
  - By default each hero has a different class, as in the base game (one miniature per class). A "house rule" option allows two heroes of the same class.
  - The chosen heroes are put in turn order (left to right around the table) with up/down arrows.
- **Reveal**: when a door is opened → the whole room behind it is revealed (also when a hero enters a room another way, with Pass Through Rock); in corridors → straight line of sight up to walls/closed doors. The app highlights **what to place** on the board (doors, monsters, furniture).
- **Turn order**: heroes play one at a time in a fixed order (left to right from whoever holds the app, chosen at the start), then all the monsters.
- **Dice**: always physical only. In combat the app does not ask for skulls and shields: players enter the resulting **damage** directly.
- **Hero turn**: movement + one action (attack, search, spell, disarm) in any order; the app tracks what has already been done. Actions are driven by buttons:
  - **Step-by-step movement**:
    - The hero enters the movement dice result → the app knows the available steps.
    - **Unthreatened movement** (First Light quest book): with no monster on the board, that is no living monster revealed (decided with the user), the app also offers to move 8 squares without rolling (each of the two dice counted as a 4).
    - The path is traced **square by square** (successive taps or dragging a finger); only adjacent, reachable squares are accepted (no walls, closed doors or monsters, unless a spell allows it; no diagonals), and the app shows the remaining steps.
    - **Furniture** blocks movement, for heroes and monsters, but not sight or line of fire (decided with the user; in the rulebook blocking is an option).
    - **Other heroes**: a hero may move through another hero's square but may not stop there; "end movement" is disabled while standing on a teammate. The one exception is a sprung pit, where any number of heroes may share the square (the rulebook gives no limit; decided with the user). On the stairs each hero keeps a square of their own (the rulebook allows sharing there too; decided with the user).
    - **Stairs** (decided with the user): steps between squares of the same stairs (entrance or exit) cost no movement point; points count from where the hero leaves the stairs, so every hero has the same reach wherever they start on them.
    - **Monsters**: can never be crossed, except with Veil of Mist (see Spells). Since monsters always appear during a reveal (see below), the square the hero stands on at that moment is always a valid place to stop, even if adjacent to the monster.
    - **Each step is evaluated immediately**, not at the end of the movement:
      - hidden or known trap on the square → it springs (see **Traps** below);
      - new areas in sight → revealed at that moment (whole room or corridor section), with instructions on what to place (monsters included); the hero may stop there or continue with the remaining steps, but the squares of the newly revealed monsters are blocked from then on;
      - **jumping**: with at least two movement points left, a hero next to a known trap or a sprung pit can jump it, landing on the free square beyond (not on a teammate when the jump uses the last two points, unless the landing square is a sprung pit). One combat die is rolled: anything but a skull and the jump costs two movement points; on a skull the hero lands on the trap, which springs (or falls into the pit). A fallen block cannot be jumped.
    - "Undo" (only while the last step has not revealed or triggered anything) and "End movement" buttons. With no movement points and no legal step left, the movement ends by itself.
    - The path is stored in the game log (to undo mistakes and to resume the session).
  - **Search (common rules)**: the area is computed by the app: the hero's room or the corridor section they can see. Searching for traps or for secret doors needs no monster in sight; searching for treasure needs no monster in the room (buttons are disabled with an explanation).
  - **Search for treasure** (once per hero per room):
    - if the quest defines specific treasure in the room, the first hero who searches finds it;
    - otherwise the app says "draw a treasure card" (**physical deck**) and asks what was drawn: gold (amount → hero sheet), potion/item (→ equipment; the potions of the rules pack have a button each, other items are typed in), hazard, wandering monster;
    - wandering monster → the app shows the square adjacent to the hero where the quest's wandering monster must be placed; as in First Light it **does not attack when it appears** (decided with the user, the rulebook text being ambiguous): it acts in the monsters' turn like any other monster;
    - trapped furniture (e.g. a chest) → springs on the hero searching for treasure, who finds nothing that time, unless it was found and disarmed beforehand: a trap found but not disarmed still springs (decided with the user, the rulebook being ambiguous);
    - **healing hearth** (First Light quest book): in a room with a fireplace, a hero who would draw a card may heal 1 body point instead. Offered only to a wounded hero, and only when a card would be drawn: not when a quest treasure or a trapped piece of furniture is there (decided with the user);
    - **sly storage** (First Light quest book): the first hero to draw a card in a room with a cupboard draws two, entered and resolved in order. A hero who heals by the hearth draws nothing, so the two cards go to the next hero who draws (decided with the user).
  - **Search for traps** and **search for secret doors** (First Light; decided with the user): two separate actions, each once per hero per area. Each reveals all the traps, or all the secret doors, in the area, with instructions on what to place. A trap already known and not disarmed is shown again.
    - A secret door found is placed **closed**; heroes open it like any other door, and it stays open.
    - As at the table, where the game master just points at it, a trap found by searching flashes on the map until the next action and then disappears: players must remember it.
  - **Disarm trap** (an action, on a known trap next to the hero): one combat die is rolled. The Dwarf needs no tool kit and fails only on a black shield; other heroes need a tool kit and fail on a skull. To disarm a floor trap the hero moves onto its square, whatever the outcome. On failure the trap springs.
  - **Searching from a pit**: for treasure and secret doors a pit is a room of its own (First Light), and nothing is ever hidden in it, so a hero in a pit cannot make those two searches and must climb out first (decided with the user). Searching for traps works as usual.
  - Search details: treasure can only be searched for in rooms; a corridor search covers the corridor squares the hero can see (moving to another square allows a new search). A wandering monster with no free square next to the hero appears on the nearest free square.
- **Traps**:
  - A trap springs when a hero steps on it (hidden or known), searches a room for treasure with a trapped piece of furniture, or fails to disarm it. Monsters never spring traps. Entering a room never springs a trap (decided with the user): a trap in a room is either on a square or on a piece of furniture, sprung by a treasure search.
  - Play stops until the players enter the body points the hero lost: the app shows a reminder of the trap's effect from the rules pack (pit: 1 body point; spear: 1 combat die, 1 body point on a skull; falling block: 3 combat dice, 1 body point per skull), and the dice stay physical. **A sprung trap ends the hero's turn**; a hero brought to 0 falls.
  - What a sprung trap leaves is set per trap type in the rules pack: a **pit** stays (a hero who steps into it falls in again; a figure in a pit attacks and defends with one combat die fewer, at least one); a **falling block** becomes rubble, the hero under it first jumps out ahead or back (along the way they came onto the trap: a step, a failed jump or a failed disarm; never sideways) to a free square chosen by the players, even when brought to 0 body points, as they may still be saved (decided with the user). A square with a trap that would spring (hidden or known, or a sprung pit) is not offered (decided with the user); after Pass Through Rock the square back, across the wall, is not offered either, as the spell is spent (decided with the user). With neither square available they stay on the rubble; nobody can enter or jump it afterwards; a **spear trap** is removed.
  - A disarmed trap is gone: it is taken off the map and its square is a normal one again (First Light).
  - **Open door**: not an action. The active hero opens a closed door they stand next to at any moment of their turn, in the middle of a movement or after moving and acting too (First Light: free, during movement; extended to the whole turn, decided with the user). Heroes never close doors in the app.
  - **Line of fire** (spells, bows, crossbows, thrown weapons; First Light): walls, closed doors and rubble block it, and so do **other figures, heroes and monsters**. Through an open door it only goes **straight**: caster and target must both be in the row or column the door opens along (decided with the user: the door frame is narrow). Applied to spells and ranged weapons. Revealing rooms and corridors is not affected: figures never block it.
  - **Spell** (Elf and Wizard, First Light): casting is the hero's action, before or after moving; each spell can be cast once per quest and is then shown as used on the hero sheet.
    - Spell elements are chosen on the new game screen: the Elf takes one element, the Wizard the other three (in the rules pack: `spellGroups` per class). The players choose; the app suggests Earth for the Elf, as the rulebook does for a first quest. No element goes to two heroes; a Wizard without an Elf picks three of the four.
    - Targets: the caster, another hero or a monster in **line of fire** (see above); the Genie can also target a closed door.
    - What the app does, per spell kind in the rules pack: healing gives body points back (up to the maximum); a damage spell, or the Genie on a monster, asks for the damage after the physical roll (the monster's defense roll, where the spell allows one, is made by the players); the Genie on a door opens it and reveals what is behind; Tempest makes a monster miss its next turn; Sleep makes it miss its turns until a wake roll entered in the monsters' turn succeeds (one die per mind point, a 6 wakes it; a monster that wakes acts at once); Pass Through Rock and Veil of Mist change the target hero's movement (below); every other spell (Courage, Rock Skin, Swift Wind) is only a reminder of its effect, applied by the players.
    - Spell list (names, elements, effects) in the default rules pack, from the original game: **to be checked against the First Light cards** (sources disagree on the elements of Courage, Genie and Veil of Mist). Sleep's wake roll is also unverified.
    - **Monsters without mind points** (First Light quest book): a spell marked in the rules pack as working on mind points (by default Sleep) cannot target a monster with 0 mind points (skeleton, zombie, mummy) (decided with the user).
    - **Pass Through Rock and Veil of Mist** (decided with the user): the effect lasts for the target hero's **next movement** only, used or not: cast on oneself before moving, it is this turn's movement; otherwise the next one.
      - Pass Through Rock: the hero moves through walls and closed doors, secret doors not yet found included, and through rubble (rock), but cannot stop on rubble. Furniture (wood) still blocks. Entering a room through a wall reveals it at once, monsters included, as through a door. The official rules are unclear here (one reading lets heroes enter rooms only through doors); the user chose this one.
      - A hero who ends a movement in a room with no known door (secret doors not found yet count as wall) keeps Pass Through Rock for the next movement too, until they get out, so they are never shut in.
      - Stepping through a wall onto furniture, or a monster, not seen yet: the step does not happen, the app shows only that piece of furniture (or that monster) and the hero keeps every movement point, to go round it through a free square or try another wall. The board never marks such a square as blocked beforehand.
      - Veil of Mist: the hero moves through monsters' squares but cannot stop on them, as with teammates. Traps on the squares crossed spring as usual, except a trap under a monster: the monster knows it and keeps it blocked while standing on it, so it does not spring (it is armed again once the monster moves).
      - The last step of a movement cannot end where the hero may not stop (a step that reveals something cannot be undone).
  - **Attack** → the hero picks the target monster and, with more than one usable weapon, the weapon; the app shows the dice to roll; the players roll the physical dice (hero attack and monster defense) and enter the damage dealt; the app updates the monster's body points and, at 0, reminds players to remove the miniature.
  - **Weapons** (First Light: a weapon's attack dice replace the class's):
    - The rules pack lists the weapons by name, attack dice and ranged use; an item whose name matches one (case ignored) is that weapon. Each class starts every quest with its weapon (First Light): Barbarian broadsword, Dwarf handaxe, Elf shortsword, Wizard dagger. A hero without a usable weapon attacks adjacent monsters with the class dice.
    - **Weapons a class may not use** (`notFor`, hero class ids, per weapon in the rules pack): the hero can carry them and hand them over, but not attack with them (decided with the user). By default the Wizard may not use the battleaxe and the shortsword, as their First Light cards say; the other weapons are **to be checked against the cards**.
    - Any weapon but the crossbow attacks an adjacent monster (no wall in between).
    - **Ranged attacks**: the handaxe and the dagger can be **thrown**, and the crossbow **shoots**, at a monster in line of fire, at any distance (decided with the user). The crossbow cannot shoot an adjacent monster and is kept. A thrown weapon lands on the monster's square, hit or miss, and stays there, marked on the map, until a hero picks it up like a fallen hero's things (decided with the user; the original rules say it is lost).
    - **Diagonal attacks** (First Light): long weapons also attack a monster diagonally next to the hero. Only if no wall touches the corner the two squares share, on either side, doors included (decided with the user); figures on the two squares beside the corner do not block it. A diagonal square is not adjacent: thrown weapons and the crossbow also hit a monster there, in line of fire (decided with the user). Monsters never attack diagonally, so they cannot strike back.
    - Dice and use of the default weapons come from the original game and are **to be checked against the cards**: broadsword 3, shortsword 2, handaxe 2 (thrown), dagger 1 (thrown), crossbow 3 (shoots), longsword 3 (diagonal), battleaxe 4, staff 1 (diagonal), spear 2 (diagonal; not in First Light).
    - Games started before weapons existed keep their old rules pack: heroes there attack adjacent monsters only, with the class dice.
- **Monster turn**: only already revealed monsters act (those in undiscovered areas stay put). For each one the app chooses:
  - **target**: the nearest hero; on ties, a random one;
  - **movement**: if it can reach the target it moves adjacent and attacks; otherwise it moves as close as possible to the nearest hero. It passes through other monsters but never ends on one (decided with the user; the rulebook only forbids passing heroes and sharing a square), and never passes through heroes.
  - if it can reach no free square next to a hero (other heroes block the way, or monsters have taken those squares), it still moves to the reachable square closest to the nearest hero (distance measured as if figures were not there).

  The app instructs "Move Orc 2 to the highlighted square, attack the Elf with 3 dice" (only the **destination square** is shown, not the path; traps do not affect monsters); players roll the dice (monster attack and hero defense) and enter the damage taken by the hero.
- **Potions** (First Light):
  - The rules pack lists the potions by name and effect; an item whose name matches one (case ignored) is that potion. Default list, paraphrased from the treasure deck and **to be checked against the cards**: Potion of Healing (roll 1 die, that many body points back), Potion of Strength (2 extra combat dice in the next attack), Potion of Defense (2 extra combat dice in the next defense), Heroic Brew (two attacks this turn).
  - **Heroic Brew** (decided with the user): the hero's action this turn is two attacks, on one monster or two, with any weapon. It is drunk in the hero's own turn, before the action. The two attacks are one action: nothing else can be done as an action, and moving after the first gives up the second.
  - **Drinking is not an action**: every living hero has a "Drink" button for each potion on their sheet, always available, in the monsters' turn too (except Heroic Brew, above). For a healing potion the players roll and enter the body points healed (up to the starting total); the other potions, except Heroic Brew, are reminders applied by the players.
  - **Handing over** (First Light): in their own turn, not as an action, a hero can give any item (a potion, a weapon, anything carried; not gold) to an adjacent hero (no wall in between) if neither of them is next to a monster.
  - Games started before potions existed keep their old rules pack, without potions.
- **Hero at 0 body points** (First Light): the hero dies at once unless they can still save themself; then play stops and only they can act: drink a healing potion, or cast a healing spell of their own on themself. The spell can be cast at any time outside their own turn (wounded by a monster), but in their own turn only before acting (decided with the user, the rulebook being unclear). Other heroes' potions and spells cannot save them. If they are not saved ("the hero dies" button), they die and the app reminds players to remove the miniature.
- **A fallen hero's gold and items** (and thrown weapons, see above) stay on their square, marked on the map, until a hero picks them up: in their own turn, without using the action, from anywhere in the same room or in the corridor squares they can see. They are never lost, even if no hero is there when the hero dies (decided with the user: heroes can come back for them). On the map a thrown weapon is drawn as a small blade and a fallen hero's things as a bag, so they are not mistaken for treasure (quest treasure is never shown on the map); what the hero can pick up is a button in the popup of their action, or is picked up by tapping its square; everything on the floor is listed, with its square, in the Menu (see Game screen).
- **End of quest** (First Light: the quest ends when the heroes achieve the goal and reach the exit, when they go back to the entrance before achieving it, or when all of them die). Decided with the user:
  - Once the objective is achieved (see Quest editor, Objective), a hero standing on the exit (stairs or the square inside the exit door), in their turn and not in the middle of a movement, can **leave the dungeon**: the miniature is removed and the hero's turn ends.
  - A hero standing on the entrance (stairs or the square inside the entrance door) can leave at any time, even before the objective: that is a retreat.
  - **An objective treasure must be brought out** (decided with the user): finding it opens the exit, but the quest is won only if a hero leaves through the exit with it. If its carrier dies, another hero can pick it up; if it is left behind, or its carrier retreats through the entrance of a quest with a separate exit, the quest is unfinished. The app says who carries it or where it lies. Heroes carry it under its description, so no other treasure of the quest may have the same one, nor may it be the name of a weapon, a potion or the tool kit (the quest check says so).
  - The quest ends when no hero is left in the dungeon: **victory** if the objective was achieved and at least one hero left through the exit, carrying the treasure when the objective is one (the reward gold is then split among the surviving heroes); **unfinished** if the heroes left without it; **defeat** if all heroes died.
- **State**: body/mind points of heroes and monsters, killed monsters (to remove from the board), searched rooms, discovered traps.
- **Mind points**: kept on the hero sheet; used only by effects that involve them (some traps and spells), entered manually.
- **Undo last action**: to fix input mistakes (e.g. wrong damage), even after the turn has passed, thanks to the game log. Not when the action gave hidden information (decided with the user): a reveal, a sprung trap, a search for traps or secret doors (finding nothing is information too), a quest treasure found, a note shown.
- **Remove a monster** (decided with the user): at any time, even by a hero still waiting outside the entrance door, the players can take a revealed, living monster off the board (asked twice). It counts as killed, for the objective too, and if it was about to act the next monster plays. It is the way out of situations the rules or the app do not cover (e.g. a monster standing inside the entrance door with heroes still outside): the players decide at the table and the game goes on. Not while a trap's effect or a hero at 0 body points is being settled.
- Automatic saving of the game (it can be interrupted and resumed).
  - Up to database version 8, when a rule change made old saved logs invalid, a database upgrade brought them in line (e.g. a no-damage trap resolution where none was entered, the rest of a turn a trap now ends dropped, a found secret door opened by hand, the damage of a wandering monster's old attack on appearing dropped, a hero who could have healed at 0 body points left to die as before), so games in progress could still be resumed. Since then, old test games are deleted instead (see Technical choices).
  - Saved on the device after every action (setup with quest, heroes, rules and seed, plus the action log); several games can be saved and resumed from the opening list. "Restart quest" starts the same quest again with the same party and replaces the saved game, after a confirmation.

### 4. Heroes and campaign
- Classes: the four basic ones (Barbarian, Dwarf, Elf, Wizard), with stats in the rules pack; more classes (expansions) can be added.
- Hero sheet: class, body/mind points, attack/defense, gold, equipment, spells.
- **Persistent heroes**: gold, equipment and spells carry over from one quest to the next.
- **Dead hero**: can be resurrected for free at the start of the next quest. They come back with their sheet (stats and spells), but without the gold and items left on the square where they died: those belong to whoever picked them up.
- **Campaign**: an ordered sequence of quests played by the same party; the app remembers the progress.
- **Shop** between quests: buy equipment from the rules pack list with the hero's gold.

### 5. Rules pack (editable data)
- Monsters (movement, attack, defense, body, mind), with the First Light names: goblin, orc, abomination, skeleton, zombie, mummy, dread warrior, gargoyle, dread sorcerer, dragon. The stats come from the original game where the monster exists there; the dread sorcerer's and the dragon's are **provisional**, to be checked against the First Light cards (decided with the user). The dragon (decided with the user; a monster type marked `size: 2` in the rules pack):
  - it takes 2 squares in a line (its quest-map symbol is two squares wide); in the editor it is placed from its first square to the right, or downwards with "Turned", on two free squares with no wall between them; the "large monsters" rule of the First Light quest book: a monster on 2 squares can attack any creature on the 10 squares around it, diagonals included, still once per turn;
  - heroes attack it from any square next to one of its squares; a line of fire reaches it if it reaches one of its squares (decided with the user);
  - Draconic Flight (quest book): it may move part of its movement, act, then finish moving, through squares with heroes or monsters, never ending on an occupied one. It moves out of its room like any monster: its head follows the path and its tail takes the square the head just left (decided with the user). The app plans it this way: if a hero is already in reach it stays and attacks; otherwise it flies the fewest steps that bring a hero in reach (over figures, landing on free squares), or as close as it can to the nearest hero. Moving again after its attack is left to the players;
  - it cannot be the wandering monster, which appears on one square next to the hero;
  - stats and abilities to be checked against its card.

### 6. Game screen (UI)
Decided with the user on wireframes.
- **No side panel in play** (the quest editor keeps its own): a top bar, the map on the rest of the screen, and one popup at a time in the centre with what to do now.
- **Top bar**: round, heroes with their body points (tapping one opens the hero sheet: items, potions, spells), Undo, "End movement" with the steps left or "End turn", Quest, Menu. Undo is always in sight, disabled when the last action cannot be undone.
- **Quest** (a popup, to read the quest again at any time): objective with its state, introduction, notes, notes already read; also the objective confirmed by hand and the notes read by hand.
- **Menu** (a popup): things left on the floor, remove a monster, restart, save and exit.
- **Popups**: open by themselves for the movement roll, the choice of the action, the pieces to place, a sprung trap, a hero at 0 body points, each monster's turn and the end of the quest. None while the hero walks. **A tap outside a popup closes it** and does nothing else, so no step is taken by mistake; dragging and zooming the map leave it open. A popup that opened by itself shrinks to a label at the bottom that opens it again ("Show map" does the same). **A double tap on the active hero** reopens the popup of their turn; a single tap, or a double tap when there is no such popup (while walking), opens the hero sheet. To pick a target on the map, the popup gives way to a line at the bottom.
- **Pieces to place** stay listed until the players tap "Done". A game resumed from the saved ones does not list them again: they are on the map.
- **Doors**: the popup opens only when the players tap a closed door next to the active hero, never by itself.
- **Monsters**: tapping a revealed monster opens a popup with its stats, the attack (weapon, dice, damage) and "Cancel attack"; with Veil of Mist also "Move through it". Nothing happens until the damage is entered. In the middle of a movement the attack ends the movement, and the popup says how many steps are lost. A monster that cannot be attacked shows its stats and the reason.
- **Zoom**: 1× (whole board), 2× and 3×; it starts at 2× and then remembers the last one chosen. The map moves by itself to keep the active hero, a room just revealed or the acting monster in sight beside the popup. Coordinates stay at the edges at every zoom.
- **Dragging**: from the active hero it traces the movement, from anywhere else it moves the map.
- **Known traps**: after the flash a trap found is not shown again, except when the active hero can jump it or disarm it now: then it shows on the map, and tapping it opens the choice.
- **Undo** takes back one tap at a time: an attack made in the middle of a movement is undone together with the end of that movement. In a game resumed from the saved ones, what was done before is undone one action at a time.

### 7. New game screen (UI)
Decided with the user on wireframes. Two steps:
1. **Quest**: each quest ready to play shows its title, a short description and its saved games (in progress, won, lost, unfinished; a deleted game no longer counts). "Choose" goes to the heroes; "Continue" resumes a game in progress, or lists them when there are several. Games belong to a quest by its id: a duplicated or shuffled quest starts with none. Filters: all, never played, in progress, finished. Neither a difficulty nor what a quest was copied or shuffled from is shown.
2. **Heroes**: the party in turn order on one side, the other heroes of the roster on the other. Spell elements are suggested and changed from the hero's row: what one hero takes by hand leaves the rest to the others. Deleting, importing and exporting heroes, and the house rule on classes, are under "Manage heroes". The quest can be changed without losing the party.

**Short description**: a new optional text of the quest, written in the editor or by the AI in its draft. A quest without one shows the first two lines of its introduction.

### 8. Home, quest list and editor screens (UI)
Decided with the user on wireframes.
- **Home**: the last game played and not ended stands out at the top with "Continue"; without one, "New game" takes its place. Then "New game" and "Quests", and the other saved games, with "Continue", or "View" for those ended. Export and Delete (confirmed) are under the "⋯" of each game.
- **Quest list**: one list with filters (all, mine, generated, built-in), each quest with its state ("Ready to play", or a draft with the number of problems) and one main action: Edit for those of the device, Shuffle for the generated ones and for those of the device that keep a draft (written by the AI or shuffled), Duplicate for the built-in ones. The others ("Edit (shows the map)" for a quest that keeps a draft, Duplicate, Export, Delete confirmed) are under "⋯". Generated quests do not offer Edit, so the map is not shown to those who want to play them. "Create with AI" is a page of its own, in three steps: copy the prompt, paste the answer, create the quest.
- **Editor**: the board, with a bar below it (back, Undo, title, number of problems, which opens "Check"), and a side panel with four tabs:
  - **Board**, where the editor opens: the pieces and the room names and treasures;
  - **Texts**: title, short description, introduction, general notes, objective, reward, wandering monster;
  - **Notes**: here taps on the board write the letters;
  - **Check**: the problems to fix.
  With "Texts" or "Check" open, a tap on the board only goes back to "Board": it never places a piece that is out of sight.

### 9. Graphics
Decided with the user on mock-ups ("torchlight", with the stone floor of another variant).
- **Style of the whole app**: night blue, orange for the main button and for what can be tapped, gothic titles. Colours and fonts are CSS variables in `src/index.css`; the fonts (Grenze, Grenze Gotisch, open licence) are shipped with the app, not loaded from the network.
- **Board**: stone floor in the room colours of the physical board. In play the explored squares are a little dark, with light around each hero, wider around the active one; light never shows on unexplored squares. The light is only decoration: it says nothing about line of sight. The quest editor uses the same drawings without the dark.
- **Figures instead of letters**: heroes on round tokens with a border in the class colour, monsters on green shields, the dragon on its two squares; each piece of furniture has its own drawing. Every drawing is original, made in SVG in the code. A hero or monster type without a drawing shows its letters, a piece of furniture a plain box.
- **Portraits**: each class has four (two men and two women). The portrait belongs to the hero of the roster: it is chosen when the hero is created and can be changed while putting the party together, not during a game. It has no effect on the rules. Heroes and games saved before have the first portrait of their class. Two heroes of the same class (house rule) never have the same one: who has not chosen one gets a free one by itself, and of two who chose the same one the later changes.

## To do next (First Light quest book rules, decided with the user)
All done: quest texts, victory, the dragon, healing hearth, sly storage, unthreatened movement, monsters without mind points, item exchange.

## Roadmap
1. **MVP "play one quest"**: basic rules pack, manual editor, engine with room/corridor reveal, searches, traps, hero spells, potions, weapons and ranged attacks, monster turn (nearest hero), undo, game saving.
2. **Gameplay quality**: **spellcasting monsters** (spell list per monster in the rules pack; the app decides when to use them), special items.
3. **Quest generation**: AI drafts compiled by the app, then the procedural generator.
4. **Campaign**: persistent heroes, resurrection, shop between quests.
5. **Extras** (future, not in the first version): text read aloud, music and sound effects, offline use installed on the tablet (PWA).

## Technical choices
- **Frontend only**, no backend: the app runs entirely in the tablet's browser.
- **TypeScript + React**, built with **Vite**.
- App state with **Zustand**; the game engine is a pure reducer (state + action → new state).
- Styles with **CSS Modules**; engine tests with **Vitest**; IndexedDB through **Dexie**.
- **Language**: code, comments, commits and app texts in English.
- **SVG map** (26×19 squares, each one tappable, scalable on tablets).
- **Game engine separate from the UI**: rules, line of sight, movement and monster AI as pure, testable functions (automated scenario tests: "the hero steps on the trap in C5 and stops there").
- **Data stored on the device only** in IndexedDB; JSON format for quests, heroes and games (exported and imported as files).
- The game is an **action log**: state is recomputed from the actions, so undo and resuming a game come naturally.
- Random choices (e.g. ties between monster targets) use a seeded generator: the seed is stored with the game, so replaying the log always gives the same result.
- **Rule changes and saved games** (decided with the user): during development, a rule change may stop old test games from replaying; they are deleted instead of upgraded. Storing a rules version with each game, so old games keep the rules they started with, is a future option.
- Default rules pack prefilled with the base-game stats of heroes and monsters (editable later).
- Used **locally** on the computer at first; published on static hosting later.
- Board layout rebuilt as data, to be checked against the physical board.
- **First step**: project setup, board layout, map with fog of war, hero movement square by square with reveal.

## Design checks
- Copy 1–2 quests from one's own quest book (on paper) and check that every element can be represented in the editor.
- Walk through a full hero turn + monster turn following module 3, to find missing steps.
- List the house rules / expansions the rules pack must support.
