import { areaAt, isOnBoard } from './board'
import { type Coord, isAdjacent, neighbors, sameSquare } from './coords'
import { planMonster } from './monsterAI'
import { edgeSide, entranceSquares, exitSquares, furnitureSquares, squaresOf2x2, stairsSquares, type Quest, type QuestDoor, upgradeQuest } from './quest'
import { endQuestIfEmpty, followQuest } from './questFlow'
import { type ActionResult, fail, succeed } from './result'
import { updateReveal } from './reveal'
import { heroClassStats, monsterStats, trapStats } from './rules'
import { disarmTrap, searchSecretDoors, searchTraps, searchTreasure } from './search'
import { acceptDeath, drinkPotion, giveItem, pickUp, woundHero } from './potions'
import { castSpell } from './spells'
import { attack, attackOptions, startingItems } from './weapons'
import {
  activeHero,
  type GameAction,
  type GameEvent,
  type GameSetup,
  type GameState,
  heroAt,
  type HeroTurn,
  hurtMonster,
  heroPhaseError,
  isArmed,
  isEdgeClosed,
  isInPlay,
  nobodyInPlay,
  isQuestOver,
  isStaticallyBlocked,
  rubbleSquares,
  livingHeroes,
  type MonsterState,
  monsterAt,
  type MovementState,
} from './state'

export * from './state'
export type { ActionResult } from './result'
export {
  disarmableTraps,
  disarmMethod,
  monstersInSight,
  questTreasureHere,
  hearthAvailable,
  treasureSearchDrawsTwo,
  treasureSearchNeedsCard,
  searchArea,
  secretDoorSearchError,
  trapSearchError,
  treasureSearchError,
} from './search'
export { heroPotions, itemReceivers, reachableDrops, selfHealSpells, twoAttacksError } from './potions'
export { attackOptions, heroWeapons, type AttackOption } from './weapons'
export { castableSpells, heroSpells, inLineOfFire, isSpellCast, spellNeedsDamage, spellTargets } from './spells'

export interface HistoryEntry {
  readonly action: GameAction
  readonly events: readonly GameEvent[]
}

// ---------------------------------------------------------------------------
// Game creation and replay
// ---------------------------------------------------------------------------

export function createGame(original: GameSetup): { state: GameState; events: GameEvent[] } {
  // Games keep the quest as it was saved: one from an older version is read in today's shape.
  const quest = upgradeQuest(original.quest, (room) => original.board.areas.get(room)?.squares ?? [])
  const setup = quest === original.quest ? original : { ...original, quest }
  const { heroes, rules } = setup
  const door = quest.entranceDoor
  const starts = door ? squaresOf2x2(quest.stairs).map(() => door) : stairsSquares(quest)
  if (heroes.length === 0) throw new Error('A game needs at least one hero')
  if (heroes.length > starts.length) throw new Error(`At most ${starts.length} heroes can start on the stairs`)

  const initial: GameState = {
    setup,
    round: 1,
    phase: 'heroes',
    heroes: heroes.map((hero, i) => {
      const stats = heroClassStats(rules, hero.heroClass)
      const items = startingItems({ setup }, hero.heroClass)
      return { ...hero, position: starts[i], ...(door && { outside: true }), body: stats.body, mind: stats.mind, dead: false, gold: 0, items }
    }),
    monsters: quest.monsters.map((m) => ({
      id: m.id,
      type: m.type,
      position: m.at,
      ...(m.tail && { tail: m.tail }),
      body: monsterStats(rules, m.type).body,
      dead: false,
    })),
    activeHeroId: heroes[0].id,
    heroTurn: { moved: false, acted: false },
    movement: null,
    monsterQueue: [],
    monsterPlan: null,
    pendingTrap: null,
    pendingDeath: null,
    droppedItems: [],
    rng: setup.seed,
    revealedSquares: new Set(),
    revealedDoors: new Set(),
    openDoors: new Set(),
    revealedMonsters: new Set(),
    revealedFurniture: new Set(),
    sprungTraps: new Set(),
    discoveredTraps: new Set(),
    disarmedTraps: new Set(),
    foundTreasures: new Set(),
    treasureSearches: new Set(),
    cupboardsDrawn: new Set(),
    trapSearches: new Set(),
    doorSearches: new Set(),
    wanderingCount: 0,
    castSpells: new Set(),
    stunnedMonsters: new Set(),
    asleepMonsters: new Set(),
    nextMovement: new Map(),
    notesRead: new Set(),
    objectiveDone: false,
  }

  const { state: revealed, event } = updateReveal(initial)
  const events: GameEvent[] = event ? [event] : []
  const [state, questEvents] = followQuest(revealed, events)
  return { state, events: [...events, ...questEvents] }
}

