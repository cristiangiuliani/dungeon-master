import { currentTexts } from '../i18n/i18n'
import { Component, type ErrorInfo, type ReactNode } from 'react'
import styles from './menu/Menu.module.css'

/**
 * Catches a screen that fails while drawing, so one bad record (an old or hand-edited file) shows a
 * message with a way back instead of a blank page. Saved data is untouched.
 */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state: { error: Error | null } = { error: null }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Screen failed while drawing', error, info.componentStack)
  }

  render() {
    if (!this.state.error) return this.props.children
    const t = currentTexts()
    return (
      <div className={styles.page}>
        <div className={styles.content}>
          <h1 className={styles.title}>{t.error.title}</h1>
          <p className={styles.error}>{this.state.error.message}</p>
          <p className={styles.hint}>{t.error.dataSafe}</p>
          <button type="button" className={styles.primary} onClick={() => window.location.reload()}>
            {t.error.reload}
          </button>
        </div>
      </div>
    )
  }
}
