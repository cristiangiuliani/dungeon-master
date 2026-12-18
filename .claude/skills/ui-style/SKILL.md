---
name: ui-style
description: Before changing how the app looks or how a screen is laid out (src/ui/, src/index.css, figures, the board drawing, a new screen, popup or button), read docs/ui.md and follow it, then check the change in the browser. Use for any UI or graphics work, even a small one, and before proposing a new colour, font, component or drawing.
---

# UI style

[docs/ui.md](../../../docs/ui.md) is the source of truth for the look of the app: identity, colours, fonts, sizes, components, screens, the board, figures, behaviour. What each screen does is in `docs/screens.md`.

## Steps

1. **Read docs/ui.md** in full, and the part of `docs/screens.md` about the screen being changed.
2. **Reuse before adding**: look for the existing component, CSS class or variable (`src/index.css`, `Panel.module.css`, `Menu.module.css`, `Game.module.css`, `boardShapes.tsx`, `tokens.tsx`) before writing a new one.
3. **Something docs/ui.md does not cover** (a new colour, font, component, layer of the board, kind of drawing, animation) or a change against it: do not invent it. Propose it to the user with numbered questions, each with a suggestion; after the OK, write it in docs/ui.md in the same change.
4. **Make the change**, following docs/ui.md: CSS variables only, one main button, big targets, nothing hidden drawn on the map, `useId` for SVG ids, `drawing()` for ids from files.
5. **Check it in the browser** as docs/ui.md "Checking a UI change" says: the screens touched, at 390, 768 and 1920px, no console errors, no horizontal overflow; look at the screenshots, do not only run them. Do not stop a dev server you did not start: start your own on another port if needed.
6. **Report** in Italian what changed and what was looked at, and what was not tried.

Before a commit that touches `src/ui/`, `src/index.css` or docs/ui.md, the `ui-reviewer` agent runs (see CLAUDE.md, Workflow).
