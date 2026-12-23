import { describe, expect, it } from 'vitest'
import { FURNITURE_TYPES, HERO_CLASSES, MONSTER_TYPES, POTIONS, SPELLS, TRAP_TYPES, WEAPONS } from '../data/rules'
import { msg } from '../engine/messages'
import { en } from './en'
import { CATALOGUES, heroName, itemName, pickLanguage, say, UI_LANGUAGES } from './i18n'
import { it as italian } from './it'
import { hasWord, KEEP_IN_ENGLISH, wordsOf } from './glossary'
import { flatten, outdated } from './sources'
import recorded from './translations.json'

describe('language of the app', () => {
  it('is the one chosen by hand on this device', () => {
    expect(pickLanguage('it', ['en-GB'])).toBe('it')
  })

  it('without a choice, is the first of the browser languages the app has', () => {
    expect(pickLanguage(null, ['ja-JP', 'it-IT', 'en'])).toBe('it')
    expect(pickLanguage(null, ['IT'])).toBe('it')
  })

  it('is English when neither the choice nor the browser gives one the app has', () => {
    expect(pickLanguage(null, [])).toBe('en')
    expect(pickLanguage('xx', ['ja-JP'])).toBe('en')
  })

  it('starts with English', () => {
    expect(UI_LANGUAGES[0]).toBe('en')
  })
})

describe('translations', () => {
  it('every language has every text of the English one, of the same kind', () => {
    const english = flatten(en)
    for (const [code, texts] of Object.entries(CATALOGUES)) {
      const translated = flatten(texts)
      expect(Object.keys(translated).sort(), code).toEqual(Object.keys(english).sort())
      for (const [path, value] of Object.entries(english)) expect(typeof translated[path], `${code} ${path}`).toBe(typeof value)
    }
  })

  it('are up to date with the English texts (else run the translate skill)', () => {
    for (const code of UI_LANGUAGES.filter((c) => c !== 'en')) {
      expect(outdated(en, (recorded as Record<string, Record<string, string>>)[code]), code).toEqual({ changed: [], removed: [] })
    }
  })

  it('words the players use in English stay in English in every language', () => {
    const english = flatten(en)
    const missing: string[] = []
    for (const code of UI_LANGUAGES.filter((c) => c !== 'en')) {
      const translated = flatten(CATALOGUES[code]!)
      for (const [path, value] of Object.entries(english)) {
        for (const word of KEEP_IN_ENGLISH) {
          if (hasWord(wordsOf(value), word) && !hasWord(wordsOf(translated[path]), word)) missing.push(`${code} ${path}: ${word}`)
        }
      }
    }
    expect(missing).toEqual([])
  })

  it('the English names of the default rules pack are those of the pack', () => {
    const names = (list: readonly { id: string; name: string }[]) => Object.fromEntries(list.map((x) => [x.id, x.name]))
    expect(en.rules.heroClasses).toEqual(names(HERO_CLASSES))
    expect(en.rules.monsters).toEqual(names(MONSTER_TYPES))
    expect(en.rules.weapons).toEqual(names(WEAPONS))
    expect(en.rules.furniture).toEqual(names(FURNITURE_TYPES))
    expect(Object.fromEntries(Object.entries(en.rules.traps).map(([id, t]) => [id, t.name]))).toEqual(names(TRAP_TYPES))
    expect(Object.fromEntries(Object.entries(en.rules.spells).map(([id, s]) => [id, s.name]))).toEqual(names(SPELLS))
    expect(Object.fromEntries(Object.entries(en.rules.potions).map(([id, p]) => [id, p.name]))).toEqual(names(POTIONS))
  })
})

describe('names of the default rules pack', () => {
  it('the default heroes and items are shown in the players language, other names as written', () => {
    expect(heroName(italian, 'Barbarian')).toBe('Barbaro')
    expect(heroName(italian, 'Conan')).toBe('Conan')
    expect(itemName(italian, 'Potion of Healing')).toBe('Pozione curativa')
    expect(itemName(italian, 'Silver chalice')).toBe('Silver chalice')
  })

  it('a message of the engine is shown with the names in it translated', () => {
    expect(say(italian, msg('castsNoSpells', { name: 'Dwarf' }))).toBe('Nano non lancia incantesimi')
    expect(say(en, msg('needsToolKit', { tool: 'Tool kit' }))).toBe('Only heroes with a tool kit can try to disarm traps')
  })
})