/** Rebuilds the state from the action log. Invalid actions in the log are an error. */
export function replay(setup: GameSetup, actions: readonly GameAction[]): { state: GameState; history: HistoryEntry[] } {
  let { state } = createGame(setup)
  const history: HistoryEntry[] = []
  for (const action of actions) {
    const result = applyAction(state, action)
    if (!result.ok) throw new Error(`Invalid action in log (${action.type}): ${result.reason}`)
    state = result.state
    history.push({ action, events: result.events })
  }
  return { state, history }
}

// ---------------------------------------------------------------------------
// Reducer
// ---------------------------------------------------------------------------

export function applyAction(state: GameState, action: GameAction): ActionResult {
  if (isQuestOver(state)) return fail('The quest is over')
  const dying = state.pendingDeath
  if (dying && !DYING_ACTIONS.has(action.type)) return fail('A hero at 0 body points must be saved first, or die')
  if (state.phase === 'heroes' && activeHero(state).outside && !OUTSIDE_ACTIONS.has(action.type)) {
    return fail('The hero must enter the dungeon first')
  }
  const result = reduce(state, action)
  if (!result.ok) return result
  let next = result.state
  // The dying hero was saved or died: play goes on from where the wound stopped it.
  if (dying && !next.pendingDeath) next = resumeAfterDeath(next, dying.resume)
  // Whatever sprang a trap (a step, a search, a failed disarm), its effect is entered next.
  const sprung = result.events.find((e) => e.type === 'trapSprung')
  if (sprung) {
    const from = state.heroes.find((h) => h.id === sprung.heroId)?.position
    next = { ...next, pendingTrap: { trapId: sprung.trapId, heroId: sprung.heroId, ...(from && { from }) } }
  }
  const [followed, questEvents] = followQuest(next, result.events)
  return { ...result, state: followed, events: [...result.events, ...questEvents] }
}

/** What a hero still outside the entrance door can do: come in, or wait. */
const OUTSIDE_ACTIONS: ReadonlySet<GameAction['type']> = new Set(['startMovement', 'endTurn', 'confirmObjective', 'readNote', 'removeMonster'])

/** What can be done while a hero lies at 0 body points: heal (potion or own spell), or die. */
const DYING_ACTIONS: ReadonlySet<GameAction['type']> = new Set(['drinkPotion', 'castSpell', 'acceptDeath'])

function resumeAfterDeath(state: GameState, resume: 'nextHero' | 'nextMonster'): GameState {
  if (nobodyInPlay(state)) return endQuestIfEmpty(state)
  return resume === 'nextHero' ? nextHero(state) : nextMonster(state)
}

function reduce(state: GameState, action: GameAction): ActionResult {
  switch (action.type) {
    case 'startMovement':
      return startMovement(state, action.points)
    case 'step':
      return step(state, action.to)
    case 'endMovement':
      return endMovement(state)
    case 'openDoor':
      return openDoor(state, action.doorId)
    case 'attack':
      return attack(state, action.monsterId, action.damage, action.weapon)
    case 'endTurn':
      return endTurn(state)
    case 'resolveMonster':
      return resolveMonster(state, action.damage)
    case 'resolveTrap':
      return resolveTrap(state, action.damage, action.moveTo)
    case 'jump':
      return jump(state, action.over, action.success)
    case 'searchTreasure':
      return searchTreasure(state, action)
    case 'searchTraps':
      return searchTraps(state)
    case 'searchSecretDoors':
      return searchSecretDoors(state)
    case 'disarmTrap':
      return disarmTrap(state, action.trapId, action.success)
    case 'castSpell':
      return castSpell(state, action.spellId, action.target, action.damage)
    case 'wakeRoll':
      return wakeRoll(state, action.wakes)
    case 'drinkPotion':
      return drinkPotion(state, action.heroId, action.item, action.body)
    case 'giveItem':
    case 'givePotion':
      return giveItem(state, action.toHeroId, action.item)
    case 'pickUp':
      return pickUp(state, action.fromHeroId)
    case 'confirmObjective':
      return confirmObjective(state)
    case 'leaveDungeon':
      return leaveDungeon(state)
    case 'readNote':
      return readNote(state, action.noteId)
    case 'removeMonster':
      return removeMonster(state, action.monsterId)
    case 'acceptDeath':
      return acceptDeath(state)
  }
}

