import { type PointerEvent, useRef } from 'react'
import { CORRIDOR_COLOR, ROOM_COLORS } from '../data/board'
import { furnitureType, monsterType } from '../data/rules'
import { type Board, hasBoardWall, isOnBoard } from '../engine/board'
import { type Coord, edgeKey, squareKey } from '../engine/coords'
import type { Quest, QuestDoor, QuestNote } from '../engine/quest'
import styles from './BoardView.module.css'
import {
  DoorShape,
  FurnitureShape,
  MonsterShape,
  NoteMark,
  RubbleShape,
  StairsShape,
  TrapShape,
  TreasureShape,
} from './editorShapes'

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
  /** Note being edited: its letter stands out and its squares are outlined. */
  readonly selectedNote: string | null
  readonly onTap: (tap: EditorTap) => void
}

const COLUMN_LABELS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
const TITLE_STRIP = 2.2
/** How close to an edge (in squares) a tap must be to pick the wall rather than the square. */
const EDGE_ZONE = 0.25

/** The whole quest, nothing hidden: what the quest editor shows and edits. */
export function EditorBoard({ board, quest, selectedRoom, selectedNote, onTap }: EditorBoardProps) {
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

      <StairsShape at={quest.stairs} label={quest.exit ? 'In' : undefined} />
      {quest.exit && <StairsShape at={quest.exit} label="Out" />}

      {quest.blocked.map((c) => (
        <RubbleShape key={squareKey(c)} at={c} />
      ))}

      {quest.furniture.map((f) => (
        <FurnitureShape key={f.id} at={f.at} width={f.width} height={f.height} name={furnitureType(f.type).name} />
      ))}

      {quest.traps.map((t) => {
        const at = t.at ?? quest.furniture.find((f) => f.id === t.furnitureId)?.at
        return at ? <TrapShape key={t.id} at={at} type={t.type} /> : null
      })}

      {treasureRooms.map((room) => {
        const first = board.areas.get(room)?.squares[0]
        if (!first) return null
        return <TreasureShape key={`treasure-${room}`} at={first} />
      })}

      {walls.map((w) => (
        <line key={w.key} className={styles.wall} x1={w.x1} y1={w.y1} x2={w.x2} y2={w.y2} />
      ))}

      {doors.map(({ door, vertical, x, y }) => (
        <DoorShape key={door.id} x={x} y={y} vertical={vertical} secret={door.secret ?? false} />
      ))}

      {quest.monsters.map((m) => (
        <MonsterShape key={m.id} at={m.at} label={monsterType(m.type).abbreviation} />
      ))}

      {noteMarks(board, quest).map(({ note, at, key }) => (
        <g key={key}>
          {note.id === selectedNote && note.anchor.kind === 'squares' && (
            <rect className={styles.noteArea} x={at.x} y={at.y} width={1} height={1} />
          )}
          <NoteMark at={at} letter={note.letter} selected={note.id === selectedNote} />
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

/**
 * Where each note's letter is drawn: on every square of a squares note, by the door for a door
 * note, along the top row of the room for room notes (from its top-right corner).
 */
function noteMarks(board: Board, quest: Quest): { note: QuestNote; at: Coord; key: string }[] {
  const perRoom = new Map<string, number>()
  return (quest.notes ?? []).flatMap((note) => {
    const { anchor } = note
    switch (anchor.kind) {
      case 'squares':
        return anchor.squares.map((at) => ({ note, at, key: `${note.id}-${squareKey(at)}` }))
      case 'door': {
        const door = quest.doors.find((d) => d.id === anchor.doorId)
        return door ? [{ note, at: door.a, key: note.id }] : []
      }
      case 'room': {
        const squares = board.areas.get(anchor.room)?.squares ?? []
        if (squares.length === 0) return []
        const top = Math.min(...squares.map((c) => c.y))
        const right = Math.max(...squares.filter((c) => c.y === top).map((c) => c.x))
        const index = perRoom.get(anchor.room) ?? 0
        perRoom.set(anchor.room, index + 1)
        return [{ note, at: { x: right - index, y: top }, key: note.id }]
      }
    }
  })
}
