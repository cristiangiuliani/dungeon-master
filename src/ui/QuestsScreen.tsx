import { useCallback, useEffect, useState } from 'react'
import { STANDARD_BOARD } from '../data/board'
import { GENERATED_QUEST_PROBLEMS, GENERATED_QUESTS } from '../data/generatedQuests'
import { QUESTS } from '../data/quests'
import { FURNITURE_TYPES, MONSTER_TYPES, QUEST_TYPES, TRAP_TYPES } from '../data/rules'
import { db } from '../db'
import type { SavedQuest } from '../db/database'
import { deleteQuest, listQuests, saveQuest } from '../db/quests'
import { type Quest, upgradeQuest } from '../engine/quest'
import { copyQuest, newQuest } from '../engine/questEdit'
import { compileDraft, parseQuestDraft, type QuestDraft, shuffleQuest } from '../engine/questDraft'
import { parseQuestFile, questFileName, questToFile } from '../engine/questFile'
import { uniqueName } from '../engine/names'
import { validateQuest } from '../engine/questValidation'
import { AiQuest, type DraftSaveResult } from './AiQuest'
import { downloadFile } from './files'
import { ImportButton } from './ImportButton'
import styles from './Menu.module.css'

const status = (quest: Quest) => {
  const problems = validateQuest(STANDARD_BOARD, QUEST_TYPES, quest).length
  return problems === 0 ? 'Ready to play' : `Draft: ${problems} problem${problems === 1 ? '' : 's'} to fix`
}

const roomSquares = (room: string) => STANDARD_BOARD.areas.get(room)?.squares ?? []

const randomSeed = () => Math.floor(Math.random() * 2 ** 31)
const draftContext = () => ({ board: STANDARD_BOARD, monsters: MONSTER_TYPES, traps: TRAP_TYPES, furniture: FURNITURE_TYPES, id: crypto.randomUUID() })

