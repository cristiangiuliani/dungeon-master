---
name: docs-check
description: Before a commit, check whether the pending changes require updates to the project docs (CLAUDE.md, DESIGN.md and the design docs in docs/, README.md and any other Markdown file in the repo) and apply them. Use before every commit, or when the user asks to check that the docs are up to date.
---

# Docs check before commit

Make sure the documentation describes the code that is about to be committed.

## Steps

1. Collect the pending changes:
   - `git status --short` (include untracked files)
   - `git diff HEAD` (staged and unstaged)
2. List the docs to check: `CLAUDE.md`, `DESIGN.md`, `README.md` and any other `*.md` in the repo outside `node_modules`. Read in full the root files and the `docs/` files of the topics the change touches (DESIGN.md has the index).
3. For every change, ask what each doc should say about it:
   - **DESIGN.md and `docs/`** (source of truth for rules and features; DESIGN.md is the index and the core decisions, each topic has its file): new or changed game rules, decisions taken with the user, defaults chosen for ambiguous rules, features moved between "done", "next" and "future".
   - **CLAUDE.md**: new commands or scripts, changed stack or dependencies, new folders or architectural principles (for example a new `src/` folder), new conventions or workflow rules. A rule that applies only to the engine or the UI goes in `src/engine/CLAUDE.md` or `src/ui/CLAUDE.md`, not in the root one.
   - **docs/ui.md** (source of truth for the look): new or changed colours, fonts, components, screen layouts, board layers, figures; a UI choice agreed with the user.
   - **README.md**: setup steps, scripts, anything a new contributor needs to run the project.
   - Also look for text that is now **wrong**: a rule that changed, a folder described as "planned" that now exists, a removed script.
4. Apply the needed edits. Follow the project conventions: English only, concise, no HeroQuest branding.
5. Report to the user, in Italian, as a short list: each file updated and why, or "nessun aggiornamento necessario" when nothing changed.
6. Do not invent rules. If a change implies a rule decision that was never agreed with the user, do not write it down: ask with numbered questions and wait.

Do not commit: this skill only prepares the docs. The commit happens only when the user asks for it.
