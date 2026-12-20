import { useState } from 'react'
import { type GameAction, type GameState, hearthAvailable, type TreasureDraw, treasureSearchDrawsTwo } from '../../engine/game/game'
import styles from '../Panel.module.css'

/**
 * A treasure search that draws from the physical deck: by a fireplace a wounded hero may heal
 * instead; by a cupboard not yet searched, two cards are drawn and entered in order.
 */
export function TreasureSearch({ state, run, onCancel }: { state: GameState; run: (action: GameAction) => void; onCancel: () => void }) {
  const [first, setFirst] = useState<TreasureDraw | null>(null)
  const potions = (state.setup.rules.potions ?? []).map((p) => p.name)
  const two = treasureSearchDrawsTwo(state)

  if (first) {
    return (
      <TreasureCardPicker
        key="second"
        prompt="Now draw the second card from the cupboard and tell me what it is."
        potions={potions}
        onDraw={(secondDraw) => run({ type: 'searchTreasure', draw: first, secondDraw })}
        onCancel={onCancel}
      />
    )
  }
  return (
    <div className={styles.column}>
      {hearthAvailable(state) && (
        <>
          <p className={styles.hint}>There is a fireplace here: the hero may heal 1 body point instead of drawing a card.</p>
          <button type="button" onClick={() => run({ type: 'searchTreasure', hearth: true })}>
            Heal 1 body point by the hearth
          </button>
        </>
      )}
      <TreasureCardPicker
        key="first"
        prompt={
          two
            ? 'The cupboard hides more: draw two treasure cards. Tell me the first one.'
            : 'Draw a treasure card and tell me what it is.'
        }
        potions={potions}
        onDraw={(draw) => (two ? setFirst(draw) : run({ type: 'searchTreasure', draw }))}
        onCancel={onCancel}
      />
    </div>
  )
}

function TreasureCardPicker({
  prompt,
  potions,
  onDraw,
  onCancel,
}: {
  prompt: string
  potions: readonly string[]
  onDraw: (draw: TreasureDraw) => void
  onCancel: () => void
}) {
  const [gold, setGold] = useState('')
  const [item, setItem] = useState('')
  const goldAmount = Number(gold)

  return (
    <div className={styles.column}>
      <p className={styles.hint}>{prompt}</p>
      <div className={styles.row}>
        <input
          className={styles.input}
          type="number"
          inputMode="numeric"
          min={0}
          placeholder="Gold"
          value={gold}
          onChange={(e) => setGold(e.target.value)}
        />
        <button
          type="button"
          disabled={gold === '' || !Number.isInteger(goldAmount) || goldAmount < 0}
          onClick={() => onDraw({ kind: 'gold', amount: goldAmount })}
        >
          Gold
        </button>
      </div>
      <div className={styles.row}>
        <input
          className={styles.input}
          placeholder="Other item name"
          value={item}
          onChange={(e) => setItem(e.target.value)}
        />
        <button type="button" disabled={item.trim() === ''} onClick={() => onDraw({ kind: 'item', name: item })}>
          Item
        </button>
      </div>
      {potions.length > 0 && (
        <div className={styles.row}>
          {potions.map((name) => (
            <button key={name} type="button" onClick={() => onDraw({ kind: 'item', name })}>
              {name}
            </button>
          ))}
        </div>
      )}
      <button type="button" onClick={() => onDraw({ kind: 'hazard' })}>
        Hazard
      </button>
      <button type="button" onClick={() => onDraw({ kind: 'wanderingMonster' })}>
        Wandering monster
      </button>
      <button type="button" onClick={onCancel}>
        Back
      </button>
    </div>
  )
}
