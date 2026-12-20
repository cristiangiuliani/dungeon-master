export interface Coord {
  readonly x: number
  readonly y: number
}

/** Stable string key for a square, usable in Sets and Maps. */
export type SquareKey = string

/** Stable string key for the edge shared by two orthogonally adjacent squares. */
export type EdgeKey = string

export const squareKey = (c: Coord): SquareKey => `${c.x},${c.y}`

export const fromSquareKey = (key: SquareKey): Coord => {
  const [x, y] = key.split(',').map(Number)
  return { x, y }
}

export const sameSquare = (a: Coord, b: Coord): boolean => a.x === b.x && a.y === b.y

export const isAdjacent = (a: Coord, b: Coord): boolean =>
  Math.abs(a.x - b.x) + Math.abs(a.y - b.y) === 1

/** Edge keys are order-independent: edgeKey(a, b) === edgeKey(b, a). */
export const edgeKey = (a: Coord, b: Coord): EdgeKey => {
  const [first, second] = a.y < b.y || (a.y === b.y && a.x < b.x) ? [a, b] : [b, a]
  return `${squareKey(first)}|${squareKey(second)}`
}

export const ORTHOGONAL_DIRECTIONS: readonly Coord[] = [
  { x: 0, y: -1 },
  { x: 1, y: 0 },
  { x: 0, y: 1 },
  { x: -1, y: 0 },
]

export const neighbors = (c: Coord): Coord[] =>
  ORTHOGONAL_DIRECTIONS.map((d) => ({ x: c.x + d.x, y: c.y + d.y }))

/** Human-readable label: columns A–Z, rows 1–19 (e.g. "C5"). */
export const squareLabel = (c: Coord): string => `${String.fromCharCode(65 + c.x)}${c.y + 1}`
