import { heroClass } from '../data/rules'
import { endMovementError, type GameAction, type GameState, heroPhaseError, type HeroState, stepsLeft } from '../engine/game'
import { heroClassStats } from '../engine/rules'
import styles from './Game.module.css'

function heroStatus(state: GameState, hero: HeroState): string {
  if (hero.dead) return 'Dead'
  if (hero.left) return 'Left'
  if (hero.outside) return 'Outside'
  return `${hero.body}/${heroClassStats(state.setup.rules, hero.heroClass).body}`
}

interface TopBarProps {
  readonly state: GameState
  readonly canUndo: boolean
  readonly onUndo: () => void
  readonly onQuest: () => void
  readonly onMenu: () => void
  readonly onHero: (heroId: string) => void
  readonly dispatch: (...actions: GameAction[]) => void
}

/** Always in sight: round, heroes with their body points, undo, the end of the movement or turn, quest, menu. */
export function TopBar({ state, canUndo, onUndo, onQuest, onMenu, onHero, dispatch }: TopBarProps) {
  return (
    <header className={styles.bar}>
      <span className={styles.round}>Round {state.round}</span>
      {state.heroes.map((h) => {
        const active = state.phase === 'heroes' && h.id === state.activeHeroId
        return (
          <button
            key={h.id}
            type="button"
            aria-label={`${h.name}, body points ${heroStatus(state, h)}`}
            aria-current={active || undefined}
            className={`${styles.chip} ${active ? styles.chipActive : ''} ${h.dead || h.left ? styles.chipGone : ''}`}
            style={{ borderLeftColor: heroClass(h.heroClass).color }}
            onClick={() => onHero(h.id)}
          >
            <strong>{h.name}</strong> {heroStatus(state, h)}
          </button>
        )
      })}
      <span className={styles.spacer} />
      <button type="button" disabled={!canUndo} onClick={onUndo}>
        ↶ Undo
      </button>
      {heroPhaseError(state) === null &&
        (state.movement ? (
          <button type="button" className={styles.main} disabled={endMovementError(state) !== null} onClick={() => dispatch({ type: 'endMovement' })}>
            End movement · {stepsLeft(state.movement)} left
          </button>
        ) : (
          <button type="button" className={styles.main} onClick={() => dispatch({ type: 'endTurn' })}>
            End turn
          </button>
        ))}
      <button type="button" onClick={onQuest}>
        Quest
      </button>
      <button type="button" onClick={onMenu}>
        ☰ Menu
      </button>
    </header>
  )
}
