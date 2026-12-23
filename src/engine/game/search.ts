import { type Message, msg } from '../messages'
import { areaAt } from '../board/board'
import { type Coord, isAdjacent, neighbors, sameSquare, squareKey } from '../board/coords'
import { hasLineOfSight } from '../board/lineOfSight'
import { furnitureSquares, type QuestTrap, type QuestTreasure } from '../quest/quest'
import { pickOne } from '../random'
import { type ActionResult, fail, failWith, succeed } from './result'
import { sightBlockers } from './reveal'
import { heroClassStats, monsterStats } from '../rules'
import {
  actionError,
  activeHero,
  type GameEvent,
  type GameState,
  heroAt,
  type HeroState,
  inPit,
  isArmed,
  isEdgeClosed,
  isStaticallyBlocked,
  livingMonsters,
  monsterSquares,
  type MonsterState,
  monsterAt,
  type TreasureDraw,
} from './state'

// ---------------------------------------------------------------------------
// Search area
// ---------------------------------------------------------------------------

export interface SearchArea {
  /** Identifies the area for the "once per hero per area" rule. */
  readonly key: string
  readonly kind: 'room' | 'corridor'
  readonly roomId: string | null
  readonly squares: readonly Coord[]
}

/**
 * The area a hero searches: the whole room they stand in, or the corridor squares they can see.
 * A corridor area is identified by the hero's square, so moving lets them search a new stretch.
 */
export function searchArea(state: GameState, hero: HeroState): SearchArea {
  const { board } = state.setup
  const area = areaAt(board, hero.position)
  if (area.kind === 'room') {
    return { key: `room:${area.id}`, kind: 'room', roomId: area.id, squares: area.squares }
  }
  const blockers = sightBlockers(state)
  const squares = area.squares.filter((c) => hasLineOfSight(hero.position, c, blockers))
  return { key: `corridor:${squareKey(hero.position)}`, kind: 'corridor', roomId: null, squares }
}

/** Revealed, living monsters the hero can see. */
export function monstersInSight(state: GameState, hero: HeroState): MonsterState[] {
  const blockers = sightBlockers(state)
  return livingMonsters(state).filter(
    (m) => state.revealedMonsters.has(m.id) && monsterSquares(m).some((c) => hasLineOfSight(hero.position, c, blockers)),
  )
}

/** Searching for traps or for secret doors needs no monster in sight. */
function searchError(state: GameState): Message | null {
  const error = actionError(state)
  if (error) return error
  if (monstersInSight(state, activeHero(state)).length > 0) return msg('searchMonsterInSight')
  return null
}

/**
 * A pit is a room of its own for these searches (First Light), and nothing is ever hidden in it:
 * the hero has to climb out first (decided with the user).
 */
const pitSearchError = (state: GameState, what: 'treasure' | 'secret doors') =>
  inPit(state, activeHero(state).position) ? msg(what === 'treasure' ? 'inPitTreasure' : 'inPitSecretDoors') : null

/** Revealed, living monsters inside the active hero's room. */
function monstersInRoom(state: GameState, area: SearchArea): MonsterState[] {
  return livingMonsters(state).filter(
    (m) => state.revealedMonsters.has(m.id) && area.squares.some((s) => monsterSquares(m).some((c) => sameSquare(s, c))),
  )
}

// ---------------------------------------------------------------------------
// Treasure
// ---------------------------------------------------------------------------

/** Searching for treasure: in rooms only, and only with no monster in the room. */
export function treasureSearchError(state: GameState): Message | null {
  const error = actionError(state) ?? pitSearchError(state, 'treasure')
  if (error) return error
  const hero = activeHero(state)
  const area = searchArea(state, hero)
  if (area.kind !== 'room') return msg('treasureOnlyInRooms')
  if (monstersInRoom(state, area).length > 0) return msg('treasureMonsterInRoom')
  if (state.treasureSearches.has(`${hero.id}|${area.key}`)) return msg('alreadySearchedTreasure')
  return null
}

/** The quest treasure waiting in the active hero's room, if any: no card is drawn then. */
export function questTreasureHere(state: GameState): QuestTreasure | undefined {
  const area = searchArea(state, activeHero(state))
  return state.setup.quest.treasures.find((t) => t.room === area.roomId && !state.foundTreasures.has(t.id))
}

/**
 * Whether a treasure search here needs a card from the physical deck. It does not when a trapped
 * piece of furniture springs first, or when the quest places a treasure in the room.
 */
export function treasureSearchNeedsCard(state: GameState): boolean {
  const area = searchArea(state, activeHero(state))
  return !trappedFurnitureIn(state, area) && !questTreasureHere(state)
}

