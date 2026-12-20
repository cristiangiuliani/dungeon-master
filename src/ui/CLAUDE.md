# UI

React components that show the engine's state and send it actions. No game rule lives here: if a component needs to know whether something is allowed, the engine answers.

- **Run `ui-style` before any change to the look or the layout**: [docs/ui.md](../../docs/ui.md) is the source of truth, `docs/screens.md` says what each screen does.
- Colours and fonts are the CSS variables of `src/index.css`; styles are CSS Modules, shared ones first (`docs/ui.md`, Components).
- The map and all the drawings (heroes, monsters, furniture) are **SVG in code**, no images. SVG ids come from `useId`; ids from imported files reach the drawings only through `drawing()`.
- **Never draw what the players do not know**: unexplored squares, unrevealed monsters, secret doors or traps not found.
- The board drawing is memoised and must not be redrawn while the map moves.
- `art/` is shared by the game and the editor: check both after changing it.
