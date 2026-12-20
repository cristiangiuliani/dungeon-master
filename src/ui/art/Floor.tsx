import { memo, useId } from 'react'
import { CORRIDOR_COLOR, ROOM_COLORS } from '../../data/board'
import type { Board } from '../../engine/board/board'
import { type Coord, squareKey } from '../../engine/board/coords'
import { mix } from './colors'

/** A number from 0 to 1, always the same for a square: the stones do not change between two drawings. */
const noise = ({ x, y }: Coord, salt = 0) => {
  const n = Math.sin(x * 127.1 + y * 311.7 + salt * 74.7) * 43758.5453
  return n - Math.floor(n)
}

const boardSquares = (board: Board): Coord[] => board.areaIds.flatMap((row, y) => row.map((_, x) => ({ x, y })))

/**
 * The stone floor, each room in its colour of the physical board; squares not in `revealed` are
 * dark. Light edges, dark edges and cracks are one path each: the map is redrawn while it moves.
 */
export const Floor = memo(function Floor({ board, revealed }: { board: Board; revealed?: ReadonlySet<string> }) {
  const squares = boardSquares(board)
  const seen = squares.filter((c) => !revealed || revealed.has(squareKey(c)))
  const unseen = squares.filter((c) => revealed && !revealed.has(squareKey(c)))
  return (
    <>
      {unseen.map((c) => (
        <rect key={squareKey(c)} x={c.x} y={c.y} width={1} height={1} fill={mix('#0d1222', '#131a2f', noise(c))} stroke="#070a14" strokeWidth={0.04} />
      ))}
      {seen.map((c) => {
        const room = ROOM_COLORS[board.areaIds[c.y][c.x]]
        const stone = mix(room ?? CORRIDOR_COLOR, '#4b4036', room ? 0.1 : 0.22)
        const n = noise(c)
        return (
          <g key={squareKey(c)}>
            {/* A little larger than the square, so no line shows between two of them. */}
            <rect x={c.x} y={c.y} width={1.01} height={1.01} fill={mix(stone, '#140d08', 0.62)} />
            <rect x={c.x + 0.035} y={c.y + 0.035} width={0.93} height={0.93} rx={0.07} fill={mix(stone, n > 0.5 ? '#ffffff' : '#000000', Math.abs(n - 0.5) * 0.24)} />
          </g>
        )
      })}
      <path d={seen.map((c) => `M${c.x + 0.07} ${c.y + 0.93}V${c.y + 0.07}H${c.x + 0.93}`).join('')} fill="none" stroke="#ffffff" strokeOpacity={0.22} strokeWidth={0.04} />
      <path d={seen.map((c) => `M${c.x + 0.07} ${c.y + 0.94}H${c.x + 0.94}V${c.y + 0.07}`).join('')} fill="none" stroke="#000000" strokeOpacity={0.25} strokeWidth={0.04} />
      <path
        d={seen
          .filter((c) => noise(c) > 0.72)
          .map((c) => `M${c.x + 0.1} ${c.y + 0.3 + noise(c) * 0.2}l0.22 0.1 0.1 -0.06 0.2 0.22`)
          .join('')}
        fill="none"
        stroke="#000000"
        strokeOpacity={0.3}
        strokeWidth={0.025}
      />
    </>
  )
})

/** Squares around a hero lit by their torch. */
const TORCH = 3.4
const ACTIVE_TORCH = 5

/** The dark over the explored squares, and the light around the heroes. It never reaches unexplored squares. */
export function TorchLight({ board, revealed, torches }: { board: Board; revealed: ReadonlySet<string>; torches: readonly { at: Coord; active: boolean }[] }) {
  const id = useId()
  const explored = boardSquares(board)
    .filter((c) => revealed.has(squareKey(c)))
    .map((c) => `M${c.x} ${c.y}h1v1h-1z`)
    .join('')
  const circles = (fill: string, size: number) =>
    torches.map(({ at, active }, i) => (
      <circle key={i} cx={at.x + 0.5} cy={at.y + 0.5} r={(active ? ACTIVE_TORCH : TORCH) * size} fill={fill} />
    ))
  return (
    <g pointerEvents="none">
      <defs>
        <radialGradient id={`${id}-hole`}>
          <stop offset="0" stopColor="#000000" />
          <stop offset="0.55" stopColor="#000000" stopOpacity={0.8} />
          <stop offset="1" stopColor="#000000" stopOpacity={0} />
        </radialGradient>
        <radialGradient id={`${id}-warm`}>
          <stop offset="0" stopColor="#ffab4a" stopOpacity={0.26} />
          <stop offset="1" stopColor="#ff7a1a" stopOpacity={0} />
        </radialGradient>
        <mask id={`${id}-dark`} maskUnits="userSpaceOnUse" x={0} y={0} width={board.width} height={board.height}>
          <rect width={board.width} height={board.height} fill="#ffffff" />
          {circles(`url(#${id}-hole)`, 1)}
        </mask>
        <clipPath id={`${id}-explored`}>
          <path d={explored} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${id}-explored)`}>
        <rect width={board.width} height={board.height} fill="#070a1c" opacity={0.4} mask={`url(#${id}-dark)`} />
        {circles(`url(#${id}-warm)`, 0.8)}
      </g>
    </g>
  )
}
