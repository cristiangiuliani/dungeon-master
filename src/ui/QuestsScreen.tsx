import { type ChangeEvent, useCallback, useEffect, useRef, useState } from 'react'
import { STANDARD_BOARD } from '../data/board'
import { QUESTS } from '../data/quests'
import { MONSTER_TYPES } from '../data/rules'
import { db } from '../db'
import type { SavedQuest } from '../db/database'
import { deleteQuest, listQuests, saveQuest } from '../db/quests'
import { type Quest, upgradeQuest } from '../engine/quest'
import { copyQuest, newQuest, uniqueQuestTitle } from '../engine/questEdit'
import { parseQuestFile, questFileName, questToFile } from '../engine/questFile'
import { validateQuest } from '../engine/questValidation'
import styles from './Menu.module.css'

const status = (quest: Quest) => {
  const problems = validateQuest(STANDARD_BOARD, quest).length
  return problems === 0 ? 'Ready to play' : `Draft: ${problems} problem${problems === 1 ? '' : 's'} to fix`
}

/** Saves the quest as a file in the device's downloads. */
function downloadQuest(quest: Quest) {
  const url = URL.createObjectURL(new Blob([questToFile(quest)], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = questFileName(quest)
  link.click()
  URL.revokeObjectURL(url)
}

const roomSquares = (room: string) => STANDARD_BOARD.areas.get(room)?.squares ?? []

/** Quests made in the editor, and the built-in ones that can only be duplicated. */
export function QuestsScreen({ onBack, onEdit }: { onBack: () => void; onEdit: (quest: Quest) => void }) {
  const [quests, setQuests] = useState<SavedQuest[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<string | null>(null)
  const [imported, setImported] = useState<string[]>([])
  const fileInput = useRef<HTMLInputElement>(null)

  const reload = useCallback(() => {
    listQuests(db)
      .then(setQuests)
      .catch(() => setError('Could not read the quests'))
  }, [])
  useEffect(reload, [reload])

  /** Titles in use, the built-in quests' included: a new quest never repeats one. */
  const takenTitles = async () => [...(await listQuests(db)).map((q) => q.quest.title), ...QUESTS.map((q) => q.title)]

  const create = async (quest: Quest) => {
    try {
      const titled = { ...quest, title: uniqueQuestTitle(quest.title, await takenTitles()) }
      await saveQuest(db, titled, Date.now())
      onEdit(titled)
    } catch {
      setError('Could not save the quest')
    }
  }
  const duplicate = (quest: Quest) => create(copyQuest(quest, crypto.randomUUID(), quest.title))
  /** Each file becomes a new quest, with an id of its own: an import never replaces a quest. */
  const importFiles = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = [...(e.target.files ?? [])]
    e.target.value = ''
    const lines: string[] = []
    for (const file of files) {
      const result = parseQuestFile(await file.text())
      if (!result.ok) {
        lines.push(`${file.name}: ${result.reason}`)
        continue
      }
      const quest = upgradeQuest(result.quest, roomSquares)
      try {
        const title = uniqueQuestTitle(quest.title, await takenTitles())
        await saveQuest(db, copyQuest(quest, crypto.randomUUID(), title), Date.now())
        lines.push(`${file.name}: imported "${title || 'Untitled'}"`)
      } catch {
        lines.push(`${file.name}: could not save the quest`)
      }
    }
    setImported(lines)
    reload()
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

        <button type="button" onClick={() => fileInput.current?.click()}>
          Import quest files
        </button>
        <input ref={fileInput} type="file" accept=".json,application/json" multiple hidden onChange={importFiles} />
        {imported.length > 0 && (
          <ul className={styles.hint}>
            {imported.map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ul>
        )}

        {error && <p className={styles.error}>{error}</p>}

        <section className={styles.section}>
          <h2>Your quests</h2>
          {quests?.length === 0 && <p className={styles.hint}>No quests yet: create one, or duplicate a built-in quest.</p>}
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
                    <button type="button" onClick={() => downloadQuest(quest)}>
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
