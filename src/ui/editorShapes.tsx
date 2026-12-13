import type { Coord } from '../engine/coords'
import styles from './BoardView.module.css'

// Pieces drawn by the quest editor, in board squares: on the board and, at the same scale, on the tool buttons.

export function StairsShape({ at }: { at: Coord }) {
  return (
    <g className={styles.stairs}>
      <rect x={at.x + 0.05} y={at.y + 0.05} width={1.9} height={1.9} />
      {[0.4, 0.8, 1.2, 1.6].map((dy) => (
        <line key={dy} x1={at.x + 0.1} x2={at.x + 1.9} y1={at.y + dy} y2={at.y + dy} />
      ))}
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

export function TrapShape({ at }: { at: Coord }) {
  return (
    <path
      className={styles.trapEditor}
      d={`M ${at.x + 0.5} ${at.y + 0.15} L ${at.x + 0.85} ${at.y + 0.8} L ${at.x + 0.15} ${at.y + 0.8} Z`}
    />
  )
}

export function MonsterShape({ at, label }: { at: Coord; label: string }) {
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
