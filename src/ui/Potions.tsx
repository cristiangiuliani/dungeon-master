import { useState } from 'react'
import { squareLabel } from '../engine/coords'
import {
  activeHero,
  type GameAction,
  type GameState,
  heroPotions,
  type HeroState,
  isInDungeon,
  isQuestOver,
  itemReceivers,
  reachableDrops,
  selfHealSpells,
  twoAttacksError,
} from '../engine/game'
import type { PotionStats } from '../engine/rules'
import styles from './GamePanel.module.css'
import { dropText, heroName, potionDescription } from './labels'

type Dispatch = (action: GameAction) => void

const HEAL_VALUES = [1, 2, 3, 4, 5, 6]

/** Whether the hero may drink this potion now: while a hero is dying, only they can, and only to heal. */
function canDrink(state: GameState, hero: HeroState, potion: PotionStats): boolean {
  if (!isInDungeon(hero) || isQuestOver(state)) return false
  if (potion.effect.kind === 'twoAttacks' && twoAttacksError(state, hero.id)) return false
  const dying = state.pendingDeath
  return !dying || (dying.heroId === hero.id && potion.effect.kind === 'heal')
}

/** A potion's buttons: drink it (entering the body points rolled, for healing potions). */
function DrinkButton({ state, hero, item, potion, dispatch }: { state: GameState; hero: HeroState; item: string; potion: PotionStats; dispatch: Dispatch }) {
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
      <div className={styles.numbers}>
        {HEAL_VALUES.map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => {
              setRolling(false)
              dispatch({ type: 'drinkPotion', heroId: hero.id, item, body: n })
            }}
          >
            {n}
          </button>
        ))}
      </div>
      <button type="button" onClick={() => setRolling(false)}>
        Cancel
      </button>
    </div>
  )
}

/** The hero's potions, each with a drink button. */
export function HeroPotions({ state, hero, dispatch }: { state: GameState; hero: HeroState; dispatch: Dispatch }) {
  const potions = heroPotions(state, hero)
  if (potions.length === 0 || !isInDungeon(hero)) return null
  return (
    <div className={styles.column}>
      {potions.map(({ item, potion }, i) => (
        <DrinkButton key={`${item}-${i}`} state={state} hero={hero} item={item} potion={potion} dispatch={dispatch} />
      ))}
    </div>
  )
}

/**
 * The active hero hands any item to an adjacent hero (First Light), when neither is next to a
 * monster: pick the item, then who gets it.
 */
export function GiveItems({ state, hero, dispatch }: { state: GameState; hero: HeroState; dispatch: Dispatch }) {
  const [item, setItem] = useState<string | null>(null)
  const active = state.phase === 'heroes' && state.activeHeroId === hero.id && isInDungeon(hero)
  const receivers = active ? itemReceivers(state) : []
  const items = [...new Set(hero.items)]
  if (receivers.length === 0 || items.length === 0) return null
  if (item === null || !items.includes(item)) {
    return (
      <div className={styles.row}>
        <span className={styles.hint}>Give:</span>
        {items.map((i) => (
          <button key={i} type="button" onClick={() => setItem(i)}>
            {i}
          </button>
        ))}
      </div>
    )
  }
  return (
    <div className={styles.row}>
      {receivers.map((r) => (
        <button
          key={r.id}
          type="button"
          onClick={() => {
            setItem(null)
            dispatch({ type: 'giveItem', toHeroId: r.id, item })
          }}
        >
          Give {item} to {r.name}
        </button>
      ))}
      <button type="button" onClick={() => setItem(null)}>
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
    <section className={styles.defeat}>
      <h2>Mortally wounded</h2>
      <p className={styles.big}>{hero.name} is at 0 body points</p>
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
    </section>
  )
}

/**
 * Gold and items left by fallen heroes, and thrown weapons: those the active hero can pick up (same
 * room, or the corridor squares they see) as buttons, the others as a reminder of where they lie.
 */
export function DroppedItemsPicker({ state, dispatch }: { state: GameState; dispatch: Dispatch }) {
  if (state.droppedItems.length === 0) return null
  const reachable = reachableDrops(state)
  const hero = activeHero(state)
  return (
    <section>
      <h3>On the floor</h3>
      <div className={styles.column}>
        {state.droppedItems.map((d) =>
          reachable.includes(d) ? (
            <button key={`${d.heroId}-${squareLabel(d.at)}`} type="button" onClick={() => dispatch({ type: 'pickUp', fromHeroId: d.heroId })}>
              {hero.name} picks up on {squareLabel(d.at)}: {dropText(d)}
            </button>
          ) : (
            <p key={`${d.heroId}-${squareLabel(d.at)}`} className={styles.hint}>
              {dropText(d)} ({heroName(state, d.heroId)}&apos;s) on {squareLabel(d.at)}: a hero in the same room, or seeing it from the
              corridor, can pick it up.
            </p>
          ),
        )}
      </div>
    </section>
  )
}
