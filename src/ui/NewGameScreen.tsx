import { useCallback, useEffect, useState } from 'react'
import { STANDARD_BOARD } from '../data/board'
import { GENERATED_QUESTS } from '../data/generatedQuests'
import { QUESTS } from '../data/quests'
import { DEFAULT_RULES, elementName, HERO_CLASSES, heroClass, QUEST_TYPES, SPELL_ELEMENTS, SPELLS } from '../data/rules'
import { db } from '../db'
import type { SavedHero } from '../db/database'
import { addHero, deleteHero, listHeroes } from '../db/heroes'
import { listQuests } from '../db/quests'
import type { Quest } from '../engine/quest'
import { validateQuest } from '../engine/questValidation'
import { heroesToFile, parseHeroesFile } from '../engine/heroFile'
import { uniqueName } from '../engine/names'
import { partyError, suggestedSpellElements } from '../engine/party'
import type { HeroSetup } from '../engine/game'
import { useGameStore } from '../store/gameStore'
import { downloadFile } from './files'
import { ImportButton } from './ImportButton'
import styles from './Menu.module.css'

/** Choose the quest and the party (in turn order), then start the game. */
export function NewGameScreen({ onBack }: { onBack: () => void }) {
  const startGame = useGameStore((s) => s.startGame)
  const [questId, setQuestId] = useState(QUESTS[0].id)
  const [roster, setRoster] = useState<SavedHero[]>([])
  const [party, setParty] = useState<string[]>([])
  const [allowDuplicates, setAllowDuplicates] = useState(false)
  /** Spell elements picked by hand, by hero id; the others follow the suggestion. */
  const [elementChoices, setElementChoices] = useState<Record<string, string[]>>({})
  const [error, setError] = useState<string | null>(null)
  const [imported, setImported] = useState<string[]>([])

  const [savedQuests, setSavedQuests] = useState<Quest[]>([])

  const reload = useCallback(() => {
    listHeroes(db)
      .then(setRoster)
      .catch(() => setError('Could not read the heroes'))
  }, [])
  useEffect(reload, [reload])
  // Only quests ready to play: drafts with problems stay in the editor.
  useEffect(() => {
    listQuests(db)
      .then((saved) => setSavedQuests(saved.map((s) => s.quest).filter((q) => validateQuest(STANDARD_BOARD, QUEST_TYPES, q).length === 0)))
      .catch(() => setError('Could not read the quests'))
  }, [])

  const quests = [...savedQuests, ...GENERATED_QUESTS, ...QUESTS]
  const quest = quests.find((q) => q.id === questId) ?? QUESTS[0]
  const partyHeroes = party.map((id) => roster.find((h) => h.id === id)!).filter(Boolean)
  const baseSetups = partyHeroes.map(({ id, name, heroClass }) => ({ id, name, heroClass }))
  const suggested = suggestedSpellElements(baseSetups, DEFAULT_RULES)
  const setups: HeroSetup[] = baseSetups.map((h) => {
    const elements = elementChoices[h.id] ?? suggested.get(h.id)
    return elements ? { ...h, spellElements: elements } : h
  })
  const casters = setups.filter((h) => h.spellElements)
  const problem = partyError(quest, setups, DEFAULT_RULES, { allowDuplicateClasses: allowDuplicates })
  const toggleElement = (hero: HeroSetup, element: string) => {
    const current = hero.spellElements ?? []
    const next = current.includes(element) ? current.filter((e) => e !== element) : [...current, element]
    setElementChoices((c) => ({ ...c, [hero.id]: SPELL_ELEMENTS.filter((e) => next.includes(e)) }))
  }

  const toggle = (id: string) => setParty((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))
  const move = (index: number, delta: number) =>
    setParty((p) => {
      const next = [...p]
      ;[next[index], next[index + delta]] = [next[index + delta], next[index]]
      return next
    })

  /** Imported heroes join the roster; a name already there gets "(copy)", "(copy 2)"… */
  const importFiles = async (files: { name: string; text: string }[]) => {
    const lines: string[] = []
    const names = roster.map((h) => h.name)
    for (const file of files) {
      const result = parseHeroesFile(file.text, HERO_CLASSES.map((c) => c.id))
      if (!result.ok) {
        lines.push(`${file.name}: ${result.reason}`)
        continue
      }
      try {
        for (const hero of result.heroes) {
          const name = uniqueName(hero.name, names)
          names.push(name)
          await addHero(db, { id: crypto.randomUUID(), name, heroClass: hero.heroClass, createdAt: Date.now() })
        }
        lines.push(`${file.name}: ${result.heroes.length} hero${result.heroes.length === 1 ? '' : 'es'} imported`)
      } catch {
        lines.push(`${file.name}: could not save the heroes`)
      }
    }
    setImported(lines)
    reload()
  }

  const remove = async (id: string) => {
    await deleteHero(db, id)
    setParty((p) => p.filter((x) => x !== id))
    reload()
  }

  const start = () => {
    if (problem) return
    startGame({
      board: STANDARD_BOARD,
      quest,
      rules: DEFAULT_RULES,
      heroes: setups,
    })
    // Closing the game later leads back to the saved games, not to this screen.
    onBack()
  }

  return (
    <div className={styles.page}>
      <div className={styles.content}>
        <header className={styles.row}>
          <button type="button" onClick={onBack}>
            ← Back
          </button>
          <h1 className={styles.title}>New game</h1>
        </header>

        {error && <p className={styles.error}>{error}</p>}

        <section className={styles.section}>
          <h2>Quest</h2>
          <ul className={styles.list}>
            {quests.map((q) => (
              <li key={q.id} className={`${styles.item} ${q.id === quest.id ? styles.itemSelected : ''}`}>
                <label className={`${styles.check} ${styles.grow}`}>
                  <input type="radio" name="quest" checked={q.id === quest.id} onChange={() => setQuestId(q.id)} />
                  <span className={styles.name}>{q.title}</span>
                </label>
              </li>
            ))}
          </ul>
        </section>

        <section className={styles.section}>
          <h2>Heroes</h2>
          {roster.length === 0 && <p className={styles.hint}>No heroes yet: create them below.</p>}
          <ul className={styles.list}>
            {roster.map((h) => (
              <RosterHero
                key={h.id}
                hero={h}
                chosen={party.includes(h.id)}
                onToggle={() => toggle(h.id)}
                onDelete={() => remove(h.id)}
              />
            ))}
          </ul>
          <NewHeroForm
            onAdd={async (name, heroClassId) => {
              const hero = { id: crypto.randomUUID(), name, heroClass: heroClassId, createdAt: Date.now() }
              await addHero(db, hero)
              setParty((p) => [...p, hero.id])
              reload()
            }}
          />
          <div className={styles.row}>
            <button type="button" disabled={roster.length === 0} onClick={() => downloadFile('heroes.heroes.json', heroesToFile(roster))}>
              Export heroes
            </button>
            <ImportButton label="Import heroes" report={imported} onFiles={importFiles} />
          </div>
        </section>

        <section className={styles.section}>
          <h2>Turn order</h2>
          <p className={styles.hint}>Heroes play from left to right around the table: put them in the order you are sitting.</p>
          <ol className={styles.list}>
            {partyHeroes.map((h, i) => (
              <li key={h.id} className={styles.item} style={{ borderLeftColor: heroClass(h.heroClass).color }}>
                <span className={styles.position}>{i + 1}</span>
                <span className={`${styles.grow} ${styles.name}`}>
                  {h.name} <span className={styles.meta}>{heroClass(h.heroClass).name}</span>
                </span>
                <button type="button" className={styles.small} disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up">
                  ↑
                </button>
                <button
                  type="button"
                  className={styles.small}
                  disabled={i === partyHeroes.length - 1}
                  onClick={() => move(i, 1)}
                  aria-label="Move down"
                >
                  ↓
                </button>
              </li>
            ))}
          </ol>
          <label className={styles.check}>
            <input type="checkbox" checked={allowDuplicates} onChange={(e) => setAllowDuplicates(e.target.checked)} />
            <span>Allow two heroes of the same class (house rule)</span>
          </label>
        </section>

        {casters.length > 0 && (
          <section className={styles.section}>
            <h2>Spells</h2>
            <p className={styles.hint}>Each spellcaster takes their elements; no element goes to two heroes.</p>
            <ul className={styles.list}>
              {casters.map((h) => (
                <li key={h.id} className={styles.item} style={{ borderLeftColor: heroClass(h.heroClass).color }}>
                  <span className={`${styles.grow} ${styles.name}`}>
                    {h.name}{' '}
                    <span className={styles.meta}>
                      {heroClass(h.heroClass).spellGroups} element{heroClass(h.heroClass).spellGroups === 1 ? '' : 's'}
                    </span>
                  </span>
                  {SPELL_ELEMENTS.map((e) => (
                    <label
                      key={e}
                      className={styles.check}
                      title={SPELLS.filter((s) => s.element === e)
                        .map((s) => s.name)
                        .join(', ')}
                    >
                      <input type="checkbox" checked={h.spellElements!.includes(e)} onChange={() => toggleElement(h, e)} />
                      <span>{elementName(e)}</span>
                    </label>
                  ))}
                </li>
              ))}
            </ul>
          </section>
        )}

        {problem && <p className={styles.hint}>{problem}</p>}
        <button type="button" className={styles.primary} disabled={problem !== null} onClick={start}>
          Start the quest
        </button>
      </div>
    </div>
  )
}

