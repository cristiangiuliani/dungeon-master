import { type Coord, squareKey, type SquareKey } from './coords'

export type AreaKind = 'room' | 'corridor'

export interface Area {
  readonly id: string
  readonly kind: AreaKind
  readonly squares: readonly Coord[]
}

export interface Board {
  readonly width: number
  readonly height: number
  /** Area id of every square, indexed [y][x]. All corridor squares share CORRIDOR_ID. */
  readonly areaIds: readonly (readonly string[])[]
  readonly areas: ReadonlyMap<string, Area>
}

export const CORRIDOR_ID = '.'

/**
 * Builds a board from a text layout: one string per row, one character per square.
 * '.' is a corridor square; any other character identifies a room.
 */
export function parseBoard(rows: readonly string[]): Board {
  const height = rows.length
  const width = rows[0]?.length ?? 0
  const squaresByArea = new Map<string, Coord[]>()

  const areaIds = rows.map((row, y) => {
    if (row.length !== width) {
      throw new Error(`Board row ${y} has length ${row.length}, expected ${width}`)
    }
    return [...row].map((id, x) => {
      const list = squaresByArea.get(id) ?? []
      list.push({ x, y })
      squaresByArea.set(id, list)
      return id
    })
  })

  const areas = new Map<string, Area>()
  for (const [id, squares] of squaresByArea) {
    areas.set(id, { id, kind: id === CORRIDOR_ID ? 'corridor' : 'room', squares })
  }

  return { width, height, areaIds, areas }
}

export const isOnBoard = (board: Board, c: Coord): boolean =>
  c.x >= 0 && c.y >= 0 && c.x < board.width && c.y < board.height

export const areaIdAt = (board: Board, c: Coord): string => board.areaIds[c.y][c.x]

export const areaAt = (board: Board, c: Coord): Area => {
  const area = board.areas.get(areaIdAt(board, c))
  if (!area) throw new Error(`No area at ${squareKey(c)}`)
  return area
}

/**
 * True when the printed board has a wall between two adjacent squares.
 * Walls separate squares of different areas; corridors are open between themselves.
 */
export const hasBoardWall = (board: Board, a: Coord, b: Coord): boolean =>
  areaIdAt(board, a) !== areaIdAt(board, b)

export const allSquareKeys = (board: Board): SquareKey[] =>
  board.areaIds.flatMap((row, y) => row.map((_, x) => squareKey({ x, y })))
