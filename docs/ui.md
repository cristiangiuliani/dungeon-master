# UI

How the app looks and how its screens are put together. **Every change to the UI follows this file**; a change that needs a new rule here is agreed with the user first, then written down. What each screen does is in [screens.md](screens.md), the game rules in [rules/](rules/) (index in [DESIGN.md](../DESIGN.md)); this file is about how it looks and feels.

## Identity

**"Torchlight"**: a party going down into a dark dungeon by the light of their torches. Night blue all around, warm orange where something happens, stone and wood on the board, gothic titles as on an old book.

- The board is the centre of the game: the UI around it stays quiet and dark, so the eye goes to the map and to the one popup open.
- The app is used at a table, by players who know the base rules: few words, big targets, one clear main action.
- Original work only: every drawing is made for this app in SVG. No official artwork, no "HeroQuest" in the name, branding or assets ("Compatible with HeroQuest" is the only allowed mention). The name players see is **Quest Chronicler** (home, page title, title strip of the board, web address), decided with the user after 1.0. The old name, Dungeon Master, stays only in the names of the repository and package, in the local storage of the browser (database, zoom) and in the formats of the exported files: changing those would lose the saved games and refuse the old files. The first web address, `dungeon-master-board.web.app`, only redirects to the new one; what a browser saved there does not follow.
- The look never gives away hidden information (see The board).

## Colours

All colours of the UI are the CSS variables of `src/index.css`. Components use the variables, not new hex values; a new colour is added there, with its meaning, and written here. Literal colours are accepted only for: translucent shades of a theme colour (the panel over the map, the shade behind a label), the error box (dark red with light text, in the `--bad` family), and the colours of the board drawings (SVG pieces, title strip, room names), which belong to the drawing.

| Variable | Use |
|---|---|
| `--page` | page background, the darkest |
| `--bar` | top bar and editor bar |
| `--panel` | panels, popups, cards |
| `--raised` | something inside a panel: a list row, a box |
| `--field` | inputs and text areas |
| `--line` | quiet borders: sections, rows |
| `--edge` | borders of buttons, inputs, popups |
| `--button` | background of ordinary buttons |
| `--ink` | text |
| `--soft` | secondary text: hints, details, dates |
| `--accent` | orange: what is selected, current, or calls for attention; focus ring |
| `--good` | done, ready, won |
| `--bad` | errors, problems, a warning before something that cannot be undone |
| `--main`, `--main-ink`, `--main-edge` | the main button (orange gradient, dark text) |
| `--danger`, `--danger-edge` | a destructive button once confirmed; the border of a popup that stops the game |

Colours with a game meaning live in the data or the drawings, not in the theme:
- **Hero classes**: `color` in the rules pack (`src/data/rules.ts`): the disc of the token, the life bar.
- **Rooms**: `ROOM_COLORS` and `CORRIDOR_COLOR` in `src/data/board.ts`, as on the physical board.
- **Monsters** green, **traps** salmon, the **falling block** dark red: like the symbols of the quest maps, in the editor and in play alike.

## Fonts

- **Titles**: `--font-title`, Grenze Gotisch (gothic): screen titles, popup titles, section titles, the round counter in the top bar, room names, the title strip of the board. Never for running text or buttons.
- **Text**: `--font-text`, Grenze: everything else, weight 500, 600 for what stands out. Body size 1.0625rem; hints and details 0.95rem in `--soft`.
- Texts read aloud (introduction, notes) are in italic, with the first letter big, gothic and orange.
- The fonts are shipped with the app (`@fontsource`, open licence), never loaded from the network. A new font needs the user's OK.

## Shapes and sizes

