import { english } from '../messages'
import { describe, expect, it } from 'vitest'
import { squareKey } from '../board/coords'
import { applyAction, endMovementError, fallingBlockExits, type GameAction, type GameSetup, type HeroSetup, stepError, stepsLeft } from './game'
import type { Quest } from '../quest/quest'
import { play, setupWith, steps, TEST_RULES } from '../testUtils'

const rules = {
  ...TEST_RULES,
  spells: [
    ...TEST_RULES.spells!,
    { id: 'rock', name: 'Rock', element: 'water', effect: { kind: 'throughWalls' } },
    { id: 'mist', name: 'Mist', element: 'water', effect: { kind: 'throughMonsters' } },
  ],
} as const

const mage: HeroSetup = { id: 'mage', name: 'Mage', heroClass: 'mage', spellElements: ['water'] }
const fighter: HeroSetup = { id: 'h2', name: 'Fighter', heroClass: 'hero' }
const withParty = (party: HeroSetup[], quest: Partial<Quest> = {}): GameSetup => ({ ...setupWith(quest), heroes: party, rules })
const orc = (id: string, x: number, y: number) => ({ id, type: 'orc', at: { x, y } })
const cast = (spellId: string, heroId = 'mage'): GameAction => ({ type: 'castSpell', spellId, target: { kind: 'hero', heroId } })
const move = (points: number): GameAction => ({ type: 'startMovement', points })

describe('Pass Through Rock', () => {
  it('the hero moves through a wall into a room, which is revealed with its monsters', () => {
    const state = play(withParty([mage], { monsters: [orc('o1', 3, 3)] }), [cast('rock'), move(3), ...steps([1, 0], [1, 1], [1, 2])])
    expect(state.heroes[0].position).toEqual({ x: 1, y: 2 })
    expect(state.revealedSquares.has(squareKey({ x: 3, y: 3 }))).toBe(true)
    expect(state.revealedMonsters.has('o1')).toBe(true)
  })

  it('under a falling block reached through a wall, the hero is not offered the square back across the wall', () => {
    const setup = withParty([mage], { traps: [{ id: 'block', type: 'block', at: { x: 1, y: 2 } }] })
    const sprung = play(setup, [cast('rock'), move(4), ...steps([1, 0], [1, 1], [1, 2])])
    expect(fallingBlockExits(sprung)).toEqual([{ x: 1, y: 3 }])
  })

  it('the power lasts for one movement only', () => {
    const state = play(withParty([mage]), [cast('rock'), move(3), ...steps([1, 0], [1, 1]), { type: 'endMovement' }, { type: 'endTurn' }, move(3)])
    expect(english(stepError(state, { x: 1, y: 2 }))).toBe('A wall or a closed door is in the way')
  })

  it('cast after moving, the power waits for the next movement', () => {
    const actions = [move(1), ...steps([1, 0]), { type: 'endMovement' } as const, cast('rock'), { type: 'endTurn' } as const]
    const state = play(withParty([mage]), [...actions, move(2), ...steps([1, 1], [1, 2])])
    expect(state.heroes[0].position).toEqual({ x: 1, y: 2 })
  })

  it('the hero moves through closed doors and secret doors', () => {
    const door = { id: 'd1', a: { x: 2, y: 1 }, b: { x: 2, y: 2 } }
    const secret = { id: 'd2', a: { x: 1, y: 1 }, b: { x: 1, y: 2 }, secret: true }
    const setup = withParty([mage], { doors: [door, secret] })
    expect(english(stepError(play(setup, [cast('rock'), move(3), ...steps([1, 0], [1, 1])]), { x: 1, y: 2 }))).toBeNull()
    expect(english(stepError(play(setup, [cast('rock'), move(4), ...steps([1, 0], [2, 0], [2, 1])]), { x: 2, y: 2 }))).toBeNull()
  })

  it('the hero crosses rubble but cannot stop on it', () => {
    const setup = withParty([mage], { blocked: [{ x: 2, y: 0 }] })
    const onRubble = play(setup, [cast('rock'), move(3), ...steps([1, 0], [2, 0])])
    expect(english(endMovementError(onRubble))).not.toBeNull()
    expect(play(setup, [cast('rock'), move(3), ...steps([1, 0], [2, 0], [3, 0])]).heroes[0].position).toEqual({ x: 3, y: 0 })
  })

  it('the last step cannot end on rubble', () => {
    const state = play(withParty([mage], { blocked: [{ x: 2, y: 0 }] }), [cast('rock'), move(1), ...steps([1, 0])])
    expect(english(stepError(state, { x: 2, y: 0 }))).not.toBeNull()
  })

  it('a hero shut in a room with no known door keeps the power for the next movement', () => {
    const inRoom = [cast('rock'), move(3), ...steps([1, 0], [1, 1], [1, 2]), { type: 'endMovement' } as const]
    const shutIn = play(withParty([mage]), inRoom)
    expect(shutIn.nextMovement.get('mage')).toEqual({ walls: true, monsters: false })
    const door = { id: 'd1', a: { x: 3, y: 1 }, b: { x: 3, y: 2 } }
    expect(play(withParty([mage], { doors: [door] }), inRoom).nextMovement.has('mage')).toBe(false)
  })

  it('furniture still blocks the hero', () => {
    const chest = { id: 'f1', type: 'chest', at: { x: 1, y: 0 }, width: 1, height: 1 }
    const state = play(withParty([mage], { furniture: [chest] }), [cast('rock'), move(3)])
    expect(english(stepError(state, { x: 1, y: 0 }))).toBe('Furniture is in the way')
  })

  it('bumping into unseen furniture through a wall shows it, and the hero stays with every step', () => {
    const chest = { id: 'f1', type: 'chest', at: { x: 1, y: 2 }, width: 1, height: 1 }
    const setup = withParty([mage], { furniture: [chest] })
    const before = play(setup, [cast('rock'), move(3), ...steps([1, 0], [1, 1])])
    expect(english(stepError(before, { x: 1, y: 2 }))).toBeNull()
    const bumped = play(setup, [cast('rock'), move(2), ...steps([1, 0], [1, 1], [1, 2])])
    expect(bumped.heroes[0].position).toEqual({ x: 1, y: 1 })
    expect(stepsLeft(bumped.movement!)).toBe(2)
    expect(bumped.revealedFurniture.has('f1')).toBe(true)
    expect(bumped.revealedSquares.has(squareKey({ x: 1, y: 2 }))).toBe(false)
    expect(english(stepError(bumped, { x: 1, y: 2 }))).toBe('Furniture is in the way')
    const entered = play(setup, [cast('rock'), move(4), ...steps([1, 0], [1, 1], [1, 2], [2, 1], [2, 2])])
    expect(entered.revealedSquares.has(squareKey({ x: 3, y: 3 }))).toBe(true)
  })

  it('bumping into an unseen monster through a wall shows it, and the hero stays', () => {
    const state = play(withParty([mage], { monsters: [orc('o1', 1, 2)] }), [cast('rock'), move(4), ...steps([1, 0], [1, 1], [1, 2])])
    expect(state.heroes[0].position).toEqual({ x: 1, y: 1 })
    expect(state.revealedMonsters.has('o1')).toBe(true)
    expect(english(stepError(state, { x: 1, y: 2 }))).toBe('Heroes cannot move through monsters')
  })
})

