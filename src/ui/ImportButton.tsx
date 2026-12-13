import { useRef } from 'react'
import styles from './Menu.module.css'
import { chosenFiles } from './files'

/**
 * A button that opens the file picker for one or more JSON files, and the report of the last
 * import, one line per file.
 */
export function ImportButton({
  label,
  report,
  onFiles,
}: {
  label: string
  report: readonly string[]
  onFiles: (files: { name: string; text: string }[]) => void
}) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <>
      <button type="button" onClick={() => input.current?.click()}>
        {label}
      </button>
      <input
        ref={input}
        type="file"
        accept=".json,application/json"
        multiple
        hidden
        onChange={async (e) => onFiles(await chosenFiles(e.target))}
      />
      {report.length > 0 && (
        <ul className={styles.hint}>
          {report.map((line, i) => (
            <li key={i}>{line}</li>
          ))}
        </ul>
      )}
    </>
  )
}
