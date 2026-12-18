# Heroes, campaign and rules pack

Index of the design docs: [DESIGN.md](../DESIGN.md).

## Heroes and campaign
- Classes: the four basic ones (Barbarian, Dwarf, Elf, Wizard), with stats in the rules pack; more classes (expansions) can be added.
- Hero sheet: class, body/mind points, attack/defense, gold, equipment, spells.
- **Persistent heroes**: gold, equipment and spells carry over from one quest to the next.
- **Dead hero**: can be resurrected for free at the start of the next quest. They come back with their sheet (stats and spells), but without the gold and items left on the square where they died: those belong to whoever picked them up.
- **Campaign**: an ordered sequence of quests played by the same party; the app remembers the progress.
- **Shop** between quests: buy equipment from the rules pack list with the hero's gold.

## Rules pack (editable data)
- Monsters (movement, attack, defense, body, mind), with the First Light names: goblin, orc, abomination, skeleton, zombie, mummy, dread warrior, gargoyle, dread sorcerer, dragon. The stats come from the original game where the monster exists there; the dread sorcerer's and the dragon's are **provisional**, to be checked against the First Light cards (decided with the user). The dragon (decided with the user; a monster type marked `size: 2` in the rules pack):
  - it takes 2 squares in a line (its quest-map symbol is two squares wide); in the editor it is placed from its first square to the right, or downwards with "Turned", on two free squares with no wall between them; the "large monsters" rule of the First Light quest book: a monster on 2 squares can attack any creature on the 10 squares around it, diagonals included, still once per turn;
  - heroes attack it from any square next to one of its squares; a line of fire reaches it if it reaches one of its squares (decided with the user);
  - Draconic Flight (quest book): it may move part of its movement, act, then finish moving, through squares with heroes or monsters, never ending on an occupied one. It moves out of its room like any monster: its head follows the path and its tail takes the square the head just left (decided with the user). The app plans it this way: if a hero is already in reach it stays and attacks; otherwise it flies the fewest steps that bring a hero in reach (over figures, landing on free squares), or as close as it can to the nearest hero. Moving again after its attack is left to the players;
  - it cannot be the wandering monster, which appears on one square next to the hero;
  - stats and abilities to be checked against its card.
