import { english } from '../messages'
import { describe, expect, it } from 'vitest'
import {
  applyAction,
  disarmMethod,
  fallingBlockExits,
  jumpOptions,
  secretDoorSearchError,
  type GameAction,
  type GameSetup,
  type GameState,
  stepError,
  trapSearchError,
  treasureSearchError,
  hearthAvailable,
  treasureSearchDrawsTwo,
  treasureSearchNeedsCard,
} from './game'
import { play, setupWith, steps } from '../testUtils'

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
  if (!result.ok) throw new Error(english(result.reason))
  return result
}

const withItems = (state: GameState, items: string[]): GameState => ({
  ...state,
  heroes: state.heroes.map((h) => ({ ...h, items })),
})

describe('search rules', () => {
  it('searching for traps needs no monster in sight', () => {
    const state = play(setupWith({ monsters: [{ id: 'm', type: 'orc', at: { x: 5, y: 0 } }] }), [])
    expect(english(trapSearchError(state))).toMatch(/monster is in sight/)
  })

  it('searching for treasure needs no monster in the room', () => {
    const inRoomWithOrc = play(setupWith({ doors: [roomDoor], monsters: [{ id: 'm', type: 'orc', at: { x: 3, y: 3 } }] }), intoRoomA)
    expect(english(treasureSearchError(inRoomWithOrc))).toMatch(/monster is in the room/)
  })

  it('a monster in sight outside the room does not stop a treasure search', () => {
    const setup = setupWith({ doors: [roomDoor], monsters: [{ id: 'm', type: 'orc', at: { x: 2, y: 0 } }] })
    const state = play(setup, [
      { type: 'startMovement', points: 4 },
      ...steps([0, 1], [1, 1], [2, 1]),
      { type: 'openDoor', doorId: 'door-a' },
      ...steps([2, 2]),
      { type: 'endMovement' },
    ])
    expect(state.revealedMonsters.has('m')).toBe(true)
    expect(english(treasureSearchError(state))).toBeNull()
  })

  it('treasure can only be searched for in rooms', () => {
    expect(english(treasureSearchError(play(setupWith(), [])))).toMatch(/only be searched for in rooms/)
  })

  it('a hero in a pit cannot search for treasure or secret doors, only for traps', () => {
    const setup = setupWith({ doors: [roomDoor], traps: [{ id: 'pit', type: 'pit', at: { x: 2, y: 2 } }] })
    const inPit = play(setup, [...intoRoomA.slice(0, -1), { type: 'resolveTrap', damage: 1 }])
    expect(english(treasureSearchError(inPit))).toMatch(/in a pit/)
    expect(english(secretDoorSearchError(inPit))).toMatch(/in a pit/)
    expect(english(trapSearchError(inPit))).toBeNull()

    const out = play(setup, [
      ...intoRoomA.slice(0, -1),
      { type: 'resolveTrap', damage: 1 },
      { type: 'startMovement', points: 1 },
      ...steps([3, 2]),
      { type: 'endMovement' },
    ])
    expect(english(treasureSearchError(out))).toBeNull()
    expect(english(secretDoorSearchError(out))).toBeNull()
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
    expect(english(treasureSearchError(state))).toMatch(/already searched this room/)
  })

  it('without a quest treasure, players draw a card and enter it', () => {
    const inRoom = play(setupWith({ doors: [roomDoor] }), intoRoomA)
    expect(applyAction(inRoom, { type: 'searchTreasure' }).ok).toBe(false)
    expect(apply(inRoom, { type: 'searchTreasure', draw: { kind: 'gold', amount: 25 } }).state.heroes[0].gold).toBe(25)
    expect(apply(inRoom, { type: 'searchTreasure', draw: { kind: 'item', name: 'Potion of healing' } }).state.heroes[0].items).toEqual([
      'Potion of healing',
    ])
  })

  it('a wandering monster appears next to the hero without attacking', () => {
    const inRoom = play(setupWith({ doors: [roomDoor] }), intoRoomA)
    const { state, events } = apply(inRoom, { type: 'searchTreasure', draw: { kind: 'wanderingMonster' } })
    const wanderer = state.monsters.find((m) => m.id === 'wandering-1')!

    expect(events).toContainEqual({ type: 'wanderingMonster', monsterId: 'wandering-1' })
    expect(wanderer.type).toBe('orc')
    expect(Math.abs(wanderer.position.x - 2) + Math.abs(wanderer.position.y - 2)).toBe(1)
    expect(state.monsterPlan).toBeNull()
    expect(state.phase).toBe('heroes')
    expect(applyAction(state, { type: 'resolveMonster', damage: 1 }).ok).toBe(false)
  })

  it("a wandering monster acts in the monsters' turn like any other monster", () => {
    const inRoom = play(setupWith({ doors: [roomDoor] }), intoRoomA)
    const appeared = apply(inRoom, { type: 'searchTreasure', draw: { kind: 'wanderingMonster' } }).state

    const monstersTurn = apply(appeared, { type: 'endTurn' }).state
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

describe('hearth and cupboard', () => {
  const fireplace = { id: 'fire', type: 'fireplace', at: { x: 1, y: 3 }, width: 3, height: 1 }
  const cupboard = { id: 'cup', type: 'cupboard', at: { x: 1, y: 2 }, width: 1, height: 1 }
  const wounded = (state: GameState): GameState => ({ ...state, heroes: state.heroes.map((h) => ({ ...h, body: 2 })) })

  it('by a fireplace a wounded hero heals 1 body point instead of drawing a card', () => {
    const inRoom = play(setupWith({ doors: [roomDoor], furniture: [fireplace] }), intoRoomA)
    expect(hearthAvailable(inRoom)).toBe(false)
    const hurt = wounded(inRoom)
    expect(hearthAvailable(hurt)).toBe(true)
    expect(applyAction(hurt, { type: 'searchTreasure', hearth: true, draw: { kind: 'hazard' } }).ok).toBe(false)
    const { state, events } = apply(hurt, { type: 'searchTreasure', hearth: true })
    expect(events).toContainEqual({ type: 'hearthHealed', heroId: 'h1' })
    expect(state.heroes[0].body).toBe(3)
    expect(state.heroTurn.acted).toBe(true)
    expect(english(treasureSearchError(state))).not.toBeNull()
  })

  it('the hearth is not offered when no card would be drawn', () => {
    const quest = { doors: [roomDoor], furniture: [fireplace], treasures: [{ id: 'gold', room: 'A', description: 'Gold idol' }] }
    expect(hearthAvailable(wounded(play(setupWith(quest), intoRoomA)))).toBe(false)
  })

  it('the first hero to draw in a room with a cupboard draws two cards, resolved in order', () => {
    const inRoom = play(setupWith({ doors: [roomDoor], furniture: [cupboard] }), intoRoomA)
    expect(treasureSearchDrawsTwo(inRoom)).toBe(true)
    expect(applyAction(inRoom, { type: 'searchTreasure', draw: { kind: 'gold', amount: 10 } }).ok).toBe(false)
    const { state, events } = apply(inRoom, {
      type: 'searchTreasure',
      draw: { kind: 'gold', amount: 10 },
      secondDraw: { kind: 'wanderingMonster' },
    })
    expect(state.heroes[0].gold).toBe(10)
    expect(events.map((e) => e.type)).toEqual(['treasureDrawn', 'treasureDrawn', 'wanderingMonster'])
    expect(state.cupboardsDrawn.has('A')).toBe(true)

    // Whoever draws next in the room draws one card.
    const next: GameState = { ...inRoom, cupboardsDrawn: new Set(['A']) }
    expect(treasureSearchDrawsTwo(next)).toBe(false)
    expect(
      applyAction(next, { type: 'searchTreasure', draw: { kind: 'hazard' }, secondDraw: { kind: 'hazard' } }).ok,
    ).toBe(false)
  })

  it('a hero healing by the hearth leaves the two cupboard cards to the next one who draws', () => {
    const inRoom = wounded(play(setupWith({ doors: [roomDoor], furniture: [fireplace, cupboard] }), intoRoomA))
    const { state } = apply(inRoom, { type: 'searchTreasure', hearth: true })
    expect(state.cupboardsDrawn.size).toBe(0)
  })
})

describe('trap and secret door search', () => {
  it('are two separate actions: one finds the traps, the other the secret doors, placed closed', () => {
    const secret = { id: 'secret', a: { x: 3, y: 2 }, b: { x: 4, y: 2 }, secret: true }
    const setup = setupWith({ doors: [roomDoor, secret], traps: [{ id: 'pit', type: 'pit', at: { x: 1, y: 3 } }] })
    const { state: traps, events } = apply(play(setup, intoRoomA), { type: 'searchTraps' })
    expect(events).toContainEqual({ type: 'searchResult', heroId: 'h1', lookedFor: 'traps', trapIds: ['pit'], doorIds: [] })
    expect(traps.discoveredTraps.has('pit')).toBe(true)
    expect(traps.revealedDoors.has('secret')).toBe(false)
    expect(applyAction(traps, { type: 'searchSecretDoors' }).ok).toBe(false)

    const nextTurn = apply(traps, { type: 'endTurn' }).state
    const { state: doors, events: found } = apply(nextTurn, { type: 'searchSecretDoors' })
    expect(found).toContainEqual({ type: 'searchResult', heroId: 'h1', lookedFor: 'secretDoors', trapIds: [], doorIds: ['secret'] })
    expect(doors.revealedDoors.has('secret')).toBe(true)
    expect(doors.openDoors.has('secret')).toBe(false)
  })

  it('each hero searches an area once for traps and once for secret doors', () => {
    const searched = play(setupWith(), [{ type: 'searchTraps' }, { type: 'endTurn' }])
    expect(english(trapSearchError(searched))).toMatch(/already searched here for traps/)
    expect(english(secretDoorSearchError(searched))).toBeNull()
    const both = play(setupWith(), [{ type: 'searchTraps' }, { type: 'endTurn' }, { type: 'searchSecretDoors' }, { type: 'endTurn' }])
    expect(english(secretDoorSearchError(both))).toMatch(/already searched here for secret doors/)
  })

  it('a trap found in a piece of furniture still springs on a treasure search until it is disarmed', () => {
    const setup = setupWith({
      doors: [roomDoor],
      furniture: [{ id: 'chest', type: 'chest', at: { x: 1, y: 2 }, width: 1, height: 1 }],
      traps: [{ id: 'needle', type: 'spear', furnitureId: 'chest' }],
    })
    const found = play(setup, [...intoRoomA, { type: 'searchTraps' }, { type: 'endTurn' }])
    expect(found.discoveredTraps.has('needle')).toBe(true)
    const { events } = apply(found, { type: 'searchTreasure' })
    expect(events).toContainEqual({ type: 'trapSprung', trapId: 'needle', heroId: 'h1' })
  })

  it('a later search finds again a trap already known and not disarmed', () => {
    const setup = setupWith({ traps: [{ id: 'pit', type: 'pit', at: { x: 5, y: 0 } }] }, 2)
    const first = play(setup, [{ type: 'searchTraps' }, { type: 'endTurn' }])
    const { events } = apply(first, { type: 'searchTraps' })
    expect(events).toContainEqual({ type: 'searchResult', heroId: 'h2', lookedFor: 'traps', trapIds: ['pit'], doorIds: [] })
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
    expect(english(stepError(state, { x: 1, y: 0 }))).toBeNull()
    const { events } = apply(state, { type: 'step', to: { x: 1, y: 0 } })
    expect(events).toContainEqual({ type: 'trapSprung', trapId: 'pit', heroId: 'h1' })
  })
})

describe('jumping traps', () => {
  const knownPit = setupWith({ traps: [{ id: 'pit', type: 'pit', at: { x: 2, y: 0 } }] })
  // The step onto the other stairs square is free: `points` are those the hero has next to the pit, plus one.
  const nextToPit = (points: number): GameAction[] => [
    { type: 'searchTraps' },
    { type: 'startMovement', points: points - 1 },
    ...steps([1, 0]),
  ]

  it('a known trap can be jumped with two movement points left', () => {
    const state = play(knownPit, nextToPit(4))
    expect(jumpOptions(state)).toEqual([{ trapId: 'pit', over: { x: 2, y: 0 }, landing: { x: 3, y: 0 } }])
    const after = apply(state, { type: 'jump', over: { x: 2, y: 0 }, success: true }).state
    expect(after.heroes[0].position).toEqual({ x: 3, y: 0 })
    expect(after.movement!.path).toHaveLength(4)
    expect(after.sprungTraps.has('pit')).toBe(false)
  })

  it('on a skull the hero lands on the trap and it springs', () => {
    const { state, events } = apply(play(knownPit, nextToPit(4)), { type: 'jump', over: { x: 2, y: 0 }, success: false })
    expect(state.heroes[0].position).toEqual({ x: 2, y: 0 })
    expect(events).toContainEqual({ type: 'trapSprung', trapId: 'pit', heroId: 'h1' })
    expect(state.pendingTrap).toMatchObject({ trapId: 'pit', heroId: 'h1' })
  })

  it('with one movement point left a trap cannot be jumped', () => {
    expect(jumpOptions(play(knownPit, nextToPit(2)))).toEqual([])
  })

  it('a jump with the last two points cannot land on a teammate', () => {
    const setup = setupWith({ traps: [{ id: 'pit', type: 'pit', at: { x: 2, y: 1 } }] }, 2)
    const teammateBeyond: GameAction[] = [
      { type: 'searchTraps' },
      { type: 'endTurn' },
      { type: 'startMovement', points: 4 },
      ...steps([2, 0], [3, 0], [3, 1]),
      { type: 'endMovement' },
      { type: 'endTurn' },
    ]
    const withTwo = play(setup, [...teammateBeyond, { type: 'startMovement', points: 2 }, ...steps([1, 0], [1, 1])])
    expect(jumpOptions(withTwo)).toEqual([])
    const withThree = play(setup, [...teammateBeyond, { type: 'startMovement', points: 3 }, ...steps([1, 0], [1, 1])])
    expect(jumpOptions(withThree)).toEqual([{ trapId: 'pit', over: { x: 2, y: 1 }, landing: { x: 3, y: 1 } }])
  })

  it('any number of heroes may share the square of a sprung pit', () => {
    const setup = setupWith({ traps: [{ id: 'pit', type: 'pit', at: { x: 2, y: 0 } }] }, 3)
    const firstInPit = play(setup, [{ type: 'startMovement', points: 3 }, ...steps([1, 0], [2, 0]), { type: 'resolveTrap', damage: 0 }])
    const moving = apply(firstInPit, { type: 'startMovement', points: 1 }).state
    expect(english(stepError(moving, { x: 2, y: 0 }))).toBeNull()
    const all = play(setup, [
      { type: 'startMovement', points: 3 },
      ...steps([1, 0], [2, 0]),
      { type: 'resolveTrap', damage: 0 },
      { type: 'startMovement', points: 1 },
      ...steps([2, 0]),
      { type: 'resolveTrap', damage: 0 },
      { type: 'startMovement', points: 4 },
      ...steps([1, 1], [2, 1], [2, 0]),
      { type: 'resolveTrap', damage: 0 },
    ])
    expect(all.heroes.map((h) => h.position)).toEqual([
      { x: 2, y: 0 },
      { x: 2, y: 0 },
      { x: 2, y: 0 },
    ])
  })

  it('a hidden trap cannot be jumped', () => {
    expect(jumpOptions(play(knownPit, [{ type: 'startMovement', points: 4 }, ...steps([1, 0])]))).toEqual([])
  })

  it('a sprung pit stays: it can be jumped, and stepping into it means falling in', () => {
    const inPitThenOut: GameAction[] = [
      { type: 'startMovement', points: 4 },
      ...steps([1, 0], [2, 0]),
      { type: 'resolveTrap', damage: 1 },
      { type: 'startMovement', points: 4 },
      ...steps([3, 0], [4, 0]),
      { type: 'endMovement' },
      { type: 'endTurn' },
      { type: 'startMovement', points: 4 },
      ...steps([3, 0]),
    ]
    const state = play(knownPit, inPitThenOut)
    expect(jumpOptions(state)).toEqual([{ trapId: 'pit', over: { x: 2, y: 0 }, landing: { x: 1, y: 0 } }])
    const { events } = apply(state, { type: 'step', to: { x: 2, y: 0 } })
    expect(events).toContainEqual({ type: 'trapSprung', trapId: 'pit', heroId: 'h1' })
  })
})

describe('disarming traps', () => {
  const trapNextToStairs = { traps: [{ id: 'pit', type: 'pit', at: { x: 1, y: 0 } }] }
  const dwarfSetup: GameSetup = { ...setupWith(trapNextToStairs), heroes: [{ id: 'd', name: 'Dwarf', heroClass: 'dwarf' }] }
  const searchThenNextRound: GameAction[] = [{ type: 'searchTraps' }, { type: 'endTurn' }]

  it('the dwarf needs no tool kit: the hero moves onto the trap and disarms it', () => {
    const state = play(dwarfSetup, searchThenNextRound)
    expect(disarmMethod(state)).toBe('dwarf')
    const { state: after, events } = apply(state, { type: 'disarmTrap', trapId: 'pit', success: true })
    expect(events).toContainEqual({ type: 'trapDisarmed', trapId: 'pit' })
    expect(after.heroes[0].position).toEqual({ x: 1, y: 0 })
  })

  it('a disarmed trap is gone: its square is a normal one again', () => {
    const disarmed = apply(play(dwarfSetup, searchThenNextRound), { type: 'disarmTrap', trapId: 'pit', success: true }).state
    const moving = [{ type: 'endTurn' }, { type: 'startMovement', points: 4 }, ...steps([2, 0])] as GameAction[]
    const beside = moving.reduce((state, action) => apply(state, action).state, disarmed)
    expect(jumpOptions(beside)).toEqual([])
    const { state: back, events } = apply(beside, { type: 'step', to: { x: 1, y: 0 } })
    expect(events.some((e) => e.type === 'trapSprung')).toBe(false)
    const searched = apply(apply(back, { type: 'endMovement' }).state, { type: 'searchTraps' })
    expect(searched.events).toContainEqual({ type: 'searchResult', heroId: 'd', lookedFor: 'traps', trapIds: [], doorIds: [] })
  })

  it('the dwarf fails on a black shield and the trap springs', () => {
    const state = play(dwarfSetup, searchThenNextRound)
    const { state: after, events } = apply(state, { type: 'disarmTrap', trapId: 'pit', success: false })
    expect(events).toContainEqual({ type: 'trapSprung', trapId: 'pit', heroId: 'd' })
    expect(after.heroes[0].position).toEqual({ x: 1, y: 0 })
  })

  it('other heroes need a tool kit', () => {
    const state = play(setupWith(trapNextToStairs), searchThenNextRound)
    expect(disarmMethod(state)).toBe('impossible')
    expect(applyAction(state, { type: 'disarmTrap', trapId: 'pit', success: true }).ok).toBe(false)
    expect(disarmMethod(withItems(state, ['Tool kit']))).toBe('toolKit')
  })

  it('a failed roll springs the trap', () => {
    const state = withItems(play(setupWith(trapNextToStairs), searchThenNextRound), ['Tool kit'])
    const { state: after, events } = apply(state, { type: 'disarmTrap', trapId: 'pit', success: false })
    expect(events).toContainEqual({ type: 'trapSprung', trapId: 'pit', heroId: 'h1' })
    expect(after.sprungTraps.has('pit')).toBe(true)
    expect(after.pendingTrap).toMatchObject({ trapId: 'pit', heroId: 'h1' })
  })
})

describe('sprung traps', () => {
  it('the effect of a sprung trap is entered, then the hero\'s turn ends', () => {
    const onPit = play(setupWith({ traps: [{ id: 'pit', type: 'pit', at: { x: 2, y: 0 } }] }, 2), [
      { type: 'startMovement', points: 3 },
      ...steps([1, 0], [2, 0]),
    ])
    expect(onPit.pendingTrap).toMatchObject({ trapId: 'pit', heroId: 'h1' })
    expect(applyAction(onPit, { type: 'endMovement' }).ok).toBe(false)

    const after = apply(onPit, { type: 'resolveTrap', damage: 1 }).state
    expect(after.heroes[0].body).toBe(3)
    expect(after.pendingTrap).toBeNull()
    expect(after.activeHeroId).toBe('h2')
  })

  it('a falling block: the hero steps out ahead or back, and the square stays blocked', () => {
    const setup = setupWith({ traps: [{ id: 'block', type: 'block', at: { x: 2, y: 0 } }] })
    const sprung = play(setup, [{ type: 'startMovement', points: 3 }, ...steps([1, 0], [2, 0])])
    expect(fallingBlockExits(sprung)).toContainEqual({ x: 3, y: 0 })
    expect(applyAction(sprung, { type: 'resolveTrap', damage: 1 }).ok).toBe(false)

    const after = apply(sprung, { type: 'resolveTrap', damage: 1, moveTo: { x: 3, y: 0 } }).state
    expect(after.heroes[0].position).toEqual({ x: 3, y: 0 })
    const moving = apply(after, { type: 'startMovement', points: 2 }).state
    expect(english(stepError(moving, { x: 2, y: 0 }))).toMatch(/blocked/)
    expect(jumpOptions(moving)).toEqual([])
  })

  it('the hero under a falling block steps out ahead or back, never sideways', () => {
    const setup = setupWith({ traps: [{ id: 'block', type: 'block', at: { x: 2, y: 0 } }] })
    const sprung = play(setup, [{ type: 'startMovement', points: 3 }, ...steps([1, 0], [2, 0])])
    expect(fallingBlockExits(sprung)).toHaveLength(2)
    expect(fallingBlockExits(sprung)).toEqual(expect.arrayContaining([{ x: 1, y: 0 }, { x: 3, y: 0 }]))
    expect(applyAction(sprung, { type: 'resolveTrap', damage: 1, moveTo: { x: 2, y: 1 } }).ok).toBe(false)
  })

  it('a falling block sprung by a failed disarm: the hero steps out ahead or back from where they stood', () => {
    const block = { id: 'block', type: 'block', at: { x: 1, y: 0 } }
    const dwarf: GameSetup = { ...setupWith({ traps: [block] }), heroes: [{ id: 'd', name: 'Dwarf', heroClass: 'dwarf' }] }
    const sprung = play(dwarf, [{ type: 'searchTraps' }, { type: 'endTurn' }, { type: 'disarmTrap', trapId: 'block', success: false }])
    expect(fallingBlockExits(sprung)).toEqual(expect.arrayContaining([{ x: 0, y: 0 }, { x: 2, y: 0 }]))
    expect(fallingBlockExits(sprung)).toHaveLength(2)
  })

  it('the hero under a falling block is not offered a square with a trap', () => {
    const traps = [
      { id: 'block', type: 'block', at: { x: 2, y: 0 } },
      { id: 'spear', type: 'spear', at: { x: 3, y: 0 } },
    ]
    const sprung = play(setupWith({ traps }), [{ type: 'startMovement', points: 3 }, ...steps([1, 0], [2, 0])])
    expect(fallingBlockExits(sprung)).toEqual([{ x: 1, y: 0 }])
  })

  it('a hero brought to 0 by a falling block still steps out, as they may be saved', () => {
    const setup = setupWith({ traps: [{ id: 'block', type: 'block', at: { x: 2, y: 0 } }] })
    const sprung = play(setup, [{ type: 'startMovement', points: 3 }, ...steps([1, 0], [2, 0])])
    const after = apply(sprung, { type: 'resolveTrap', damage: 4, moveTo: { x: 3, y: 0 } }).state
    expect(after.heroes[0].position).toEqual({ x: 3, y: 0 })
    expect(applyAction(sprung, { type: 'resolveTrap', damage: 4 }).ok).toBe(false)
  })

  it('a spear trap is gone once sprung', () => {
    const setup = setupWith({ traps: [{ id: 'spear', type: 'spear', at: { x: 2, y: 0 } }] })
    const state = play(setup, [
      { type: 'startMovement', points: 3 },
      ...steps([1, 0], [2, 0]),
      { type: 'resolveTrap', damage: 0 },
      { type: 'startMovement', points: 3 },
      ...steps([3, 0]),
    ])
    const { events } = apply(state, { type: 'step', to: { x: 2, y: 0 } })
    expect(events.some((e) => e.type === 'trapSprung')).toBe(false)
  })

  it('a hero killed by a trap falls and the turn passes on', () => {
    const setup = setupWith({ traps: [{ id: 'pit', type: 'pit', at: { x: 2, y: 0 } }] }, 2)
    const sprung = play(setup, [{ type: 'startMovement', points: 3 }, ...steps([1, 0], [2, 0])])
    const { state, events } = apply(sprung, { type: 'resolveTrap', damage: 4 })
    expect(events).toContainEqual({ type: 'heroDied', heroId: 'h1' })
    expect(state.activeHeroId).toBe('h2')
    expect(state.movement).toBeNull()
  })
})
