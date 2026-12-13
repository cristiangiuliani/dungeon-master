import { useState } from 'react'
import { STANDARD_BOARD } from '../data/board'
import { FURNITURE_TYPES, MONSTER_TYPES, TRAP_TYPES } from '../data/rules'
import { db } from '../db'
import { saveQuest } from '../db/quests'
import { areaAt } from '../engine/board'
import { squareLabel } from '../engine/coords'
import type { Quest } from '../engine/quest'
import {
  addTreasure,
  type EditResult,
  eraseAt,
  moveStairs,
  placeFurniture,
  placeMonster,
  placeRubble,
  placeTrap,
  removeTreasure,
  toggleDoor,
} from '../engine/questEdit'
import { validateQuest } from '../engine/questValidation'
import { type EditorTap, EditorBoard } from './EditorBoard'
import panel from './GamePanel.module.css'
import screen from './GameScreen.module.css'
import styles from './QuestEditor.module.css'

const board = STANDARD_BOARD

type Tool = 'door' | 'secretDoor' | 'monster' | 'furniture' | 'trap' | 'rubble' | 'stairs' | 'treasure' | 'erase'

const TOOLS: readonly { id: Tool; label: string; hint: string }[] = [
  { id: 'door', label: 'Door', hint: 'Tap a wall, close to the edge between two squares. Tap it again to remove the door.' },
  { id: 'secretDoor', label: 'Secret door', hint: 'Tap a wall, close to the edge. A normal door there becomes secret.' },
  { id: 'monster', label: 'Monster', hint: 'Tap a free square.' },
  { id: 'furniture', label: 'Furniture', hint: 'Tap the top-left square: furniture stands inside one room.' },
  { id: 'trap', label: 'Trap', hint: 'Tap a floor square, or a piece of furniture to trap it (sprung by a treasure search).' },
  { id: 'rubble', label: 'Rubble', hint: 'Tap a free square.' },
  { id: 'stairs', label: 'Stairs', hint: 'Tap the top-left square of the 2×2 stairs, where the heroes start.' },
  { id: 'treasure', label: 'Treasure', hint: 'Tap a room to see and add its treasure, found by the first hero who searches it.' },
  { id: 'erase', label: 'Erase', hint: 'Tap a square to remove what is on it: a monster, a trap, furniture, rubble.' },
]

const persist = (quest: Quest) =>
  void saveQuest(db, quest, Date.now()).catch((error) => console.error('Could not save the quest', error))

