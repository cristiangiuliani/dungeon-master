import type { ReactNode } from 'react'
import type { Board } from '../../engine/board/board'
import type { Coord } from '../../engine/board/coords'
import { edgeSide } from '../../engine/quest/quest'
import { furnitureType } from '../../data/rules'
import styles from './BoardView.module.css'
import { mix } from './colors'
import { drawing } from './figures'
import { FURNITURE_ART } from './furnitureArt'
import { HeroToken, LargeMonsterToken, MonsterToken } from './tokens'

// Pieces in board squares: on the game board, on the quest editor's, and on its tool buttons.

const INK = '#070a12'
const STEPS = 6

/** 2×2 stairs; `label` tells the entrance from the exit when the quest has both. */
export function StairsShape({ at, label }: { at: Coord; label?: string }) {
  return (
    <g>
      {Array.from({ length: STEPS }, (_, i) => (
        <rect
          key={i}
          x={at.x + 0.05}
          y={at.y + 0.05 + (i * 1.9) / STEPS}
          width={1.9}
          height={1.9 / STEPS}
          fill={mix('#a3aecb', '#141a2c', i / (STEPS + 0.5))}
          stroke={INK}
          strokeWidth={0.04}
        />
      ))}
      {label && (
        <text className={styles.stairsLabel} x={at.x + 1} y={at.y + 1.15} {...fitText(label, 1.8, 0.27)}>
          {label}
        </text>
      )}
    </g>
  )
}

/** The walls of the whole board; those between squares not explored yet are `dim`. */
export function Walls({ d, dim = false }: { d: string; dim?: boolean }) {
  return dim ? (
    <path className={styles.wallDim} d={d} />
  ) : (
    <>
      <path className={styles.wall} d={d} />
      <path className={styles.wallTop} d={d} />
    </>
  )
}

/** A door on the edge at (x, y): along the left side of a square when vertical, along its top otherwise. */
export function DoorShape({
  x,
  y,
  vertical,
  secret = false,
  open = false,
  flip = false,
  className,
}: {
  x: number
  y: number
  vertical: boolean
  secret?: boolean
  open?: boolean
  /** The leaves open towards the other side. */
  flip?: boolean
  className?: string
}) {
  const wood = secret ? '#8e44ad' : '#8a5426'
  return (
    <g className={className} transform={`${vertical ? `translate(${x} ${y + 0.5}) rotate(90)` : `translate(${x + 0.5} ${y})`}${flip ? ' scale(1 -1)' : ''}`}>
      {open ? (
        <>
          <rect x={-0.42} y={-0.14} width={0.84} height={0.28} fill="#6d6863" />
          {[-0.5, 0.38].map((left) => (
            <rect key={left} x={left} y={-0.18} width={0.12} height={0.6} fill={wood} stroke={INK} strokeWidth={0.035} />
          ))}
        </>
      ) : (
        <>
          <rect x={-0.45} y={-0.17} width={0.9} height={0.34} rx={0.04} fill={wood} stroke={INK} strokeWidth={0.045} />
          <path d="M-0.2 -0.17V0.17M0 -0.17V0.17M0.2 -0.17V0.17" stroke={INK} strokeWidth={0.03} />
          <path d="M-0.34 -0.15V0.15M0.34 -0.15V0.15" stroke="#aab0b8" strokeWidth={0.06} />
          <circle cx={0.1} cy={0} r={0.05} fill="#e0b64a" />
        </>
      )}
    </g>
  )
}

/**
 * Squeezes a label into `width` board units when its letters (about `letter` units each, bold) would
 * not fit, as words in some languages are longer than "In" and "Out".
 */
function fitText(label: string, width: number, letter: number) {
  return label.length * letter > width ? { textLength: width, lengthAdjust: 'spacingAndGlyphs' as const } : {}
}

/**
 * A door on the edge of the board where the heroes come in or leave: drawn open on the board's
 * outer wall, with its label ("In" or "Out" in English) on the square inside it.
 */
