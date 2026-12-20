import { useState } from 'react'
import { type GameAction, type GameState, heroPotions, type HeroState, isInDungeon, isQuestOver, selfHealSpells, twoAttacksError } from '../../engine/game/game'
import type { PotionStats } from '../../engine/rules'
import { potionDescription } from './labels'
import { Numbers } from './Numbers'
import styles from '../Panel.module.css'

type Dispatch = (action: GameAction) => void

/** Whether the hero may drink this potion now: while a hero is dying, only they can, and only to heal. */
function canDrink(state: GameState, hero: HeroState, potion: PotionStats): boolean {
  if (!isInDungeon(hero) || isQuestOver(state)) return false
  if (potion.effect.kind === 'twoAttacks' && twoAttacksError(state, hero.id)) return false
  const dying = state.pendingDeath
  return !dying || (dying.heroId === hero.id && potion.effect.kind === 'heal')
}

/** A potion's buttons: drink it (entering the body points rolled, for healing potions). */
export function DrinkButton({ state, hero, item, potion, dispatch }: { state: GameState; hero: HeroState; item: string; potion: PotionStats; dispatch: Dispatch }) {
  const [rolling, setRolling] = useState(false)
  if (!canDrink(state, hero, potion)) return null
  if (potion.effect.kind !== 'heal') {
    return (
      <button type="button" onClick={() => dispatch({ type: 'drinkPotion', heroId: hero.id, item })}>
        Drink {item}
      </button>
    )
  }
  if (!rolling) {
    return (
      <button type="button" onClick={() => setRolling(true)}>
        Drink {item}
      </button>
    )
  }
  return (
    <div className={styles.subgroup}>
      <p className={styles.hint}>{potionDescription(potion)} Tap the body points healed.</p>
      <Numbers from={1} to={6} onPick={(body) => dispatch({ type: 'drinkPotion', heroId: hero.id, item, body })} />
      <button type="button" onClick={() => setRolling(false)}>
        Cancel
      </button>
    </div>
  )
}

/** A hero at 0 body points: they drink a healing potion, heal with their own spell, or die. */
export function DyingHero({ state, dispatch }: { state: GameState; dispatch: Dispatch }) {
  const dying = state.pendingDeath
  if (!dying) return null
  const hero = state.heroes.find((h) => h.id === dying.heroId)!
  const healing = heroPotions(state, hero).filter((p) => p.potion.effect.kind === 'heal')
  const spells = selfHealSpells(state, hero)
  return (
    <>
      <p>Only the {hero.name} can still be saved: with a healing potion now, or with a healing spell of their own.</p>
      <div className={styles.column}>
        {healing.map(({ item, potion }, i) => (
          <DrinkButton key={`${item}-${i}`} state={state} hero={hero} item={item} potion={potion} dispatch={dispatch} />
        ))}
        {spells.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => dispatch({ type: 'castSpell', spellId: s.id, target: { kind: 'hero', heroId: hero.id } })}
          >
            Cast {s.name}
          </button>
        ))}
        <button type="button" className={styles.danger} onClick={() => dispatch({ type: 'acceptDeath' })}>
          The {hero.name} dies
        </button>
      </div>
    </>
  )
}
