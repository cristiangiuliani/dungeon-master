import type { NewsLine } from './newsLines'
import styles from '../Panel.module.css'

/** The pieces to place and the texts to read, kept until the players confirm them. */
export function News({ lines, onDone }: { lines: readonly NewsLine[]; onDone: () => void }) {
  const texts = lines.filter((l) => l.title)
  const pieces = lines.filter((l) => !l.title)
  return (
    <>
      {texts.map((l) => (
        <div key={l.key} className={styles.readAloudBox}>
          <h3>{l.title}</h3>
          <p className={styles.readAloud}>{l.text}</p>
        </div>
      ))}
      {pieces.length > 0 && (
        <ul className={styles.newsList}>
          {pieces.map((l) => (
            <li key={l.key} className={l.alert ? styles.alert : undefined}>
              {l.text}
            </li>
          ))}
        </ul>
      )}
      <button type="button" className={styles.primary} onClick={onDone}>
        Done
      </button>
    </>
  )
}