describe('Veil of Mist', () => {
  it('without the spell monsters block the hero', () => {
    const state = play(withParty([mage], { monsters: [orc('o1', 2, 0)] }), [move(3), ...steps([1, 0])])
    expect(english(stepError(state, { x: 2, y: 0 }))).toBe('Heroes cannot move through monsters')
  })

  it("the hero moves through a monster's square but cannot stop there", () => {
    const setup = withParty([mage], { monsters: [orc('o1', 2, 0)] })
    const onMonster = play(setup, [cast('mist'), move(2), ...steps([1, 0], [2, 0])])
    expect(english(endMovementError(onMonster))).not.toBeNull()
    expect(english(stepError(onMonster, { x: 3, y: 0 }))).toBeNull()
    expect(english(stepError(play(setup, [cast('mist'), move(1), ...steps([1, 0])]), { x: 2, y: 0 }))).not.toBeNull()
  })

  it('the spell does not let the hero through walls', () => {
    const state = play(withParty([mage]), [cast('mist'), move(3), ...steps([1, 0], [1, 1])])
    expect(english(stepError(state, { x: 1, y: 2 }))).toBe('A wall or a closed door is in the way')
  })

  it('a trap under a monster does not spring when the hero crosses it', () => {
    const setup = withParty([mage], { monsters: [orc('o1', 2, 0)], traps: [{ id: 't1', type: 'spear', at: { x: 2, y: 0 } }] })
    const state = play(setup, [cast('mist'), move(3), ...steps([1, 0], [2, 0], [3, 0])])
    expect(state.heroes[0].position).toEqual({ x: 3, y: 0 })
    expect(state.pendingTrap).toBeNull()
    expect(state.sprungTraps.has('t1')).toBe(false)
  })

  it('cast on a teammate, it works in their movement', () => {
    const setup = withParty([mage, fighter], { monsters: [orc('o1', 3, 0)] })
    const state = play(setup, [cast('mist', 'h2'), { type: 'endTurn' }, move(3), ...steps([2, 0], [3, 0], [4, 0])])
    expect(state.heroes[1].position).toEqual({ x: 4, y: 0 })
    expect(applyAction(state, { type: 'endMovement' }).ok).toBe(true)
  })
})
