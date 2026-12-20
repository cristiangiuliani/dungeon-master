import styles from '../Panel.module.css'

/** A button per number, for the results of the physical dice. */
export function Numbers({ from, to, onPick }: { from: number; to: number; onPick: (n: number) => void }) {
  return (
    <div className={styles.numbers}>
      {Array.from({ length: to - from + 1 }, (_, i) => from + i).map((n) => (
        <button key={n} type="button" onClick={() => onPick(n)}>
          {n}
        </button>
      ))}
    </div>
  )
}
