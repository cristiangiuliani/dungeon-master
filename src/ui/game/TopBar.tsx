import type { Texts } from '../../i18n/en'
import { heroName, useT } from '../../i18n/i18n'
import { heroClass } from '../../data/rules'
import { endMovementError, type GameAction, type GameState, heroPhaseError, type HeroState, stepsLeft } from '../../engine/game/game'
import { heroClassStats } from '../../engine/rules'
import styles from './Game.module.css'
import { portraitsOf } from '../art/portraits'
import { HeroFace } from '../art/tokens'

function heroStatus(t: Texts, state: GameState, hero: HeroState): string {
  if (hero.dead) return t.game.dead
  if (hero.left) return t.game.left
  if (hero.outside) return t.game.outside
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
  const t = useT()
  const portraits = portraitsOf(state.setup.heroes)
  return (
    <header className={styles.bar}>
      <span className={styles.round}>{t.game.round(state.round)}</span>
      {state.heroes.map((h) => {
        const active = state.phase === 'heroes' && h.id === state.activeHeroId
        const name = heroName(t, h.name)
        return (
          <button
            key={h.id}
            type="button"
            aria-label={t.game.bodyPoints(name, heroStatus(t, state, h))}
            aria-current={active || undefined}
            className={`${styles.chip} ${active ? styles.chipActive : ''} ${h.dead || h.left ? styles.chipGone : ''}`}
            onClick={() => onHero(h.id)}
          >
            <HeroFace classId={h.heroClass} portrait={portraits.get(h.id)} name={h.name} />
            <span className={styles.chipText}>
              <strong>{name}</strong>
              <span className={styles.life}>
                <span style={{ width: `${(h.body / heroClassStats(state.setup.rules, h.heroClass).body) * 100}%`, background: heroClass(h.heroClass).color }} />
              </span>
            </span>
            <span className={styles.points}>{heroStatus(t, state, h)}</span>
          </button>
        )
      })}
      <span className={styles.spacer} />
      <button type="button" disabled={!canUndo} onClick={onUndo}>
        {t.common.undo}
      </button>
      {heroPhaseError(state) === null &&
        (state.movement ? (
          <button type="button" className={styles.main} disabled={endMovementError(state) !== null} onClick={() => dispatch({ type: 'endMovement' })}>
            {t.game.endMovement(stepsLeft(state.movement))}
          </button>
        ) : (
          <button type="button" className={styles.main} onClick={() => dispatch({ type: 'endTurn' })}>
            {t.game.endTurn}
          </button>
        ))}
      <button type="button" onClick={onQuest}>
        {t.game.quest}
      </button>
      <button type="button" onClick={onMenu}>
        {t.game.menuButton}
      </button>
    </header>
  )
}
