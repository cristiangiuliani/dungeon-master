import { type Coord, fromSquareKey, neighbors, squareKey, type SquareKey } from './coords'
import { pickOne } from './random'
import { monsterStats } from './rules'
import {
  type GameState,
  heroAt,
  isEdgeClosed,
  isStaticallyBlocked,
  livingHeroes,
  type MonsterPlan,
  monsterAt,
} from './state'

/**
 * Decides one monster's turn (DESIGN.md, module 3, "Monster turn"):
 * - target: the nearest hero by walking distance; ties are broken at random;
 * - if the monster can reach a square next to the target this turn, it moves there and attacks;
 * - otherwise it moves as close as it can, never passing through monsters or heroes.
 * Distances follow open edges only (no walls, no closed doors, no diagonals).
 * If no hero can be reached because other figures block every path, see approachBlocked.
 */
export function planMonster(state: GameState, monsterId: string): { plan: MonsterPlan; rng: number } {
  const monster = state.monsters.find((m) => m.id === monsterId)
  if (!monster) throw new Error(`Unknown monster: ${monsterId}`)
  const stats = monsterStats(state.setup.rules, monster.type)
  const from = monster.position
  const stay = (rng: number) => ({
    plan: { monsterId, from, to: from, targetHeroId: null, attackDice: stats.attack },
    rng,
  })

  const { distance, previous } = walkingDistances(state, from)

  // For each hero, the closest square from which the monster can attack it.
  const options = livingHeroes(state).flatMap((hero) => {
    const attackSquares = neighbors(hero.position)
      .filter((c) => distance.has(squareKey(c)) && !isEdgeClosed(state, c, hero.position))
      .sort((a, b) => distance.get(squareKey(a))! - distance.get(squareKey(b))! || a.y - b.y || a.x - b.x)
    return attackSquares.length > 0 ? [{ hero, square: attackSquares[0], steps: distance.get(squareKey(attackSquares[0]))! }] : []
  })
  if (options.length === 0) return approachBlocked(state, monsterId, stats.move, distance, stay)

  const nearest = Math.min(...options.map((o) => o.steps))
  const { item: chosen, state: rng } = pickOne(
    options.filter((o) => o.steps === nearest),
    state.rng,
  )

  if (chosen.steps <= stats.move) {
    return {
      plan: { monsterId, from, to: chosen.square, targetHeroId: chosen.hero.id, attackDice: stats.attack },
      rng,
    }
  }

  const path = pathTo(previous, from, chosen.square)
  return {
    plan: { monsterId, from, to: path[stats.move], targetHeroId: null, attackDice: stats.attack },
    rng,
  }
}

/**
 * No hero is reachable right now (e.g. other monsters fill the way): pick the nearest hero
 * as if figures were not there, and move to the reachable square that gets closest to it.
 */
function approachBlocked(
  state: GameState,
  monsterId: string,
  move: number,
  walking: ReadonlyMap<SquareKey, number>,
  stay: (rng: number) => { plan: MonsterPlan; rng: number },
): { plan: MonsterPlan; rng: number } {
  const monster = state.monsters.find((m) => m.id === monsterId)!
  const fromKey = squareKey(monster.position)

  const candidates = livingHeroes(state)
    .map((hero) => ({ hero, field: distancesIgnoringFigures(state, hero.position) }))
    .filter((c) => c.field.has(fromKey))
  if (candidates.length === 0) return stay(state.rng)

  const nearest = Math.min(...candidates.map((c) => c.field.get(fromKey)!))
  const { item: chosen, state: rng } = pickOne(
    candidates.filter((c) => c.field.get(fromKey) === nearest),
    state.rng,
  )

  const reachable = [...walking.entries()]
    .filter(([key, steps]) => steps <= move && chosen.field.has(key))
    .map(([key, steps]) => ({ square: fromSquareKey(key), steps, remaining: chosen.field.get(key)! }))
    .sort((a, b) => a.remaining - b.remaining || a.steps - b.steps || a.square.y - b.square.y || a.square.x - b.square.x)

  const best = reachable[0]
  if (!best || best.remaining >= nearest) return stay(rng)
  return { plan: { ...stay(rng).plan, to: best.square }, rng }
}

/** Walking distances from a square, ignoring heroes and monsters (walls, doors and furniture still count). */
function distancesIgnoringFigures(state: GameState, from: Coord): Map<SquareKey, number> {
  const distance = new Map<SquareKey, number>([[squareKey(from), 0]])
  const queue: Coord[] = [from]
  while (queue.length > 0) {
    const current = queue.shift()!
    for (const next of neighbors(current)) {
      const key = squareKey(next)
      if (distance.has(key) || isStaticallyBlocked(state, next) || isEdgeClosed(state, current, next)) continue
      distance.set(key, distance.get(squareKey(current))! + 1)
      queue.push(next)
    }
  }
  return distance
}

/** Breadth-first walking distances from a monster's square over free squares. */
function walkingDistances(state: GameState, from: Coord) {
  const distance = new Map<SquareKey, number>([[squareKey(from), 0]])
  const previous = new Map<SquareKey, SquareKey>()
  const queue: Coord[] = [from]

  while (queue.length > 0) {
    const current = queue.shift()!
    const steps = distance.get(squareKey(current))!
    for (const next of neighbors(current)) {
      const key = squareKey(next)
      if (distance.has(key)) continue
      if (isStaticallyBlocked(state, next) || isEdgeClosed(state, current, next)) continue
      if (heroAt(state, next) || monsterAt(state, next)) continue
      distance.set(key, steps + 1)
      previous.set(key, squareKey(current))
      queue.push(next)
    }
  }

  return { distance, previous }
}

/** Squares from `from` to `to`, both included. */
function pathTo(previous: ReadonlyMap<SquareKey, SquareKey>, from: Coord, to: Coord): Coord[] {
  const path: Coord[] = [to]
  let key = squareKey(to)
  while (key !== squareKey(from)) {
    key = previous.get(key)!
    path.unshift(fromSquareKey(key))
  }
  return path
}
