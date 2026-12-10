import { describe, expect, it } from 'vitest'
import {
  applyAction,
  disarmMethod,
  type GameAction,
  type GameSetup,
  type GameState,
  stepError,
  trapSearchError,
  treasureSearchError,
  treasureSearchNeedsCard,
} from './game'
import { play, setupWith, steps } from './testUtils'

const roomDoor = { id: 'door-a', a: { x: 2, y: 1 }, b: { x: 2, y: 2 } }
/** Walks the single hero from the stairs into room A (through the door on C2–C3) and ends the movement. */
const intoRoomA: GameAction[] = [
  { type: 'startMovement', points: 4 },
  ...steps([1, 0], [2, 0], [2, 1]),
  { type: 'openDoor', doorId: 'door-a' },
  ...steps([2, 2]),
  { type: 'endMovement' },
]

function apply(state: GameState, action: GameAction) {
  const result = applyAction(state, action)
  if (!result.ok) throw new Error(result.reason)
  return result
}

const withItems = (state: GameState, items: string[]): GameState => ({
  ...state,
  heroes: state.heroes.map((h) => ({ ...h, items })),
})

describe('search rules', () => {
  it('heroes cannot search while a monster is in sight', () => {
    const state = play(setupWith({ monsters: [{ id: 'm', type: 'orc', at: { x: 5, y: 0 } }] }), [])
    expect(treasureSearchError(state)).toMatch(/monster is in sight/)
    expect(trapSearchError(state)).toMatch(/monster is in sight/)
  })

  it('treasure can only be searched for in rooms', () => {
    expect(treasureSearchError(play(setupWith(), []))).toMatch(/only be searched for in rooms/)
  })

  it('searching is the action of the turn', () => {
    const state = play(setupWith(), [{ type: 'searchTraps' }])
    expect(state.heroTurn.acted).toBe(true)
    expect(applyAction(state, { type: 'searchTraps' }).ok).toBe(false)
  })
})

describe('treasure search', () => {
  const treasureQuest = { doors: [roomDoor], treasures: [{ id: 'gold', room: 'A', description: 'Gold idol', gold: 50 }] }

  it('the first hero searching finds the quest treasure, without drawing a card', () => {
    const inRoom = play(setupWith(treasureQuest), intoRoomA)
    expect(applyAction(inRoom, { type: 'searchTreasure', draw: { kind: 'hazard' } }).ok).toBe(false)
    const { state, events } = apply(inRoom, { type: 'searchTreasure' })
    expect(events).toContainEqual({ type: 'treasureFound', heroId: 'h1', treasureId: 'gold' })
    expect(state.heroes[0].gold).toBe(50)
    expect(state.heroes[0].items).toEqual(['Gold idol'])
  })

  it('each hero searches a room for treasure only once', () => {
    const state = play(setupWith(treasureQuest), [...intoRoomA, { type: 'searchTreasure' }, { type: 'endTurn' }])
    expect(state.round).toBe(2)
    expect(treasureSearchError(state)).toMatch(/already searched this room/)
  })

  it('without a quest treasure, players draw a card and enter it', () => {
    const inRoom = play(setupWith({ doors: [roomDoor] }), intoRoomA)
    expect(applyAction(inRoom, { type: 'searchTreasure' }).ok).toBe(false)
    expect(apply(inRoom, { type: 'searchTreasure', draw: { kind: 'gold', amount: 25 } }).state.heroes[0].gold).toBe(25)
    expect(apply(inRoom, { type: 'searchTreasure', draw: { kind: 'item', name: 'Potion of healing' } }).state.heroes[0].items).toEqual([
      'Potion of healing',
    ])
  })

  it('a wandering monster appears next to the hero and attacks at once', () => {
    const inRoom = play(setupWith({ doors: [roomDoor] }), intoRoomA)
    const { state, events } = apply(inRoom, { type: 'searchTreasure', draw: { kind: 'wanderingMonster' } })
    const wanderer = state.monsters.find((m) => m.id === 'wandering-1')!

    expect(events).toContainEqual({ type: 'wanderingMonster', monsterId: 'wandering-1' })
    expect(wanderer.type).toBe('orc')
    expect(Math.abs(wanderer.position.x - 2) + Math.abs(wanderer.position.y - 2)).toBe(1)
    expect(state.monsterPlan).toMatchObject({ monsterId: 'wandering-1', targetHeroId: 'h1', attackDice: 3 })
    expect(applyAction(state, { type: 'endTurn' }).ok).toBe(false)

    const after = apply(state, { type: 'resolveMonster', damage: 1 }).state
    expect(after.heroes[0].body).toBe(3)
    expect(after.phase).toBe('heroes')
    expect(after.monsterPlan).toBeNull()
  })

  it("a wandering monster then acts in the monsters' turn like any other monster", () => {
    const inRoom = play(setupWith({ doors: [roomDoor] }), intoRoomA)
    const appeared = apply(inRoom, { type: 'searchTreasure', draw: { kind: 'wanderingMonster' } }).state
    const resolved = apply(appeared, { type: 'resolveMonster', damage: 0 }).state

    const monstersTurn = apply(resolved, { type: 'endTurn' }).state
    expect(monstersTurn.phase).toBe('monsters')
    expect(monstersTurn.monsterPlan).toMatchObject({ monsterId: 'wandering-1', targetHeroId: 'h1' })
  })

  it('a trapped piece of furniture springs on the searcher even if nobody found it first', () => {
    const setup = setupWith({
      doors: [roomDoor],
      furniture: [{ id: 'chest', type: 'chest', at: { x: 3, y: 3 }, width: 1, height: 1 }],
      traps: [{ id: 'chest-trap', type: 'spear', furnitureId: 'chest' }],
    })
    const inRoom = play(setup, intoRoomA)
    expect(treasureSearchNeedsCard(inRoom)).toBe(false)
    expect(applyAction(inRoom, { type: 'searchTreasure', draw: { kind: 'gold', amount: 25 } }).ok).toBe(false)
    const { state, events } = apply(inRoom, { type: 'searchTreasure' })
    expect(events).toContainEqual({ type: 'trapSprung', trapId: 'chest-trap', heroId: 'h1' })
    expect(state.heroes[0].gold).toBe(0)
    expect(state.sprungTraps.has('chest-trap')).toBe(true)
  })
})