const isDamage = (n: number) => Number.isInteger(n) && n >= 0

/** Heroes roll two movement dice. */
const MOVEMENT_DICE = 2

/**
 * Unthreatened movement (First Light quest book): with no monster on the board (no living monster
 * revealed, decided with the user), each movement die may count as a 4 instead of being rolled.
 * Returns the points to offer, or null while a monster is on the board.
 */
export function unthreatenedPoints(state: GameState): number | null {
  const threatened = state.monsters.some((m) => !m.dead && state.revealedMonsters.has(m.id))
  return threatened ? null : MOVEMENT_DICE * 4
}

function startMovement(state: GameState, points: number): ActionResult {
  const error = heroPhaseError(state)
  if (error) return fail(error)
  if (state.movement) return fail('A movement is already in progress')
  if (state.heroTurn.moved) return fail('This hero has already moved this turn')
  if (!Number.isInteger(points) || points < 1) return fail('Movement points must be a positive whole number')
  const hero = activeHero(state)
  // A Pass Through Rock or Veil of Mist cast on the hero lasts for this one movement, used or not.
  const through = state.nextMovement.get(hero.id)
  const nextMovement = new Map(state.nextMovement)
  nextMovement.delete(hero.id)
  // The two attacks of a Heroic Brew are one action: moving after the first gives up the second.
  const heroTurn: HeroTurn =
    state.heroTurn.twoAttacks === 'second' ? { moved: state.heroTurn.moved, acted: true } : state.heroTurn
  const movement = { heroId: hero.id, points, path: [hero.position], stoppedByTrap: false, ...(through && { through }) }
  if (!hero.outside) return succeed({ ...state, nextMovement, heroTurn, movement })

  // Coming in through the entrance door: the first step lands on the square inside it. A monster
  // there cannot be crossed, so the hero waits; a teammate there can be passed with a second point.
  const door = hero.position
  if (monsterAt(state, door)) return fail('A monster stands inside the entrance door: the hero cannot come in yet')
  if (points < 2 && heroAt(state, door)) return fail('A hero stands inside the entrance door: coming in needs at least 2 movement points')
  const entered: GameState = {
    ...state,
    nextMovement,
    heroes: state.heroes.map((h) => (h.id === hero.id ? { ...h, outside: false } : h)),
    movement: { ...movement, path: [outsideOf(state, door), door] },
  }
  const [landed, events] = landOn(entered, door, hero.id)
  return succeed(landed, [{ type: 'heroEntered', heroId: hero.id, at: door }, ...events])
}

/** The square just outside the board beyond the entrance door, where the hero's path starts. */
function outsideOf(state: GameState, door: Coord): Coord {
  const { width, height } = state.setup.board
  switch (edgeSide(width, height, door)) {
    case 'left':
      return { x: -1, y: door.y }
    case 'right':
      return { x: width, y: door.y }
    case 'top':
      return { x: door.x, y: -1 }
    default:
      return { x: door.x, y: height }
  }
}

function step(state: GameState, to: Coord): ActionResult {
  const error = stepError(state, to)
  if (error) return fail(error)

  // Bumping into something not seen yet (through a wall): it is shown, the hero stays and keeps every step.
  const hidden = hiddenObstacle(state, to)
  if (hidden) {
    const found: GameState =
      hidden.kind === 'furniture'
        ? { ...state, revealedFurniture: new Set(state.revealedFurniture).add(hidden.id) }
        : { ...state, revealedMonsters: new Set(state.revealedMonsters).add(hidden.id) }
    return succeed(found, [
      {
        type: 'revealed',
        squares: [],
        doorIds: [],
        monsterIds: hidden.kind === 'monster' ? [hidden.id] : [],
        furnitureIds: hidden.kind === 'furniture' ? [hidden.id] : [],
      },
    ])
  }

  const movement = state.movement!
  const heroId = movement.heroId
  const moved: GameState = {
    ...state,
    heroes: state.heroes.map((h) => (h.id === heroId ? { ...h, position: to } : h)),
    movement: {
      ...movement,
      path: [...movement.path, to],
      ...(isFreeStep(state.setup.quest, movement.path[movement.path.length - 1], to) && { freeSteps: (movement.freeSteps ?? 0) + 1 }),
    },
  }

  return succeed(...landOn(moved, to, heroId))
}

