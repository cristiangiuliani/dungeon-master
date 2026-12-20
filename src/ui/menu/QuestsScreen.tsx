import { useCallback, useEffect, useState } from 'react'
import { STANDARD_BOARD } from '../../data/board'
import { GENERATED_QUEST_PROBLEMS, GENERATED_QUESTS } from '../../data/generatedQuests'
import { QUESTS } from '../../data/quests'
import { FURNITURE_TYPES, MONSTER_TYPES, QUEST_TYPES, TRAP_TYPES } from '../../data/rules'
import { db } from '../../db'
import type { SavedQuest } from '../../db/database'
import { deleteQuest, listQuests, saveQuest } from '../../db/quests'
import { type Quest, upgradeQuest } from '../../engine/quest/quest'
import { copyQuest, newQuest } from '../../engine/quest/questEdit'
import { compileDraft, parseQuestDraft, type QuestDraft, shuffleQuest } from '../../engine/quest/questDraft'
import { parseQuestFile, questFileName, questToFile } from '../../engine/files/questFile'
import { uniqueName } from '../../engine/names'
import { validateQuest } from '../../engine/quest/questValidation'
import { AiQuest, type DraftSaveResult } from './AiQuest'
import { downloadFile } from './files'
import { Filters } from './Filters'
import { ImportButton } from './ImportButton'
import styles from './Menu.module.css'
import { type MoreAction, MoreActions } from './MoreActions'

const status = (quest: Quest) => {
  const problems = validateQuest(STANDARD_BOARD, QUEST_TYPES, quest).length
  return problems === 0 ? 'Ready to play' : `Draft: ${problems} problem${problems === 1 ? '' : 's'} to fix`
}

const roomSquares = (room: string) => STANDARD_BOARD.areas.get(room)?.squares ?? []

/** The messages are above the list, out of sight from a row far down. */
const toTop = () => void window.scrollTo(0, 0)

const randomSeed = () => Math.floor(Math.random() * 2 ** 31)
const draftContext = () => ({ board: STANDARD_BOARD, monsters: MONSTER_TYPES, traps: TRAP_TYPES, furniture: FURNITURE_TYPES, id: crypto.randomUUID() })

type QuestKind = 'mine' | 'generated' | 'builtIn'

interface QuestRow {
  readonly kind: QuestKind
  readonly quest: Quest
  readonly status: string
}

const KINDS: Record<QuestKind, string> = { mine: 'Mine', generated: 'Generated', builtIn: 'Built-in' }

const FILTERS: readonly { id: 'all' | QuestKind; name: string }[] = [
  { id: 'all', name: 'All' },
  { id: 'mine', name: KINDS.mine },
  { id: 'generated', name: KINDS.generated },
  { id: 'builtIn', name: KINDS.builtIn },
]

const HINTS: Record<QuestKind, string> = {
  mine: 'Shuffle, for quests written by the AI, starts again from what the AI wrote: changes made in the editor are not carried over.',
  generated:
    'Written by the AI, they cannot be changed here. Shuffle makes a copy among yours, with the same contents in other rooms and on other squares. Duplicate opens the copy in the editor, which shows the map.',
  builtIn: 'These cannot be changed: duplicate one to edit the copy.',
}

