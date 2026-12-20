import { useState } from 'react'
import { activeHero, type AttackOption, type GameAction, type GameState, type MonsterState, monsterSquares, pitDice, reachableDrops, stepsLeft, validSteps } from '../../engine/game/game'
import { sameSquare } from '../../engine/board/coords'
import { monsterStats } from '../../engine/rules'
import { dropText } from './labels'
import { attackPreview } from './mapTaps'
import { Numbers } from './Numbers'
import styles from '../Panel.module.css'

/** A monster's stats and the active hero's attack on it. Nothing happens until the damage is entered. */
export function MonsterPopup({
  state,
  monster,
  dispatch,
  onCancel,
}: {
  state: GameState
  monster: MonsterState
  dispatch: (...actions: GameAction[]) => void
  onCancel: () => void
}) {
  const [chosen, setChosen] = useState(0)
  const stats = monsterStats(state.setup.rules, monster.type)
  const { state: from, options, error } = attackPreview(state, monster.id)
  const option: AttackOption | undefined = options[chosen] ?? options[0]
  const lost = state.movement ? stepsLeft(state.movement) : 0
  const squares = monsterSquares(monster)
  const drop = reachableDrops(state).find((d) => squares.some((c) => sameSquare(d.at, c)))
  // A hero who can walk through monsters (Veil of Mist) may step here.
  const through = validSteps(state).find((to) => squares.some((c) => sameSquare(to, c)))

  return (
    <>
      <dl className={styles.monsterStats}>
        {(
          [
            ['Move', stats.move],
            ['Attack', stats.attack],
            ['Defend', stats.defend],
            ['Body', `${monster.body}/${stats.body}`],
            ['Mind', stats.mind],
          ] as const
        ).map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {state.asleepMonsters.has(monster.id) && <p className={styles.hint}>It is asleep.</p>}
      {state.stunnedMonsters.has(monster.id) && <p className={styles.hint}>It misses its next turn.</p>}

      {error === null && option ? (
        <>
          {options.length > 1 && (
            <>
              <h3>Attack it with</h3>
              <div className={styles.row}>
                {options.map((o, i) => (
                  <button
                    key={o.weapon ?? '-'}
                    type="button"
                    aria-pressed={o === option}
                    className={o === option ? styles.primary : undefined}
                    onClick={() => setChosen(i)}
                  >
                    {weaponLabel(o)}
                  </button>
                ))}
              </div>
            </>
          )}
          <p>
            Roll <strong>{pitDice(from, activeHero(from).position, option.dice)}</strong> combat dice
            {options.length === 1 && ` (${weaponLabel(option)})`}, it defends with <strong>{pitDice(from, monster.position, stats.defend)}</strong>.
            Tap the damage dealt:
          </p>
          <Numbers
            from={0}
            to={6}
            onPick={(damage) => {
              const attack = { type: 'attack', monsterId: monster.id, damage, weapon: option.weapon } as const
              if (state.movement) dispatch({ type: 'endMovement' }, attack)
              else dispatch(attack)
            }}
          />
          {option.thrown && <p className={styles.hint}>The {option.weapon} lands on the monster&apos;s square.</p>}
          {lost > 0 && <p className={styles.hint}>Attacking ends the movement: {lost === 1 ? '1 step is' : `${lost} steps are`} lost.</p>}
        </>
      ) : (
        <p className={styles.hint}>{error}</p>
      )}
      {through && (
        <button type="button" onClick={() => dispatch({ type: 'step', to: through })}>
          Move through it
        </button>
      )}
      {drop && (
        <button type="button" onClick={() => dispatch({ type: 'pickUp', fromHeroId: drop.heroId })}>
          Pick up here: {dropText(drop)}
        </button>
      )}
      <button type="button" onClick={onCancel}>
        {error === null ? 'Cancel attack' : 'Close'}
      </button>
    </>
  )
}

function weaponLabel(o: AttackOption): string {
  if (!o.weapon) return 'No weapon'
  return `${o.weapon}${o.thrown ? ', thrown' : o.ranged ? ', shot' : ''}`
}