/**
 * The hero has just entered `square`: an armed trap there springs, and entering a sprung pit
 * means falling into it. Either way the movement stops and the trap's effect is entered next.
 * A trap under a monster does not spring (decided with the user): the monster knows it and keeps
 * it blocked while standing on it, so a hero crossing in a Veil of Mist passes safely.
 */
function landOn(state: GameState, square: Coord, heroId: string): [GameState, GameEvent[]] {
  if (monsterAt(state, square)) return [state, []]
  const trap = state.setup.quest.traps.find(
    (t) => t.at && sameSquare(t.at, square) && (isArmed(state, t.id) || isSprungPit(state, t.id)),
  )
  if (!trap) return [state, []]
  return [
    {
      ...state,
      sprungTraps: new Set(state.sprungTraps).add(trap.id),
      movement: state.movement && { ...state.movement, stoppedByTrap: true },
    },
    [{ type: 'trapSprung', trapId: trap.id, heroId }],
  ]
}

/** A figure standing in a sprung pit rolls one combat die fewer, attacking and defending (at least one). */
export function inPit(state: GameState, square: Coord): boolean {
  return state.setup.quest.traps.some((t) => t.at && sameSquare(t.at, square) && isSprungPit(state, t.id))
}

export const pitDice = (state: GameState, square: Coord, dice: number) => (inPit(state, square) ? Math.max(1, dice - 1) : dice)

const isSprungPit = (state: GameState, trapId: string) => {
  const trap = state.setup.quest.traps.find((t) => t.id === trapId)!
  return state.sprungTraps.has(trapId) && trapStats(state.setup.rules, trap.type).whenSprung === 'stays'
}

/** A trap the hero can try to jump: a known, armed floor trap or a sprung pit (not a fallen block). */
const isJumpable = (state: GameState, trapId: string) =>
  (state.discoveredTraps.has(trapId) && isArmed(state, trapId)) || isSprungPit(state, trapId)

export interface JumpOption {
  readonly trapId: string
  readonly over: Coord
  readonly landing: Coord
}

/** Traps next to the moving hero that can be jumped: two movement points left and a free square beyond. */
export function jumpOptions(state: GameState): JumpOption[] {
  const movement = state.movement
  if (!movement || heroPhaseError(state) || stepsLeft(movement) < 2) return []
  const from = movement.path[movement.path.length - 1]
  return state.setup.quest.traps.flatMap((t) => {
    if (!t.at || !isAdjacent(from, t.at) || !isJumpable(state, t.id)) return []
    const over = t.at
    const landing = { x: 2 * over.x - from.x, y: 2 * over.y - from.y }
    if (isEdgeClosed(state, from, over) || monsterAt(state, over)) return []
    // A jump that uses the last two points cannot land where the hero may not stop.
    if (stepsLeft(movement) === 2 && heroAt(state, landing) && !inPit(state, landing)) return []
    if (!isOnBoard(state.setup.board, landing) || isStaticallyBlocked(state, landing)) return []
    if (isEdgeClosed(state, over, landing) || monsterAt(state, landing)) return []
    return [{ trapId: t.id, over, landing }]
  })
}

/**
 * Jumping costs two movement points. On a skull the hero lands on the trap instead: an armed
 * trap springs and a sprung pit is fallen into.
 */
function jump(state: GameState, over: Coord, success: boolean): ActionResult {
  const option = jumpOptions(state).find((o) => sameSquare(o.over, over))
  if (!option) return fail('There is no trap to jump here')
  const movement = state.movement!
  const heroId = movement.heroId
  const to = success ? option.landing : option.over
  const moved: GameState = {
    ...state,
    heroes: state.heroes.map((h) => (h.id === heroId ? { ...h, position: to } : h)),
    movement: { ...movement, path: success ? [...movement.path, over, option.landing] : [...movement.path, over] },
  }
  return succeed(...landOn(moved, to, heroId))
}

/**
 * Where the hero under a fallen block can step out: ahead or back along the way they came onto
 * it (a step, a failed jump, a failed disarm), never sideways (rulebook), on a free square with no
 * trap that would spring (decided with the user). After Pass Through Rock the square back, across
 * the wall, is not offered: the spell is spent.
 */
