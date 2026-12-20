import { type ReactNode, useEffect, useRef } from 'react'
import styles from './Game.module.css'
import panel from '../Panel.module.css'

export const POPUP_WIDTH = 420
export const WIDE_POPUP_WIDTH = 520

interface PopupProps {
  readonly title: string
  /** Who it is about: a hero's portrait or a monster. */
  readonly figure?: ReactNode
  readonly wide?: boolean
  /** The game cannot go on until the players answer. */
  readonly stop?: boolean
  /** The button in the corner that closes it; none when the popup has its own way to cancel. */
  readonly button?: string
  readonly onClose: () => void
  readonly children: ReactNode
}

/** What to do now, in the middle of the screen. The map around it can be dragged and zoomed; a tap there closes the popup. */
export function Popup({ title, figure, wide, stop, button, onClose, children }: PopupProps) {
  const ref = useRef<HTMLElement>(null)
  // Keyboard and screen reader users land on the new popup.
  useEffect(() => ref.current?.focus({ preventScroll: true }), [])
  return (
    <section
      ref={ref}
      tabIndex={-1}
      role="dialog"
      aria-label={title}
      className={`${panel.panel} ${styles.popup} ${stop ? styles.stop : ''}`}
      style={{ width: wide ? WIDE_POPUP_WIDTH : POPUP_WIDTH }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') onClose()
      }}
    >
      <header className={styles.popupHead}>
        {figure}
        <h2>{title}</h2>
        {button && (
          <button type="button" onClick={onClose}>
            {button}
          </button>
        )}
      </header>
      {children}
    </section>
  )
}
