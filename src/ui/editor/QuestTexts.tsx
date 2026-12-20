import { MONSTER_TYPES, monsterType } from '../../data/rules'
import { squareLabel } from '../../engine/board/coords'
import type { NoteTrigger, ObjectiveGoal, Quest } from '../../engine/quest/quest'
import { removeNote, setObjective, updateNote } from '../../engine/quest/questEdit'
import panel from '../Panel.module.css'
import styles from './QuestEditor.module.css'

/** `undoable` is false for typing, so Undo is not filled with single letters. */
type OnChange = (next: Quest, undoable: boolean) => void

const goalValue = (goal: ObjectiveGoal | undefined): string =>
  !goal || goal.kind === 'other' ? 'other' : goal.kind === 'treasure' ? `treasure:${goal.treasureId}` : `monster:${goal.monsterId}`

function parseGoal(value: string): ObjectiveGoal {
  const [kind, id] = value.split(':')
  if (kind === 'treasure') return { kind, treasureId: id }
  if (kind === 'monster') return { kind, monsterId: id }
  return { kind: 'other' }
}

/** Title, short description, introduction, general notes, objective, reward and wandering monster of a quest. */
export function QuestTexts({ quest, onChange }: { quest: Quest; onChange: OnChange }) {
  const objective = quest.objective ?? { text: '', goal: { kind: 'other' } as const }
  return (
    <div className={panel.column}>
      <label className={`${panel.meta} ${styles.field}`}>
        Title
        <input className={panel.input} type="text" value={quest.title} onChange={(e) => onChange({ ...quest, title: e.target.value }, false)} />
      </label>
      <label className={`${panel.meta} ${styles.field}`}>
        Short description, shown when choosing a quest
        <textarea
          className={panel.input}
          rows={4}
          maxLength={200}
          value={quest.description ?? ''}
          onChange={(e) => onChange({ ...quest, description: e.target.value }, false)}
        />
      </label>
      <label className={`${panel.meta} ${styles.field}`}>
        Introduction, read aloud at the start
        <textarea
          className={panel.input}
          rows={9}
          value={quest.intro ?? ''}
          onChange={(e) => onChange({ ...quest, intro: e.target.value }, false)}
        />
      </label>
      <label className={`${panel.meta} ${styles.field}`}>
        General notes: gifts and special rules of the whole quest
        <textarea
          className={panel.input}
          rows={3}
          value={quest.generalNotes ?? ''}
          onChange={(e) => onChange({ ...quest, generalNotes: e.target.value }, false)}
        />
      </label>
      <label className={`${panel.meta} ${styles.field}`}>
        Objective
        <input
          className={panel.input}
          type="text"
          value={objective.text}
          onChange={(e) => onChange(setObjective(quest, { ...objective, text: e.target.value }), false)}
        />
      </label>
      <label className={`${panel.meta} ${styles.field}`}>
        Achieved when{' '}
        <select
          className={panel.input}
          value={goalValue(objective.goal)}
          onChange={(e) => onChange(setObjective(quest, { ...objective, goal: parseGoal(e.target.value) }), true)}
        >
          <option value="other">the players say so</option>
          {quest.treasures.map((t) => (
            <option key={t.id} value={`treasure:${t.id}`}>
              the treasure is found: {t.description}
            </option>
          ))}
          {quest.monsters.map((m) => (
            <option key={m.id} value={`monster:${m.id}`}>
              the monster is killed: {monsterType(m.type).name} on {squareLabel(m.at)}
            </option>
          ))}
        </select>
      </label>
      <label className={`${panel.meta} ${styles.field}`}>
        Reward gold, split among the survivors{' '}
        <input
          className={panel.input}
          type="number"
          min={0}
          value={quest.rewardGold ?? ''}
          onChange={(e) => {
            const { rewardGold: _, ...rest } = quest
            onChange(e.target.value === '' ? rest : { ...quest, rewardGold: Number(e.target.value) }, false)
          }}
        />
      </label>
      <label className={`${panel.meta} ${styles.field}`}>
        Wandering monster, when the treasure card calls it
        <select className={panel.input} value={quest.wanderingMonster} onChange={(e) => onChange({ ...quest, wanderingMonster: e.target.value }, true)}>
          {MONSTER_TYPES.filter((m) => m.size !== 2 || m.id === quest.wanderingMonster).map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
      </label>
    </div>
  )
}

const TRIGGERS: readonly { id: NoteTrigger; label: string }[] = [
  { id: 'seen', label: 'one of its squares is seen (a room: when revealed)' },
  { id: 'stepped', label: 'a hero steps on one of its squares' },
  { id: 'doorOpened', label: 'a door next to one of its squares is opened' },
  { id: 'manual', label: 'the players open it from the list' },
]

/** The lettered notes: the selected one is edited here, the others can be picked. */
export function QuestNotes({
  quest,
  selected,
  onSelect,
  onChange,
}: {
  quest: Quest
  selected: string | null
  onSelect: (id: string | null) => void
  onChange: OnChange
}) {
  const notes = quest.notes ?? []
  if (notes.length === 0) return <p className={panel.hint}>No notes yet.</p>
  return (
    <div className={panel.column}>
      {notes.map((note) => {
        const isSelected = note.id === selected
        return (
          <div key={note.id} className={panel.subgroup}>
            <div className={panel.row}>
              <strong>{note.letter}</strong>
              <span className={panel.meta}>{note.squares.map(squareLabel).join(', ')}</span>
            </div>
            {isSelected ? (
              <>
                <label className={`${panel.meta} ${styles.field}`}>
                  Shown when
                  <select
                    className={panel.input}
                    value={note.shownWhen}
                    onChange={(e) => onChange(updateNote(quest, note.id, { shownWhen: e.target.value as NoteTrigger }), true)}
                  >
                    {TRIGGERS.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </label>
                <textarea
                  className={`${panel.input} ${styles.noteText}`}
                  rows={3}
                  aria-label={`Note ${note.letter}`}
                  placeholder="What happens here; text in quotation marks is read aloud"
                  value={note.text}
                  onChange={(e) => onChange(updateNote(quest, note.id, { text: e.target.value }), false)}
                />
                <div className={panel.row}>
                  <button type="button" onClick={() => onSelect(null)}>
                    Done
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSelect(null)
                      onChange(removeNote(quest, note.id), true)
                    }}
                  >
                    Delete
                  </button>
                </div>
              </>
            ) : (
              <button type="button" className={panel.meta} onClick={() => onSelect(note.id)}>
                {note.text.trim() === '' ? 'No text yet: tap to write it' : note.text}
              </button>
            )}
          </div>
        )
      })}
    </div>
  )
}
