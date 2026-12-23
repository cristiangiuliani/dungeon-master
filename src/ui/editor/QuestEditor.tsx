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
import { EditorPalette, type Selection } from './EditorPalette'
import panel from '../Panel.module.css'
import { QuestNotes, QuestTexts } from './QuestTexts'
import screen from './EditorScreen.module.css'
import type { Message } from '../../engine/messages'
import { say, useT } from '../../i18n/i18n'

const board = STANDARD_BOARD

type Tab = 'board' | 'texts' | 'notes' | 'check'

const TABS: readonly Tab[] = ['board', 'texts', 'notes', 'check']

/** What the editor says after a tap: a refusal of the engine, or a hint of its own. */
type EditorMessage = Message | 'tapCloser' | 'tapRoom'

const persist = (quest: Quest) =>
  void saveQuest(db, quest, Date.now()).catch((error) => console.error('Could not save the quest', error))

/** Edits a quest on the board; every change is saved at once. */
export function QuestEditor({ initial, onBack }: { initial: Quest; onBack: () => void }) {
  const t = useT()
  const [quest, setQuest] = useState(initial)
  const [past, setPast] = useState<Quest[]>([])
  const [tab, setTab] = useState<Tab>('board')
  const [selection, setSelection] = useState<Selection>({ tool: 'monster', type: MONSTER_TYPES[0].id })
  const [turned, setTurned] = useState(false)
  const [room, setRoom] = useState<string | null>(null)
  const [selectedNote, setSelectedNote] = useState<string | null>(null)
  const [message, setMessage] = useState<EditorMessage | null>(null)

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
        if (!edge) return setMessage('tapCloser')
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
        setMessage(area.kind === 'room' ? null : 'tapRoom')
        return setRoom(area.kind === 'room' ? area.id : null)
      }
    }
  }

  const problems = validateQuest(board, QUEST_TYPES, quest)
  const messageText = (m: EditorMessage) => (m === 'tapCloser' ? t.editor.tapCloser : m === 'tapRoom' ? t.editor.tapRoom : say(t, m))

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
            {t.editor.toQuests}
          </button>
          <button type="button" disabled={past.length === 0} onClick={undo}>
            {t.common.undo}
          </button>
          <strong className={screen.title}>{quest.title || t.common.untitled}</strong>
          <button type="button" className={problems.length === 0 ? screen.ready : screen.problems} onClick={() => openTab('check')}>
            {problems.length === 0 ? t.common.readyToPlay : t.editor.problems(problems.length)}
          </button>
        </div>
      </main>
      <aside className={panel.panel}>
        <div className={screen.tabs} role="tablist" aria-label={t.editor.editorLabel}>
          {TABS.map((id) => (
            <button key={id} type="button" role="tab" aria-selected={id === tab} className={id === tab ? panel.primary : undefined} onClick={() => openTab(id)}>
              {t.editor.tabs[id]}
              {id === 'check' && problems.length > 0 && ` (${problems.length})`}
            </button>
          ))}
        </div>

        {tab === 'board' && (
          <div role="tabpanel" aria-label={t.editor.tabs.board}>
            <p className={panel.hint}>{t.editor.hints[selection.tool]}</p>
            {message && <p className={panel.error}>{messageText(message)}</p>}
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
          <div role="tabpanel" aria-label={t.editor.tabs.texts}>
            <QuestTexts quest={quest} onChange={change} />
          </div>
        )}

        {tab === 'notes' && (
          <div role="tabpanel" aria-label={t.editor.tabs.notes}>
            <p className={panel.hint}>{t.editor.noteHint}</p>
            {message && <p className={panel.error}>{messageText(message)}</p>}
            <QuestNotes quest={quest} selected={selectedNote} onSelect={setSelectedNote} onChange={change} />
          </div>
        )}

        {tab === 'check' && (
          <div role="tabpanel" aria-label={t.editor.tabs.check}>
            {problems.length === 0 ? (
              <p className={panel.done}>{t.common.readyToPlay}</p>
            ) : (
              <>
                <p>{t.editor.toFix}</p>
                <ul className={panel.hint}>
                  {problems.map((p, i) => (
                    <li key={i}>{say(t, p)}</li>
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
  const t = useT()
  const [description, setDescription] = useState('')
  const [gold, setGold] = useState('')
  const treasures = quest.treasures.filter((t) => t.room === room)
  const first = board.areas.get(room)!.squares[0]
  return (
    <div className={panel.subgroup}>
      <h3>{t.editor.roomAt(squareLabel(first))}</h3>
      <input
        className={panel.input}
        type="text"
        aria-label={t.editor.roomName}
        placeholder={t.editor.roomNamePlaceholder}
        value={quest.roomNames?.[room] ?? ''}
        onChange={(e) => onRename(e.target.value)}
      />
      <h3>{t.editor.treasure}</h3>
      {treasures.length === 0 && <p className={panel.hint}>{t.editor.noTreasure}</p>}
      {treasures.map((treasure) => (
        <div key={treasure.id} className={panel.row}>
          <span>
            {treasure.description}
            {treasure.gold ? ` (${t.common.gold(treasure.gold)})` : ''}
          </span>
          <button type="button" onClick={() => onRemove(treasure.id)}>
            {t.editor.remove}
          </button>
        </div>
      ))}
      <input
        className={panel.input}
        type="text"
        placeholder={t.editor.description}
        value={description}
        onChange={(e) => setDescription(e.target.value)}
      />
      <input
        className={panel.input}
        type="number"
        min={0}
        placeholder={t.editor.goldOptional}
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
        {t.editor.addTreasure}
      </button>
    </div>
  )
}
