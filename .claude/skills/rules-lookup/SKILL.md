---
name: rules-lookup
description: Before deciding, implementing or changing any game rule (movement, combat, spells, traps, monsters, furniture, quests, victory...), look the rule up in the local First Light rulebook and in DESIGN.md, then ask the user when it is missing or ambiguous. Use whenever a rule question comes up, even a small one, and before proposing a default for an unclear rule.
---

# Rules lookup

Rule sources, in this order: First Light, then the original game, then the web, then the user.

## Steps

1. **DESIGN.md first:** search it (`grep -n -i`) for the rule. A decision already taken with the user wins: apply it and stop here.
2. **Local First Light rulebook:** `rules/first-light-rulebook.txt`, the text of the official PDF. It is a local copy only: the `rules/` folder is git-ignored and must never be committed, quoted at length or copied into the app.
   - Do not read the whole file. Search with `grep -n -i` for a few keywords (and synonyms: e.g. "secret door", "search", "wandering"), then read only the matching section with `sed -n 'START,ENDp'`.
   - The text comes page by page (`===== PAGE n =====`) and column by column (`--- column n ---`): a sentence may continue in the next column. Numbered steps can sit apart from their text.
   - If the file is missing, tell the user and ask them for the official PDF (outside the repo, or in `rules/`); rebuild the text with `swift rules/extract-text.swift <pdf> rules/first-light-rulebook.txt` (the script may need to be rewritten if `rules/` was lost). The PDF itself is not kept in the project.
   - Other local material the user may add to `rules/` (card notes, quest book notes) is searched the same way.
3. **Only if First Light is silent or unclear:** the original game's rules, then a web search.
4. **Missing or ambiguous after that:** do not invent the rule. Tell the user, in Italian, what each source says (page or section, a short paraphrase, never long quotes) and ask numbered questions, with a recommended option when there is one. Wait for the answer.
5. **Record the decision** in DESIGN.md in English, in your own words, marked "decided with the user" when the user chose it.
