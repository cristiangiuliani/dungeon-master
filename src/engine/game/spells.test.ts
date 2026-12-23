import { english } from '../messages'
import { describe, expect, it } from 'vitest'
import {
  applyAction,
  castableSpells,
  type GameAction,
  type GameSetup,
  type GameState,
  type HeroSetup,
  spellTargets,
} from './game'
import { partyError, suggestedSpellElements } from '../party'
import type { Quest } from '../quest/quest'
import { emptyQuest, play, setupWith, TEST_RULES } from '../testUtils'

const mage: HeroSetup = { id: 'mage', name: 'Mage', heroClass: 'mage', spellElements: ['earth', 'fire'] }
const elf: HeroSetup = { id: 'elf', name: 'Elf', heroClass: 'elf', spellElements: ['air'] }
const fighter: HeroSetup = { id: 'h2', name: 'Fighter', heroClass: 'hero' }

const withParty = (party: HeroSetup[], quest: Partial<Quest> = {}): GameSetup => ({ ...setupWith(quest), heroes: party })
const ogre = (id: string, x: number, y: number) => ({ id, type: 'ogre', at: { x, y } })
const orc = (id: string, x: number, y: number) => ({ id, type: 'orc', at: { x, y } })

function apply(state: GameState, action: GameAction) {
  const result = applyAction(state, action)
  if (!result.ok) throw new Error(english(result.reason))
  return result
}

const wounded = (state: GameState, heroId: string, body: number): GameState => ({
  ...state,
  heroes: state.heroes.map((h) => (h.id === heroId ? { ...h, body } : h)),
})

