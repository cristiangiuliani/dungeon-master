import { areaAt } from './board'
import { type Coord, squareKey } from './coords'
import { hasLineOfSight } from './lineOfSight'
import { furnitureSquares } from './quest'
import { type GameEvent, type GameState, isEdgeClosed, livingHeroes } from './state'

/**
 * Adds everything the living heroes can currently see to the revealed sets.
 * A visible room square reveals the whole room; corridors are revealed square by square.
 */
export function updateReveal(state: GameState): { state: GameState; event: GameEvent | null } {
  const { board, quest } = state.setup
  const blocked = new Set(quest.blocked.map(squareKey))
  const blockers = {
    edgeBlocked: (a: Coord, b: Coord) => isEdgeClosed(state, a, b),
    squareOpaque: (c: Coord) => blocked.has(squareKey(c)),
  }

  const revealedSquares = new Set(state.revealedSquares)
  const newSquares: Coord[] = []
  const reveal = (c: Coord) => {
    const key = squareKey(c)
    if (revealedSquares.has(key)) return
    revealedSquares.add(key)
    newSquares.push(c)
  }

  for (const hero of livingHeroes(state)) {
    for (let y = 0; y < board.height; y++) {
      for (let x = 0; x < board.width; x++) {
        const target = { x, y }
        if (revealedSquares.has(squareKey(target))) continue
        if (!hasLineOfSight(hero.position, target, blockers)) continue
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
  const monsterIds = newlyRevealed(state.monsters, state.revealedMonsters, (m) => !m.dead && isRevealed(m.position))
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
