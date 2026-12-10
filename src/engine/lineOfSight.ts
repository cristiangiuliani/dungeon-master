import { type Coord, sameSquare } from './coords'

export interface SightBlockers {
  /** True when the edge between two orthogonally adjacent squares blocks sight (wall, closed door). */
  edgeBlocked(a: Coord, b: Coord): boolean
  /** True when a square blocks sight (e.g. rubble). The target square itself is never checked. */
  squareOpaque(c: Coord): boolean
}

/**
 * Line of sight between square centers, walking every square the segment crosses.
 *
 * The walk uses exact integer arithmetic. When the segment passes exactly through a
 * grid corner it can step diagonally: sight passes if at least one of the two
 * orthogonal detours around that corner is clear.
 */
export function hasLineOfSight(from: Coord, to: Coord, blockers: SightBlockers): boolean {
  const nx = Math.abs(to.x - from.x)
  const ny = Math.abs(to.y - from.y)
  const sx = Math.sign(to.x - from.x)
  const sy = Math.sign(to.y - from.y)

  let current = from
  let ix = 0
  let iy = 0

  const canEnter = (a: Coord, b: Coord): boolean =>
    !blockers.edgeBlocked(a, b) && (sameSquare(b, to) || !blockers.squareOpaque(b))

  while (ix < nx || iy < ny) {
    // Compare where the segment crosses the next vertical vs horizontal grid line.
    const crossX = (1 + 2 * ix) * ny
    const crossY = (1 + 2 * iy) * nx

    if (crossX === crossY) {
      const viaX = { x: current.x + sx, y: current.y }
      const viaY = { x: current.x, y: current.y + sy }
      const next = { x: current.x + sx, y: current.y + sy }
      const clearViaX = canEnter(current, viaX) && canEnter(viaX, next)
      const clearViaY = canEnter(current, viaY) && canEnter(viaY, next)
      if (!clearViaX && !clearViaY) return false
      current = next
      ix++
      iy++
    } else if (crossX < crossY) {
      const next = { x: current.x + sx, y: current.y }
      if (!canEnter(current, next)) return false
      current = next
      ix++
    } else {
      const next = { x: current.x, y: current.y + sy }
      if (!canEnter(current, next)) return false
      current = next
      iy++
    }
  }

  return true
}
