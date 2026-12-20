import { useState } from 'react'
import { STANDARD_BOARD } from '../../data/board'
import { furnitureType, MONSTER_TYPES, QUEST_TYPES } from '../../data/rules'
import { db } from '../../db'
import { saveQuest } from '../../db/quests'
import { areaAt } from '../../engine/board/board'
import { type Coord, sameSquare, squareLabel } from '../../engine/board/coords'
import { largeMonsterTail, type Quest } from '../../engine/quest/quest'
import {
  addNote,
  addTreasure,
  type EditResult,
  eraseAt,
  moveStairs,
  placeFurniture,
  placeMonster,
  placeEntranceDoor,
  placeExit,
  placeExitDoor,
  placeRubble,
  placeTrap,
  removeTreasure,
  setRoomName,
  toggleDoor,
  toggleNoteSquare,
} from '../../engine/quest/questEdit'
import { validateQuest } from '../../engine/quest/questValidation'
import { type EditorTap, EditorBoard } from './EditorBoard'
import { EditorPalette, type Selection, type Tool } from './EditorPalette'
import panel from '../Panel.module.css'
import { QuestNotes, QuestTexts } from './QuestTexts'
import screen from './EditorScreen.module.css'

const board = STANDARD_BOARD

const HINTS: Record<Tool, string> = {
  door: 'Tap a wall, close to the edge between two squares. Tap it again to remove the door.',
  secretDoor: 'Tap a wall, close to the edge. A normal door there becomes secret.',
  monster: 'Tap a free square.',
  furniture: 'Tap the top-left square: furniture stands inside one room.',
  trap: 'Tap a floor square, or a piece of furniture to trap it (sprung by a treasure search).',
  rubble: 'Tap a free square.',
  stairs: 'Tap the top-left square of the 2×2 entrance stairs, where the heroes start.',
  exit: 'Tap the top-left square of the 2×2 exit stairs. Without them the heroes leave by the entrance. Tap the entrance to remove the exit.',
  entranceDoor:
    'Tap a square on the edge of the board: the heroes line up outside that door, open from the start, and come in there instead of the stairs. Tap it again to go back to the stairs.',
  exitDoor: 'Tap a square on the edge of the board: the heroes leave through that door after the objective. Tap it again to remove it.',
  room: 'Tap a room to name it (written on the map) and to add its treasure, found by the first hero who searches it.',
  erase: 'Tap a square to remove what is on it: a monster, a trap, furniture, rubble, the exit.',
}

const NOTE_HINT =
  'Tap a square to write a new letter there; with a note open, taps add or take away its squares (the same letter can stand in several places). "Done" ends the note.'

type Tab = 'board' | 'texts' | 'notes' | 'check'

const TABS: readonly { id: Tab; name: string }[] = [
  { id: 'board', name: 'Board' },
  { id: 'texts', name: 'Texts' },
  { id: 'notes', name: 'Notes' },
  { id: 'check', name: 'Check' },
]

const persist = (quest: Quest) =>
  void saveQuest(db, quest, Date.now()).catch((error) => console.error('Could not save the quest', error))

