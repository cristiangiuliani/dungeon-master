import { describe, expect, it } from 'vitest'
import { type Coord, edgeKey, squareKey } from './coords'
import { hasLineOfSight } from './lineOfSight'

const blockers = (walls: [Coord, Coord][] = [], opaque: Coord[] = []) => {
  const wallKeys = new Set(walls.map(([a, b]) => edgeKey(a, b)))
  const opaqueKeys = new Set(opaque.map(squareKey))
  return {
    edgeBlocked: (a: Coord, b: Coord) => wallKeys.has(edgeKey(a, b)),
    squareOpaque: (c: Coord) => opaqueKeys.has(squareKey(c)),
  }
}

describe('line of sight', () => {
  it('sees its own square', () => {
    expect(hasLineOfSight({ x: 2, y: 2 }, { x: 2, y: 2 }, blockers())).toBe(true)
  })

  it('sees along an open straight line', () => {
    expect(hasLineOfSight({ x: 0, y: 0 }, { x: 10, y: 0 }, blockers())).toBe(true)
  })

  it('is blocked by a wall crossed by the line', () => {
    const walls: [Coord, Coord][] = [[{ x: 4, y: 0 }, { x: 5, y: 0 }]]
    expect(hasLineOfSight({ x: 0, y: 0 }, { x: 10, y: 0 }, blockers(walls))).toBe(false)
  })

  it('is blocked by an opaque square in between, but sees the opaque square itself', () => {
    const opaque = [{ x: 3, y: 0 }]
    expect(hasLineOfSight({ x: 0, y: 0 }, { x: 5, y: 0 }, blockers([], opaque))).toBe(false)
    expect(hasLineOfSight({ x: 0, y: 0 }, { x: 3, y: 0 }, blockers([], opaque))).toBe(true)
  })

  it('sees past a grid corner if one of the two detours is open', () => {
    const walls: [Coord, Coord][] = [[{ x: 0, y: 0 }, { x: 1, y: 0 }]]
    expect(hasLineOfSight({ x: 0, y: 0 }, { x: 1, y: 1 }, blockers(walls))).toBe(true)
  })

  it('does not see past a grid corner when both detours are walled', () => {
    const walls: [Coord, Coord][] = [
      [{ x: 0, y: 0 }, { x: 1, y: 0 }],
      [{ x: 0, y: 0 }, { x: 0, y: 1 }],
    ]
    expect(hasLineOfSight({ x: 0, y: 0 }, { x: 1, y: 1 }, blockers(walls))).toBe(false)
  })

  it('is symmetric for a typical diagonal', () => {
    const walls: [Coord, Coord][] = [[{ x: 2, y: 1 }, { x: 2, y: 2 }]]
    const a = { x: 0, y: 0 }
    const b = { x: 5, y: 3 }
    expect(hasLineOfSight(a, b, blockers(walls))).toBe(hasLineOfSight(b, a, blockers(walls)))
  })
})