export function fallingBlockExits(state: GameState): Coord[] {
  const pending = state.pendingTrap
  if (!pending) return []
  const trap = state.setup.quest.traps.find((t) => t.id === pending.trapId)!
  if (!trap.at || trapStats(state.setup.rules, trap.type).whenSprung !== 'rubble') return []
  const at = trap.at
  const back = pending.from
  const line = back && !sameSquare(back, at) ? [back, { x: 2 * at.x - back.x, y: 2 * at.y - back.y }] : neighbors(at)
  const trapped = (c: Coord) =>
    state.setup.quest.traps.some((t) => t.at && sameSquare(t.at, c) && (isArmed(state, t.id) || isSprungPit(state, t.id)))
  return line.filter(
    (c) =>
      isAdjacent(at, c) &&
      !isStaticallyBlocked(state, c) &&
      !isEdgeClosed(state, at, c) &&
      !heroAt(state, c) &&
      !monsterAt(state, c) &&
      !trapped(c),
  )
}

function endMovement(state: GameState): ActionResult {
  const error = endMovementError(state)
  if (error) return fail(error)
  return succeed({ ...keepPowersIfShutIn(state), movement: null, heroTurn: { ...state.heroTurn, moved: true } })
}

/**
 * A hero who went through a wall into a room with no known door (decided with the user) keeps
 * Pass Through Rock for the next movement too, until they get out: otherwise they would be shut in.
 * Secret doors not found yet count as wall.
 */
function keepPowersIfShutIn(state: GameState): GameState {
  const movement = state.movement
  if (!movement?.through?.walls) return state
  const hero = state.heroes.find((h) => h.id === movement.heroId)!
  if (hero.dead) return state
  const area = areaAt(state.setup.board, hero.position)
  if (area.kind !== 'room') return state
  const inArea = (c: Coord) => areaAt(state.setup.board, c).id === area.id
  const hasDoor = state.setup.quest.doors.some((d) => state.revealedDoors.has(d.id) && (inArea(d.a) || inArea(d.b)))
  if (hasDoor) return state
  const powers = { walls: true, monsters: state.nextMovement.get(hero.id)?.monsters ?? false }
  return { ...state, nextMovement: new Map(state.nextMovement).set(hero.id, powers) }
}

function openDoor(state: GameState, doorId: string): ActionResult {
  const error = heroPhaseError(state)
  if (error) return fail(error)
  const door = state.setup.quest.doors.find((d) => d.id === doorId)
  if (!door) return fail('Unknown door')
  if (!state.revealedDoors.has(doorId)) return fail('This door has not been discovered')
  if (state.openDoors.has(doorId)) return fail('This door is already open')
  const hero = activeHero(state)
  if (!sameSquare(hero.position, door.a) && !sameSquare(hero.position, door.b)) {
    return fail('The hero must stand next to the door')
  }
  return succeed({ ...state, openDoors: new Set(state.openDoors).add(doorId) })
}

function readNote(state: GameState, noteId: string): ActionResult {
  if (!state.setup.quest.notes?.some((n) => n.id === noteId)) return fail('Unknown note')
  if (state.notesRead.has(noteId)) return fail('This note has already been read')
  return succeed({ ...state, notesRead: new Set(state.notesRead).add(noteId) }, [{ type: 'noteShown', noteId }])
}

function confirmObjective(state: GameState): ActionResult {
  const error = heroPhaseError(state)
  if (error) return fail(error)
  if (state.objectiveDone) return fail('The objective is already achieved')
  const goal = state.setup.quest.objective?.goal
  if (goal && goal.kind !== 'other') return fail('The app sees when this objective is achieved')
  return succeed({ ...state, objectiveDone: true }, [{ type: 'objectiveAchieved' }])
}

/**
 * The active hero leaves the dungeon: through the exit once the objective is achieved, or back
 * through the entrance at any time (a retreat). Leaving ends the hero's turn.
 */
function leaveDungeon(state: GameState): ActionResult {
  const error = leaveError(state)
  if (error) return fail(error)
  const hero = activeHero(state)
  const way = state.objectiveDone && onExit(state, hero.position) ? 'exit' : 'entrance'
  const left: GameState = { ...state, heroes: state.heroes.map((h) => (h.id === hero.id ? { ...h, left: way } : h)) }
  const events: GameEvent[] = [{ type: 'heroLeft', heroId: hero.id, way }]
  if (nobodyInPlay(left)) return succeed(endQuestIfEmpty(left), events)
  return succeed(nextHero(left), events)
}

const onExit = (state: GameState, c: Coord) => exitSquares(state.setup.quest).some((s) => sameSquare(s, c))
const onEntrance = (state: GameState, c: Coord) => entranceSquares(state.setup.quest).some((s) => sameSquare(s, c))

