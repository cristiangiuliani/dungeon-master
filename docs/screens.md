# Screens

Index of the design docs: [DESIGN.md](../DESIGN.md).
How each screen works; how it looks is in [ui.md](ui.md).

## Game screen (UI)
Decided with the user on wireframes.
- **No side panel in play** (the quest editor keeps its own): a top bar, the map on the rest of the screen, and one popup at a time in the centre with what to do now.
- **Top bar**: round, heroes with their body points (tapping one opens the hero sheet: items, potions, spells), Undo, "End movement" with the steps left or "End turn", Quest, Menu. Undo is always in sight, disabled when the last action cannot be undone.
- **Quest** (a popup, to read the quest again at any time): objective with its state, introduction, notes, notes already read; also the objective confirmed by hand and the notes read by hand.
- **Menu** (a popup): things left on the floor, remove a monster, restart, save and exit, the language of the interface.
- **Popups**: open by themselves for the movement roll, the choice of the action, the pieces to place, a sprung trap, a hero at 0 body points, each monster's turn and the end of the quest. None while the hero walks. **A tap outside a popup closes it** and does nothing else, so no step is taken by mistake; dragging and zooming the map leave it open. A popup that opened by itself shrinks to a label at the bottom that opens it again ("Show map" does the same). **A double tap on the active hero** reopens the popup of their turn; a single tap, or a double tap when there is no such popup (while walking), opens the hero sheet. To pick a target on the map, the popup gives way to a line at the bottom.
- **Pieces to place** stay listed until the players tap "Done". A game resumed from the saved ones does not list them again: they are on the map.
- **Doors**: the popup opens only when the players tap a closed door next to the active hero, never by itself.
- **Monsters**: tapping a revealed monster opens a popup with its stats, the attack (weapon, dice, damage) and "Cancel attack"; with Veil of Mist also "Move through it". Nothing happens until the damage is entered. In the middle of a movement the attack ends the movement, and the popup says how many steps are lost. A monster that cannot be attacked shows its stats and the reason.
- **Zoom**: 1× (whole board), 2× and 3×; it starts at 2× and then remembers the last one chosen. The map moves by itself to keep the active hero, a room just revealed or the acting monster in sight beside the popup and above the lines at the bottom, also at 1×, where the whole board slides up a little when the hero is on its last rows. Coordinates stay at the edges at every zoom.
- **Dragging**: from the active hero it traces the movement (the lines at the bottom hide until the finger is lifted), from anywhere else it moves the map.
- **Known traps**: after the flash a trap found is not shown again, except when the active hero can jump it or disarm it now: then it shows on the map, and tapping it opens the choice.
- **Undo** takes back one tap at a time: an attack made in the middle of a movement is undone together with the end of that movement. In a game resumed from the saved ones, what was done before is undone one action at a time.

## New game screen (UI)
Decided with the user on wireframes. Two steps:
1. **Quest**: each quest ready to play shows its title, a short description and its saved games (in progress, won, lost, unfinished; a deleted game no longer counts). "Choose" goes to the heroes; "Continue" resumes a game in progress, or lists them when there are several. Games belong to a quest by its id: a duplicated or shuffled quest starts with none. Filters: all, never played, in progress, finished. Neither a difficulty nor what a quest was copied or shuffled from is shown.
2. **Heroes**: the party in turn order on one side, the other heroes of the roster on the other. Spell elements are suggested and changed from the hero's row: what one hero takes by hand leaves the rest to the others. Deleting, importing and exporting heroes, and the house rule on classes, are under "Manage heroes". The quest can be changed without losing the party.

**Short description**: a new optional text of the quest, written in the editor or by the AI in its draft. A quest without one shows the first two lines of its introduction.

## Home, quest list and editor screens (UI)
Decided with the user on wireframes.
- **Home**: the last game played and not ended stands out at the top with "Continue"; without one, "New game" takes its place. Then "New game" and "Quests", and the other saved games, with "Continue", or "View" for those ended. Export and Delete (confirmed) are under the "⋯" of each game. The language of the interface, then the version of the app, are at the bottom.
- **Flag of the quest**: in the quest list and when choosing a quest, a quest whose language is known shows its flag next to the title; one without a language shows none.
- **Quest list**: one list with filters (all, mine, generated, built-in), each quest with its state ("Ready to play", or a draft with the number of problems) and one main action: Edit for those of the device, Shuffle for the generated ones and for those of the device that keep a draft (written by the AI or shuffled), Duplicate for the built-in ones. The others ("Edit (shows the map)" for a quest that keeps a draft, Duplicate, Export, Delete confirmed) are under "⋯". Generated quests do not offer Edit, so the map is not shown to those who want to play them. "Create with AI" is a page of its own: on top "Generate with AI" (the choices of the quest, "Generate quest", a line that says what is happening, Cancel while it works), then "Or use any AI chat" in three steps: copy the prompt, paste the answer, create the quest. Without the AI proxy (a local build) "Generate with AI" still shows, so its look can be checked, with "Generate quest" disabled and a line that says why; the buttons of the three steps are then the main ones (decided with the user).
- **Editor**: the board, with a bar below it (back, Undo, title, number of problems, which opens "Check"), and a side panel with four tabs:
  - **Board**, where the editor opens: the pieces and the room names and treasures;
  - **Texts**: title, language of the texts (a new quest takes the interface language; "Not set" is allowed), short description, introduction, general notes, objective, reward, wandering monster;
  - **Notes**: here taps on the board write the letters;
  - **Check**: the problems to fix.
  With "Texts" or "Check" open, a tap on the board only goes back to "Board": it never places a piece that is out of sight.

## Graphics
Decided with the user on mock-ups ("torchlight", with the stone floor of another variant). The look, the components and the drawings are in [ui.md](ui.md); the rules about information stay here:
- **Board**: the light around the heroes never shows on unexplored squares, and it is only decoration: it says nothing about line of sight. The quest editor has no dark.
- **Portraits**: each class has four (two men and two women). The portrait belongs to the hero of the roster: it is chosen when the hero is created and can be changed while putting the party together, not during a game. It has no effect on the rules. Heroes and games saved before have the first portrait of their class. Two heroes of the same class (house rule) never have the same one: who has not chosen one gets a free one by itself, and of two who chose the same one the later changes.
