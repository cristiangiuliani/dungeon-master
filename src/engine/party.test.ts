import { english } from './messages'
import { describe, expect, it } from 'vitest'
import { DEFAULT_RULES } from '../data/rules'
import { partyError, toggleElement, withSpellElements } from './party'
import { emptyQuest, TEST_RULES } from './testUtils'

const hero = (id: string, heroClass = 'hero') => ({ id, name: id, heroClass })
const strict = { allowDuplicateClasses: false }
const relaxed = { allowDuplicateClasses: true }

describe('party rules', () => {
  const quest = emptyQuest()

  it('a quest needs at least one hero', () => {
    expect(english(partyError(quest, [], TEST_RULES, strict))).toMatch(/at least one/)
  })

  it('no more heroes than places on the stairs', () => {
    const five = ['a', 'b', 'c', 'd', 'e'].map((id) => hero(id))
    expect(english(partyError(quest, five, TEST_RULES, relaxed))).toMatch(/At most 4/)
  })

  it('by default each hero has a different class', () => {
    expect(english(partyError(quest, [hero('a'), hero('b')], TEST_RULES, strict))).toMatch(/different class/)
    expect(english(partyError(quest, [hero('a'), hero('b', 'dwarf')], TEST_RULES, strict))).toBeNull()
  })

  it('the house rule allows two heroes of the same class', () => {
    expect(english(partyError(quest, [hero('a'), hero('b')], TEST_RULES, relaxed))).toBeNull()
  })

  it('the same hero cannot be chosen twice', () => {
    expect(english(partyError(quest, [hero('a'), hero('a', 'dwarf')], TEST_RULES, relaxed))).toMatch(/only once/)
  })

  it('hero classes must exist in the rules pack', () => {
    expect(english(partyError(quest, [hero('a', 'paladin')], TEST_RULES, strict))).toMatch(/Unknown hero class/)
  })

  it('up to four heroes line up outside an entrance door', () => {
    const atDoor = { ...quest, entranceDoor: { x: 0, y: 1 } }
    expect(english(partyError(atDoor, ['a', 'b', 'c', 'd'].map((id) => hero(id)), TEST_RULES, relaxed))).toBeNull()
    expect(english(partyError(atDoor, ['a', 'b', 'c', 'd', 'e'].map((id) => hero(id)), TEST_RULES, relaxed))).toMatch(/At most 4/)
  })
})

describe('spell elements chosen by hand', () => {
  const party = [hero('elf', 'elf'), hero('wizard', 'wizard'), hero('dwarf', 'dwarf')]
  const elementsOf = (setups: ReturnType<typeof withSpellElements>) => Object.fromEntries(setups.map((h) => [h.id, h.spellElements]))

  it('each caster starts from a suggestion, the others get none', () => {
    expect(elementsOf(withSpellElements(party, {}, DEFAULT_RULES))).toEqual({ elf: ['earth'], wizard: ['fire', 'water', 'air'], dwarf: undefined })
  })

  it('what one caster chooses leaves the rest to the other', () => {
    const none = toggleElement(withSpellElements(party, {}, DEFAULT_RULES), {}, 'elf', 'earth')
    const choices = toggleElement(withSpellElements(party, none, DEFAULT_RULES), none, 'elf', 'water')
    const setups = withSpellElements(party, choices, DEFAULT_RULES)
    expect(elementsOf(setups)).toEqual({ elf: ['water'], wizard: ['earth', 'fire', 'air'], dwarf: undefined })
    expect(english(partyError(emptyQuest(), setups, DEFAULT_RULES, strict))).toBeNull()
  })

  it('an element taken from a teammate who chose it by hand sends them back to the suggestion', () => {
    const choices = { wizard: ['earth', 'fire', 'air'], elf: [] }
    const next = toggleElement(withSpellElements(party, choices, DEFAULT_RULES), choices, 'elf', 'fire')
    expect(elementsOf(withSpellElements(party, next, DEFAULT_RULES))).toEqual({ elf: ['fire'], wizard: ['earth', 'water', 'air'], dwarf: undefined })
  })
})
