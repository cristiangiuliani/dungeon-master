import { useState } from 'react'
import { DEFAULT_RULES, elementName, HERO_CLASSES, heroClass, SPELL_ELEMENTS, SPELLS } from '../../data/rules'
import { db } from '../../db'
import type { SavedHero } from '../../db/database'
import { addHero, deleteHero, setHeroPortrait } from '../../db/heroes'
import type { HeroSetup } from '../../engine/game/game'
import { heroesToFile, parseHeroesFile } from '../../engine/files/heroFile'
import { uniqueName } from '../../engine/names'
import { partyError, toggleElement, withSpellElements } from '../../engine/party'
import type { Quest } from '../../engine/quest/quest'
import { downloadFile } from './files'
import { ImportButton } from './ImportButton'
import styles from './Menu.module.css'
import type { PartyChoice } from './partyChoice'
import { portraitIds, portraitsOf } from '../art/portraits'
import { questDescription } from './questGames'
import { HeroFace } from '../art/tokens'

const MAX_HEROES = 4

/** Second step of a new game: the party, in turn order, and its spells. */
export function ChooseHeroes({
  quest,
  roster,
  party,
  onParty,
  onRosterChange,
  onChangeQuest,
  onStart,
}: {
  quest: Quest
  roster: readonly SavedHero[]
  party: PartyChoice
  onParty: (change: (party: PartyChoice) => PartyChoice) => void
  onRosterChange: () => void
  onChangeQuest: () => void
  onStart: (heroes: HeroSetup[]) => void
}) {
  const [managing, setManaging] = useState(false)
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const chosen = party.heroIds.flatMap((id) => roster.find((h) => h.id === id) ?? [])
  const others = roster.filter((h) => !party.heroIds.includes(h.id))
  // Two heroes of the same class get different portraits, and the game starts with the ones shown here.
  const portraits = portraitsOf(chosen)
  const setups = withSpellElements(
    chosen.map(({ id, name, heroClass }) => ({ id, name, heroClass, portrait: portraits.get(id) })),
    party.elements,
    DEFAULT_RULES,
  )
  const full = setups.length >= MAX_HEROES
  const problem = partyError(quest, setups, DEFAULT_RULES, party)
  const sameClass = !party.allowDuplicateClasses && new Set(setups.map((h) => h.heroClass)).size !== setups.length

  const add = (id: string) => onParty((p) => ({ ...p, heroIds: [...p.heroIds, id] }))
  const remove = (id: string) =>
    onParty((p) => ({
      ...p,
      heroIds: p.heroIds.filter((x) => x !== id),
      elements: Object.fromEntries(Object.entries(p.elements).filter(([heroId]) => heroId !== id)),
    }))
  const move = (index: number, delta: number) =>
    onParty((p) => {
      const heroIds = [...p.heroIds]
      ;[heroIds[index], heroIds[index + delta]] = [heroIds[index + delta], heroIds[index]]
      return { ...p, heroIds }
    })

  const choosePortrait = async (id: string, portrait: string) => {
    try {
      await setHeroPortrait(db, id, portrait)
      setError(null)
      onRosterChange()
    } catch {
      setError('Could not save the portrait')
    }
  }

  const create = async (name: string, heroClassId: string, portrait: string | undefined) => {
    const hero = { id: crypto.randomUUID(), name, heroClass: heroClassId, portrait, createdAt: Date.now() }
    try {
      await addHero(db, hero)
      setError(null)
      setCreating(false)
      if (!full) add(hero.id)
      onRosterChange()
    } catch {
      setError('Could not save the hero')
    }
  }

  return (
    <>
      <div className={styles.card}>
        <div className={styles.cardMain}>
          <div className={styles.cardText}>
            <h2 className={styles.cardTitle}>{quest.title}</h2>
            <p className={quest.description?.trim() ? undefined : styles.twoLines}>{questDescription(quest)}</p>
          </div>
          <button type="button" onClick={onChangeQuest}>
            Change
          </button>
        </div>
      </div>

      {error && <p className={styles.error}>{error}</p>}

      <div className={styles.columns}>
        <section className={styles.section}>
          <h2>Party</h2>
          <p className={styles.hint}>Heroes play from left to right around the table: put them in the order you are sitting.</p>
          <ol className={styles.list}>
            {setups.map((h, i) => (
              <PartyHero
                key={h.id}
                hero={h}
                position={i + 1}
                last={i === setups.length - 1}
                onMove={(delta) => move(i, delta)}
                onRemove={() => remove(h.id)}
                takenPortraits={setups.flatMap((o) => (o.id !== h.id && o.heroClass === h.heroClass && o.portrait ? [o.portrait] : []))}
                onPortrait={(portrait) => void choosePortrait(h.id, portrait)}
                onElement={(element) => onParty((p) => ({ ...p, elements: toggleElement(setups, p.elements, h.id, element) }))}
              />
            ))}
          </ol>
          {!full && <p className={styles.emptyPlace}>{setups.length === 0 ? 'Add the heroes who play' : 'Add a hero, or play with these'}</p>}
        </section>

        {managing ? (
          <ManageHeroes
            roster={roster}
            allowDuplicates={party.allowDuplicateClasses}
            onAllowDuplicates={(allow) => onParty((p) => ({ ...p, allowDuplicateClasses: allow }))}
            onDeleted={remove}
            onRosterChange={onRosterChange}
            onDone={() => setManaging(false)}
          />
        ) : (
          <section className={styles.section}>
            <div className={styles.row}>
              <h2 className={styles.grow}>Your heroes</h2>
              <button type="button" onClick={() => setManaging(true)}>
                Manage heroes
              </button>
            </div>
            {others.length === 0 && <p className={styles.hint}>{roster.length === 0 ? 'No heroes yet.' : 'Everyone is in the party.'}</p>}
            <ul className={styles.list}>
              {others.map((h) => {
                const cls = heroClass(h.heroClass)
                return (
                  <li key={h.id} className={styles.item}>
                    <HeroFace className={styles.face} classId={h.heroClass} portrait={portraitsOf([h]).get(h.id)} name={h.name} />
                    <div className={styles.grow}>
                      <HeroName name={h.name} className={cls.name} />
                      <div className={styles.meta}>
                        Body {cls.body} · Mind {cls.mind} · Attack {cls.attack} · Defend {cls.defend}
                      </div>
                    </div>
                    <button type="button" disabled={full} aria-label={`Add ${h.name}`} onClick={() => add(h.id)}>
                      Add
                    </button>
                  </li>
                )
              })}
            </ul>
            {creating ? (
              <NewHeroForm onAdd={create} onCancel={() => setCreating(false)} />
            ) : (
              <button type="button" onClick={() => setCreating(true)}>
                + New hero
              </button>
            )}
          </section>
        )}
      </div>

      {problem && (
        <p className={styles.hint} role="status">
          {problem}
          {sameClass && '. To allow two of the same class, tap "Manage heroes"'}.
        </p>
      )}
      <button type="button" className={styles.primary} disabled={problem !== null} onClick={() => onStart(setups)}>
        Start the quest
      </button>
    </>
  )
}