- Buttons, inputs and selects are at least **2.75rem** high (touch); number pads 3rem. Radius 0.4rem; panels, cards and popups 0.6rem.
- Spacing in small steps (about 0.25–0.4rem inside a group); 0.5rem between buttons in a row, 1rem between sections.
- Borders 1px (`--edge`, `--line`); a dashed border marks a group inside a panel (a subgroup, a note).
- Disabled: opacity 0.4, never hidden when its place matters (Undo is always in sight).
- Focus: `:focus-visible` shows a 3px `--accent` outline: never remove it.
- Shadows only on what floats: popups (black below, a faint orange glow around) and tokens. A thin `--accent` ring (as on the active hero in the top bar) is a selection mark, not a shadow.

## Components

Reuse what exists before writing new styles. The shared styles are `Panel.module.css` (inside popups and panels), `Menu.module.css` (home, new game, quests), `Game.module.css` (game screen), `EditorScreen.module.css` and `QuestEditor.module.css` (editor).

- **Main button**: one per screen or popup at most, with `--main` (classes `primary`). It is the step that moves the game on ("Continue", "End turn", "Open"…).
- **Ordinary button**: `--button` with `--edge`. A selected tab or filter: `--accent` border (class `on`).
- **Destructive actions**: never a single tap. Under "⋯", the action asks first ("Delete this quest?" in `--bad`) and a `--danger` button confirms it.
- **"⋯" menu**: the secondary actions of a list row (Export, Delete, Duplicate…). A row shows one main action next to it.
- **Popup** (`Popup.tsx`): in the middle of the map, 420px wide (520 when wide), one at a time; title in the gothic font, the hero's portrait or the monster on the left of it; a link-like button in the corner ("Show map", "Close"). A popup the players must answer before the game goes on (`stop`) has a thick `--danger-edge` border. A tap outside closes it; the map around stays draggable.
- **Top bar**: round, then the heroes (portrait, name, life bar in the class colour, points), then Undo, the main step, Quest, Menu.
- **Cards and rows**: `--panel` or `--raised` with `--line` border; title in bold, details in `--soft` below.
- **Choice rows** (the options of "Generate with AI"): the name of the choice in bold on the left, then its options as buttons, the chosen one with the `on` border (or a text field or a select, for free text and long lists); under 34rem the name goes on its own line above the buttons.
- **Hints**: one line in `--soft`, above what they explain. Error messages in `--bad`.
- **Labels in the UI** are short, in the players' language (`src/i18n/`, English first), with sentence case ("New game", "End turn"). Never English text written in a component: every text comes from the catalogue.
- **Flags** (`art/flags.tsx`): the language of a quest and the language choices, drawn in SVG at 3:2 with their own literal colours (the only drawings that do not use the palette) and a thin dark outline; one for each language of quest generation, which are also the interface languages (`UI_LANGUAGES` in `src/i18n/i18n.ts`); English is the Union flag, Portuguese the flag of Portugal. Labels drawn on the board ("In", "Out") are squeezed to fit their squares when a language's word is longer. A flag is never alone where it is the only way to tell the choice: the language picker writes the name of each language next to it, a quest's flag has its name as a title.
- **Language picker** (`LanguagePicker.tsx`): a label and one button per interface language (flag and native name), the chosen one with the `on` border; on the home under the actions, in the game menu at the bottom. In "Generate with AI" the language of the texts is chosen the same way, with every language of generation.

## Screens

- **Home**: the archway picture (`Archway.tsx`) on the left, the title and the actions on the right, with the version of the app as a hint below them; under 56rem the picture becomes a band on top.
- **Menu screens** (new game, quests): one centred column (44rem, 64rem with two columns), title with a back button on its left.
- **Game**: the map fills the screen under the top bar; zoom buttons bottom left; the popup in the middle; a popup that gave way shrinks to a label at the bottom centre.
- **Editor**: the board with the bar below it, the side panel on the right (below the board in portrait), tabs on top of the panel.
- Width from **390px** (phone) to 1920px: nothing overflows horizontally; rows wrap, columns stack under about 50–56rem. The board keeps its proportions and scrolls or zooms.

## The board

