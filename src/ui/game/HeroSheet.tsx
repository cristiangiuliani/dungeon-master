import { itemName, spellName, useT } from '../../i18n/i18n'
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
  const t = useT()
  const { rules } = state.setup
  const stats = heroClassStats(rules, hero.heroClass)
  const spells = heroSpells(state, hero)
  const potions = new Map(heroPotions(state, hero).map((p) => [p.item, p.potion]))
  // Handing over is done by the active hero, to a hero next to them (First Light).
  const canGive = state.phase === 'heroes' && hero.id === state.activeHeroId && isInDungeon(hero) && itemReceivers(state).length > 0

  return (
    <>
      <p>
        {hero.dead ? t.heroSheet.dead : hero.left ? t.heroSheet.left : hero.outside ? t.heroSheet.outside : ''}
        {t.heroSheet.points(hero.body, stats.body, hero.mind, stats.mind, hero.gold)}
      </p>
      {hero.items.length === 0 && <p className={styles.hint}>{t.heroSheet.noItems}</p>}
      {hero.items.map((item, i) => {
        const weapon = weaponNamed(rules, item)
        const potion = potions.get(item)
        return (
          <div key={`${item}-${i}`} className={styles.line}>
            <span>
              {itemName(t, item)}
              {weapon && !canUseWeapon(weapon, hero.heroClass) && t.heroSheet.cannotUse}
              {potion && <span className={styles.itemNote}>{potionDescription(t, potion)}</span>}
            </span>
            <span className={styles.row}>
              {potion && <DrinkButton state={state} hero={hero} item={item} potion={potion} dispatch={dispatch} />}
              {canGive && (
                <button type="button" aria-label={t.heroSheet.giveItem(itemName(t, item))} onClick={() => onPick({ kind: 'give', item })}>
                  {t.heroSheet.give}
                </button>
              )}
            </span>
          </div>
        )
      })}
      {spells.length > 0 && (
        <p>
          {t.heroSheet.spells}
          {spells.map((s, i) => (
            <span key={s.id}>
              {i > 0 && ', '}
              <span className={isSpellCast(state, hero.id, s.id) ? styles.used : undefined}>{spellName(t, s.id, s.name)}</span>
            </span>
          ))}
        </p>
      )}
    </>
  )
}
