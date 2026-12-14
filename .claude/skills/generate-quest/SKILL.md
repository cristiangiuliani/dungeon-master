---
name: generate-quest
description: Generate an original quest for the app with the AI: write a quest draft (rooms, monsters, furniture, texts, no squares), compile it with the app's own compiler, fix it until it compiles, and leave a .quest.json in generated-quests/, which the app loads by itself. Use when the user asks to generate, invent or create a quest with the AI, or to shuffle a generated quest again.
---

# Generate a quest

The model writes a **draft**: what each room holds, never squares. The app's compiler (`src/engine/questDraft.ts`, rules in DESIGN.md, "Quest generation") chooses the squares and checks the result. The quest file keeps its draft, so the app's "Shuffle" button can lay it out again in other rooms and squares.

## Steps

1. **Ask what is missing** (in Italian, numbered questions, one round; offer a default for each and accept "decidi tu"):
   1. theme and story idea (e.g. undead in a crypt, orcs in a mine, a sorcerer's tower);
   2. objective: find a treasure, defeat a boss, or other (e.g. escape, rescue);
   3. length: short (3–4 rooms), medium (5–7), long (8–10);
   4. difficulty: easy, normal, hard (for 1–4 heroes, default 4);
   5. language of the quest texts (default English, like the app).
2. **Read the board and the types:** `npm run -s quest:compile -- --board`. It lists every room with its size and the areas it touches, and the ids of monsters, traps and furniture. Use only those ids and letters.
3. **Plan the path:** pick the start (a room letter or `corridor`; the corridor is the usual choice), then rooms joined by doors only where the listing says the two areas touch. Each room in the draft must be reachable from the start through doors (a room may open on the corridor). Secret doors are fine on side routes. Fit the contents to the room: small rooms (M, N: 6 squares) take at most one small piece of furniture and 1–2 monsters; large furniture (3×2) needs a room of 15+ squares.
4. **Balance:** count monster body points and how strong they are. As a guide for 4 heroes: easy about 8–12 monsters of the weaker kinds, normal 12–16 with a few strong ones, hard 16+ or a dragon/dread sorcerer as boss. Fewer heroes, fewer monsters. A few traps (corridor and furniture traps), one or two treasures, a reward of 50–200 gold.
5. **Write original texts:** title, introduction (read aloud, 3–6 sentences), general notes if needed, the objective (say how to leave: "then go back to the stairs"), room names, and a short note for the rooms worth describing. Never copy or paraphrase official quests, cards or their texts, and never use the "HeroQuest" name.
6. **Write the draft** to `generated-quests/<slug>.questdraft.json` (the app loads every `.quest.json` of this folder by itself; the folder is committed for now), in this format:

   ```json
   {
     "format": "dungeon-master-quest-draft",
     "version": 1,
     "draft": {
       "title": "The Drowned Chapel",
       "intro": "…",
       "generalNotes": "…",
       "start": "corridor",
       "exit": "T",
       "wanderingMonster": "zombie",
       "rewardGold": 120,
       "objective": { "text": "Destroy the drowned priest, then go back to the stairs.", "goal": "monster" },
       "rooms": [
         {
           "room": "G",
           "name": "Flooded nave",
           "note": "Read when the room is revealed.",
           "monsters": [{ "type": "zombie", "count": 2 }, { "type": "mummy", "count": 1, "boss": true }],
           "furniture": ["tomb", { "type": "chest", "trap": "spear" }],
           "traps": ["pit"],
           "treasure": { "description": "Silver chalice", "gold": 40 }
         }
       ],
       "doors": [{ "between": ["corridor", "F"] }, { "between": ["F", "G"], "secret": true }],
       "corridorMonsters": [{ "type": "skeleton", "near": "F" }],
       "corridorTraps": [{ "type": "pit", "near": "G" }]
     }
   }
   ```

   - `goal` is `treasure` (mark that treasure `"objective": true`), `monster` (one monster with `"boss": true` and `"count": 1`) or `other`.
   - `wanderingMonster` cannot be a monster that takes 2 squares (the dragon).
   - `exit` is optional: without it the heroes leave by the entrance stairs.
   - Optional fields may be left out; `monsters`, `furniture` and `traps` default to empty.
7. **Compile:** `npm run -s quest:compile -- generated-quests/<slug>.questdraft.json`. On errors, read them (they say which areas touch, which ids exist, which room is too full), fix the draft and run it again. Stop after 5 failed rounds and show the user the remaining errors.
8. **Report** in Italian: the path of the `.quest.json`, title, rooms used, monsters and the boss or treasure, and how to use it: reload the app, the quest is under Quests → "Generated quests" and in "New game" (no import needed); "Shuffle" there makes a new copy with everything in other rooms and squares, to play it again without knowing the map. Do not show the room-by-room layout unless the user asks: the players may not want spoilers.

## Shuffle from here

The full shuffle (other rooms and squares) is the app's "Shuffle" button: suggest it. Running step 7 again on the same draft only gives new squares in the same rooms (a new random seed each time; `--seed N` repeats one); use `--out generated-quests/<slug>-2.quest.json` so the first file stays.