describe('trap and secret door search', () => {
  it('reveals the traps and secret doors of the room', () => {
    const secret = { id: 'secret', a: { x: 3, y: 2 }, b: { x: 4, y: 2 }, secret: true }
    const setup = setupWith({ doors: [roomDoor, secret], traps: [{ id: 'pit', type: 'pit', at: { x: 1, y: 3 } }] })
    const { state, events } = apply(play(setup, intoRoomA), { type: 'searchTraps' })
    expect(events).toContainEqual({ type: 'searchResult', heroId: 'h1', trapIds: ['pit'], doorIds: ['secret'] })
    expect(state.discoveredTraps.has('pit')).toBe(true)
    expect(state.revealedDoors.has('secret')).toBe(true)
  })

  it('in a corridor, searches the squares the hero can see', () => {
    const setup = setupWith({
      traps: [
        { id: 'seen', type: 'pit', at: { x: 5, y: 0 } },
        { id: 'unseen', type: 'pit', at: { x: 3, y: 3 } },
      ],
    })
    const state = play(setup, [{ type: 'searchTraps' }])
    expect([...state.discoveredTraps]).toEqual(['seen'])
  })

  it('a known trap still springs on a hero who steps on it', () => {
    const setup = setupWith({ traps: [{ id: 'pit', type: 'pit', at: { x: 1, y: 0 } }] })
    const state = play(setup, [{ type: 'searchTraps' }, { type: 'startMovement', points: 3 }])
    expect(stepError(state, { x: 1, y: 0 })).toBeNull()
    const { events } = apply(state, { type: 'step', to: { x: 1, y: 0 } })
    expect(events).toContainEqual({ type: 'trapSprung', trapId: 'pit', heroId: 'h1' })
  })
})

describe('disarming traps', () => {
  const trapNextToStairs = { traps: [{ id: 'pit', type: 'pit', at: { x: 1, y: 0 } }] }
  const dwarfSetup: GameSetup = { ...setupWith(trapNextToStairs), heroes: [{ id: 'd', name: 'Dwarf', heroClass: 'dwarf' }] }
  const searchThenNextRound: GameAction[] = [{ type: 'searchTraps' }, { type: 'endTurn' }]

  it('the dwarf always disarms a known trap', () => {
    const state = play(dwarfSetup, searchThenNextRound)
    expect(disarmMethod(state)).toBe('always')
    const { state: after, events } = apply(state, { type: 'disarmTrap', trapId: 'pit', success: false })
    expect(events).toContainEqual({ type: 'trapDisarmed', trapId: 'pit' })
    const moving = apply(after, { type: 'startMovement', points: 2 }).state
    expect(stepError(moving, { x: 1, y: 0 })).toBeNull()
  })

  it('other heroes need a tool kit', () => {
    const state = play(setupWith(trapNextToStairs), searchThenNextRound)
    expect(disarmMethod(state)).toBe('impossible')
    expect(applyAction(state, { type: 'disarmTrap', trapId: 'pit', success: true }).ok).toBe(false)
    expect(disarmMethod(withItems(state, ['Tool kit']))).toBe('roll')
  })

  it('a failed roll springs the trap', () => {
    const state = withItems(play(setupWith(trapNextToStairs), searchThenNextRound), ['Tool kit'])
    const { state: after, events } = apply(state, { type: 'disarmTrap', trapId: 'pit', success: false })
    expect(events).toContainEqual({ type: 'trapSprung', trapId: 'pit', heroId: 'h1' })
    expect(after.sprungTraps.has('pit')).toBe(true)
  })
})

describe('sprung traps', () => {
  it('a sprung falling block becomes rubble the hero can leave but nobody can enter', () => {
    const setup = setupWith({ traps: [{ id: 'block', type: 'block', at: { x: 2, y: 0 } }] }, 2)
    const state = play(setup, [
      { type: 'startMovement', points: 3 },
      ...steps([1, 0], [2, 0]),
      { type: 'endMovement' },
      { type: 'endTurn' },
      { type: 'startMovement', points: 3 },
    ])
    expect(stepError(state, { x: 2, y: 0 })).toMatch(/blocked/)

    const nextRound = play(setup, [
      { type: 'startMovement', points: 3 },
      ...steps([1, 0], [2, 0]),
      { type: 'endMovement' },
      { type: 'endTurn' },
      { type: 'endTurn' },
      { type: 'startMovement', points: 3 },
    ])
    expect(stepError(nextRound, { x: 3, y: 0 })).toBeNull()
  })
})