/** The name, and the class when the name does not already say it. */
function HeroName({ name, className }: { name: string; className: string }) {
  return (
    <span className={styles.name}>
      {name} {name !== className && <span className={styles.meta}>{className}</span>}
    </span>
  )
}

function PartyHero({
  hero,
  position,
  last,
  onMove,
  onRemove,
  takenPortraits,
  onPortrait,
  onElement,
}: {
  hero: HeroSetup
  position: number
  last: boolean
  onMove: (delta: number) => void
  onRemove: () => void
  /** Portraits of the other heroes of the same class. */
  takenPortraits: readonly string[]
  onPortrait: (portrait: string) => void
  onElement: (element: string) => void
}) {
  const [choosing, setChoosing] = useState<'spells' | 'portrait' | null>(null)
  const toggle = (what: 'spells' | 'portrait') => setChoosing((c) => (c === what ? null : what))
  const cls = heroClass(hero.heroClass)
  const { spellElements } = hero
  return (
    <li className={`${styles.item} ${styles.wrap}`}>
      <span className={styles.position}>{position}</span>
      <button
        type="button"
        className={styles.faceButton}
        aria-expanded={choosing === 'portrait'}
        aria-label={`Change the portrait of ${hero.name}`}
        onClick={() => toggle('portrait')}
      >
        <HeroFace classId={hero.heroClass} portrait={hero.portrait} name={hero.name} />
      </button>
      <div className={styles.grow}>
        <HeroName name={hero.name} className={cls.name} />
        {spellElements && <div className={styles.meta}>Spells: {spellElements.map(elementName).join(', ') || 'none'}</div>}
      </div>
      {spellElements && (
        <button type="button" aria-expanded={choosing === 'spells'} onClick={() => toggle('spells')}>
          Spells
        </button>
      )}
      <button type="button" className={styles.small} disabled={position === 1} onClick={() => onMove(-1)} aria-label={`Move ${hero.name} up`}>
        ↑
      </button>
      <button type="button" className={styles.small} disabled={last} onClick={() => onMove(1)} aria-label={`Move ${hero.name} down`}>
        ↓
      </button>
      <button type="button" className={styles.small} onClick={onRemove} aria-label={`Remove ${hero.name} from the party`}>
        ✕
      </button>
      {choosing === 'portrait' && (
        <div className={styles.below}>
          <PortraitPicker heroClassId={hero.heroClass} chosen={hero.portrait} taken={takenPortraits} onChoose={onPortrait} />
          {takenPortraits.length > 0 && <p className={styles.hint}>Two heroes of the same class cannot have the same portrait.</p>}
        </div>
      )}
      {spellElements && choosing === 'spells' && (
        <div className={styles.below}>
          <p className={styles.hint}>
            {cls.spellGroups} element{cls.spellGroups === 1 ? '' : 's'}; none goes to two heroes.
          </p>
          {SPELL_ELEMENTS.map((e) => (
            <label key={e} className={styles.check}>
              <input type="checkbox" checked={spellElements.includes(e)} onChange={() => onElement(e)} />
              <span>
                {elementName(e)}{' '}
                <span className={styles.meta}>
                  {SPELLS.filter((s) => s.element === e)
                    .map((s) => s.name)
                    .join(', ')}
                </span>
              </span>
            </label>
          ))}
        </div>
      )}
    </li>
  )
}

