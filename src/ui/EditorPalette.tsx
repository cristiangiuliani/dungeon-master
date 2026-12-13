import { type ReactNode, useState } from 'react'
import { FURNITURE_TYPES, MONSTER_TYPES, TRAP_TYPES } from '../data/rules'
import { largeMonsterTail } from '../engine/quest'
import boardStyles from './BoardView.module.css'
import panel from './GamePanel.module.css'
import styles from './QuestEditor.module.css'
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

export type Tool =
  | 'door'
  | 'secretDoor'
  | 'monster'
  | 'furniture'
  | 'trap'
  | 'rubble'
  | 'stairs'
  | 'exit'
  | 'entranceDoor'
  | 'exitDoor'
  | 'room'
  | 'note'
  | 'erase'

/** The tool in use and, for monsters, furniture and traps, the type it places. */
export interface Selection {
  readonly tool: Tool
  readonly type?: string
}

interface PaletteProps {
  readonly selection: Selection
  /** Furniture is placed turned by a quarter, its footprint swapped. */
  readonly turned: boolean
  readonly onTurned: (turned: boolean) => void
  readonly onSelect: (selection: Selection) => void
}

const ORIGIN = { x: 0, y: 0 }
/** Pixels per board square on the buttons, so pieces keep their size relative to each other. */
const SQUARE = 22

/** Every piece the editor can place, one category at a time, each drawn with its real footprint in squares. */
export function EditorPalette({ selection, turned, onTurned, onSelect }: PaletteProps) {
  const item = (key: string, choice: Selection, label: string, width: number, height: number, shape: ReactNode) => (
    <button
      key={key}
      type="button"
      className={`${styles.piece} ${isSelected(selection, choice) ? panel.primary : ''}`}
      aria-pressed={isSelected(selection, choice)}
      onClick={() => onSelect(choice)}
    >
      <Footprint width={width} height={height}>
        {shape}
      </Footprint>
      <span>{label}</span>
    </button>
  )

  const categories: readonly { id: string; title: string; tools: readonly Tool[]; extra?: ReactNode; pieces: ReactNode }[] = [
    {
      id: 'doors',
      title: 'Doors',
      tools: ['door', 'secretDoor'],
      pieces: (
        <>
          {item('door', { tool: 'door' }, 'Door', 2, 1, <DoorShape x={1} y={0} vertical secret={false} />)}
          {item('secretDoor', { tool: 'secretDoor' }, 'Secret door', 2, 1, <DoorShape x={1} y={0} vertical secret />)}
        </>
      ),
    },
    {
      id: 'furniture',
      title: 'Furniture',
      tools: ['furniture'],
      extra: (
        <label className={panel.meta}>
          <input type="checkbox" checked={turned} onChange={(e) => onTurned(e.target.checked)} /> Turned
        </label>
      ),
      pieces: FURNITURE_TYPES.map((f) => {
        const [width, height] = turned ? [f.height, f.width] : [f.width, f.height]
        return item(
          f.id,
          { tool: 'furniture', type: f.id },
          f.name,
          width,
          height,
          <FurnitureShape at={ORIGIN} width={width} height={height} />,
        )
      }),
    },
    {
      id: 'monsters',
      title: 'Monsters',
      tools: ['monster'],
      extra: (
        <label className={panel.meta}>
          <input type="checkbox" checked={turned} onChange={(e) => onTurned(e.target.checked)} /> Turned (dragon)
        </label>
      ),
      pieces: MONSTER_TYPES.map((m) => {
        if (m.size !== 2) {
          return item(m.id, { tool: 'monster', type: m.id }, m.name, 1, 1, <MonsterShape at={ORIGIN} label={m.abbreviation} />)
        }
        const tail = largeMonsterTail(ORIGIN, turned)
        const [width, height] = turned ? [1, 2] : [2, 1]
        return item(m.id, { tool: 'monster', type: m.id }, m.name, width, height, <MonsterShape at={ORIGIN} tail={tail} label={m.abbreviation} />)
      }),
    },
    {
      id: 'traps',
      title: 'Traps',
      tools: ['trap'],
      pieces: TRAP_TYPES.map((t) => item(t.id, { tool: 'trap', type: t.id }, t.name, 1, 1, <TrapShape at={ORIGIN} type={t.id} />)),
    },
    {
      id: 'map',
      title: 'Map',
      tools: ['rubble', 'stairs', 'exit', 'entranceDoor', 'exitDoor', 'room'],
      pieces: (
        <>
          {item('rubble', { tool: 'rubble' }, 'Rubble', 1, 1, <RubbleShape at={ORIGIN} />)}
          {item('stairs', { tool: 'stairs' }, 'Entrance', 2, 2, <StairsShape at={ORIGIN} label="In" />)}
          {item('exit', { tool: 'exit' }, 'Exit', 2, 2, <StairsShape at={ORIGIN} label="Out" />)}
          {item('entranceDoor', { tool: 'entranceDoor' }, 'Entrance door', 1, 1, <EdgeDoorPiece label="In" />)}
          {item('exitDoor', { tool: 'exitDoor' }, 'Exit door', 1, 1, <EdgeDoorPiece label="Out" />)}
          {item('room', { tool: 'room' }, 'Room name and treasure', 1, 1, <TreasureShape at={{ x: 0.2, y: 0.2 }} />)}
        </>
      ),
    },
    {
      id: 'notes',
      title: 'Notes',
      tools: ['note'],
      pieces: item('note', { tool: 'note' }, 'Note letter', 1, 1, <NoteMark at={ORIGIN} letter="A" />),
    },
  ]
  const [open, setOpen] = useState(() => categories.find((c) => c.tools.includes(selection.tool))?.id ?? categories[0].id)
  // Erase is a tab too, with no pieces: while it is in use no category is shown open.
  const erasing = selection.tool === 'erase'
  const current = erasing ? undefined : categories.find((c) => c.id === open)

  return (
    <div className={styles.palette}>
      <div className={styles.tabs} role="tablist">
        {categories.map((c) => (
          <button
            key={c.id}
            type="button"
            role="tab"
            aria-selected={c.id === current?.id}
            className={`${styles.tab} ${c.id === current?.id ? styles.tabOpen : ''}`}
            onClick={() => {
              setOpen(c.id)
              // Opening a category picks its first piece, so a tap never places a piece of another one.
              if (!c.tools.includes(selection.tool)) onSelect(firstChoice[c.id])
            }}
          >
            {c.title}
          </button>
        ))}
        <button
          type="button"
          role="tab"
          aria-selected={erasing}
          className={`${styles.tab} ${erasing ? styles.tabOpen : ''}`}
          onClick={() => onSelect({ tool: 'erase' })}
        >
          Erase
        </button>
      </div>
      {current && (
        <div role="tabpanel" aria-label={current.title}>
          {current.extra && <div className={styles.categoryExtra}>{current.extra}</div>}
          <div className={styles.pieces}>{current.pieces}</div>
        </div>
      )}
    </div>
  )
}

