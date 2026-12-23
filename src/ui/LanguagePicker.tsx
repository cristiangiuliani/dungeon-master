import { languageName } from '../engine/quest/languages'
import { UI_LANGUAGES, useLanguage, useT } from '../i18n/i18n'
import { Flag } from './art/flags'
import styles from './LanguagePicker.module.css'

/** The language of the app: one flag per language, the one in use marked. The choice is kept on the device. */
export function LanguagePicker() {
  const t = useT()
  const { language, setLanguage } = useLanguage()
  return (
    <div className={styles.picker} role="group" aria-label={t.common.language}>
      <span className={styles.label}>{t.common.language}</span>
      {UI_LANGUAGES.map((code) => (
        <button
          key={code}
          type="button"
          lang={code}
          aria-pressed={code === language}
          className={`${styles.flag} ${code === language ? styles.on : ''}`}
          title={languageName(code)}
          onClick={() => setLanguage(code)}
        >
          <Flag code={code} />
          <span>{languageName(code)}</span>
        </button>
      ))}
    </div>
  )
}