/** Quests made in the editor, and the built-in ones that can only be duplicated. */
export function QuestsScreen({ onBack, onEdit }: { onBack: () => void; onEdit: (quest: Quest) => void }) {
  const [quests, setQuests] = useState<SavedQuest[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<string | null>(null)
  const [imported, setImported] = useState<string[]>([])

  const reload = useCallback(() => {
    listQuests(db)
      .then(setQuests)
      .catch(() => setError('Could not read the quests'))
  }, [])
  useEffect(reload, [reload])

  /** Titles in use, the built-in quests' included: a new quest never repeats one. */
  const takenTitles = async () => [...(await listQuests(db)).map((q) => q.quest.title), ...QUESTS.map((q) => q.title), ...GENERATED_QUESTS.map((q) => q.title)]

  const create = async (quest: Quest) => {
    try {
      const titled = { ...quest, title: uniqueName(quest.title, await takenTitles()) }
      await saveQuest(db, titled, Date.now())
      onEdit(titled)
    } catch {
      setError('Could not save the quest')
    }
  }
  const duplicate = (quest: Quest) => create(copyQuest(quest, crypto.randomUUID(), quest.title))
  /**
   * A draft written by an AI becomes a new quest, saved without opening the editor, which would
   * show the map to whoever wants to play it.
   */
  const saveDraft = async (draft: QuestDraft): Promise<DraftSaveResult> => {
    const result = compileDraft(draft, { ...draftContext(), seed: randomSeed() })
    if (!result.ok) return result
    try {
      const title = uniqueName(result.quest.title, await takenTitles())
      await saveQuest(db, { ...result.quest, title }, Date.now())
      reload()
      return { ok: true, title }
    } catch {
      return { ok: false, errors: ['Could not save the quest'] }
    }
  }
  /** Each file becomes a new quest, with an id of its own: an import never replaces a quest. Drafts are compiled. */
  const importFiles = async (files: { name: string; text: string }[]) => {
    const lines: string[] = []
    for (const file of files) {
      const result = parseQuestFile(file.text)
      if (!result.ok) {
        const draft = parseQuestDraft(file.text)
        if (!draft.ok) {
          lines.push(`${file.name}: ${result.reason}`)
          continue
        }
        const saved = await saveDraft(draft.draft)
        lines.push(saved.ok ? `${file.name}: created "${saved.title}" from the draft` : `${file.name}: ${saved.errors.join('; ')}`)
        continue
      }
      const quest = upgradeQuest(result.quest, roomSquares)
      try {
        const title = uniqueName(quest.title, await takenTitles())
        await saveQuest(db, copyQuest(quest, crypto.randomUUID(), title), Date.now())
        lines.push(`${file.name}: imported "${title || 'Untitled'}"`)
      } catch {
        lines.push(`${file.name}: could not save the quest`)
      }
    }
    setImported(lines)
    reload()
  }

  /**
   * A new quest from the same draft with everything on other squares, to play it again without
   * knowing where things are: it is saved without opening the editor, which would show the map.
   */
  const shuffle = async (quest: Quest) => {
    const result = shuffleQuest(quest, draftContext(), randomSeed())
    if (!result.ok) {
      setError(`Could not shuffle "${quest.title}": ${result.errors.join('; ')}`)
      return
    }
    try {
      const title = uniqueName(result.quest.title, await takenTitles())
      await saveQuest(db, { ...result.quest, title }, Date.now())
      setError(null)
      setImported([`Shuffled into "${title}": ready to play, open it in the editor only if you want to see the map`])
      reload()
    } catch {
      setError('Could not save the quest')
    }
  }

  const remove = async (id: string) => {
    await deleteQuest(db, id)
    setDeleting(null)
    reload()
  }

  return (
    <div className={styles.page}>
      <div className={styles.content}>
        <header className={styles.row}>
          <button type="button" onClick={onBack}>
            ← Back
          </button>
          <h1 className={styles.title}>Quests</h1>
        </header>

        <button
          type="button"
          className={styles.primary}
          onClick={() => create(newQuest(crypto.randomUUID(), 'New quest', MONSTER_TYPES[0].id))}
        >
          New quest
        </button>

        <ImportButton label="Import quest files" report={imported} onFiles={importFiles} />

        {error && <p className={styles.error}>{error}</p>}

        <AiQuest onDraft={saveDraft} />

        <section className={styles.section}>
          <h2>Your quests</h2>
          {quests?.length === 0 && <p className={styles.hint}>No quests yet: create one, or duplicate a built-in quest.</p>}
          {quests?.some((q) => q.quest.draft) && (
            <p className={styles.hint}>
              Shuffle makes a new copy of a generated quest, with the same contents in other rooms and on other squares. It starts from the
              generated draft: changes made in the editor are not carried over.
            </p>
          )}
          <ul className={styles.list}>
            {quests?.map(({ id, quest, updatedAt }) => (
              <li key={id} className={styles.item}>
                <div className={styles.grow}>
                  <div className={styles.name}>{quest.title || 'Untitled'}</div>
                  <div className={styles.meta}>
                    {status(quest)} · {new Date(updatedAt).toLocaleString()}
                  </div>
                </div>
                {deleting === id ? (
                  <>
                    <button type="button" className={styles.danger} onClick={() => remove(id)}>
                      Delete
                    </button>
                    <button type="button" onClick={() => setDeleting(null)}>
                      Keep
                    </button>
                  </>
                ) : (
                  <>
                    <button type="button" className={styles.primary} onClick={() => onEdit(quest)}>
                      Edit
                    </button>
                    <button type="button" onClick={() => duplicate(quest)}>
                      Duplicate
                    </button>
                    {quest.draft && (
                      <button type="button" title="A new quest with the same contents in other rooms and squares" onClick={() => shuffle(quest)}>
                        Shuffle
                      </button>
                    )}
                    <button type="button" onClick={() => downloadFile(questFileName(quest), questToFile(quest))}>
                      Export
                    </button>
                    <button type="button" onClick={() => setDeleting(id)}>
                      Delete
                    </button>
                  </>
                )}
              </li>
            ))}
          </ul>
        </section>

        {(GENERATED_QUESTS.length > 0 || GENERATED_QUEST_PROBLEMS.length > 0) && (
          <section className={styles.section}>
            <h2>Generated quests</h2>
            <p className={styles.hint}>
              Quests written by the AI into the generated-quests folder: ready to play, they cannot be changed here. Shuffle
              makes a copy among your quests with the same contents in other rooms and on other squares.
            </p>
            {GENERATED_QUEST_PROBLEMS.map((problem, i) => (
              <p key={i} className={styles.error}>
                {problem}
              </p>
            ))}
            <ul className={styles.list}>
              {GENERATED_QUESTS.map((quest) => (
                <li key={quest.id} className={styles.item}>
                  <div className={`${styles.grow} ${styles.name}`}>{quest.title}</div>
                  <button type="button" onClick={() => shuffle(quest)}>
                    Shuffle
                  </button>
                  <button type="button" onClick={() => duplicate(quest)}>
                    Duplicate
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className={styles.section}>
          <h2>Built-in quests</h2>
          <p className={styles.hint}>These cannot be changed: duplicate one to edit the copy.</p>
          <ul className={styles.list}>
            {QUESTS.map((quest) => (
              <li key={quest.id} className={styles.item}>
                <div className={`${styles.grow} ${styles.name}`}>{quest.title}</div>
                <button type="button" onClick={() => duplicate(quest)}>
                  Duplicate
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  )
}
