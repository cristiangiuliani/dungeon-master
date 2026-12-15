---
name: generate-quest
description: Generate an original quest for the app with the AI: write a quest draft (rooms, monsters, furniture, texts, no squares), compile it with the app's own compiler, fix it until it compiles, and leave a .quest.json in generated-quests/, which the app loads by itself. Use when the user asks to generate, invent or create a quest with the AI, or to shuffle a generated quest again.
---

# Generate a quest

This skill asks the questions here, in the main conversation; the `quest-writer` agent then writes the quest from an **empty context**, so nothing of this conversation ends up in the story. Do not write the quest yourself.

## Steps

1. **Ask what is missing** (in Italian, numbered questions, one round; offer a default for each and accept "decidi tu"):
   1. theme and story idea (e.g. undead in a crypt, orcs in a mine, a sorcerer's tower);
   2. objective: find a treasure, defeat a boss, or other (e.g. escape, rescue);
   3. length: short (3–4 rooms), medium (5–7), long (8–10);
   4. difficulty: easy, normal, hard (for 1–4 heroes, default 4);
   5. language of the quest texts (default English, like the app).
2. **Launch the `quest-writer` agent** (a new one for each quest) with a brief in English that holds only the answers: theme, objective, length, difficulty, number of heroes, language of the texts. Where the user said "decidi tu", say that the choice is the agent's. Add nothing else from this conversation.
3. **Report** in Italian: title, introduction and objective as the agent returned them, the path of the `.quest.json`, and how to play it: reload the app, the quest is under Quests → "Generated quests" and in "New game" (no import needed); "Shuffle" there makes a new copy with everything in other rooms and squares, to play it again without knowing the map. Do not reveal rooms, monsters, traps or the map unless the user asks: the players may not want spoilers. If it did not compile, show the remaining errors.
4. **Changes asked afterwards** (tone, length, a harder boss…): send them to the same agent, which still knows its quest, and tell it that it may overwrite its own two files.

## Shuffle from here

The full shuffle (other rooms and squares) is the app's "Shuffle" button: suggest it. Compiling the same draft again (`npm run -s quest:compile -- generated-quests/<slug>.questdraft.json`) only gives new squares in the same rooms (a new random seed each time; `--seed N` repeats one); use `--out generated-quests/<slug>-2.quest.json` so the first file stays.
