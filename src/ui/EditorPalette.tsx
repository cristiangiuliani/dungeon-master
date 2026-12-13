import type { ReactNode } from 'react'
import { FURNITURE_TYPES, MONSTER_TYPES, TRAP_TYPES } from '../data/rules'
import panel from './GamePanel.module.css'
import styles from './QuestEditor.module.css'
import { DoorShape, FurnitureShape, MonsterShape, RubbleShape, StairsShape, TrapShape, TreasureShape } from './editorShapes'

export type Tool = 'door' | 'secretDoor' | 'monster' | 'furniture' | 'trap' | 'rubble' | 'stairs' | 'treasure' | 'erase'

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

/** Every piece the editor can place, by category, each drawn with its real footprint in squares. */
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

  return (
    <div className={styles.palette}>
      <Category title="Doors">
        {item('door', { tool: 'door' }, 'Door', 2, 1, <DoorShape x={1} y={0} vertical secret={false} />)}
        {item('secretDoor', { tool: 'secretDoor' }, 'Secret door', 2, 1, <DoorShape x={1} y={0} vertical secret />)}
      </Category>

      <Category
        title="Furniture"
        extra={
          <label className={panel.meta}>
            <input type="checkbox" checked={turned} onChange={(e) => onTurned(e.target.checked)} /> Turned
          </label>
        }
      >
        {FURNITURE_TYPES.map((f) => {
          const [width, height] = turned ? [f.height, f.width] : [f.width, f.height]
          return item(
            f.id,
            { tool: 'furniture', type: f.id },
            f.name,
            width,
            height,
            <FurnitureShape at={ORIGIN} width={width} height={height} />,
          )
        })}
      </Category>

      <Category title="Monsters">
        {MONSTER_TYPES.map((m) =>
          item(m.id, { tool: 'monster', type: m.id }, m.name, 1, 1, <MonsterShape at={ORIGIN} label={m.abbreviation} />),
        )}
      </Category>

      <Category title="Traps">
        {TRAP_TYPES.map((t) => item(t.id, { tool: 'trap', type: t.id }, t.name, 1, 1, <TrapShape at={ORIGIN} />))}
      </Category>

      <Category title="Map">
        {item('rubble', { tool: 'rubble' }, 'Rubble', 1, 1, <RubbleShape at={ORIGIN} />)}
        {item('stairs', { tool: 'stairs' }, 'Stairs', 2, 2, <StairsShape at={ORIGIN} />)}
        {item('treasure', { tool: 'treasure' }, 'Treasure', 1, 1, <TreasureShape at={{ x: 0.2, y: 0.2 }} />)}
        {item(
          'erase',
          { tool: 'erase' },
          'Erase',
          1,
          1,
          <path className={styles.eraseMark} d="M 0.25 0.25 L 0.75 0.75 M 0.75 0.25 L 0.25 0.75" />,
        )}
      </Category>
    </div>
  )
}

const isSelected = (current: Selection, choice: Selection) => current.tool === choice.tool && current.type === choice.type

function Category({ title, extra, children }: { title: string; extra?: ReactNode; children: ReactNode }) {
  return (
    <div>
      <div className={styles.categoryHeader}>
        <h3>{title}</h3>
        {extra}
      </div>
      <div className={styles.pieces}>{children}</div>
    </div>
  )
}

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