export function EdgeDoorShape({ board, at, label }: { board: Board; at: Coord; label: string }) {
  const side = edgeSide(board.width, board.height, at)
  return (
    <g>
      <DoorShape
        x={side === 'right' ? at.x + 1 : at.x}
        y={side === 'bottom' ? at.y + 1 : at.y}
        vertical={side === 'left' || side === 'right'}
        open
        flip={side === 'left' || side === 'bottom'}
      />
      <text className={styles.edgeDoorLabel} x={at.x + 0.5} y={at.y + 0.62} {...fitText(label, 0.9, 0.24)}>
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

const STONES = [
  ['M0.1 0.5L0.28 0.22L0.52 0.3L0.5 0.56L0.24 0.64Z', '#8089a3'],
  ['M0.5 0.2L0.78 0.14L0.92 0.4L0.72 0.5L0.52 0.4Z', '#6a7390'],
  ['M0.14 0.68L0.4 0.58L0.56 0.78L0.4 0.92L0.16 0.9Z', '#5a627d'],
  ['M0.54 0.56L0.86 0.5L0.92 0.82L0.66 0.92L0.52 0.76Z', '#949db6'],
] as const

export function RubbleShape({ at }: { at: Coord }) {
  return (
    <g transform={`translate(${at.x} ${at.y})`} stroke={INK} strokeWidth={0.04} strokeLinejoin="round">
      {STONES.map(([d, fill]) => (
        <path key={d} d={d} fill={fill} />
      ))}
    </g>
  )
}

export function FurnitureShape({ type, at, width, height, className }: { type: string; at: Coord; width: number; height: number; className?: string }) {
  const { name, width: usual } = furnitureType(type)
  const turned = width !== usual
  return (
    <g className={className} transform={`translate(${at.x} ${at.y})`}>
      <title>{name}</title>
      <rect x={0.2} y={0.22} width={width - 0.22} height={height - 0.22} rx={0.1} opacity={0.4} />
      <g transform={turned ? `translate(${width} 0) rotate(90)` : undefined}>
        {drawing(FURNITURE_ART, type) ?? <rect className={styles.furniture} x={0.1} y={0.1} width={(turned ? height : width) - 0.2} height={(turned ? width : height) - 0.2} rx={0.1} />}
      </g>
    </g>
  )
}

const TRAP_ART: Readonly<Record<string, ReactNode>> = {
  pit: (
    <>
      <rect x={0.2} y={0.2} width={0.6} height={0.6} rx={0.08} fill="#1a0d0a" stroke="#4a1a10" strokeWidth={0.05} />
      <path d="M0.2 0.28Q0.2 0.2 0.28 0.2H0.72Q0.8 0.2 0.8 0.28L0.66 0.38H0.34Z" fill="#5f3024" />
    </>
  ),
  spear: (
    <g stroke="#4a1a10" strokeWidth={0.03} strokeLinejoin="round">
      {[0.26, 0.5, 0.74].map((x) => (
        <path key={x} d={`M${x} 0.16L${x + 0.09} 0.4H${x + 0.03}V0.82H${x - 0.03}V0.4H${x - 0.09}Z`} fill="#e3e7ec" />
      ))}
    </g>
  ),
  fallingBlock: (
    <>
      <path d="M0.24 0.28L0.7 0.22L0.78 0.6L0.6 0.78L0.22 0.7Z" fill="#8089a3" stroke="#2a0a0e" strokeWidth={0.04} strokeLinejoin="round" />
      <path d="M0.4 0.26L0.5 0.46L0.42 0.56L0.56 0.76" fill="none" stroke="#2a0a0e" strokeWidth={0.04} />
    </>
  ),
}

/** A trap, coloured like the quest-map symbols: salmon squares, the falling block dark red. */
export function TrapShape({ at, type }: { at: Coord; type: string }) {
  return (
    <g transform={`translate(${at.x} ${at.y})`}>
      <rect className={type === 'fallingBlock' ? styles.trapBlock : styles.trap} x={0.08} y={0.08} width={0.84} height={0.84} rx={0.1} />
      {drawing(TRAP_ART, type)}
    </g>
  )
}

/** Tokens are drawn on a 100 × 100 box and shown a little smaller than their square. */
const TOKEN_SCALE = 0.0092
const MARGIN = 0.04

export function MonsterShape({ type, label, at, tail }: { type: string; label: string; at: Coord; tail?: Coord }) {
  if (!tail) {
    return (
      <g transform={`translate(${at.x + MARGIN} ${at.y + MARGIN}) scale(${TOKEN_SCALE})`}>
        <MonsterToken type={type} label={label} />
      </g>
    )
  }
  // The head is on the left of the drawing: turned, or mirrored, to have the tail on its square.
  const place =
    tail.x > at.x
      ? `translate(${at.x} ${at.y})`
      : tail.x < at.x
        ? `translate(${at.x + 1} ${at.y}) scale(-1 1)`
        : tail.y > at.y
          ? `translate(${at.x + 1} ${at.y}) rotate(90)`
          : `translate(${at.x} ${at.y + 1}) rotate(-90)`
  return (
    <g transform={`${place} translate(${MARGIN} ${MARGIN}) scale(0.0096 ${TOKEN_SCALE})`}>
      <LargeMonsterToken type={type} label={label} />
    </g>
  )
}

/** A hero's token; `size` below 1 for heroes who share a square. */
export function HeroShape({ at, size = 1, ring, ...hero }: { at: Coord; size?: number; ring?: string; classId: string; portrait?: string; name: string }) {
  return (
    <g transform={`translate(${at.x + 0.5} ${at.y + 0.5}) scale(${TOKEN_SCALE * size}) translate(-50 -50)`}>
      {ring && <circle className={ring} cx={50} cy={50} r={51} />}
      <HeroToken {...hero} />
    </g>
  )
}

export function TreasureShape({ at }: { at: Coord }) {
  return <circle className={styles.treasure} cx={at.x + 0.3} cy={at.y + 0.3} r={0.18} />
}

/** A room's name, written across its top row as on the quest maps. */
export function RoomName({ board, room, name }: { board: Board; room: string; name: string }) {
  const squares = board.areas.get(room)?.squares ?? []
  if (squares.length === 0) return null
  const left = Math.min(...squares.map((c) => c.x))
  const right = Math.max(...squares.map((c) => c.x)) + 1
  const top = Math.min(...squares.map((c) => c.y))
  return (
    <text className={styles.roomName} x={(left + right) / 2} y={top + 0.66}>
      {name}
    </text>
  )
}

/** Width of the title strip on the right of column Z, as on the physical board. */
export const TITLE_STRIP = 2.2

export function TitleStrip({ board }: { board: Board }) {
  const x = board.width + 0.15 + TITLE_STRIP / 2
  const y = board.height / 2
  return (
    <g className={styles.titleStrip}>
      <rect x={board.width + 0.3} y={0} width={TITLE_STRIP - 0.3} height={board.height} rx={0.15} />
      <text x={x} y={y} transform={`rotate(90 ${x} ${y})`}>
        Quest Chronicler
      </text>
    </g>
  )
}