/** Furniture of the given type standing (at least partly) in the area. */
function furnitureIn(state: GameState, area: SearchArea, typeId: string): boolean {
  return state.setup.quest.furniture.some(
    (f) => f.type === typeId && furnitureSquares(f).some((c) => area.squares.some((s) => sameSquare(s, c))),
  )
}

/**
 * Healing hearth (First Light quest book): in a room with a fireplace, a hero who would draw a
 * treasure card may heal 1 body point instead. Offered only to a wounded hero, and only when a card
 * would be drawn (decided with the user).
 */
export function hearthAvailable(state: GameState): boolean {
  if (treasureSearchError(state) || !treasureSearchNeedsCard(state)) return false
  const hero = activeHero(state)
  return furnitureIn(state, searchArea(state, hero), 'fireplace') && hero.body < heroClassStats(state.setup.rules, hero.heroClass).body
}

/**
 * Sly storage (First Light quest book): the first hero to draw a treasure card in a room with a
 * cupboard draws two, resolved in order. A hero healing by the hearth draws nothing, so the two
 * cards wait for the next one who draws (decided with the user).
 */
export function treasureSearchDrawsTwo(state: GameState): boolean {
  if (!treasureSearchNeedsCard(state)) return false
  const area = searchArea(state, activeHero(state))
  return area.roomId !== null && furnitureIn(state, area, 'cupboard') && !state.cupboardsDrawn.has(area.roomId)
}

interface TreasureSearch {
  readonly draw?: TreasureDraw
  readonly secondDraw?: TreasureDraw
  readonly hearth?: boolean
}

export function searchTreasure(state: GameState, search: TreasureSearch): ActionResult {
  const { draw, secondDraw, hearth } = search
  const error = treasureSearchError(state)
  if (error) return failWith(error)
  const hero = activeHero(state)
  const area = searchArea(state, hero)
  const treasure = questTreasureHere(state)
  const drawsTwo = treasureSearchDrawsTwo(state)
  if (hearth) {
    if (!hearthAvailable(state)) return fail('noHearth')
    if (draw || secondDraw) return fail('noCardByHearth')
  } else if (treasureSearchNeedsCard(state)) {
    const drawError = treasureDrawError(draw) ?? (drawsTwo ? treasureDrawError(secondDraw) : null)
    if (drawError) return failWith(drawError)
    if (!drawsTwo && secondDraw) return fail('onlyOneCard')
  } else if (draw || secondDraw) {
    return fail('noCardHere')
  }

  const searched: GameState = {
    ...state,
    treasureSearches: new Set(state.treasureSearches).add(`${hero.id}|${area.key}`),
    heroTurn: { ...state.heroTurn, acted: true },
  }

  if (hearth) {
    return succeed({ ...searched, heroes: updateHero(searched, hero.id, (h) => ({ ...h, body: h.body + 1 })) }, [
      { type: 'hearthHealed', heroId: hero.id },
    ])
  }

  // A trapped piece of furniture springs on the searcher, who finds nothing this time.
  const furnitureTrap = trappedFurnitureIn(state, area)
  if (furnitureTrap) {
    return succeed({ ...searched, sprungTraps: new Set(state.sprungTraps).add(furnitureTrap.id) }, [
      { type: 'trapSprung', trapId: furnitureTrap.id, heroId: hero.id },
    ])
  }

  if (treasure) {
    return succeed(
      {
        ...searched,
        foundTreasures: new Set(state.foundTreasures).add(treasure.id),
        heroes: updateHero(searched, hero.id, (h) => ({
          ...h,
          gold: h.gold + (treasure.gold ?? 0),
          items: [...h.items, treasure.description],
        })),
      },
      [{ type: 'treasureFound', heroId: hero.id, treasureId: treasure.id }],
    )
  }

  if (!drawsTwo) return resolveCard(searched, hero, draw!)
  const first = resolveCard({ ...searched, cupboardsDrawn: new Set(state.cupboardsDrawn).add(area.roomId!) }, hero, draw!)
  if (!first.ok) return first
  const second = resolveCard(first.state, hero, secondDraw!)
  if (!second.ok) return second
  return succeed(second.state, [...first.events, ...second.events])
}

