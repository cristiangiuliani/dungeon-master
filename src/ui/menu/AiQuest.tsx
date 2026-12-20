import { useState } from 'react'
import { STANDARD_BOARD } from '../../data/board'
import { FURNITURE_TYPES, MONSTER_TYPES, TRAP_TYPES } from '../../data/rules'
import { draftErrorsMessage, draftPrompt } from '../../engine/quest/draftPrompt'
import { parseQuestDraft, type QuestDraft } from '../../engine/quest/questDraft'
import { copyText } from './files'
import styles from './Menu.module.css'

export type DraftSaveResult = { readonly ok: true; readonly title: string } | { readonly ok: false; readonly errors: readonly string[] }

const PROMPT = draftPrompt({ board: STANDARD_BOARD, monsters: MONSTER_TYPES, traps: TRAP_TYPES, furniture: FURNITURE_TYPES })

/**
 * A quest written in any AI chat: the player copies the prompt into the chat, answers its questions
 * and pastes the answer back; errors can be copied back to the chat until the draft works.
 */
export function AiQuest({ onDraft }: { onDraft: (draft: QuestDraft) => Promise<DraftSaveResult> }) {
  const [answer, setAnswer] = useState('')
  const [errors, setErrors] = useState<readonly string[]>([])
  const [message, setMessage] = useState<string | null>(null)
  const [showPrompt, setShowPrompt] = useState(false)

  const copy = async (text: string, what: string) => {
    const copied = await copyText(text)
    setMessage(copied ? `${what} copied: paste it into the chat.` : `Could not copy ${what.toLowerCase()}: select the text below and copy it.`)
    if (!copied && text === PROMPT) setShowPrompt(true)
  }

  const create = async () => {
    const parsed = parseQuestDraft(answer)
    const result = parsed.ok ? await onDraft(parsed.draft) : { ok: false as const, errors: [parsed.reason] }
    if (!result.ok) {
      setErrors(result.errors)
      setMessage(null)
      return
    }
    setErrors([])
    setAnswer('')
    setMessage(`Created "${result.title}" among your quests: ready to play, open it in the editor only if you want to see the map.`)
  }

  return (
    <>
      <p className={styles.hint}>Any AI chat can write a quest: the app gives it the instructions, then places everything on the board.</p>
      <section className={styles.section}>
        <h2 className={styles.stepTitle}>1. Copy the prompt</h2>
        <p className={styles.hint}>Paste it into the chat and answer its questions.</p>
        <div className={styles.row}>
          <button type="button" className={styles.primary} onClick={() => copy(PROMPT, 'Prompt')}>
            Copy AI prompt
          </button>
          <button type="button" onClick={() => setShowPrompt(!showPrompt)}>
            {showPrompt ? 'Hide prompt' : 'Show prompt'}
          </button>
        </div>
        {showPrompt && <textarea readOnly value={PROMPT} aria-label="AI prompt" onFocus={(e) => e.target.select()} />}
      </section>
      <section className={styles.section}>
        <h2 className={styles.stepTitle}>2. Paste the answer</h2>
        <textarea value={answer} placeholder="Paste the AI's answer here" aria-label="AI answer" onChange={(e) => setAnswer(e.target.value)} />
      </section>
      <section className={styles.section}>
        <h2 className={styles.stepTitle}>3. Create the quest</h2>
        <div className={styles.row}>
          <button type="button" className={styles.primary} disabled={answer.trim() === ''} onClick={create}>
            Create quest
          </button>
          {errors.length > 0 && (
            <button type="button" onClick={() => copy(draftErrorsMessage(errors), 'Errors')}>
              Copy errors for the AI
            </button>
          )}
        </div>
        {message && (
          <p className={styles.hint} role="status">
            {message}
          </p>
        )}
        {errors.length > 0 && (
          <ul className={styles.error}>
            {errors.map((e, i) => (
              <li key={i}>{e}</li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}
