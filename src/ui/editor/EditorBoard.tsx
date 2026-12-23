import { useT } from '../../i18n/i18n'
import { type PointerEvent, useRef } from 'react'
import { monsterType } from '../../data/rules'
import { type Board, hasBoardWall, isOnBoard } from '../../engine/board/board'
import { type Coord, edgeKey, squareKey } from '../../engine/board/coords'
import type { Quest, QuestDoor } from '../../engine/quest/quest'
import styles from '../art/BoardView.module.css'
import {
  DoorShape,
  FurnitureShape,
  MonsterShape,
  NoteMark,
  RoomName,
  RubbleShape,
  StairsShape,
  EdgeDoorShape,
  TrapShape,
  TITLE_STRIP,
  TitleStrip,
  TreasureShape,
  Walls,
} from '../art/boardShapes'
import { Floor } from '../art/Floor'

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
/** How close to an edge (in squares) a tap must be to pick the wall rather than the square. */
const EDGE_ZONE = 0.25

/** The whole quest, nothing hidden: what the quest editor shows and edits. */
export function EditorBoard({ board, quest, selectedRoom, selectedNote, onTap }: EditorBoardProps) {
  const t = useT()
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
  let walls = ''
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
        walls += vertical ? `M${x} ${y}v1` : `M${x} ${y}h1`
      }
    }
    if (c.x === 0) walls += `M0 ${c.y}v1`
    if (c.y === 0) walls += `M${c.x} 0h1`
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

      <Floor board={board} />

      {selectedSquares.map((c) => (
        <rect key={`sel-${squareKey(c)}`} className={styles.validStep} x={c.x + 0.04} y={c.y + 0.04} width={0.92} height={0.92} />
      ))}

      {!quest.entranceDoor && <StairsShape at={quest.stairs} label={quest.exit || quest.exitDoor ? t.game.in : undefined} />}
      {quest.exit && <StairsShape at={quest.exit} label={t.game.out} />}

      {quest.blocked.map((c) => (
        <RubbleShape key={squareKey(c)} at={c} />
      ))}

      {quest.furniture.map((f) => (
        <FurnitureShape key={f.id} type={f.type} at={f.at} width={f.width} height={f.height} />
      ))}

      {Object.entries(quest.roomNames ?? {}).map(([room, name]) => (
        <RoomName key={`name-${room}`} board={board} room={room} name={name} />
      ))}

      {quest.traps.map((t) => {
        if (t.at) return <TrapShape key={t.id} at={t.at} type={t.type} />
        // A trap inside a piece of furniture is a small mark in its corner.
        const at = quest.furniture.find((f) => f.id === t.furnitureId)?.at
        return at ? (
          <g key={t.id} transform={`translate(${at.x + 0.5} ${at.y}) scale(0.5)`}>
            <TrapShape at={{ x: 0, y: 0 }} type={t.type} />
          </g>
        ) : null
      })}

      {treasureRooms.map((room) => {
        const first = board.areas.get(room)?.squares[0]
        if (!first) return null
        return <TreasureShape key={`treasure-${room}`} at={first} />
      })}

      <Walls d={walls} />
      {quest.entranceDoor && <EdgeDoorShape board={board} at={quest.entranceDoor} label={t.game.in} />}
      {quest.exitDoor && <EdgeDoorShape board={board} at={quest.exitDoor} label={t.game.out} />}

      {doors.map(({ door, vertical, x, y }) => (
        <DoorShape key={door.id} x={x} y={y} vertical={vertical} secret={door.secret ?? false} />
      ))}

      {quest.monsters.map((m) => (
        <MonsterShape key={m.id} type={m.type} at={m.at} tail={m.tail} label={monsterType(m.type).abbreviation} />
      ))}

      {(quest.notes ?? []).flatMap((note) =>
        note.squares.map((at) => (
          <NoteMark key={`${note.id}-${squareKey(at)}`} at={at} letter={note.letter} selected={note.id === selectedNote} />
        )),
      )}

      <TitleStrip board={board} />
    </svg>
  )
}
