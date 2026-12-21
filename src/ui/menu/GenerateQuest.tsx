import { useEffect, useRef, useState } from 'react'
import { type Accept, generateQuestDraft } from '../../ai/generateDraft'
import { PROVIDER_NAMES } from '../../ai/protocol'
import {
  BRIEF_DIFFICULTIES,
  BRIEF_LANGUAGES,
  BRIEF_LENGTHS,
  BRIEF_OBJECTIVES,
  BRIEF_THEME_MAX,
  DEFAULT_BRIEF,
  type QuestBrief,
} from '../../engine/quest/draftPrompt'
import type { QuestDraft } from '../../engine/quest/questDraft'
import type { DraftSaveResult } from './AiQuest'
import styles from './Menu.module.css'

const OBJECTIVES: Record<QuestBrief['objective'], string> = { any: 'You decide', treasure: 'Find a treasure', monster: 'Defeat a boss', other: 'Other' }
const LENGTHS: Record<QuestBrief['length'], string> = { short: 'Short (3–4 rooms)', medium: 'Medium (5–7)', long: 'Long (8–10)' }
const DIFFICULTIES: Record<QuestBrief['difficulty'], string> = { easy: 'Easy', normal: 'Normal', hard: 'Hard' }
const HEROES = [1, 2, 3, 4] as const

function Choice<T extends string | number>({ label, options, names, chosen, disabled, onChoose }: {
  label: string
  options: readonly T[]
  names: (option: T) => string
  chosen: T
  disabled: boolean
  onChoose: (option: T) => void
}) {
  return (
    <div className={styles.row} role="group" aria-label={label}>
      <span className={styles.option}>{label}</span>
      {options.map((o) => (
        <button key={o} type="button" aria-pressed={o === chosen} className={o === chosen ? styles.on : undefined} disabled={disabled} onClick={() => onChoose(o)}>
          {names(o)}
        </button>
      ))}
    </div>
  )
}

/** The players choose what the quest is about and the app asks the AI services, through the proxy, to write it. */
export function GenerateQuest({ url, onDraft }: { url: string; onDraft: (draft: QuestDraft) => Promise<DraftSaveResult> }) {
  const [brief, setBrief] = useState<QuestBrief>(DEFAULT_BRIEF)
  const [status, setStatus] = useState<string | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const running = useRef<AbortController | null>(null)
  const [busy, setBusy] = useState(false)
  // Leaving the page stops the request.
  useEffect(() => () => running.current?.abort(), [])

  const set = <K extends keyof QuestBrief>(key: K) => (value: QuestBrief[K]) => setBrief((b) => ({ ...b, [key]: value }))

  const generate = async () => {
    const controller = new AbortController()
    running.current = controller
    setBusy(true)
    setProblem(null)
    const accept: Accept<string> = async (draft) => {
      const saved = await onDraft(draft)
      return saved.ok ? { ok: true, value: saved.title } : saved
    }
    try {
      const result = await generateQuestDraft(brief, { url, accept, onStatus: setStatus, signal: controller.signal })
      if (result.ok) {
        setStatus(`Created "${result.value}" among your quests, written by ${PROVIDER_NAMES[result.provider]}: ready to play, open it in the editor only if you want to see the map.`)
      } else {
        setStatus(null)
        setProblem(
          result.reason === 'limit'
            ? `Enough quests from this device for now: try again in ${Math.max(1, Math.ceil((result.retryAfter ?? 3600) / 60))} minutes, or use an AI chat below.`
            : result.reason === 'offline'
              ? 'Could not reach the AI services: check the connection and try again.'
              : 'The AI services are busy or could not write a quest that works: try again later, or use an AI chat below.',
        )
      }
    } catch {
      setStatus('Stopped.')
    } finally {
      running.current = null
      setBusy(false)
    }
  }

  return (
    <section className={styles.section}>
      <h2>Generate with AI</h2>
      <p className={styles.hint}>Choose the quest, the app asks an AI service to write it and places everything on the board. It takes a minute or two.</p>
      <div className={styles.row}>
        <span className={styles.option}>Theme</span>
        <input
          type="text"
          value={brief.theme}
          maxLength={BRIEF_THEME_MAX}
          disabled={busy}
          placeholder="e.g. orcs in a mine (empty: the AI decides)"
          aria-label="Theme"
          onChange={(e) => set('theme')(e.target.value)}
        />
      </div>
      <Choice label="Objective" options={BRIEF_OBJECTIVES} names={(o) => OBJECTIVES[o]} chosen={brief.objective} disabled={busy} onChoose={set('objective')} />
      <Choice label="Length" options={BRIEF_LENGTHS} names={(o) => LENGTHS[o]} chosen={brief.length} disabled={busy} onChoose={set('length')} />
      <Choice label="Difficulty" options={BRIEF_DIFFICULTIES} names={(o) => DIFFICULTIES[o]} chosen={brief.difficulty} disabled={busy} onChoose={set('difficulty')} />
      <Choice label="Heroes" options={HEROES} names={String} chosen={brief.heroes} disabled={busy} onChoose={set('heroes')} />
      <div className={styles.row}>
        <span className={styles.option}>Language</span>
        <select value={brief.language} disabled={busy} aria-label="Language" onChange={(e) => set('language')(e.target.value)}>
          {BRIEF_LANGUAGES.map((l) => (
            <option key={l}>{l}</option>
          ))}
        </select>
      </div>
      <div className={styles.row}>
        <button type="button" className={styles.primary} disabled={busy} onClick={generate}>
          Generate quest
        </button>
        {busy && (
          <button type="button" onClick={() => running.current?.abort()}>
            Cancel
          </button>
        )}
      </div>
      {status && (
        <p className={styles.hint} role="status">
          {status}
        </p>
      )}
      {problem && <p className={styles.error}>{problem}</p>}
    </section>
  )
}