function RosterHero({
  hero,
  chosen,
  onToggle,
  onDelete,
}: {
  hero: SavedHero
  chosen: boolean
  onToggle: () => void
  onDelete: () => void
}) {
  const [confirming, setConfirming] = useState(false)
  const cls = heroClass(hero.heroClass)
  return (
    <li className={`${styles.item} ${chosen ? styles.itemSelected : ''}`} style={{ borderLeftColor: cls.color }}>
      <label className={`${styles.check} ${styles.grow}`}>
        <input type="checkbox" checked={chosen} onChange={onToggle} />
        <span className={styles.name}>{hero.name}</span>
        <span className={styles.meta}>{cls.name}</span>
      </label>
      {confirming ? (
        <>
          <button type="button" className={styles.danger} onClick={onDelete}>
            Delete hero
          </button>
          <button type="button" onClick={() => setConfirming(false)}>
            Keep
          </button>
        </>
      ) : (
        <button type="button" onClick={() => setConfirming(true)}>
          Delete
        </button>
      )}
    </li>
  )
}

function NewHeroForm({ onAdd }: { onAdd: (name: string, heroClass: string) => Promise<void> }) {
  const [name, setName] = useState('')
  const [cls, setCls] = useState(HERO_CLASSES[0].id)
  const add = async () => {
    await onAdd(name, cls)
    setName('')
  }
  return (
    <div className={styles.row}>
      <input type="text" placeholder="New hero's name" value={name} onChange={(e) => setName(e.target.value)} />
      <select value={cls} onChange={(e) => setCls(e.target.value)} aria-label="Class">
        {HERO_CLASSES.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>
      <button type="button" disabled={name.trim() === ''} onClick={add}>
        Add hero
      </button>
    </div>
  )
}