/** Edits a quest on the board; every change is saved at once. */
export function QuestEditor({ initial, onBack }: { initial: Quest; onBack: () => void }) {
  const [quest, setQuest] = useState(initial)
  const [past, setPast] = useState<Quest[]>([])
  const [tool, setTool] = useState<Tool>('monster')
  const [monster, setMonster] = useState(MONSTER_TYPES[0].id)
  const [furniture, setFurniture] = useState(FURNITURE_TYPES[0].id)
  const [vertical, setVertical] = useState(false)
  const [trap, setTrap] = useState(TRAP_TYPES[0].id)
  const [room, setRoom] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  const change = (next: Quest, undoable = true) => {
    if (undoable) setPast((p) => [...p, quest])
    setQuest(next)
    persist(next)
  }
  const apply = (result: EditResult) => {
    if (result.ok) {
      setMessage(null)
      change(result.quest)
    } else setMessage(result.reason)
  }
  const undo = () => {
    const previous = past[past.length - 1]
    if (!previous) return
    setPast((p) => p.slice(0, -1))
    setQuest(previous)
    persist(previous)
  }

  const onTap = ({ square, edge }: EditorTap) => {
    switch (tool) {
      case 'door':
      case 'secretDoor':
        if (!edge) return setMessage('Tap closer to the wall between two squares')
        return apply(toggleDoor(board, quest, edge[0], edge[1], tool === 'secretDoor'))
      case 'monster':
        return apply(placeMonster(board, quest, monster, square))
      case 'furniture': {
        const type = FURNITURE_TYPES.find((f) => f.id === furniture)!
        const [width, height] = vertical ? [type.height, type.width] : [type.width, type.height]
        return apply(placeFurniture(board, quest, furniture, square, width, height))
      }
      case 'trap':
        return apply(placeTrap(board, quest, trap, square))
      case 'rubble':
        return apply(placeRubble(board, quest, square))
      case 'stairs':
        return apply(moveStairs(board, quest, square))
      case 'erase':
        return apply(eraseAt(quest, square))
      case 'treasure': {
        const area = areaAt(board, square)
        setMessage(area.kind === 'room' ? null : 'Treasure goes in a room')
        return setRoom(area.kind === 'room' ? area.id : null)
      }
    }
  }

  const problems = validateQuest(board, quest)
  const current = TOOLS.find((t) => t.id === tool)!

  return (
    <div className={screen.screen}>
      <main className={screen.boardArea}>
        <EditorBoard board={board} quest={quest} selectedRoom={tool === 'treasure' ? room : null} onTap={onTap} />
      </main>
      <aside className={panel.panel}>
        <div className={panel.row}>
          <button type="button" onClick={onBack}>
            ← Quests
          </button>
          <button type="button" disabled={past.length === 0} onClick={undo}>
            Undo
          </button>
        </div>

        <section>
          <h2>Quest</h2>
          <div className={panel.column}>
            <input
              className={panel.input}
              type="text"
              aria-label="Title"
              placeholder="Title"
              value={quest.title}
              onChange={(e) => change({ ...quest, title: e.target.value }, false)}
            />
            <label className={panel.meta}>
              Wandering monster{' '}
              <select
                className={panel.input}
                value={quest.wanderingMonster}
                onChange={(e) => change({ ...quest, wanderingMonster: e.target.value })}
              >
                {MONSTER_TYPES.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </section>

        <section>
          <h2>Tools</h2>
          <div className={styles.tools}>
            {TOOLS.map((t) => (
              <button
                key={t.id}
                type="button"
                className={t.id === tool ? panel.primary : undefined}
                onClick={() => {
                  setTool(t.id)
                  setMessage(null)
                }}
              >
                {t.label}
              </button>
            ))}
          </div>
          <p className={panel.hint}>{current.hint}</p>
          {tool === 'monster' && (
            <TypePicker label="Monster" value={monster} options={MONSTER_TYPES} onChange={setMonster} />
          )}
          {tool === 'furniture' && (
            <>
              <TypePicker label="Furniture" value={furniture} options={FURNITURE_TYPES} onChange={setFurniture} />
              <label className={panel.meta}>
                <input type="checkbox" checked={vertical} onChange={(e) => setVertical(e.target.checked)} /> Turned (vertical)
              </label>
            </>
          )}
          {tool === 'trap' && <TypePicker label="Trap" value={trap} options={TRAP_TYPES} onChange={setTrap} />}
          {tool === 'treasure' && room && (
            <RoomTreasure
              quest={quest}
              room={room}
              onAdd={(description, gold) => {
                const result = addTreasure(board, quest, room, description, gold)
                apply(result)
                return result.ok
              }}
              onRemove={(id) => change(removeTreasure(quest, id))}
            />
          )}
          {message && <p className={panel.error}>{message}</p>}
        </section>

        <section>
          <h2>Check</h2>
          {problems.length === 0 ? (
            <p className={panel.done}>Ready to play</p>
          ) : (
            <ul className={panel.hint}>
              {problems.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          )}
        </section>
      </aside>
    </div>
  )
}

function TypePicker({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: string
  options: readonly { id: string; name: string }[]
  onChange: (id: string) => void
}) {
  return (
    <label className={panel.meta}>
      {label}{' '}
      <select className={panel.input} value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.name}
          </option>
        ))}
      </select>
    </label>
  )
}

function RoomTreasure({
  quest,
  room,
  onAdd,
  onRemove,
}: {
  quest: Quest
  room: string
  /** Returns whether the treasure was added. */
  onAdd: (description: string, gold: number | undefined) => boolean
  onRemove: (id: string) => void
}) {
  const [description, setDescription] = useState('')
  const [gold, setGold] = useState('')
  const treasures = quest.treasures.filter((t) => t.room === room)
  const first = board.areas.get(room)!.squares[0]
  return (
    <div className={panel.subgroup}>
      <h3>Treasure in the room at {squareLabel(first)}</h3>
      {treasures.length === 0 && <p className={panel.hint}>None: a search draws from the treasure deck.</p>}
      {treasures.map((t) => (
        <div key={t.id} className={panel.row}>
          <span>
            {t.description}
            {t.gold ? ` (${t.gold} gold)` : ''}
          </span>
          <button type="button" onClick={() => onRemove(t.id)}>
            Remove
          </button>
        </div>
      ))}
      <input
        className={panel.input}
        type="text"
        placeholder="Description"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
      />
      <input
        className={panel.input}
        type="number"
        min={0}
        placeholder="Gold (optional)"
        value={gold}
        onChange={(e) => setGold(e.target.value)}
      />
      <button
        type="button"
        onClick={() => {
          if (!onAdd(description, gold === '' ? undefined : Number(gold))) return
          setDescription('')
          setGold('')
        }}
      >
        Add treasure
      </button>
    </div>
  )
}
