import styles from './Menu.module.css'

/** Buttons that choose which rows of a list are shown, each with how many there are. */
export function Filters<Id extends string>({
  label,
  filters,
  chosen,
  onChoose,
}: {
  label: string
  filters: readonly { readonly id: Id; readonly name: string; readonly count: number }[]
  chosen: Id
  onChoose: (id: Id) => void
}) {
  return (
    <div className={styles.row} role="group" aria-label={label}>
      {filters.map((f) => (
        <button key={f.id} type="button" aria-pressed={f.id === chosen} className={f.id === chosen ? styles.on : undefined} onClick={() => onChoose(f.id)}>
          {f.name} ({f.count})
        </button>
      ))}
    </div>
  )
}