Drawn in SVG, one unit per square (26 × 19), shared by the game and the editor (`boardShapes.tsx`).

**Floor** (`Floor.tsx`): stone tiles in the colour of their room, each a little lighter or darker, a few with a crack; the pattern is fixed per square (no randomness at each drawing). Unexplored squares are flat dark blue: no room colour, no stone.

**Light** (`TorchLight` in `Floor.tsx`), in play only: the explored squares are a little dark; each hero carries light around them (radius 3.4 squares, 5 for the active hero). The light is clipped to the explored squares, so it never shows anything of an unexplored one, and it is decoration only: it says nothing about line of sight. The editor has no dark.

**Order of the layers** (bottom to top), in `BoardPieces.tsx`:
1. floor, stairs, rubble, furniture;
2. walls (dim between unexplored squares);
3. the dark and the light;
4. above the dark, what must be seen or tapped: edge doors, highlighted furniture, room names, traps, valid steps, doors, the movement path, the monster plan, monsters, heroes;
5. things on the floor (above pits and heroes, which would cover them), the title strip, selections and tap targets.

A new piece goes in the layer of its kind; what players must tap or notice is always above the dark.

**Hidden information**: nothing is drawn for what the players do not know: unexplored squares, closed rooms, monsters, furniture and doors not revealed, secret doors not found, traps not found. A found trap flashes until the next action, then shows only when the active hero can jump or disarm it.

## Figures

All figures are SVG in code; the art data is plain shapes, no images.

- **Style**: flat shapes with a dark outline (`#070a12`, about 1.8 units on a 100 box), one shade on the side away from the light, round line ends. Friendly, readable at 30px; no fine detail that disappears at 1×.
- **Heroes** (`figures.tsx`, `PORTRAITS`): a bust on a 100 × 100 box, shown on a round token with a border in the class colour (`tokens.tsx`). Four portraits per class, two men and two women, with different skin tones and hair; the first is the default. A new class gets four portraits.
- **Monsters** (`MONSTERS`): a bust on a green shield. **Large monsters** (`LARGE_MONSTERS`): a 200 × 100 box over their two squares, head on the left (turned by the board).
- **Furniture** (`furnitureArt.tsx`): seen from above, in wood (`#85582f`, `#5f3b20`), iron, gold and stone, drawn on its real footprint in squares.
- **Traps**: a tile in the quest-map colour with a symbol of the trap.
- A type without a drawing (a rules pack of the user's own) still works: heroes and monsters show their letters on the token, furniture a plain box.
- Ids from imported files reach the drawings only through `drawing()`, never as a direct index.
- SVG ids (`clipPath`, gradients, masks) come from `useId`, never fixed strings.

## Behaviour

- One clear thing to do at a time: the popup says it, the main button does it.
- Opening a door, which cannot be undone, asks a second tap in its popup and says so. Which actions cannot be undone is a game rule: see [rules/session.md](rules/session.md) (Undo last action).
- A tap on the map never does more than one thing; dragging never opens a door or attacks.
- Feedback on the map, not in a log: highlight what can be tapped (orange), flash what was found.
- The lines at the bottom never cover what the players are doing: the map keeps the active hero above them, and they fade out while the hero is dragged, to come back when the finger is lifted.
- Motion only to explain: the map moves to show the active hero or a revealed room; flashing and pulsing for what must be placed or found. No decorative animation.

## Performance

The map is redrawn while it moves: the board drawing (`BoardPieces`) is memoised and redrawn only when the game changes; the floor uses few paths (one for all light edges, one for all cracks). Check a change on the map at 3× on a slow machine: panning must stay smooth.

## Checking a UI change

1. Look at it in the browser: game (1×, 2×, 3×, with popups), home, new game, quests, editor, as the change requires.
2. Widths 390px, 768px and 1920px: no horizontal overflow, nothing cut.
3. No console errors.
4. Keyboard: the focus ring shows, Escape closes a popup.
5. Nothing hidden shows on the map.