/** Every quest in one list: those of the device, the generated and the built-in ones. */
export function QuestsScreen({ onBack, onEdit }: { onBack: () => void; onEdit: (quest: Quest) => void }) {
  const [quests, setQuests] = useState<SavedQuest[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState<'all' | QuestKind>('all')
  /** The "Create with AI" page is open. */
  const [writing, setWriting] = useState(false)
  /** What the last import or shuffle did. */
  const [messages, setMessages] = useState<string[]>([])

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
    setError(null)
    setMessages(lines)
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
      toTop()
      return
    }
    try {
      const title = uniqueName(result.quest.title, await takenTitles())
      await saveQuest(db, { ...result.quest, title }, Date.now())
      setError(null)
      setMessages([`Shuffled into "${title}": ready to play, open it in the editor only if you want to see the map`])
      reload()
      toTop()
    } catch {
      setError('Could not save the quest')
    }
  }

  const remove = async (id: string) => {
    try {
      await deleteQuest(db, id)
      setError(null)
    } catch {
      setError('Could not delete the quest')
    }
    reload()
  }

  const rows: QuestRow[] = [
    ...(quests ?? []).map(({ quest, updatedAt }): QuestRow => ({
      kind: 'mine',
      quest,
      status: `${status(quest)} · changed ${new Date(updatedAt).toLocaleDateString('en-GB', { dateStyle: 'medium' })}`,
    })),
    ...GENERATED_QUESTS.map((quest): QuestRow => ({ kind: 'generated', quest, status: 'Ready to play' })),
    ...QUESTS.map((quest): QuestRow => ({ kind: 'builtIn', quest, status: 'Ready to play' })),
  ]
  const shown = rows.filter((r) => filter === 'all' || r.kind === filter)
  const hint = filter === 'all' ? null : filter === 'mine' && quests?.length === 0 ? 'No quests yet: create one, or duplicate another quest.' : HINTS[filter]

  if (writing) {
    return (
      <div className={styles.page}>
        <div className={styles.content}>
          <header className={styles.row}>
            <button type="button" onClick={() => setWriting(false)}>
              ← Quests
            </button>
            <h1 className={styles.title}>Create with AI</h1>
          </header>
          <AiQuest onDraft={saveDraft} />
        </div>
      </div>
    )
  }

  return (
    <div className={styles.page}>
      <div className={styles.content}>
        <header className={styles.row}>
          <button type="button" onClick={onBack}>
            ← Back
          </button>
          <h1 className={`${styles.title} ${styles.grow}`}>Quests</h1>
          <ImportButton label="Import" report={[]} onFiles={importFiles} />
          <button type="button" onClick={() => setWriting(true)}>
            Create with AI
          </button>
          <button
            type="button"
            className={styles.primary}
            onClick={() => create(newQuest(crypto.randomUUID(), 'New quest', MONSTER_TYPES[0].id))}
          >
            New quest
          </button>
        </header>

        {error && <p className={styles.error}>{error}</p>}
        {messages.length > 0 && (
          <div className={styles.section} role="status">
            {messages.map((line, i) => (
              <p key={i} className={styles.hint}>
                {line}
              </p>
            ))}
          </div>
        )}
        {GENERATED_QUEST_PROBLEMS.map((problem, i) => (
          <p key={i} className={styles.error}>
            {problem}
          </p>
        ))}

        <Filters
          label="Show quests"
          filters={FILTERS.map((f) => ({ ...f, count: f.id === 'all' ? rows.length : rows.filter((r) => r.kind === f.id).length }))}
          chosen={filter}
          onChoose={setFilter}
        />
        {hint && <p className={styles.hint}>{hint}</p>}

        <ul className={styles.list}>
          {shown.map(({ kind, quest, status }) => {
            const title = quest.title || 'Untitled'
            const copy: MoreAction = { name: 'Duplicate', run: () => void duplicate(quest) }
            const edit = () => onEdit(quest)
            const again: MoreAction = { name: 'Shuffle', run: () => void shuffle(quest) }
            return (
              <li key={quest.id} className={`${styles.item} ${styles.wrap}`}>
                <div className={styles.grow}>
                  <div className={styles.name}>{title}</div>
                  <div className={styles.meta}>
                    {KINDS[kind]} · {status}
                  </div>
                </div>
                {kind === 'mine' && (
                  <>
                    {/* Whoever plays a quest written by the AI should not open its map by mistake. */}
                    <button type="button" onClick={quest.draft ? again.run : edit}>
                      {quest.draft ? 'Shuffle' : 'Edit'}
                    </button>
                    <MoreActions
                      of={title}
                      actions={[
                        ...(quest.draft ? [{ name: 'Edit (shows the map)', run: edit }] : []),
                        copy,
                        { name: 'Export', run: () => downloadFile(questFileName(quest), questToFile(quest)) },
                        { name: 'Delete', confirm: 'Delete this quest?', run: () => void remove(quest.id) },
                      ]}
                    />
                  </>
                )}
                {kind === 'generated' && (
                  <>
                    {quest.draft && (
                      <button type="button" onClick={again.run}>
                        Shuffle
                      </button>
                    )}
                    <MoreActions of={title} actions={[copy]} />
                  </>
                )}
                {kind === 'builtIn' && (
                  <button type="button" onClick={copy.run}>
                    Duplicate
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}
