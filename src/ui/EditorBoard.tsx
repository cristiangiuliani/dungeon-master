import { type PointerEvent, useRef } from 'react'
import { CORRIDOR_COLOR, ROOM_COLORS } from '../data/board'
import { furnitureType, monsterType } from '../data/rules'
import { type Board, hasBoardWall, isOnBoard } from '../engine/board'
import { type Coord, edgeKey, squareKey } from '../engine/coords'
import type { Quest, QuestDoor } from '../engine/quest'
import styles from './BoardView.module.css'

/** A tap on the editor board: the square, and the wall next to it when the tap is close to an edge. */
export interface EditorTap {
  readonly square: Coord
  readonly edge: readonly [Coord, Coord] | null
}

interface EditorBoardProps {
  readonly board: Board
  readonly quest: Quest
  /** Room whose treasure is being edited, outlined. */
  readonly selectedRoom: string | null
  readonly onTap: (tap: EditorTap) => void
}

const COLUMN_LABELS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
const TITLE_STRIP = 2.2
/** How close to an edge (in squares) a tap must be to pick the wall rather than the square. */
const EDGE_ZONE = 0.25

/** The whole quest, nothing hidden: what the quest editor shows and edits. */
export function EditorBoard({ board, quest, selectedRoom, onTap }: EditorBoardProps) {
  const svgRef = useRef<SVGSVGElement>(null)

  const onPointerDown = (e: PointerEvent<SVGSVGElement>) => {
    const ctm = svgRef.current?.getScreenCTM()
    if (!ctm) return
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse())
    const square = { x: Math.floor(p.x), y: Math.floor(p.y) }
    if (!isOnBoard(board, square)) return
    const fx = p.x - square.x
    const fy = p.y - square.y
    const distances: [number, Coord][] = [
      [fx, { x: square.x - 1, y: square.y }],
      [1 - fx, { x: square.x + 1, y: square.y }],
      [fy, { x: square.x, y: square.y - 1 }],
      [1 - fy, { x: square.x, y: square.y + 1 }],
    ]
    const [distance, neighbor] = distances.reduce((best, d) => (d[0] < best[0] ? d : best))
    const edge = distance < EDGE_ZONE && isOnBoard(board, neighbor) ? ([square, neighbor] as const) : null
    onTap({ square, edge })
  }

  const squares: Coord[] = board.areaIds.flatMap((row, y) => row.map((_, x) => ({ x, y })))
  const doorByEdge = new Map(quest.doors.map((d) => [edgeKey(d.a, d.b), d]))
  const walls: { key: string; x1: number; y1: number; x2: number; y2: number }[] = []
  const doors: { door: QuestDoor; vertical: boolean; x: number; y: number }[] = []
  for (const c of squares) {
    for (const [n, vertical] of [
      [{ x: c.x + 1, y: c.y }, true],
      [{ x: c.x, y: c.y + 1 }, false],
    ] as const) {
      const x = vertical ? c.x + 1 : c.x
      const y = vertical ? c.y : c.y + 1
      const door = isOnBoard(board, n) ? doorByEdge.get(edgeKey(c, n)) : undefined
      if (door) doors.push({ door, vertical, x, y })
      else if (!isOnBoard(board, n) || hasBoardWall(board, c, n)) {
        walls.push({ key: `${squareKey(c)}${vertical ? 'r' : 'd'}`, x1: x, y1: y, x2: vertical ? x : x + 1, y2: vertical ? y + 1 : y })
      }
    }
    if (c.x === 0) walls.push({ key: `${squareKey(c)}l`, x1: 0, y1: c.y, x2: 0, y2: c.y + 1 })
    if (c.y === 0) walls.push({ key: `${squareKey(c)}u`, x1: c.x, y1: 0, x2: c.x + 1, y2: 0 })
  }

  const trapMark = (at: Coord, key: string) => (
    <path
      key={key}
      className={styles.trapEditor}
      d={`M ${at.x + 0.5} ${at.y + 0.15} L ${at.x + 0.85} ${at.y + 0.8} L ${at.x + 0.15} ${at.y + 0.8} Z`}
    />
  )
  const treasureRooms = [...new Set(quest.treasures.map((t) => t.room))]
  const selectedSquares = selectedRoom ? (board.areas.get(selectedRoom)?.squares ?? []) : []

  return (
    <svg
      ref={svgRef}
      className={styles.board}
      viewBox={`-0.8 -0.8 ${board.width + TITLE_STRIP + 1} ${board.height + 1}`}
      onPointerDown={onPointerDown}
    >
      {[...COLUMN_LABELS.slice(0, board.width)].map((label, x) => (
        <text key={label} className={styles.coordLabel} x={x + 0.5} y={-0.3}>
          {label}
        </text>
      ))}
      {Array.from({ length: board.height }, (_, y) => (
        <text key={y} className={styles.coordLabel} x={-0.4} y={y + 0.62}>
          {y + 1}
        </text>
      ))}

      {squares.map((c) => (
        <rect
          key={squareKey(c)}
          className={styles.square}
          fill={ROOM_COLORS[board.areaIds[c.y][c.x]] ?? CORRIDOR_COLOR}
          x={c.x}
          y={c.y}
          width={1}
          height={1}
        />
      ))}

      {selectedSquares.map((c) => (
        <rect key={`sel-${squareKey(c)}`} className={styles.validStep} x={c.x + 0.04} y={c.y + 0.04} width={0.92} height={0.92} />
      ))}

      <g className={styles.stairs}>
        <rect x={quest.stairs.x + 0.05} y={quest.stairs.y + 0.05} width={1.9} height={1.9} />
        {[0.4, 0.8, 1.2, 1.6].map((dy) => (
          <line key={dy} x1={quest.stairs.x + 0.1} x2={quest.stairs.x + 1.9} y1={quest.stairs.y + dy} y2={quest.stairs.y + dy} />
        ))}
      </g>

      {quest.blocked.map((c) => (
        <g key={squareKey(c)} className={styles.rubble}>
          <rect x={c.x + 0.08} y={c.y + 0.08} width={0.84} height={0.84} />
        </g>
      ))}

      {quest.furniture.map((f) => (
        <g key={f.id}>
          <rect className={styles.furniture} x={f.at.x + 0.1} y={f.at.y + 0.1} width={f.width - 0.2} height={f.height - 0.2} rx={0.1} />
          <text
            className={styles.furnitureLabel}
            x={f.at.x + f.width / 2}
            y={f.at.y + f.height / 2 + 0.1}
            transform={f.height > f.width ? `rotate(90 ${f.at.x + f.width / 2} ${f.at.y + f.height / 2})` : undefined}
          >
            {furnitureLabel(furnitureType(f.type).name, Math.max(f.width, f.height))}
          </text>
        </g>
      ))}

      {quest.traps.map((t) => {
        const at = t.at ?? quest.furniture.find((f) => f.id === t.furnitureId)?.at
        return at ? trapMark(at, t.id) : null
      })}

      {treasureRooms.map((room) => {
        const first = board.areas.get(room)?.squares[0]
        if (!first) return null
        return <circle key={`treasure-${room}`} className={styles.treasure} cx={first.x + 0.3} cy={first.y + 0.3} r={0.18} />
      })}

      {walls.map((w) => (
        <line key={w.key} className={styles.wall} x1={w.x1} y1={w.y1} x2={w.x2} y2={w.y2} />
      ))}

      {doors.map(({ door, vertical, x, y }) => {
        const className = door.secret ? styles.doorSecret : styles.doorClosed
        return vertical ? (
          <rect key={door.id} className={className} x={x - 0.12} y={y + 0.1} width={0.24} height={0.8} />
        ) : (
          <rect key={door.id} className={className} x={x + 0.1} y={y - 0.12} width={0.8} height={0.24} />
        )
      })}

      {quest.monsters.map((m) => (
        <g key={m.id}>
          <circle className={styles.monster} cx={m.at.x + 0.5} cy={m.at.y + 0.5} r={0.38} />
          <text className={styles.tokenLabel} x={m.at.x + 0.5} y={m.at.y + 0.62}>
            {monsterType(m.type).abbreviation}
          </text>
        </g>
      ))}

      <g className={styles.titleStrip}>
        <rect x={board.width + 0.3} y={0} width={TITLE_STRIP - 0.3} height={board.height} rx={0.15} />
        <text
          x={board.width + 0.15 + TITLE_STRIP / 2}
          y={board.height / 2}
          transform={`rotate(90 ${board.width + 0.15 + TITLE_STRIP / 2} ${board.height / 2})`}
        >
          Dungeon Master
        </text>
      </g>
    </svg>
  )
}

/** The furniture's name where it fits, its initials on a single square. */
const furnitureLabel = (name: string, length: number) =>
  length >= 3 ? name : name.split(' ').map((w) => w[0]).join('')
