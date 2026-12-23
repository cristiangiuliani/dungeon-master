import { useState } from 'react'
import { useT } from '../../i18n/i18n'
import styles from './Menu.module.css'

export interface MoreAction {
  readonly name: string
  readonly run: () => void
  /** A question to answer before going on, for what cannot be taken back. */
  readonly confirm?: string
}

/** The "⋯" button of a row, and the less used actions it opens under the row (which must wrap). */
export function MoreActions({ of, actions }: { of: string; actions: readonly MoreAction[] }) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const [asking, setAsking] = useState<MoreAction | null>(null)
  const close = () => {
    setOpen(false)
    setAsking(null)
  }
  const run = (action: MoreAction) => {
    close()
    action.run()
  }
  return (
    <>
      <button type="button" className={styles.small} aria-expanded={open} aria-label={t.common.more(of)} onClick={() => (open ? close() : setOpen(true))}>
        ⋯
      </button>
      {open && (
        <div className={styles.more}>
          {asking ? (
            <>
              <span>{asking.confirm}</span>
              <button type="button" className={styles.danger} onClick={() => run(asking)}>
                {asking.name}
              </button>
              <button type="button" onClick={() => setAsking(null)}>
                {t.common.keep}
              </button>
            </>
          ) : (
            actions.map((a) => (
              <button key={a.name} type="button" onClick={() => (a.confirm ? setAsking(a) : run(a))}>
                {a.name}
              </button>
            ))
          )}
        </div>
      )}
    </>
  )
}
