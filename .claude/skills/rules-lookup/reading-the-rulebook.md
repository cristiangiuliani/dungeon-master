# Reading the rules sources

Shared by the `rules-lookup` skill (before deciding a rule) and the `rules-reviewer` agent (when checking rules after a change). Change it here only.

## Sources, in order of authority

1. **The design docs** (`DESIGN.md`, the index, and the topic files in `docs/`, game rules mostly in `docs/rules/`, also in `docs/heroes-and-rules-pack.md` and `docs/quest-editor.md`): the source of truth. A rule marked "decided with the user" is final, even when it departs from the rulebook.
2. **The local First Light rulebook**, `rules/first-light-rulebook.txt`, plus any other material the user adds to `rules/` (card notes, `quest-book-notes.md`).
3. **The original game's rules**, only where First Light is silent or unclear; say so when you rely on them.
4. **A web search**, after that.
5. **The user**, when the rule is still missing or ambiguous: never invent it.

## The rulebook text

- It is the text of the official PDF, page by page (`===== PAGE n =====`) and column by column (`--- column n ---`): a sentence may continue in the next column, and numbered steps can sit apart from their text.
- **Do not read the whole file.** Search with `grep -n -i` for a few keywords and synonyms (e.g. "secret door", "search", "wandering"), then read only the matching section with `sed -n 'START,ENDp'`.
- **It is private material**, a personal copy of a copyrighted text: the `rules/` folder is git-ignored and must never be committed or copied into the app or the docs. Never quote more than a short phrase (under 15 words); cite it as "rulebook p. N" and paraphrase in your own words.
- Do not open `temp/` (the user's photos) or `rules/extract-text.swift`.
- If the file is missing, tell the user and ask them for the official PDF (outside the repo, or in `rules/`). The text is rebuilt with `swift rules/extract-text.swift <pdf> rules/first-light-rulebook.txt` (the script may need to be rewritten if `rules/` was lost). The PDF itself is not kept in the project.