const firstChoice: Record<string, Selection> = {
  doors: { tool: 'door' },
  furniture: { tool: 'furniture', type: FURNITURE_TYPES[0].id },
  monsters: { tool: 'monster', type: MONSTER_TYPES[0].id },
  traps: { tool: 'trap', type: TRAP_TYPES[0].id },
  map: { tool: 'rubble' },
  notes: { tool: 'note' },
}

const isSelected = (current: Selection, choice: Selection) => current.tool === choice.tool && current.type === choice.type

/** The piece's squares, drawn at a fixed size per square. */
function Footprint({ width, height, children }: { width: number; height: number; children: ReactNode }) {
  const squares = Array.from({ length: width * height }, (_, i) => ({ x: i % width, y: Math.floor(i / width) }))
  return (
    <svg
      className={styles.footprint}
      width={width * SQUARE + 4}
      height={height * SQUARE + 4}
      viewBox={`-0.11 -0.11 ${width + 0.22} ${height + 0.22}`}
      aria-hidden
    >
      {squares.map((c) => (
        <rect key={`${c.x}-${c.y}`} className={styles.footprintSquare} x={c.x} y={c.y} width={1} height={1} />
      ))}
      {children}
    </svg>
  )
}

/** The palette's picture of a door on the edge of the board: the door on the square's left wall. */
function EdgeDoorPiece({ label }: { label: string }) {
  return (
    <>
      <DoorShape x={0.12} y={0} vertical secret={false} />
      <text className={boardStyles.edgeDoorLabel} x={0.56} y={0.62}>
        {label}
      </text>
    </>
  )
}