function PortraitPicker({
  heroClassId,
  chosen,
  taken = [],
  onChoose,
}: {
  heroClassId: string
  chosen: string | undefined
  taken?: readonly string[]
  onChoose: (portrait: string) => void
}) {
  return (
    <div className={styles.portraits} role="group" aria-label="Portrait">
      {portraitIds(heroClassId).map((id, i) => (
        <button
          key={id}
          type="button"
          aria-label={`Portrait ${i + 1}`}
          aria-pressed={id === chosen}
          disabled={taken.includes(id)}
          className={id === chosen ? styles.portraitOn : undefined}
          onClick={() => onChoose(id)}
        >
          <HeroFace classId={heroClassId} portrait={id} name="" />
        </button>
      ))}
    </div>
  )
}

/** What is rarely needed: deleting heroes, moving them between devices, the house rule on classes. */
function ManageHeroes({
  roster,
  allowDuplicates,
  onAllowDuplicates,
  onDeleted,
  onRosterChange,
  onDone,
}: {
  roster: readonly SavedHero[]
  allowDuplicates: boolean
  onAllowDuplicates: (allow: boolean) => void
  onDeleted: (id: string) => void
  onRosterChange: () => void
  onDone: () => void
}) {
  const [deleting, setDeleting] = useState<string | null>(null)
  const [imported, setImported] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)

  const remove = async (id: string) => {
    setDeleting(null)
    try {
      await deleteHero(db, id)
      setError(null)
      onDeleted(id)
      onRosterChange()
    } catch {
      setError('Could not delete the hero')
    }
  }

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
          await addHero(db, { id: crypto.randomUUID(), name, heroClass: hero.heroClass, portrait: hero.portrait, createdAt: Date.now() })
        }
        lines.push(`${file.name}: ${result.heroes.length} hero${result.heroes.length === 1 ? '' : 'es'} imported`)
      } catch {
        lines.push(`${file.name}: could not save the heroes`)
      }
    }
    setImported(lines)
    onRosterChange()
  }

  return (
    <section className={styles.section}>
      <div className={styles.row}>
        <h2 className={styles.grow}>Manage heroes</h2>
        <button type="button" onClick={onDone}>
          Done
        </button>
      </div>
      {error && <p className={styles.error}>{error}</p>}
      <ul className={styles.list}>
        {roster.map((h) => {
          const cls = heroClass(h.heroClass)
          return (
            <li key={h.id} className={styles.item}>
              <HeroFace className={styles.face} classId={h.heroClass} portrait={portraitsOf([h]).get(h.id)} name={h.name} />
              <div className={styles.grow}>
                <HeroName name={h.name} className={cls.name} />
              </div>
              {deleting === h.id ? (
                <>
                  <button type="button" className={styles.danger} onClick={() => remove(h.id)}>
                    Delete hero
                  </button>
                  <button type="button" onClick={() => setDeleting(null)}>
                    Keep
                  </button>
                </>
              ) : (
                <button type="button" aria-label={`Delete ${h.name}`} onClick={() => setDeleting(h.id)}>
                  Delete
                </button>
              )}
            </li>
          )
        })}
      </ul>
      <div className={styles.row}>
        <button type="button" disabled={roster.length === 0} onClick={() => downloadFile('heroes.heroes.json', heroesToFile(roster))}>
          Export heroes
        </button>
        <ImportButton label="Import heroes" report={imported} onFiles={importFiles} />
      </div>
      <label className={styles.check}>
        <input type="checkbox" checked={allowDuplicates} onChange={(e) => onAllowDuplicates(e.target.checked)} />
        <span>Allow two heroes of the same class (house rule)</span>
      </label>
    </section>
  )
}

function NewHeroForm({ onAdd, onCancel }: { onAdd: (name: string, heroClass: string, portrait: string | undefined) => void; onCancel: () => void }) {
  const [name, setName] = useState('')
  const [cls, setCls] = useState(HERO_CLASSES[0].id)
  const [chosen, setChosen] = useState<string | null>(null)
  const portrait = chosen ?? portraitIds(cls)[0]
  return (
    <form
      className={styles.row}
      onSubmit={(e) => {
        e.preventDefault()
        if (name.trim() !== '') onAdd(name, cls, portrait)
      }}
    >
      <input type="text" placeholder="New hero's name" aria-label="New hero's name" autoFocus value={name} onChange={(e) => setName(e.target.value)} />
      <select value={cls} onChange={(e) => {
          setCls(e.target.value)
          setChosen(null)
        }} aria-label="Class">
        {HERO_CLASSES.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>
      <PortraitPicker heroClassId={cls} chosen={portrait} onChoose={setChosen} />
      <button type="submit" disabled={name.trim() === ''}>
        Add hero
      </button>
      <button type="button" onClick={onCancel}>
        Cancel
      </button>
    </form>
  )
}