function resolveCard(state: GameState, hero: HeroState, card: TreasureDraw): ActionResult {
  const drawn: GameEvent = { type: 'treasureDrawn', heroId: hero.id, draw: card }
  switch (card.kind) {
    case 'gold':
      return succeed({ ...state, heroes: updateHero(state, hero.id, (h) => ({ ...h, gold: h.gold + card.amount })) }, [drawn])
    case 'item':
      return succeed(
        { ...state, heroes: updateHero(state, hero.id, (h) => ({ ...h, items: [...h.items, card.name.trim()] })) },
        [drawn],
      )
    case 'hazard':
      return succeed(state, [drawn])
    case 'wanderingMonster':
      return placeWanderingMonster(state, hero, drawn)
  }
}

function treasureDrawError(draw: TreasureDraw | undefined): Message | null {
  if (!draw) return msg('drawCard')
  if (draw.kind === 'gold' && (!Number.isInteger(draw.amount) || draw.amount < 0)) return msg('enterGold')
  if (draw.kind === 'item' && draw.name.trim() === '') return msg('enterItemName')
  return null
}

function trappedFurnitureIn(state: GameState, area: SearchArea): QuestTrap | undefined {
  const inArea = (c: Coord) => area.squares.some((s) => sameSquare(s, c))
  return state.setup.quest.traps.find((t) => {
    if (!t.furnitureId || !isArmed(state, t.id)) return false
    const furniture = state.setup.quest.furniture.find((f) => f.id === t.furnitureId)
    return !!furniture && furnitureSquares(furniture).some(inArea)
  })
}

/**
 * The quest's wandering monster appears next to the searching hero (First Light: it does not
 * attack this turn, it acts in the monsters' turn). If every adjacent square is taken, it appears
 * on the nearest free square.
 */
function placeWanderingMonster(state: GameState, hero: HeroState, drawn: GameEvent): ActionResult {
  const { quest, rules } = state.setup
  const adjacent = neighbors(hero.position).filter((c) => isFree(state, c) && !isEdgeClosed(state, hero.position, c))
  const candidates = adjacent.length > 0 ? adjacent : nearestFreeSquares(state, hero.position)
  if (candidates.length === 0) return succeed(state, [drawn])

  const { item: square, state: rng } = pickOne(candidates, state.rng)
  const stats = monsterStats(rules, quest.wanderingMonster)
  const monster: MonsterState = {
    id: `wandering-${state.wanderingCount + 1}`,
    type: quest.wanderingMonster,
    position: square,
    body: stats.body,
    dead: false,
  }
  return succeed(
    {
      ...state,
      rng,
      monsters: [...state.monsters, monster],
      revealedMonsters: new Set(state.revealedMonsters).add(monster.id),
      wanderingCount: state.wanderingCount + 1,
    },
    [drawn, { type: 'wanderingMonster', monsterId: monster.id }],
  )
}

const isFree = (state: GameState, c: Coord) => !isStaticallyBlocked(state, c) && !heroAt(state, c) && !monsterAt(state, c)

/** Free squares at the smallest walking distance from `from` (figures do not block the search). */
function nearestFreeSquares(state: GameState, from: Coord): Coord[] {
  const seen = new Set([squareKey(from)])
  let frontier = [from]
  while (frontier.length > 0) {
    const next: Coord[] = []
    for (const c of frontier) {
      for (const n of neighbors(c)) {
        if (seen.has(squareKey(n)) || isStaticallyBlocked(state, n) || isEdgeClosed(state, c, n)) continue
        seen.add(squareKey(n))
        next.push(n)
      }
    }
    const free = next.filter((c) => isFree(state, c))
    if (free.length > 0) return free
    frontier = next
  }
  return []
}

// ---------------------------------------------------------------------------
// Traps and secret doors
// ---------------------------------------------------------------------------

// Two separate actions, each once per hero per area (First Light, decided with the user).

export function trapSearchError(state: GameState): Message | null {
  const error = searchError(state)
  if (error) return error
  const hero = activeHero(state)
  if (state.trapSearches.has(`${hero.id}|${searchArea(state, hero).key}`)) return msg('alreadySearchedTraps')
  return null
}

export function secretDoorSearchError(state: GameState): Message | null {
  const error = searchError(state) ?? pitSearchError(state, 'secret doors')
  if (error) return error
  const hero = activeHero(state)
  if (state.doorSearches.has(`${hero.id}|${searchArea(state, hero).key}`)) {
    return msg('alreadySearchedDoors')
  }
  return null
}

