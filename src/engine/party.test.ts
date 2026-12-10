import { describe, expect, it } from 'vitest'
import { partyError } from './party'
import { emptyQuest, TEST_RULES } from './testUtils'

const hero = (id: string, heroClass = 'hero') => ({ id, name: id, heroClass })
const strict = { allowDuplicateClasses: false }
const relaxed = { allowDuplicateClasses: true }

describe('party rules', () => {
  const quest = emptyQuest()

  it('a quest needs at least one hero', () => {
    expect(partyError(quest, [], TEST_RULES, strict)).toMatch(/at least one/)
  })

  it('no more heroes than places on the stairs', () => {
    const five = ['a', 'b', 'c', 'd', 'e'].map((id) => hero(id))
    expect(partyError(quest, five, TEST_RULES, relaxed)).toMatch(/At most 4/)
  })

  it('by default each hero has a different class', () => {
    expect(partyError(quest, [hero('a'), hero('b')], TEST_RULES, strict)).toMatch(/different class/)
    expect(partyError(quest, [hero('a'), hero('b', 'dwarf')], TEST_RULES, strict)).toBeNull()
  })

  it('the house rule allows two heroes of the same class', () => {
    expect(partyError(quest, [hero('a'), hero('b')], TEST_RULES, relaxed)).toBeNull()
  })

  it('the same hero cannot be chosen twice', () => {
    expect(partyError(quest, [hero('a'), hero('a', 'dwarf')], TEST_RULES, relaxed)).toMatch(/only once/)
  })

  it('hero classes must exist in the rules pack', () => {
    expect(partyError(quest, [hero('a', 'paladin')], TEST_RULES, strict)).toMatch(/Unknown hero class/)
  })
})
