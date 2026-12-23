import { useEffect, useRef, useState } from 'react'
import { type Accept, generateQuestDraft, type GenerateStatus } from '../../ai/generateDraft'
import { PROVIDER_NAMES } from '../../ai/protocol'
import {
  BRIEF_DIFFICULTIES,
  BRIEF_LENGTHS,
  BRIEF_OBJECTIVES,
  BRIEF_THEME_MAX,
  DEFAULT_BRIEF,
  type QuestBrief,
} from '../../engine/quest/draftPrompt'
import { LANGUAGES, languageByName, languageName } from '../../engine/quest/languages'
import type { QuestDraft } from '../../engine/quest/questDraft'
import type { Texts } from '../../i18n/en'
import { useLanguage, useT } from '../../i18n/i18n'
import { Flag } from '../art/flags'
import type { DraftSaveResult } from './AiQuest'
import styles from './Menu.module.css'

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

/**
 * The players choose what the quest is about and the app asks the AI services, through the proxy
 * (`url`), to write it. Without a proxy (a local build) the page shows but cannot generate, to check its look.
 */
export function GenerateQuest({ url, onDraft }: { url: string | undefined; onDraft: (draft: QuestDraft) => Promise<DraftSaveResult> }) {
  const t = useT()
  // The quest is written in the players' language unless they choose another.
  const appLanguage = useLanguage((s) => s.language)
  const [brief, setBrief] = useState<QuestBrief>(() => ({ ...DEFAULT_BRIEF, language: languageName(appLanguage) }))
  const [status, setStatus] = useState<string | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const running = useRef<AbortController | null>(null)
  const [busy, setBusy] = useState(false)
  // Leaving the page stops the request.
  useEffect(() => () => running.current?.abort(), [])

  const set = <K extends keyof QuestBrief>(key: K) => (value: QuestBrief[K]) => setBrief((b) => ({ ...b, [key]: value }))

  const generate = async () => {
    if (!url) return
    const controller = new AbortController()
    running.current = controller
    setBusy(true)
    setProblem(null)
    // The quest keeps the language it was asked in, whatever the model wrote in the draft.
    const language = languageByName(brief.language)
    const accept: Accept<string> = async (draft) => {
      const saved = await onDraft(language ? { ...draft, language } : draft)
      return saved.ok ? { ok: true, value: saved.title } : saved
    }
    try {
      const result = await generateQuestDraft(brief, { url, accept, onStatus: (s) => setStatus(statusText(t, s)), signal: controller.signal })
      if (result.ok) {
        setStatus(t.ai.generated(result.value, PROVIDER_NAMES[result.provider]))
      } else {
        setStatus(null)
        setProblem(
          result.reason === 'limit'
            ? t.ai.limit(Math.max(1, Math.ceil((result.retryAfter ?? 3600) / 60)))
            : result.reason === 'offline'
              ? t.ai.offline
              : t.ai.busy,
        )
      }
    } catch {
      setStatus(t.ai.stopped)
    } finally {
      running.current = null
      setBusy(false)
    }
  }

  return (
    <section className={styles.section}>
      <h2>{t.ai.generate}</h2>
      <p className={styles.hint}>{t.ai.generateHint}</p>
      <div className={styles.row}>
        <span className={styles.option}>{t.ai.theme}</span>
        <input
          type="text"
          value={brief.theme}
          maxLength={BRIEF_THEME_MAX}
          disabled={busy}
          placeholder={t.ai.themePlaceholder}
          aria-label={t.ai.theme}
          onChange={(e) => set('theme')(e.target.value)}
        />
      </div>
      <Choice label={t.ai.objective} options={BRIEF_OBJECTIVES} names={(o) => t.ai.objectives[o]} chosen={brief.objective} disabled={busy} onChoose={set('objective')} />
      <Choice label={t.ai.length} options={BRIEF_LENGTHS} names={(o) => t.ai.lengths[o]} chosen={brief.length} disabled={busy} onChoose={set('length')} />
      <Choice label={t.ai.difficulty} options={BRIEF_DIFFICULTIES} names={(o) => t.ai.difficulties[o]} chosen={brief.difficulty} disabled={busy} onChoose={set('difficulty')} />
      <Choice label={t.ai.heroes} options={HEROES} names={String} chosen={brief.heroes} disabled={busy} onChoose={set('heroes')} />
      <div className={styles.row} role="group" aria-label={t.common.language}>
        <span className={styles.option}>{t.common.language}</span>
        {LANGUAGES.map(({ code, name }) => (
          <button
            key={code}
            type="button"
            lang={code}
            aria-pressed={brief.language === name}
            className={`${styles.languageChoice} ${brief.language === name ? styles.on : ''}`}
            disabled={busy}
            onClick={() => set('language')(name)}
          >
            <Flag code={code} />
            {name}
          </button>
        ))}
      </div>
      {!url && <p className={styles.hint}>{t.ai.noProxy}</p>}
      <div className={styles.row}>
        <button type="button" className={url ? styles.primary : undefined} disabled={busy || !url} onClick={generate}>
          {t.ai.generateQuest}
        </button>
        {busy && (
          <button type="button" onClick={() => running.current?.abort()}>
            {t.common.cancel}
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

function statusText(t: Texts, status: GenerateStatus): string {
  switch (status.kind) {
    case 'writing':
      return t.ai.writing
    case 'fixing':
      return t.ai.fixing(PROVIDER_NAMES[status.provider], status.repair, status.of)
    case 'another':
      return t.ai.askingAnother(PROVIDER_NAMES[status.provider])
  }
}