export function searchTraps(state: GameState): ActionResult {
  const error = trapSearchError(state)
  if (error) return failWith(error)
  const hero = activeHero(state)
  const area = searchArea(state, hero)
  const { quest } = state.setup
  const inArea = (c: Coord) => area.squares.some((s) => sameSquare(s, c))

  // Traps already known are found again: the map does not show them, and they can still spring.
  const trapIds = quest.traps
    .filter((t) => isArmed(state, t.id))
    .filter((t) => {
      if (t.at) return inArea(t.at)
      const furniture = quest.furniture.find((f) => f.id === t.furnitureId)
      return !!furniture && furnitureSquares(furniture).some(inArea)
    })
    .map((t) => t.id)

  return succeed(
    {
      ...state,
      trapSearches: new Set(state.trapSearches).add(`${hero.id}|${area.key}`),
      discoveredTraps: new Set([...state.discoveredTraps, ...trapIds]),
      heroTurn: { ...state.heroTurn, acted: true },
    },
    [{ type: 'searchResult', heroId: hero.id, lookedFor: 'traps', trapIds, doorIds: [] }],
  )
}

export function searchSecretDoors(state: GameState): ActionResult {
  const error = secretDoorSearchError(state)
  if (error) return failWith(error)
  const hero = activeHero(state)
  const area = searchArea(state, hero)
  const inArea = (c: Coord) => area.squares.some((s) => sameSquare(s, c))

  const doorIds = state.setup.quest.doors
    .filter((d) => d.secret && !state.revealedDoors.has(d.id) && (inArea(d.a) || inArea(d.b)))
    .map((d) => d.id)

  return succeed(
    {
      ...state,
      doorSearches: new Set(state.doorSearches).add(`${hero.id}|${area.key}`),
      // A secret door found is placed closed: the heroes open it like any other door.
      revealedDoors: new Set([...state.revealedDoors, ...doorIds]),
      heroTurn: { ...state.heroTurn, acted: true },
    },
    [{ type: 'searchResult', heroId: hero.id, lookedFor: 'secretDoors', trapIds: [], doorIds }],
  )
}

// ---------------------------------------------------------------------------
// Disarming
// ---------------------------------------------------------------------------

/**
 * Discovered, armed traps the active hero can try to disarm: next to them, no wall in between.
 * A floor trap is disarmed by moving onto it, so its square must be free.
 */
export function disarmableTraps(state: GameState): QuestTrap[] {
  if (actionError(state)) return []
  const hero = activeHero(state)
  const reachable = (c: Coord) => isAdjacent(c, hero.position) && !isEdgeClosed(state, c, hero.position)
  return state.setup.quest.traps.filter((t) => {
    if (!state.discoveredTraps.has(t.id) || !isArmed(state, t.id)) return false
    if (t.at) return reachable(t.at) && !heroAt(state, t.at) && !monsterAt(state, t.at)
    const furniture = state.setup.quest.furniture.find((f) => f.id === t.furnitureId)
    return !!furniture && furnitureSquares(furniture).some(reachable)
  })
}

/**
 * How the active hero disarms, rolling one combat die: the Dwarf needs no tool kit and fails
 * only on a black shield; others need a tool kit and fail on a skull.
 */
export function disarmMethod(state: GameState): 'dwarf' | 'toolKit' | 'impossible' {
  const hero = activeHero(state)
  const { rules } = state.setup
  if (heroClassStats(rules, hero.heroClass).disarmsWithoutTools) return 'dwarf'
  const toolKit = rules.toolKitItem.toLowerCase()
  return hero.items.some((i) => i.toLowerCase() === toolKit) ? 'toolKit' : 'impossible'
}

export function disarmTrap(state: GameState, trapId: string, success: boolean): ActionResult {
  const error = actionError(state)
  if (error) return failWith(error)
  if (!disarmableTraps(state).some((t) => t.id === trapId)) return fail('cannotReachTrap')
  const method = disarmMethod(state)
  if (method === 'impossible') return fail('needsToolKit', { tool: state.setup.rules.toolKitItem })

  const hero = activeHero(state)
  const trap = state.setup.quest.traps.find((t) => t.id === trapId)!
  // The hero moves onto a floor trap to disarm it, whatever the outcome.
  const acted: GameState = {
    ...state,
    heroTurn: { ...state.heroTurn, acted: true },
    heroes: trap.at ? updateHero(state, hero.id, (h) => ({ ...h, position: trap.at! })) : state.heroes,
  }
  if (success) {
    return succeed({ ...acted, disarmedTraps: new Set(state.disarmedTraps).add(trapId) }, [{ type: 'trapDisarmed', trapId }])
  }
  return succeed({ ...acted, sprungTraps: new Set(state.sprungTraps).add(trapId) }, [
    { type: 'trapSprung', trapId, heroId: hero.id },
  ])
}

// ---------------------------------------------------------------------------

const updateHero = (state: GameState, heroId: string, update: (h: HeroState) => HeroState) =>
  state.heroes.map((h) => (h.id === heroId ? update(h) : h))
