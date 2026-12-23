import { MONSTER_TYPES } from '../../data/rules'
import { isLanguageCode, LANGUAGES } from '../../engine/quest/languages'
import { monsterName, useT } from '../../i18n/i18n'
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
  const t = useT()
  const objective = quest.objective ?? { text: '', goal: { kind: 'other' } as const }
  return (
    <div className={panel.column}>
      <label className={`${panel.meta} ${styles.field}`}>
        {t.editor.title}
        <input className={panel.input} type="text" value={quest.title} onChange={(e) => onChange({ ...quest, title: e.target.value }, false)} />
      </label>
      <label className={`${panel.meta} ${styles.field}`}>
        {t.editor.language}
        <select
          className={panel.input}
          value={quest.language ?? ''}
          onChange={(e) => {
            const { language: _, ...rest } = quest
            onChange(isLanguageCode(e.target.value) ? { ...rest, language: e.target.value } : rest, true)
          }}
        >
          <option value="">{t.editor.noLanguage}</option>
          {LANGUAGES.map((l) => (
            <option key={l.code} value={l.code}>
              {l.name}
            </option>
          ))}
        </select>
      </label>
      <label className={`${panel.meta} ${styles.field}`}>
        {t.editor.shortDescription}
        <textarea
          className={panel.input}
          rows={4}
          maxLength={200}
          value={quest.description ?? ''}
          onChange={(e) => onChange({ ...quest, description: e.target.value }, false)}
        />
      </label>
      <label className={`${panel.meta} ${styles.field}`}>
        {t.editor.introduction}
        <textarea
          className={panel.input}
          rows={9}
          value={quest.intro ?? ''}
          onChange={(e) => onChange({ ...quest, intro: e.target.value }, false)}
        />
      </label>
      <label className={`${panel.meta} ${styles.field}`}>
        {t.editor.generalNotes}
        <textarea
          className={panel.input}
          rows={3}
          value={quest.generalNotes ?? ''}
          onChange={(e) => onChange({ ...quest, generalNotes: e.target.value }, false)}
        />
      </label>
      <label className={`${panel.meta} ${styles.field}`}>
        {t.editor.objective}
        <input
          className={panel.input}
          type="text"
          value={objective.text}
          onChange={(e) => onChange(setObjective(quest, { ...objective, text: e.target.value }), false)}
        />
      </label>
      <label className={`${panel.meta} ${styles.field}`}>
        {t.editor.achievedWhen}{' '}
        <select
          className={panel.input}
          value={goalValue(objective.goal)}
          onChange={(e) => onChange(setObjective(quest, { ...objective, goal: parseGoal(e.target.value) }), true)}
        >
          <option value="other">{t.editor.playersSay}</option>
          {quest.treasures.map((treasure) => (
            <option key={treasure.id} value={`treasure:${treasure.id}`}>
              {t.editor.treasureFound(treasure.description)}
            </option>
          ))}
          {quest.monsters.map((m) => (
            <option key={m.id} value={`monster:${m.id}`}>
              {t.editor.monsterKilled(monsterName(t, m.type), squareLabel(m.at))}
            </option>
          ))}
        </select>
      </label>
      <label className={`${panel.meta} ${styles.field}`}>
        {t.editor.reward}{' '}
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
        {t.editor.wandering}
        <select className={panel.input} value={quest.wanderingMonster} onChange={(e) => onChange({ ...quest, wanderingMonster: e.target.value }, true)}>
          {MONSTER_TYPES.filter((m) => m.size !== 2 || m.id === quest.wanderingMonster).map((m) => (
            <option key={m.id} value={m.id}>
              {monsterName(t, m.id)}
            </option>
          ))}
        </select>
      </label>
    </div>
  )
}

const TRIGGERS: readonly NoteTrigger[] = ['seen', 'stepped', 'doorOpened', 'manual']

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
  const t = useT()
  const notes = quest.notes ?? []
  if (notes.length === 0) return <p className={panel.hint}>{t.editor.noNotes}</p>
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
                  {t.editor.shownWhen}
                  <select
                    className={panel.input}
                    value={note.shownWhen}
                    onChange={(e) => onChange(updateNote(quest, note.id, { shownWhen: e.target.value as NoteTrigger }), true)}
                  >
                    {TRIGGERS.map((trigger) => (
                      <option key={trigger} value={trigger}>
                        {t.editor.triggers[trigger]}
                      </option>
                    ))}
                  </select>
                </label>
                <textarea
                  className={`${panel.input} ${styles.noteText}`}
                  rows={3}
                  aria-label={t.editor.note(note.letter)}
                  placeholder={t.editor.notePlaceholder}
                  value={note.text}
                  onChange={(e) => onChange(updateNote(quest, note.id, { text: e.target.value }), false)}
                />
                <div className={panel.row}>
                  <button type="button" onClick={() => onSelect(null)}>
                    {t.common.done}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSelect(null)
                      onChange(removeNote(quest, note.id), true)
                    }}
                  >
                    {t.common.delete}
                  </button>
                </div>
              </>
            ) : (
              <button type="button" className={panel.meta} onClick={() => onSelect(note.id)}>
                {note.text.trim() === '' ? t.editor.noText : note.text}
              </button>
            )}
          </div>
        )
      })}
    </div>
  )
}
