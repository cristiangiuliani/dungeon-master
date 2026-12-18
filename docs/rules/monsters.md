# Monster turn

Index of the design docs: [DESIGN.md](../../DESIGN.md).
Part of the game engine rules (one game session).

- **Monster turn**: only already revealed monsters act (those in undiscovered areas stay put). For each one the app chooses:
  - **target**: the nearest hero; on ties, a random one;
  - **movement**: if it can reach the target it moves adjacent and attacks; otherwise it moves as close as possible to the nearest hero. It passes through other monsters but never ends on one (decided with the user; the rulebook only forbids passing heroes and sharing a square), and never passes through heroes.
  - if it can reach no free square next to a hero (other heroes block the way, or monsters have taken those squares), it still moves to the reachable square closest to the nearest hero (distance measured as if figures were not there).

  The app instructs "Move Orc 2 to the highlighted square, attack the Elf with 3 dice" (only the **destination square** is shown, not the path; traps do not affect monsters); players roll the dice (monster attack and hero defense) and enter the damage taken by the hero.
