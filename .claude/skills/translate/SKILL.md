---
name: translate
description: Bring the translations of the app's texts (src/i18n) up to date after an English text was added, changed or removed, or add a new language to the interface. Use whenever a change touches src/i18n/en.ts, when the i18n test says translations are out of date, or when the user asks to translate the app into a language.
---

# Translate the app's texts

The English catalogue `src/i18n/en.ts` is the source; every other language (`it.ts`, ...) has the same keys, typed `Texts`. `src/i18n/translations.json` records, per language, a fingerprint of the English text each key was translated from: `i18n.test.ts` fails when an English text is new or changed and the translation was not redone.

Quest texts are never translated: a quest stays in the language it was written in (its `language` shows as a flag).

## Steps

1. **Write English first.** A new or changed UI text goes in `en.ts` only; a message of the engine goes in `src/engine/messages.ts` (the engine returns `msg(key, values)`, never English text) and the UI shows it with `say(t, message)`. Names of the default rules pack go in `en.rules` by id and must equal the pack (a test checks it).
2. **See what is out of date**: `npm run i18n` (a count per language); `npm run i18n -- --lang <code>` lists each key with its English text and the current translation.
3. **Translate**: for few keys, do it here; for many keys or a whole language, launch the `translator` agent, one per language, in parallel, giving it the language code and the list from step 2 (it edits only `src/i18n/<code>.ts`).
4. **Record it**: `npm run i18n -- --done <code>` for each language translated. Never record a language whose texts were not all checked: the record is what makes the test pass.
5. **Run `npm run check`** (types catch a missing key or a wrong function signature).

## A new language

The interface speaks every language of quest generation: a new language is added to both (`src/engine/quest/languages.ts`, flags in `src/ui/art/flags.tsx`). To add one: copy `it.ts` to `<code>.ts` as the starting shape, have the `translator` agent translate it all, add it to `CATALOGUES` in `src/i18n/i18n.ts`, run `npm run i18n -- --done <code>`, check the screens in the browser in that language (longer words: buttons, the top bar at 390px).

## Style of the translations

- **Always the informal "you"** (tu, du, je...), singular: the user wants a friendly interface.
- **Words kept in English**: `KEEP_IN_ENGLISH` in `src/i18n/glossary.ts`, chosen by the user ("quest"...); a test checks every language keeps them. When the user names a new one, add it there and have each language fixed.
- The players' everyday words for the board game in that language; short, as on a button; the same word for the same thing everywhere (read the existing catalogue first).
- Never "HeroQuest" in any text; official card texts are not copied: names of the rules pack are plain translations, the user checks them against their own cards.
- Keep placeholders and functions' parameters as they are; plurals and grammar in the function body.
