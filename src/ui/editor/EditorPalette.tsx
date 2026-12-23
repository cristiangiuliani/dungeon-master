import { furnitureName, monsterName, trapName, useT } from '../../i18n/i18n'
import { type ReactNode, useState } from 'react'
import { FURNITURE_TYPES, MONSTER_TYPES, TRAP_TYPES } from '../../data/rules'
import { largeMonsterTail } from '../../engine/quest/quest'
import boardStyles from '../art/BoardView.module.css'
import panel from '../Panel.module.css'
import styles from './QuestEditor.module.css'
import {
  DoorShape,
  FurnitureShape,
  MonsterShape,
  RubbleShape,
  StairsShape,
  TrapShape,
  TreasureShape,
} from '../art/boardShapes'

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
const SQUARE = 28

/** Every piece the editor can place (the notes have a tab of their own), one category at a time, each drawn with its real footprint in squares. */
export function EditorPalette({ selection, turned, onTurned, onSelect }: PaletteProps) {
  const t = useT()
  const p = t.editor.palette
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
      title: p.doors,
      tools: ['door', 'secretDoor'],
      pieces: (
        <>
          {item('door', { tool: 'door' }, p.door, 2, 1, <DoorShape x={1} y={0} vertical />)}
          {item('secretDoor', { tool: 'secretDoor' }, p.secretDoor, 2, 1, <DoorShape x={1} y={0} vertical secret />)}
        </>
      ),
    },
    {
      id: 'furniture',
      title: p.furniture,
      tools: ['furniture'],
      extra: (
        <label className={panel.meta}>
          <input type="checkbox" checked={turned} onChange={(e) => onTurned(e.target.checked)} /> {p.turned}
        </label>
      ),
      pieces: FURNITURE_TYPES.map((f) => {
        const [width, height] = turned ? [f.height, f.width] : [f.width, f.height]
        return item(
          f.id,
          { tool: 'furniture', type: f.id },
          furnitureName(t, f.id),
          width,
          height,
          <FurnitureShape type={f.id} at={ORIGIN} width={width} height={height} />,
        )
      }),
    },
    {
      id: 'monsters',
      title: p.monsters,
      tools: ['monster'],
      extra: (
        <label className={panel.meta}>
          <input type="checkbox" checked={turned} onChange={(e) => onTurned(e.target.checked)} /> {p.turnedDragon}
        </label>
      ),
      pieces: MONSTER_TYPES.map((m) => {
        if (m.size !== 2) {
          return item(m.id, { tool: 'monster', type: m.id }, monsterName(t, m.id), 1, 1, <MonsterShape type={m.id} at={ORIGIN} label={m.abbreviation} />)
        }
        const tail = largeMonsterTail(ORIGIN, turned)
        const [width, height] = turned ? [1, 2] : [2, 1]
        return item(m.id, { tool: 'monster', type: m.id }, monsterName(t, m.id), width, height, <MonsterShape type={m.id} at={ORIGIN} tail={tail} label={m.abbreviation} />)
      }),
    },
    {
      id: 'traps',
      title: p.traps,
      tools: ['trap'],
      pieces: TRAP_TYPES.map((trap) => item(trap.id, { tool: 'trap', type: trap.id }, trapName(t, trap.id), 1, 1, <TrapShape at={ORIGIN} type={trap.id} />)),
    },
    {
      id: 'map',
      title: p.map,
      tools: ['rubble', 'stairs', 'exit', 'entranceDoor', 'exitDoor', 'room'],
      pieces: (
        <>
          {item('rubble', { tool: 'rubble' }, p.rubble, 1, 1, <RubbleShape at={ORIGIN} />)}
          {item('stairs', { tool: 'stairs' }, p.entrance, 2, 2, <StairsShape at={ORIGIN} label={t.game.in} />)}
          {item('exit', { tool: 'exit' }, p.exit, 2, 2, <StairsShape at={ORIGIN} label={t.game.out} />)}
          {item('entranceDoor', { tool: 'entranceDoor' }, p.entranceDoor, 1, 1, <EdgeDoorPiece label={t.game.in} />)}
          {item('exitDoor', { tool: 'exitDoor' }, p.exitDoor, 1, 1, <EdgeDoorPiece label={t.game.out} />)}
          {item('room', { tool: 'room' }, p.room, 1, 1, <TreasureShape at={{ x: 0.2, y: 0.2 }} />)}
        </>
      ),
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
          {p.erase}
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
      <DoorShape x={0.12} y={0} vertical />
      <text className={boardStyles.edgeDoorLabel} x={0.56} y={0.62}>
        {label}
      </text>
    </>
  )
}