/** Why the active hero cannot leave the dungeon now, or null. */
export function leaveError(state: GameState): string | null {
  const error = heroPhaseError(state)
  if (error) return error
  if (state.movement) return 'Finish the movement first'
  const { position, outside } = activeHero(state)
  if (outside) return 'The hero has not entered the dungeon yet'
  if (onEntrance(state, position)) return null
  if (onExit(state, position)) return state.objectiveDone ? null : 'Achieve the objective before leaving through the exit'
  return 'The hero must stand on the exit or the entrance'
}

function endTurn(state: GameState): ActionResult {
  const error = heroPhaseError(state)
  if (error) return fail(error)
  if (state.movement) return fail('Finish the movement first')
  return succeed(nextHero(state))
}

/** Passes the turn to the next living hero; after the last one, the monsters act. */
function nextHero(previous: GameState): GameState {
  // A movement still open here was stopped by a trap.
  const state = keepPowersIfShutIn(previous)
  const index = state.heroes.findIndex((h) => h.id === state.activeHeroId)
  const next = state.heroes.slice(index + 1).find(isInPlay)
  if (next) return { ...state, activeHeroId: next.id, heroTurn: { moved: false, acted: false }, movement: null }

  // All heroes have played: the revealed, living monsters act in quest order.
  const queue = state.monsters.filter((m) => !m.dead && state.revealedMonsters.has(m.id)).map((m) => m.id)
  return nextMonster({ ...state, phase: 'monsters', monsterQueue: queue, monsterPlan: null, movement: null })
}

function resolveMonster(state: GameState, damage: number): ActionResult {
  const plan = state.monsterPlan
  if (!plan) return fail('No monster is acting')
  if (plan.asleep) return fail('Roll to see whether the sleeping monster wakes up first')
  if (!isDamage(damage)) return fail('Damage must be zero or a positive whole number')
  if (!plan.targetHeroId && damage > 0) return fail('This monster attacks nobody')

  const monsters = state.monsters.map((m) =>
    m.id === plan.monsterId ? { ...m, position: plan.to, ...(plan.tailTo && { tail: plan.tailTo }) } : m,
  )
  const [moved, events] = plan.targetHeroId
    ? woundHero({ ...state, monsters, monsterPlan: null }, plan.targetHeroId, damage, 'nextMonster')
    : [{ ...state, monsters, monsterPlan: null }, []]
  if (moved.pendingDeath) return succeed(moved, events)
  if (nobodyInPlay(moved)) return succeed(endQuestIfEmpty(moved), events)
  return succeed(nextMonster(moved), events)
}

/** Applies the damage of the trap that just sprung. A sprung trap always ends the hero's turn. */
function resolveTrap(state: GameState, damage: number, moveTo: Coord | undefined): ActionResult {
  const pending = state.pendingTrap
  if (!pending) return fail('No trap to resolve')
  if (!isDamage(damage)) return fail('Damage must be zero or a positive whole number')

  const exits = fallingBlockExits(state)
  // Out from under a fallen block, ahead or back, even when brought to 0 (they may still be saved).
  // With nowhere to go, the hero stays on the rubble.
  const exit = exits.length > 0 ? moveTo : undefined
  if (exit === undefined && exits.length > 0) return fail('Choose where the hero steps out of the falling block')
  if (exit && !exits.some((c) => sameSquare(c, exit))) return fail('The hero cannot step out there')
  if (!exit && moveTo) return fail('The hero does not move after this trap')

  const moved: GameState = {
    ...state,
    heroes: state.heroes.map((h) => (h.id === pending.heroId ? { ...h, position: exit ?? h.position } : h)),
    pendingTrap: null,
  }
  const [resolved, events] = woundHero(moved, pending.heroId, damage, 'nextHero')
  if (resolved.pendingDeath) return succeed(resolved, events)
  if (nobodyInPlay(resolved)) return succeed(endQuestIfEmpty(resolved), events)
  return succeed(nextHero(resolved), events)
}

/** A sleeping monster wakes on the players' roll and acts at once; otherwise it misses this turn. */
function wakeRoll(state: GameState, wakes: boolean): ActionResult {
  const plan = state.monsterPlan
  if (!plan?.asleep) return fail('No monster is asleep here')
  const rest: GameState = { ...state, monsterPlan: null }
  if (!wakes) return succeed(nextMonster(rest))
  const asleepMonsters = new Set(state.asleepMonsters)
  asleepMonsters.delete(plan.monsterId)
  const awake: GameState = { ...rest, asleepMonsters }
  const { state: planned, acts } = planOrSkip(awake, plan.monsterId)
  return succeed(acts ? planned : nextMonster(planned), [{ type: 'monsterWoke', monsterId: plan.monsterId }])
}