describe('spells', () => {
  it('a hero can cast only the spells of the chosen elements', () => {
    const state = play(withParty([mage]), [])
    expect(castableSpells(state).map((s) => s.id)).toEqual(['heal', 'stoneSkin', 'flame', 'genie'])
    expect(applyAction(state, { type: 'castSpell', spellId: 'gust', target: { kind: 'hero', heroId: 'mage' } }).ok).toBe(false)
  })

  it('a hero without spell elements has no spells', () => {
    expect(castableSpells(play(setupWith(), []))).toEqual([])
  })

  it('casting a spell is the action of the turn, and each spell is cast once per quest', () => {
    const setup = withParty([mage], { monsters: [ogre('ogre', 5, 0)] })
    const cast = play(setup, [{ type: 'castSpell', spellId: 'flame', target: { kind: 'monster', monsterId: 'ogre' }, damage: 1 }])
    expect(cast.heroTurn.acted).toBe(true)
    expect(applyAction(cast, { type: 'attack', monsterId: 'ogre', damage: 1 }).ok).toBe(false)

    const nextRound = apply(cast, { type: 'endTurn' }).state
    const monstersDone = nextRound.phase === 'monsters' ? apply(nextRound, { type: 'resolveMonster', damage: 0 }).state : nextRound
    expect(castableSpells(monstersDone).map((s) => s.id)).not.toContain('flame')
  })

  it('a healing spell gives body points back, never above the maximum', () => {
    const start = wounded(play(withParty([mage, fighter]), []), 'h2', 1)
    const healed = apply(start, { type: 'castSpell', spellId: 'heal', target: { kind: 'hero', heroId: 'h2' } }).state
    expect(healed.heroes[1].body).toBe(4)

    const self = apply(wounded(start, 'mage', 3), { type: 'castSpell', spellId: 'heal', target: { kind: 'hero', heroId: 'mage' } })
    expect(self.state.heroes[0].body).toBe(4)
  })

  it('a damage spell needs the damage rolled, and can kill the monster', () => {
    const start = play(withParty([mage], { monsters: [orc('orc', 5, 0)] }), [])
    const target = { kind: 'monster', monsterId: 'orc' } as const
    expect(applyAction(start, { type: 'castSpell', spellId: 'flame', target }).ok).toBe(false)
    const { state, events } = apply(start, { type: 'castSpell', spellId: 'flame', target, damage: 1 })
    expect(state.monsters[0].dead).toBe(true)
    expect(events).toContainEqual({ type: 'monsterKilled', monsterId: 'orc' })
  })

  it('a spell needs a line of fire: other figures block it', () => {
    const start = play(withParty([mage, fighter], { monsters: [ogre('behind', 4, 0), ogre('free', 0, 4)] }), [])
    const flame = castableSpells(start).find((s) => s.id === 'flame')!
    // The fighter starts on B1, between the mage (A1) and the ogre on E1.
    expect(spellTargets(start, flame)).toEqual([{ kind: 'monster', monsterId: 'free' }])
    expect(
      applyAction(start, { type: 'castSpell', spellId: 'flame', target: { kind: 'monster', monsterId: 'behind' }, damage: 1 }).ok,
    ).toBe(false)
  })

  it('a spell needs a line of fire: walls block it', () => {
    // Seen earlier, now behind the room wall.
    const played = play(withParty([mage], { monsters: [ogre('inRoom', 2, 2)] }), [])
    const start = { ...played, revealedMonsters: new Set(['inRoom']) }
    const flame = castableSpells(start).find((s) => s.id === 'flame')!
    expect(spellTargets(start, flame)).toEqual([])
  })

  it('through an open door, a spell goes only straight along the door', () => {
    // Door between C2 and C3, into room A; the mage stands in the doorway on C2.
    const door = { id: 'door', a: { x: 2, y: 1 }, b: { x: 2, y: 2 } }
    const setup = withParty([mage], { doors: [door], monsters: [orc('straight', 2, 3), orc('aslant', 3, 3)] })
    const start = play(setup, [
      { type: 'startMovement', points: 3 },
      { type: 'step', to: { x: 1, y: 0 } },
      { type: 'step', to: { x: 1, y: 1 } },
      { type: 'step', to: { x: 2, y: 1 } },
      { type: 'endMovement' },
      { type: 'openDoor', doorId: 'door' },
    ])
    const flame = castableSpells(start).find((s) => s.id === 'flame')!
    expect(spellTargets(start, flame)).toEqual([{ kind: 'monster', monsterId: 'straight' }])
    // Sight is not limited this way: the whole room is revealed.
    expect(start.revealedMonsters.has('aslant')).toBe(true)
  })

  it('the genie opens a door in line of fire, and what is behind it is revealed', () => {
    const door = { id: 'door', a: { x: 2, y: 1 }, b: { x: 2, y: 2 } }
    const start = play(withParty([mage], { doors: [door] }), [])
    const { state, events } = apply(start, { type: 'castSpell', spellId: 'genie', target: { kind: 'door', doorId: 'door' } })
    expect(state.openDoors.has('door')).toBe(true)
    expect(events.some((e) => e.type === 'revealed')).toBe(true)
  })

  it('a monster hit by a lost-turn spell misses its next turn only', () => {
    const start = play(withParty([elf], { monsters: [orc('orc', 4, 0)] }), [])
    const cast = apply(start, { type: 'castSpell', spellId: 'gust', target: { kind: 'monster', monsterId: 'orc' } }).state
    const skipped = apply(cast, { type: 'endTurn' }).state
    expect(skipped.phase).toBe('heroes')
    expect(skipped.round).toBe(2)

    const acts = apply(skipped, { type: 'endTurn' }).state
    expect(acts.monsterPlan).toMatchObject({ monsterId: 'orc', targetHeroId: 'elf' })
  })

  it('a spell on mind points cannot target a monster without any', () => {
    const start = play(withParty([elf], { monsters: [orc('orc', 4, 0), { id: 'sk', type: 'skeleton', at: { x: 0, y: 4 } }] }), [])
    const sleep = TEST_RULES.spells!.find((s) => s.id === 'sleep')!
    const targets = spellTargets(start, sleep)
    expect(targets).toContainEqual({ kind: 'monster', monsterId: 'orc' })
    expect(targets).not.toContainEqual({ kind: 'monster', monsterId: 'sk' })
    expect(applyAction(start, { type: 'castSpell', spellId: 'sleep', target: { kind: 'monster', monsterId: 'sk' } }).ok).toBe(false)
    const gust = TEST_RULES.spells!.find((s) => s.id === 'gust')!
    expect(spellTargets(start, gust)).toContainEqual({ kind: 'monster', monsterId: 'sk' })
  })

  it('a sleeping monster misses its turns until a wake roll succeeds, then acts at once', () => {
    const start = play(withParty([elf], { monsters: [orc('orc', 4, 0)] }), [])
    const cast = apply(start, { type: 'castSpell', spellId: 'sleep', target: { kind: 'monster', monsterId: 'orc' } }).state

    const asleep = apply(cast, { type: 'endTurn' }).state
    expect(asleep.monsterPlan).toMatchObject({ monsterId: 'orc', asleep: true })
    expect(applyAction(asleep, { type: 'resolveMonster', damage: 0 }).ok).toBe(false)

    const stillAsleep = apply(asleep, { type: 'wakeRoll', wakes: false }).state
    expect(stillAsleep.phase).toBe('heroes')
    expect(stillAsleep.monsters[0].position).toEqual({ x: 4, y: 0 })

    const again = apply(stillAsleep, { type: 'endTurn' }).state
    const { state: awake, events } = apply(again, { type: 'wakeRoll', wakes: true })
    expect(events).toContainEqual({ type: 'monsterWoke', monsterId: 'orc' })
    expect(awake.monsterPlan).toMatchObject({ monsterId: 'orc', targetHeroId: 'elf' })
    expect(awake.asleepMonsters.has('orc')).toBe(false)
  })

  it('a reminder spell targets a hero and changes nothing else', () => {
    const start = play(withParty([mage, fighter]), [])
    const { state, events } = apply(start, { type: 'castSpell', spellId: 'stoneSkin', target: { kind: 'hero', heroId: 'h2' } })
    expect(state.heroes).toEqual(start.heroes)
    expect(events[0]).toEqual({ type: 'spellCast', heroId: 'mage', spellId: 'stoneSkin', target: { kind: 'hero', heroId: 'h2' } })
  })
})

describe('spell elements', () => {
  const quest = emptyQuest()
  const strict = { allowDuplicateClasses: false }

  it('each spellcaster needs as many elements as the class allows', () => {
    expect(english(partyError(quest, [{ ...mage, spellElements: ['earth'] }], TEST_RULES, strict))).toMatch(/needs 2 spell elements/)
    expect(english(partyError(quest, [{ ...fighter, spellElements: ['earth'] }], TEST_RULES, strict))).toMatch(/casts no spells/)
    expect(english(partyError(quest, [mage, elf], TEST_RULES, strict))).toBeNull()
  })

  it('two heroes cannot share an element', () => {
    expect(english(partyError(quest, [mage, { ...elf, spellElements: ['fire'] }], TEST_RULES, strict))).toMatch(/cannot share the fire/)
  })

  it('the caster with fewer elements is suggested the first one, the other gets the rest', () => {
    const suggestion = suggestedSpellElements([mage, fighter, elf], TEST_RULES)
    expect(suggestion.get('elf')).toEqual(['earth'])
    expect(suggestion.get('mage')).toEqual(['fire', 'air'])
    expect(suggestion.has('h2')).toBe(false)
  })
})
