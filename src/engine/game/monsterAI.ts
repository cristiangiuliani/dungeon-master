import { type Coord, fromSquareKey, neighbors, sameSquare, squareKey, type SquareKey } from '../board/coords'
import { pickOne } from '../random'
import { type MonsterStats, monsterStats } from '../rules'
import {
  type GameState,
  heroAt,
  isEdgeClosed,
  isStaticallyBlocked,
  livingHeroes,
  type MonsterPlan,
  monsterAt,
  type MonsterState,
  touches,
} from './state'

/**
 * Decides one monster's turn (docs/rules/monsters.md):
 * - target: the nearest hero by walking distance; ties are broken at random;
 * - if the monster can reach a square next to the target this turn, it moves there and attacks;
 * - otherwise it moves as close as it can;
 * - it passes through other monsters but never ends on one (decided with the user), and never
 *   passes through heroes.
 * Distances follow open edges only (no walls, no closed doors, no diagonals).
 * If no hero can be reached (heroes block the way, or every square next to them is taken), see approachBlocked.
 */
export function planMonster(state: GameState, monsterId: string): { plan: MonsterPlan; rng: number } {
  const monster = state.monsters.find((m) => m.id === monsterId)
  if (!monster) throw new Error(`Unknown monster: ${monsterId}`)
  const stats = monsterStats(state.setup.rules, monster.type)
  if (monster.tail) return planLargeMonster(state, monster, stats)
  const from = monster.position
  const stay = (rng: number) => ({
    plan: { monsterId, from, to: from, targetHeroId: null, attackDice: stats.attack },
    rng,
  })

  const { distance, previous } = walkingDistances(state, from)
  const canEnd = (c: Coord) => sameSquare(c, from) || !monsterAt(state, c)

  // For each hero, the closest square from which the monster can attack it.
  const options = livingHeroes(state).flatMap((hero) => {
    const attackSquares = neighbors(hero.position)
      .filter((c) => distance.has(squareKey(c)) && canEnd(c) && !isEdgeClosed(state, c, hero.position))
      .sort((a, b) => distance.get(squareKey(a))! - distance.get(squareKey(b))! || a.y - b.y || a.x - b.x)
    return attackSquares.length > 0 ? [{ hero, square: attackSquares[0], steps: distance.get(squareKey(attackSquares[0]))! }] : []
  })
  if (options.length === 0) return approachBlocked(state, monsterId, stats.move, distance, canEnd, stay)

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

  const goal = pathTo(previous, from, chosen.square)[stats.move]
  const to = canEnd(goal) ? goal : closestEnd(state, from, chosen.square, distance, stats.move, canEnd)
  return {
    plan: { monsterId, from, to, targetHeroId: null, attackDice: stats.attack },
    rng,
  }
}

/**
 * The path ends this turn on another monster's square: stop on the free square in reach with the
 * shortest walk left to `target`, or stay when none is closer.
 */
function closestEnd(
  state: GameState,
  from: Coord,
  target: Coord,
  walking: ReadonlyMap<SquareKey, number>,
  move: number,
  canEnd: (c: Coord) => boolean,
): Coord {
  const left = walkingDistances(state, target).distance
  const remaining = (c: Coord) => left.get(squareKey(c)) ?? Infinity
  const ends = [...walking.entries()]
    .filter(([, steps]) => steps <= move)
    .map(([key, steps]) => ({ square: fromSquareKey(key), steps }))
    .filter((e) => canEnd(e.square))
    .sort(
      (a, b) =>
        remaining(a.square) - remaining(b.square) || a.steps - b.steps || a.square.y - b.square.y || a.square.x - b.square.x,
    )
  return remaining(ends[0].square) < remaining(from) ? ends[0].square : from
}

/**
 * A large monster's turn (the dragon; docs/heroes-and-rules-pack.md):
 * - it attacks a hero on any of the 10 squares around its two squares, diagonals included, with
 *   no wall in between;
 * - Draconic Flight: it moves through squares with heroes or monsters but never ends on one, like
 *   a snake: its head follows the path and its tail takes the square the head just left;
 * - it stays and attacks when a hero is already in reach; otherwise it makes the fewest steps that
 *   bring a hero in reach, or gets as close as it can to the nearest hero.
 * The other half of Draconic Flight, moving again after acting, is left to the players.
 */
function planLargeMonster(state: GameState, monster: MonsterState, stats: MonsterStats): { plan: MonsterPlan; rng: number } {
  const head = monster.position
  const tail = monster.tail!
  const own = (c: Coord) => sameSquare(c, head) || sameSquare(c, tail)
  const free = (c: Coord) => own(c) || (!heroAt(state, c) && !monsterAt(state, c))
  const heroesInReach = (h: Coord, t: Coord) =>
    livingHeroes(state).filter((hero) => [h, t].some((c) => touches(state, c, hero.position, true)))

  // Flight: the head's squares by steps, walls, furniture and rubble only in the way.
  const places: { head: Coord; tail: Coord; steps: number }[] = [{ head, tail, steps: 0 }]
  const seen = new Set<SquareKey>([squareKey(head), squareKey(tail)])
  for (let i = 0; i < places.length; i++) {
    const current = places[i]
    if (current.steps === stats.move) continue
    for (const next of neighbors(current.head)) {
      const key = squareKey(next)
      if (seen.has(key) || isStaticallyBlocked(state, next) || isEdgeClosed(state, current.head, next)) continue
      seen.add(key)
      places.push({ head: next, tail: current.head, steps: current.steps + 1 })
    }
  }
  const ends = places.filter((p) => free(p.head) && free(p.tail))
  const plan = (to: { head: Coord; tail: Coord }, targetHeroId: string | null): MonsterPlan => ({
    monsterId: monster.id,
    from: head,
    to: to.head,
    ...(!sameSquare(to.head, head) && { tailTo: to.tail }),
    targetHeroId,
    attackDice: stats.attack,
  })

  const attacks = ends.flatMap((p) => heroesInReach(p.head, p.tail).map((hero) => ({ place: p, hero })))
  if (attacks.length > 0) {
    const fewest = Math.min(...attacks.map((a) => a.place.steps))
    const { item, state: rng } = pickOne(
      attacks.filter((a) => a.place.steps === fewest),
      state.rng,
    )
    return { plan: plan(item.place, item.hero.id), rng }
  }

  const fields = livingHeroes(state).map((hero) => distancesIgnoringFigures(state, hero.position))
  const remaining = (c: Coord) => Math.min(...fields.map((f) => f.get(squareKey(c)) ?? Infinity))
  const best = [...ends].sort(
    (a, b) => remaining(a.head) - remaining(b.head) || a.steps - b.steps || a.head.y - b.head.y || a.head.x - b.head.x,
  )[0]
  if (!best || remaining(best.head) >= remaining(head)) return { plan: plan({ head, tail }, null), rng: state.rng }
  return { plan: plan(best, null), rng: state.rng }
}

/**
 * No hero can be attacked right now (e.g. other figures take every square around them): pick the nearest hero
 * as if figures were not there, and move to the reachable square that gets closest to it.
 */
function approachBlocked(
  state: GameState,
  monsterId: string,
  move: number,
  walking: ReadonlyMap<SquareKey, number>,
  canEnd: (c: Coord) => boolean,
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
    .filter(([key, steps]) => steps <= move && chosen.field.has(key) && canEnd(fromSquareKey(key)))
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

/** Breadth-first walking distances from a square: other monsters can be passed, heroes cannot. */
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
      if (heroAt(state, next)) continue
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