/** Plans the monster; `acts` is false when it would neither move nor attack (the random state still moves on). */
function planOrSkip(state: GameState, monsterId: string): { state: GameState; acts: boolean } {
  const planned = planMonster(state, monsterId)
  const { rng } = planned
  // The monster attacks from where it ends its move: one die fewer from a sprung pit (either square of a large monster).
  const ends = [planned.plan.to, planned.plan.tailTo ?? state.monsters.find((m) => m.id === monsterId)?.tail].filter((c) => c !== undefined)
  const fromPit = ends.some((c) => inPit(state, c))
  const plan = fromPit ? { ...planned.plan, attackDice: Math.max(1, planned.plan.attackDice - 1) } : planned.plan
  const acts = !!plan.targetHeroId || !sameSquare(plan.from, plan.to)
  return { state: { ...state, rng, monsterPlan: acts ? plan : null }, acts }
}

/**
 * The players take a monster off the board at any time (decided with the user): a way out of a
 * situation the rules or the app do not cover, decided at the table. It counts as killed, for the
 * objective too. If it was about to act, the next monster plays.
 */
export function removableMonsters(state: GameState): MonsterState[] {
  if (state.pendingTrap || state.pendingDeath) return []
  return state.monsters.filter((m) => !m.dead && state.revealedMonsters.has(m.id))
}

function removeMonster(state: GameState, monsterId: string): ActionResult {
  if (!removableMonsters(state).some((m) => m.id === monsterId)) return fail('There is no such monster to remove')
  const [removed, events] = hurtMonster(state, monsterId, Infinity)
  if (state.monsterPlan?.monsterId !== monsterId) return succeed(removed, events)
  return succeed(nextMonster({ ...removed, monsterPlan: null }), events)
}

/**
 * Plans the next monster in the queue. Monsters that would neither move nor attack are
 * skipped, and so are those that miss their turn to a spell; a sleeping monster first gets a
 * wake roll. When the queue is empty a new round starts with the first living hero.
 */
function nextMonster(state: GameState): GameState {
  let current = state
  while (current.monsterQueue.length > 0) {
    const [monsterId, ...rest] = current.monsterQueue
    const monster = current.monsters.find((m) => m.id === monsterId)!
    current = { ...current, monsterQueue: rest }
    if (monster.dead) continue
    if (current.stunnedMonsters.has(monsterId)) {
      const stunnedMonsters = new Set(current.stunnedMonsters)
      stunnedMonsters.delete(monsterId)
      current = { ...current, stunnedMonsters }
      continue
    }
    if (current.asleepMonsters.has(monsterId)) {
      const stats = monsterStats(current.setup.rules, monster.type)
      const at = monster.position
      return {
        ...current,
        monsterPlan: { monsterId, from: at, to: at, targetHeroId: null, attackDice: stats.attack, asleep: true },
      }
    }
    const planned = planOrSkip(current, monsterId)
    if (planned.acts) return planned.state
    current = planned.state
  }

  const first = current.heroes.find(isInPlay)!
  return {
    ...current,
    round: current.round + 1,
    phase: 'heroes',
    activeHeroId: first.id,
    heroTurn: { moved: false, acted: false },
    monsterPlan: null,
  }
}

// ---------------------------------------------------------------------------
// Queries used by the UI
// ---------------------------------------------------------------------------

export const stepsLeft = (movement: MovementState): number =>
  movement.stoppedByTrap ? 0 : movement.points - (movement.path.length - 1) + (movement.freeSteps ?? 0)

/**
 * Movement points count from where the hero leaves the stairs: a step between two squares of the
 * same stairs is free, so every hero starts with the same reach wherever they stand on them
 * (decided with the user).
 */
const isFreeStep = (quest: Quest, from: Coord, to: Coord) =>
  [stairsSquares(quest), quest.exit ? squaresOf2x2(quest.exit) : []].some(
    (stairs) => stairs.some((c) => sameSquare(c, from)) && stairs.some((c) => sameSquare(c, to)),
  )

