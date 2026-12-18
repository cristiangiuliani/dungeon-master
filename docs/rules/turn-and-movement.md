# Reveal, turn order and movement

Index of the design docs: [DESIGN.md](../../DESIGN.md).
Part of the game engine rules (one game session).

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
    - **Monsters**: can never be crossed, except with Veil of Mist (see [combat-and-spells.md](combat-and-spells.md), Spell). Since monsters always appear during a reveal (see below), the square the hero stands on at that moment is always a valid place to stop, even if adjacent to the monster.
    - **Each step is evaluated immediately**, not at the end of the movement:
      - hidden or known trap on the square → it springs (see **Traps** in [search-and-traps.md](search-and-traps.md));
      - new areas in sight → revealed at that moment (whole room or corridor section), with instructions on what to place (monsters included); the hero may stop there or continue with the remaining steps, but the squares of the newly revealed monsters are blocked from then on;
      - **jumping**: with at least two movement points left, a hero next to a known trap or a sprung pit can jump it, landing on the free square beyond (not on a teammate when the jump uses the last two points, unless the landing square is a sprung pit). One combat die is rolled: anything but a skull and the jump costs two movement points; on a skull the hero lands on the trap, which springs (or falls into the pit). A fallen block cannot be jumped.
    - "Undo" (only while the last step has not revealed or triggered anything) and "End movement" buttons. With no movement points and no legal step left, the movement ends by itself.
    - The path is stored in the game log (to undo mistakes and to resume the session).
- **Open door**: not an action. The active hero opens a closed door they stand next to at any moment of their turn, in the middle of a movement or after moving and acting too (First Light: free, during movement; extended to the whole turn, decided with the user). Heroes never close doors in the app.
