import type { Board } from '../engine/board'
import type { Coord } from '../engine/coords'
import { edgeSide } from '../engine/quest'
import styles from './BoardView.module.css'

// Pieces drawn by the quest editor, in board squares: on the board and, at the same scale, on the tool buttons.

/** 2×2 stairs; `label` tells the entrance from the exit when the quest has both. */
export function StairsShape({ at, label }: { at: Coord; label?: string }) {
  return (
    <g className={styles.stairs}>
      <rect x={at.x + 0.05} y={at.y + 0.05} width={1.9} height={1.9} />
      {[0.4, 0.8, 1.2, 1.6].map((dy) => (
        <line key={dy} x1={at.x + 0.1} x2={at.x + 1.9} y1={at.y + dy} y2={at.y + dy} />
      ))}
      {label && (
        <text className={styles.stairsLabel} x={at.x + 1} y={at.y + 1.15}>
          {label}
        </text>
      )}
    </g>
  )
}

/**
 * A door on the edge of the board where the heroes come in or leave: drawn open on the board's
 * outer wall, with "In" or "Out" on the square inside it.
 */
export function EdgeDoorShape({ board, at, label }: { board: Board; at: Coord; label: string }) {
  const side = edgeSide(board.width, board.height, at)
  const vertical = side === 'left' || side === 'right'
  const x = side === 'right' ? at.x + 1 : at.x
  const y = side === 'bottom' ? at.y + 1 : at.y
  return (
    <g>
      {vertical ? (
        <rect className={styles.edgeDoor} x={x - 0.12} y={y + 0.1} width={0.24} height={0.8} />
      ) : (
        <rect className={styles.edgeDoor} x={x + 0.1} y={y - 0.12} width={0.8} height={0.24} />
      )}
      <text className={styles.edgeDoorLabel} x={at.x + 0.5} y={at.y + 0.62}>
        {label}
      </text>
    </g>
  )
}

/** A quest note's letter on a square. */
export function NoteMark({ at, letter, selected = false }: { at: Coord; letter: string; selected?: boolean }) {
  return (
    <g className={selected ? styles.noteSelected : styles.note}>
      <rect x={at.x + 0.12} y={at.y + 0.12} width={0.76} height={0.76} rx={0.12} />
      <text x={at.x + 0.5} y={at.y + 0.64}>
        {letter}
      </text>
    </g>
  )
}

export function RubbleShape({ at }: { at: Coord }) {
  return (
    <g className={styles.rubble}>
      <rect x={at.x + 0.08} y={at.y + 0.08} width={0.84} height={0.84} />
    </g>
  )
}

export function FurnitureShape({ at, width, height, name }: { at: Coord; width: number; height: number; name?: string }) {
  return (
    <g>
      <rect className={styles.furniture} x={at.x + 0.1} y={at.y + 0.1} width={width - 0.2} height={height - 0.2} rx={0.1} />
      {name && (
        <text
          className={styles.furnitureLabel}
          x={at.x + width / 2}
          y={at.y + height / 2 + 0.1}
          transform={height > width ? `rotate(90 ${at.x + width / 2} ${at.y + height / 2})` : undefined}
        >
          {furnitureLabel(name, Math.max(width, height))}
        </text>
      )}
    </g>
  )
}

/**
 * A trap, coloured like the quest-map symbols: salmon squares, the falling block dark red. A
 * small mark tells the type: a pit, a spear, the rubble of a falling block.
 */
export function TrapShape({ at, type }: { at: Coord; type: string }) {
  const { x, y } = at
  return (
    <g className={type === 'fallingBlock' ? styles.trapBlock : styles.trapEditor}>
      <rect x={x + 0.08} y={y + 0.08} width={0.84} height={0.84} rx={0.06} />
      {type === 'pit' && <rect className={styles.trapMark} x={x + 0.3} y={y + 0.3} width={0.4} height={0.4} />}
      {type === 'spear' && <path className={styles.trapMark} d={`M ${x + 0.28} ${y + 0.72} L ${x + 0.72} ${y + 0.28}`} />}
      {type === 'fallingBlock' &&
        [
          [0.32, 0.35],
          [0.6, 0.3],
          [0.45, 0.6],
          [0.7, 0.68],
        ].map(([dx, dy]) => <circle key={`${dx}-${dy}`} className={styles.trapDot} cx={x + dx} cy={y + dy} r={0.06} />)}
    </g>
  )
}

/** A monster's token; a large monster (the dragon) is a long token over its two squares. */
export function MonsterShape({ at, label, tail }: { at: Coord; label: string; tail?: Coord }) {
  if (tail) {
    const x = Math.min(at.x, tail.x)
    const y = Math.min(at.y, tail.y)
    const width = Math.abs(at.x - tail.x) + 1
    const height = Math.abs(at.y - tail.y) + 1
    return (
      <g>
        <rect className={styles.monster} x={x + 0.12} y={y + 0.12} width={width - 0.24} height={height - 0.24} rx={0.38} />
        <text className={styles.tokenLabel} x={x + width / 2} y={y + height / 2 + 0.12}>
          {label}
        </text>
      </g>
    )
  }
  return (
    <g>
      <circle className={styles.monster} cx={at.x + 0.5} cy={at.y + 0.5} r={0.38} />
      <text className={styles.tokenLabel} x={at.x + 0.5} y={at.y + 0.62}>
        {label}
      </text>
    </g>
  )
}

export function TreasureShape({ at }: { at: Coord }) {
  return <circle className={styles.treasure} cx={at.x + 0.3} cy={at.y + 0.3} r={0.18} />
}

/** A door on the edge at (x, y): along the left side of a square when vertical, along its top otherwise. */
export function DoorShape({ x, y, vertical, secret }: { x: number; y: number; vertical: boolean; secret: boolean }) {
  const className = secret ? styles.doorSecret : styles.doorClosed
  return vertical ? (
    <rect className={className} x={x - 0.12} y={y + 0.1} width={0.24} height={0.8} />
  ) : (
    <rect className={className} x={x + 0.1} y={y - 0.12} width={0.8} height={0.24} />
  )
}

/** The furniture's name where it fits, its initials on a single square. */
const furnitureLabel = (name: string, length: number) =>
  length >= 3 ? name : name.split(' ').map((w) => w[0]).join('')

/** A room's name, written across its top row as on the quest maps. */
export function RoomName({ board, room, name }: { board: Board; room: string; name: string }) {
  const squares = board.areas.get(room)?.squares ?? []
  if (squares.length === 0) return null
  const left = Math.min(...squares.map((c) => c.x))
  const right = Math.max(...squares.map((c) => c.x)) + 1
  const top = Math.min(...squares.map((c) => c.y))
  return (
    <text className={styles.roomName} x={(left + right) / 2} y={top + 0.62}>
      {name}
    </text>
  )
}