/** Edits a quest on the board; every change is saved at once. */
export function QuestEditor({ initial, onBack }: { initial: Quest; onBack: () => void }) {
  const [quest, setQuest] = useState(initial)
  const [past, setPast] = useState<Quest[]>([])
  const [tab, setTab] = useState<Tab>('board')
  const [selection, setSelection] = useState<Selection>({ tool: 'monster', type: MONSTER_TYPES[0].id })
  const [turned, setTurned] = useState(false)
  const [room, setRoom] = useState<string | null>(null)
  const [selectedNote, setSelectedNote] = useState<string | null>(null)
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

  const { tool, type = '' } = selection
  const notes = quest.notes ?? []

  const onNoteTap = (square: Coord) => {
    const editing = notes.find((n) => n.id === selectedNote)
    if (editing) return apply(toggleNoteSquare(board, quest, editing.id, square))
    const existing = notes.find((n) => n.squares.some((c) => sameSquare(c, square)))
    if (existing) return setSelectedNote(existing.id)
    const result = addNote(board, quest, square)
    apply(result)
    if (result.ok) setSelectedNote(result.quest.notes!.at(-1)!.id)
  }

  const onTap = ({ square, edge }: EditorTap) => {
    if (tab === 'notes') return onNoteTap(square)
    // With the pieces out of sight a tap only brings them back: it must not place one by surprise.
    if (tab !== 'board') return openTab('board')
    switch (tool) {
      case 'door':
      case 'secretDoor':
        if (!edge) return setMessage('Tap closer to the wall between two squares')
        return apply(toggleDoor(board, quest, edge[0], edge[1], tool === 'secretDoor'))
      case 'monster': {
        const large = MONSTER_TYPES.find((m) => m.id === type)?.size === 2
        return apply(placeMonster(board, quest, type, square, large ? largeMonsterTail(square, turned) : undefined))
      }
      case 'furniture': {
        const piece = furnitureType(type)
        const [width, height] = turned ? [piece.height, piece.width] : [piece.width, piece.height]
        return apply(placeFurniture(board, quest, type, square, width, height))
      }
      case 'trap':
        return apply(placeTrap(board, quest, type, square))
      case 'rubble':
        return apply(placeRubble(board, quest, square))
      case 'stairs':
        return apply(moveStairs(board, quest, square))
      case 'exit':
        return apply(placeExit(board, quest, square))
      case 'entranceDoor':
        return apply(placeEntranceDoor(board, quest, square))
      case 'exitDoor':
        return apply(placeExitDoor(board, quest, square))
      case 'erase':
        return apply(eraseAt(quest, square))
      case 'room': {
        const area = areaAt(board, square)
        setMessage(area.kind === 'room' ? null : 'Tap a room')
        return setRoom(area.kind === 'room' ? area.id : null)
      }
    }
  }

  const problems = validateQuest(board, QUEST_TYPES, quest)

  const openTab = (next: Tab) => {
    setTab(next)
    setMessage(null)
    setSelectedNote(null)
  }

  return (
    <div className={screen.screen}>
      <main className={screen.boardArea}>
        <div className={screen.board}>
          <EditorBoard
            board={board}
            quest={quest}
            selectedRoom={tab === 'board' && tool === 'room' ? room : null}
            selectedNote={selectedNote}
            onTap={onTap}
          />
        </div>
        <div className={screen.bar}>
          <button type="button" onClick={onBack}>
            ← Quests
          </button>
          <button type="button" disabled={past.length === 0} onClick={undo}>
            ↶ Undo
          </button>
          <strong className={screen.title}>{quest.title || 'Untitled'}</strong>
          <button type="button" className={problems.length === 0 ? screen.ready : screen.problems} onClick={() => openTab('check')}>
            {problems.length === 0 ? 'Ready to play' : `⚠ ${problems.length} problem${problems.length === 1 ? '' : 's'}`}
          </button>
        </div>
      </main>
      <aside className={panel.panel}>
        <div className={screen.tabs} role="tablist" aria-label="Quest editor">
          {TABS.map((t) => (
            <button key={t.id} type="button" role="tab" aria-selected={t.id === tab} className={t.id === tab ? panel.primary : undefined} onClick={() => openTab(t.id)}>
              {t.name}
              {t.id === 'check' && problems.length > 0 && ` (${problems.length})`}
            </button>
          ))}
        </div>

        {tab === 'board' && (
          <div role="tabpanel" aria-label="Board">
            <p className={panel.hint}>{HINTS[selection.tool]}</p>
            {message && <p className={panel.error}>{message}</p>}
            {tool === 'room' && room && (
              <RoomTreasure
                quest={quest}
                room={room}
                onRename={(name) => change(setRoomName(quest, room, name), false)}
                onAdd={(description, gold) => {
                  const result = addTreasure(board, quest, room, description, gold)
                  apply(result)
                  return result.ok
                }}
                onRemove={(id) => change(removeTreasure(quest, id))}
              />
            )}
            <EditorPalette
              selection={selection}
              turned={turned}
              onTurned={setTurned}
              onSelect={(next) => {
                setSelection(next)
                setMessage(null)
              }}
            />
          </div>
        )}

        {tab === 'texts' && (
          <div role="tabpanel" aria-label="Texts">
            <QuestTexts quest={quest} onChange={change} />
          </div>
        )}

        {tab === 'notes' && (
          <div role="tabpanel" aria-label="Notes">
            <p className={panel.hint}>{NOTE_HINT}</p>
            {message && <p className={panel.error}>{message}</p>}
            <QuestNotes quest={quest} selected={selectedNote} onSelect={setSelectedNote} onChange={change} />
          </div>
        )}

        {tab === 'check' && (
          <div role="tabpanel" aria-label="Check">
            {problems.length === 0 ? (
              <p className={panel.done}>Ready to play</p>
            ) : (
              <>
                <p>To fix before the quest can be played:</p>
                <ul className={panel.hint}>
                  {problems.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              </>
            )}
          </div>
        )}
      </aside>
    </div>
  )
}

function RoomTreasure({
  quest,
  room,
  onRename,
  onAdd,
  onRemove,
}: {
  quest: Quest
  room: string
  onRename: (name: string) => void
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
      <h3>Room at {squareLabel(first)}</h3>
      <input
        className={panel.input}
        type="text"
        aria-label="Room name"
        placeholder="Name on the map (optional)"
        value={quest.roomNames?.[room] ?? ''}
        onChange={(e) => onRename(e.target.value)}
      />
      <h3>Treasure</h3>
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