/** Why the active movement cannot step onto `to`, or null if it can. */
export function stepError(state: GameState, to: Coord): string | null {
  const movement = state.movement
  if (!movement) return 'Start a movement first'
  if (stepsLeft(movement) <= 0) return 'No movement points left'
  const from = movement.path[movement.path.length - 1]
  if (!isAdjacent(from, to)) return 'Heroes move one square at a time, without diagonals'
  const { board } = state.setup
  const through = movement.through
  if (!isOnBoard(board, to)) return 'Outside the board'
  if (isEdgeClosed(state, from, to) && !through?.walls) return 'A wall or a closed door is in the way'
  // Not shown as blocked before the hero bumps into it, so the board gives nothing away.
  if (hiddenObstacle(state, to)) return null
  const rubble = isRubble(state, to)
  if (rubble && !through?.walls) return 'The square is blocked'
  if (!rubble && isStaticallyBlocked(state, to)) return 'Furniture is in the way'
  if (monsterAt(state, to) && !through?.monsters) return 'Heroes cannot move through monsters'
  // The last step cannot end where the hero may not stop: a step that reveals something cannot be undone.
  // Heroes may share a square only in a sprung pit (rulebook).
  const teammate = heroAt(state, to) && !inPit(state, to)
  if (stepsLeft(movement) === 1 && (rubble || monsterAt(state, to) || teammate)) return 'The hero has no steps left to move on from there'
  return null
}

const isRubble = (state: GameState, c: Coord) => rubbleSquares(state).some((r) => sameSquare(r, c))

/**
 * Furniture, or a monster the hero cannot cross or stop on, on a square not seen yet: only
 * reachable through a wall with Pass Through Rock. Stepping there shows it and the hero stays.
 */
function hiddenObstacle(state: GameState, to: Coord): { kind: 'furniture' | 'monster'; id: string } | null {
  const furniture = state.setup.quest.furniture.find(
    (f) => !state.revealedFurniture.has(f.id) && furnitureSquares(f).some((c) => sameSquare(c, to)),
  )
  if (furniture) return { kind: 'furniture', id: furniture.id }
  const monster = monsterAt(state, to)
  const movement = state.movement
  const crosses = !!movement?.through?.monsters && stepsLeft(movement) > 1
  if (monster && !state.revealedMonsters.has(monster.id) && !crosses) return { kind: 'monster', id: monster.id }
  return null
}

export function validSteps(state: GameState): Coord[] {
  const movement = state.movement
  if (!movement) return []
  const from = movement.path[movement.path.length - 1]
  return neighbors(from).filter((c) => stepError(state, c) === null)
}

/** Why the active movement cannot end now, or null if it can. */
export function endMovementError(state: GameState): string | null {
  const error = heroPhaseError(state)
  if (error) return error
  const movement = state.movement
  if (!movement) return 'No movement in progress'
  const mover = state.heroes.find((h) => h.id === movement.heroId)!
  // Heroes may share a square only in a sprung pit (rulebook).
  const sharesSquare =
    !inPit(state, mover.position) && livingHeroes(state).some((h) => h.id !== mover.id && sameSquare(h.position, mover.position))
  if (sharesSquare) return 'Heroes can move through teammates but cannot stop on their square'
  if (monsterAt(state, mover.position)) return 'The hero can move through monsters but cannot stop on their square'
  if (isRubble(state, mover.position)) return 'The hero can move through rubble but cannot stop inside it'
  return null
}

/** Monsters the active hero can attack now, adjacent or (with a ranged weapon) in line of fire. */
export function attackableMonsters(state: GameState): MonsterState[] {
  const ids = new Set(attackOptions(state).map((o) => o.monsterId))
  return state.monsters.filter((m) => ids.has(m.id))
}

/**
 * The last action can be undone (to fix input mistakes) only if it showed nothing hidden: undoing
 * must never let players peek (decided with the user).
 */
export function canUndoLast(history: readonly HistoryEntry[]): boolean {
  const last = history[history.length - 1]
  return !!last && !last.events.some(showsHidden)
}

function showsHidden(event: GameEvent): boolean {
  switch (event.type) {
    case 'revealed':
    case 'trapSprung':
    case 'treasureFound':
    case 'noteShown':
      return true
    case 'searchResult':
      return event.trapIds.length > 0 || event.doorIds.length > 0
    default:
      return false
  }
}

/** Revealed, closed doors next to the active hero. */
export function openableDoors(state: GameState): QuestDoor[] {
  if (state.phase !== 'heroes') return []
  const hero = activeHero(state)
  return state.setup.quest.doors.filter(
    (d) =>
      state.revealedDoors.has(d.id) &&
      !state.openDoors.has(d.id) &&
      (sameSquare(d.a, hero.position) || sameSquare(d.b, hero.position)),
  )
}
