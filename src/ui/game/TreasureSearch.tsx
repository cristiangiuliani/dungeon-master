import { itemName, useT } from '../../i18n/i18n'
import { useState } from 'react'
import { type GameAction, type GameState, hearthAvailable, type TreasureDraw, treasureSearchDrawsTwo } from '../../engine/game/game'
import styles from '../Panel.module.css'

/**
 * A treasure search that draws from the physical deck: by a fireplace a wounded hero may heal
 * instead; by a cupboard not yet searched, two cards are drawn and entered in order.
 */
export function TreasureSearch({ state, run, onCancel }: { state: GameState; run: (action: GameAction) => void; onCancel: () => void }) {
  const t = useT()
  const [first, setFirst] = useState<TreasureDraw | null>(null)
  const potions = (state.setup.rules.potions ?? []).map((p) => p.name)
  const two = treasureSearchDrawsTwo(state)

  if (first) {
    return (
      <TreasureCardPicker
        key="second"
        prompt={t.treasure.secondCard}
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
          <p className={styles.hint}>{t.treasure.fireplace}</p>
          <button type="button" onClick={() => run({ type: 'searchTreasure', hearth: true })}>
            {t.treasure.healByHearth}
          </button>
        </>
      )}
      <TreasureCardPicker
        key="first"
        prompt={
          two ? t.treasure.twoCards : t.treasure.drawCard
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
  const t = useT()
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
          placeholder={t.treasure.gold}
          value={gold}
          onChange={(e) => setGold(e.target.value)}
        />
        <button
          type="button"
          disabled={gold === '' || !Number.isInteger(goldAmount) || goldAmount < 0}
          onClick={() => onDraw({ kind: 'gold', amount: goldAmount })}
        >
          {t.treasure.gold}
        </button>
      </div>
      <div className={styles.row}>
        <input
          className={styles.input}
          placeholder={t.treasure.otherItem}
          value={item}
          onChange={(e) => setItem(e.target.value)}
        />
        <button type="button" disabled={item.trim() === ''} onClick={() => onDraw({ kind: 'item', name: item })}>
          {t.treasure.item}
        </button>
      </div>
      {potions.length > 0 && (
        <div className={styles.row}>
          {potions.map((name) => (
            <button key={name} type="button" onClick={() => onDraw({ kind: 'item', name })}>
              {itemName(t, name)}
            </button>
          ))}
        </div>
      )}
      <button type="button" onClick={() => onDraw({ kind: 'hazard' })}>
        {t.treasure.hazard}
      </button>
      <button type="button" onClick={() => onDraw({ kind: 'wanderingMonster' })}>
        {t.treasure.wanderingMonster}
      </button>
      <button type="button" onClick={onCancel}>
        {t.game.back}
      </button>
    </div>
  )
}
