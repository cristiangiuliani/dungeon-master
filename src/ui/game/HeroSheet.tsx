import {
  type GameAction,
  type GameState,
  heroPotions,
  heroSpells,
  type HeroState,
  isInDungeon,
  isSpellCast,
  itemReceivers,
} from '../../engine/game/game'
import { canUseWeapon, heroClassStats, weaponNamed } from '../../engine/rules'
import { potionDescription } from './labels'
import type { Picking } from './mapTaps'
import styles from '../Panel.module.css'
import { DrinkButton } from './Potions'

/** A hero's points, gold, items and spells. Potions are drunk from here, in the monsters' turn too. */
export function HeroSheet({
  state,
  hero,
  dispatch,
  onPick,
}: {
  state: GameState
  hero: HeroState
  dispatch: (action: GameAction) => void
  onPick: (picking: Picking) => void
}) {
  const { rules } = state.setup
  const stats = heroClassStats(rules, hero.heroClass)
  const spells = heroSpells(state, hero)
  const potions = new Map(heroPotions(state, hero).map((p) => [p.item, p.potion]))
  // Handing over is done by the active hero, to a hero next to them (First Light).
  const canGive = state.phase === 'heroes' && hero.id === state.activeHeroId && isInDungeon(hero) && itemReceivers(state).length > 0

  return (
    <>
      <p>
        {hero.dead ? 'Dead · ' : hero.left ? 'Left the dungeon · ' : hero.outside ? 'Waiting outside the entrance door · ' : ''}
        Body {hero.body}/{stats.body} · Mind {hero.mind}/{stats.mind} · {hero.gold} gold
      </p>
      {hero.items.length === 0 && <p className={styles.hint}>No items.</p>}
      {hero.items.map((item, i) => {
        const weapon = weaponNamed(rules, item)
        const potion = potions.get(item)
        return (
          <div key={`${item}-${i}`} className={styles.line}>
            <span>
              {item}
              {weapon && !canUseWeapon(weapon, hero.heroClass) && ' (cannot use it)'}
              {potion && <span className={styles.itemNote}>{potionDescription(potion)}</span>}
            </span>
            <span className={styles.row}>
              {potion && <DrinkButton state={state} hero={hero} item={item} potion={potion} dispatch={dispatch} />}
              {canGive && (
                <button type="button" aria-label={`Give ${item}`} onClick={() => onPick({ kind: 'give', item })}>
                  Give
                </button>
              )}
            </span>
          </div>
        )
      })}
      {spells.length > 0 && (
        <p>
          Spells:{' '}
          {spells.map((s, i) => (
            <span key={s.id}>
              {i > 0 && ', '}
              <span className={isSpellCast(state, hero.id, s.id) ? styles.used : undefined}>{s.name}</span>
            </span>
          ))}
        </p>
      )}
    </>
  )
}
