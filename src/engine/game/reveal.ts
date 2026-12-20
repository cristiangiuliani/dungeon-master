import { areaAt } from '../board/board'
import { type Coord, squareKey } from '../board/coords'
import { hasLineOfSight, type SightBlockers } from '../board/lineOfSight'
import { furnitureSquares } from '../quest/quest'
import { type GameEvent, type GameState, isEdgeClosed, isInPlay, livingHeroes, monsterSquares, rubbleSquares } from './state'

/** Walls, closed doors and rubble block sight; figures and furniture do not. */
export function sightBlockers(state: GameState): SightBlockers {
  const blocked = new Set(rubbleSquares(state).map(squareKey))
  return {
    edgeBlocked: (a: Coord, b: Coord) => isEdgeClosed(state, a, b),
    squareOpaque: (c: Coord) => blocked.has(squareKey(c)),
  }
}

/**
 * Adds everything the living heroes can currently see to the revealed sets.
 * A visible room square reveals the whole room; corridors are revealed square by square.
 */
export function updateReveal(state: GameState): { state: GameState; event: GameEvent | null } {
  const { board, quest } = state.setup
  const blockers = sightBlockers(state)

  const revealedSquares = new Set(state.revealedSquares)
  const newSquares: Coord[] = []
  const reveal = (c: Coord) => {
    const key = squareKey(c)
    if (revealedSquares.has(key)) return
    revealedSquares.add(key)
    newSquares.push(c)
  }

  // Heroes waiting outside the open entrance door look in from the square inside it.
  const waiting = quest.entranceDoor && state.heroes.some((h) => h.outside && isInPlay(h))
  const eyes = [...livingHeroes(state).map((h) => h.position), ...(waiting ? [quest.entranceDoor!] : [])]
  for (const eye of eyes) {
    for (let y = 0; y < board.height; y++) {
      for (let x = 0; x < board.width; x++) {
        const target = { x, y }
        if (revealedSquares.has(squareKey(target))) continue
        if (!hasLineOfSight(eye, target, blockers)) continue
        const area = areaAt(board, target)
        if (area.kind === 'room') area.squares.forEach(reveal)
        else reveal(target)
      }
    }
  }

  const isRevealed = (c: Coord) => revealedSquares.has(squareKey(c))
  const newlyRevealed = <T extends { id: string }>(
    items: readonly T[],
    seen: ReadonlySet<string>,
    visible: (item: T) => boolean,
  ) => items.filter((item) => !seen.has(item.id) && visible(item)).map((item) => item.id)

  const doorIds = newlyRevealed(quest.doors, state.revealedDoors, (d) => !d.secret && (isRevealed(d.a) || isRevealed(d.b)))
  const monsterIds = newlyRevealed(state.monsters, state.revealedMonsters, (m) => !m.dead && monsterSquares(m).some(isRevealed))
  const furnitureIds = newlyRevealed(quest.furniture, state.revealedFurniture, (f) => furnitureSquares(f).some(isRevealed))

  if (newSquares.length === 0 && doorIds.length === 0 && monsterIds.length === 0 && furnitureIds.length === 0) {
    return { state, event: null }
  }

  return {
    state: {
      ...state,
      revealedSquares,
      revealedDoors: new Set([...state.revealedDoors, ...doorIds]),
      revealedMonsters: new Set([...state.revealedMonsters, ...monsterIds]),
      revealedFurniture: new Set([...state.revealedFurniture, ...furnitureIds]),
    },
    event: { type: 'revealed', squares: newSquares, doorIds, monsterIds, furnitureIds },
  }
}
