import type { Texts } from '../../i18n/en'
import { heroName, itemName, say, useT } from '../../i18n/i18n'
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
  const t = useT()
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
            [t.monster.move, stats.move],
            [t.monster.attack, stats.attack],
            [t.monster.defend, stats.defend],
            [t.monster.body, `${monster.body}/${stats.body}`],
            [t.monster.mind, stats.mind],
          ] as const
        ).map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {state.asleepMonsters.has(monster.id) && <p className={styles.hint}>{t.monster.asleep}</p>}
      {state.stunnedMonsters.has(monster.id) && <p className={styles.hint}>{t.monster.missesTurn}</p>}

      {error === null && option ? (
        <>
          {options.length > 1 && (
            <>
              <h3>{t.monster.attackWith}</h3>
              <div className={styles.row}>
                {options.map((o, i) => (
                  <button
                    key={o.weapon ?? '-'}
                    type="button"
                    aria-pressed={o === option}
                    className={o === option ? styles.primary : undefined}
                    onClick={() => setChosen(i)}
                  >
                    {weaponLabel(t, o)}
                  </button>
                ))}
              </div>
            </>
          )}
          <p>
            {t.monster.rollDice(
              pitDice(from, activeHero(from).position, option.dice),
              options.length === 1 ? weaponLabel(t, option) : null,
              pitDice(from, monster.position, stats.defend),
            )}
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
          {option.thrown && option.weapon && <p className={styles.hint}>{t.monster.landsOnMonster(itemName(t, option.weapon))}</p>}
          {lost > 0 && <p className={styles.hint}>{t.monster.stepsLost(lost)}</p>}
        </>
      ) : (
        <p className={styles.hint}>{error === 'unreachable' ? t.game.cannotReach(heroName(t, activeHero(state).name)) : error && say(t, error)}</p>
      )}
      {through && (
        <button type="button" onClick={() => dispatch({ type: 'step', to: through })}>
          {t.monster.moveThrough}
        </button>
      )}
      {drop && (
        <button type="button" onClick={() => dispatch({ type: 'pickUp', fromHeroId: drop.heroId })}>
          {t.monster.pickUpHere(dropText(t, drop))}
        </button>
      )}
      <button type="button" onClick={onCancel}>
        {error === null ? t.monster.cancelAttack : t.common.close}
      </button>
    </>
  )
}

function weaponLabel(t: Texts, o: AttackOption): string {
  if (!o.weapon) return t.monster.noWeapon
  const weapon = itemName(t, o.weapon)
  return o.thrown ? t.monster.thrown(weapon) : o.ranged ? t.monster.shot(weapon) : weapon
}
