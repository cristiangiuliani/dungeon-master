import type { LanguageCode } from '../../engine/quest/languages'
import { languageName } from '../../engine/quest/languages'
import { useT } from '../../i18n/i18n'
import { Flag } from '../art/flags'
import styles from './Menu.module.css'

/** The flag of the language a quest is written in; nothing for a quest that does not say. */
export function QuestFlag({ language }: { language: LanguageCode | undefined }) {
  const t = useT()
  if (!language) return null
  return <Flag className={styles.questFlag} code={language} title={t.quests.writtenIn(languageName(language))} />
}
