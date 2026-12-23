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
import { QuestFlag } from './QuestFlag'
import type { Texts } from '../../i18n/en'
import { say, useLanguage, useT } from '../../i18n/i18n'

const status = (t: Texts, quest: Quest) => {
  const problems = validateQuest(STANDARD_BOARD, QUEST_TYPES, quest).length
  return problems === 0 ? t.common.readyToPlay : t.quests.draftProblems(problems)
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

const kindName = (t: Texts, kind: QuestKind) => ({ mine: t.quests.mine, generated: t.quests.generated, builtIn: t.quests.builtIn })[kind]

const FILTERS: readonly ('all' | QuestKind)[] = ['all', 'mine', 'generated', 'builtIn']

const hintOf = (t: Texts, kind: QuestKind) => ({ mine: t.quests.hintMine, generated: t.quests.hintGenerated, builtIn: t.quests.hintBuiltIn })[kind]

/** Every quest in one list: those of the device, the generated and the built-in ones. */
export function QuestsScreen({ onBack, onEdit }: { onBack: () => void; onEdit: (quest: Quest) => void }) {
  const t = useT()
  const language = useLanguage((s) => s.language)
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
      .catch(() => setError(t.quests.readFailed))
  }, [t])
  useEffect(reload, [reload])

  /** Titles in use, the built-in quests' included: a new quest never repeats one. */
  const takenTitles = async () => [...(await listQuests(db)).map((q) => q.quest.title), ...QUESTS.map((q) => q.title), ...GENERATED_QUESTS.map((q) => q.title)]

  const create = async (quest: Quest) => {
    try {
      const titled = { ...quest, title: uniqueName(quest.title, await takenTitles()) }
      await saveQuest(db, titled, Date.now())
      onEdit(titled)
    } catch {
      setError(t.quests.saveFailed)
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
      return { ok: false, errors: [t.quests.saveFailed] }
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
          lines.push(`${file.name}: ${say(t, result.reason)}`)
          continue
        }
        const saved = await saveDraft(draft.draft)
        lines.push(saved.ok ? t.quests.fromDraft(file.name, saved.title) : `${file.name}: ${saved.errors.join('; ')}`)
        continue
      }
      const quest = upgradeQuest(result.quest, roomSquares)
      try {
        const title = uniqueName(quest.title, await takenTitles())
        await saveQuest(db, copyQuest(quest, crypto.randomUUID(), title), Date.now())
        lines.push(t.quests.imported(file.name, title || t.common.untitled))
      } catch {
        lines.push(t.quests.saveFileFailed(file.name))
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
      setError(t.quests.shuffleFailed(quest.title, result.errors.join('; ')))
      toTop()
      return
    }
    try {
      const title = uniqueName(result.quest.title, await takenTitles())
      await saveQuest(db, { ...result.quest, title }, Date.now())
      setError(null)
      setMessages([t.quests.shuffled(title)])
      reload()
      toTop()
    } catch {
      setError(t.quests.saveFailed)
    }
  }

  const remove = async (id: string) => {
    try {
      await deleteQuest(db, id)
      setError(null)
    } catch {
      setError(t.quests.deleteFailed)
    }
    reload()
  }

  const rows: QuestRow[] = [
    ...(quests ?? []).map(({ quest, updatedAt }): QuestRow => ({
      kind: 'mine',
      quest,
      status: `${status(t, quest)} · ${t.quests.changed(new Date(updatedAt).toLocaleDateString(t.locale, { dateStyle: 'medium' }))}`,
    })),
    ...GENERATED_QUESTS.map((quest): QuestRow => ({ kind: 'generated', quest, status: t.common.readyToPlay })),
    ...QUESTS.map((quest): QuestRow => ({ kind: 'builtIn', quest, status: t.common.readyToPlay })),
  ]
  const shown = rows.filter((r) => filter === 'all' || r.kind === filter)
  const hint = filter === 'all' ? null : filter === 'mine' && quests?.length === 0 ? t.quests.noneYet : hintOf(t, filter)

  if (writing) {
    return (
      <div className={styles.page}>
        <div className={styles.content}>
          <header className={styles.row}>
            <button type="button" onClick={() => setWriting(false)}>
              {t.quests.toQuests}
            </button>
            <h1 className={styles.title}>{t.quests.createWithAi}</h1>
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
            {t.common.back}
          </button>
          <h1 className={`${styles.title} ${styles.grow}`}>{t.quests.title}</h1>
          <ImportButton label={t.common.import} report={[]} onFiles={importFiles} />
          <button type="button" onClick={() => setWriting(true)}>
            {t.quests.createWithAi}
          </button>
          <button
            type="button"
            className={styles.primary}
            onClick={() => create({ ...newQuest(crypto.randomUUID(), t.quests.newQuestTitle, MONSTER_TYPES[0].id), language })}
          >
            {t.quests.newQuest}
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
          label={t.quests.showQuests}
          filters={FILTERS.map((id) => ({
            id,
            name: id === 'all' ? t.quests.all : kindName(t, id),
            count: id === 'all' ? rows.length : rows.filter((r) => r.kind === id).length,
          }))}
          chosen={filter}
          onChoose={setFilter}
        />
        {hint && <p className={styles.hint}>{hint}</p>}

        <ul className={styles.list}>
          {shown.map(({ kind, quest, status }) => {
            const title = quest.title || t.common.untitled
            const copy: MoreAction = { name: t.common.duplicate, run: () => void duplicate(quest) }
            const edit = () => onEdit(quest)
            const again: MoreAction = { name: t.quests.shuffle, run: () => void shuffle(quest) }
            return (
              <li key={quest.id} className={`${styles.item} ${styles.wrap}`}>
                <div className={styles.grow}>
                  <div className={styles.name}>
                    {title} <QuestFlag language={quest.language} />
                  </div>
                  <div className={styles.meta}>
                    {kindName(t, kind)} · {status}
                  </div>
                </div>
                {kind === 'mine' && (
                  <>
                    {/* Whoever plays a quest written by the AI should not open its map by mistake. */}
                    <button type="button" onClick={quest.draft ? again.run : edit}>
                      {quest.draft ? t.quests.shuffle : t.common.edit}
                    </button>
                    <MoreActions
                      of={title}
                      actions={[
                        ...(quest.draft ? [{ name: t.quests.editShowsMap, run: edit }] : []),
                        copy,
                        { name: t.common.export, run: () => downloadFile(questFileName(quest), questToFile(quest)) },
                        { name: t.common.delete, confirm: t.quests.deleteQuest, run: () => void remove(quest.id) },
                      ]}
                    />
                  </>
                )}
                {kind === 'generated' && (
                  <>
                    {quest.draft && (
                      <button type="button" onClick={again.run}>
                        {t.quests.shuffle}
                      </button>
                    )}
                    <MoreActions of={title} actions={[copy]} />
                  </>
                )}
                {kind === 'builtIn' && (
                  <button type="button" onClick={copy.run}>
                    {t.common.duplicate}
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
