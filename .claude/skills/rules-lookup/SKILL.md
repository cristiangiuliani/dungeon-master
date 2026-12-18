---
name: rules-lookup
description: Before deciding, implementing or changing any game rule (movement, combat, spells, traps, monsters, furniture, quests, victory...), look the rule up in the design docs (DESIGN.md and docs/: game rules mostly in docs/rules/, the dragon in heroes-and-rules-pack.md, entrance, exit and notes in quest-editor.md) and in the local First Light rulebook, then ask the user when it is missing or ambiguous. Use whenever a rule question comes up, even a small one, and before proposing a default for an unclear rule.
---

# Rules lookup

Sources, their order and how to read the private rulebook copy: [reading-the-rulebook.md](reading-the-rulebook.md) (shared with the `rules-reviewer` agent). Read it first.

## Steps

1. **The design docs first:** search them (`grep -rn -i <word> DESIGN.md docs/`) for the rule. A decision already taken with the user wins: apply it and stop here.
2. **Local First Light rulebook** and the other material in `rules/`, searched as that file says.
3. **Only if First Light is silent or unclear:** the original game's rules, then a web search.
4. **Missing or ambiguous after that:** do not invent the rule. Tell the user, in Italian, what each source says (page or section, a short paraphrase, never long quotes) and ask numbered questions, with a recommended option when there is one. Wait for the answer.
5. **Record the decision** in the `docs/` file of its topic (see the index in DESIGN.md) in English, in your own words, marked "decided with the user" when the user chose it.
