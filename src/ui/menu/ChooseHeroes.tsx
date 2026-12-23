import { useState } from 'react'
import { DEFAULT_RULES, HERO_CLASSES, heroClass, SPELL_ELEMENTS, SPELLS } from '../../data/rules'
import { elementName, heroClassName, heroName, say, spellName, useT } from '../../i18n/i18n'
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
import { QuestFlag } from './QuestFlag'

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
  const t = useT()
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
      setError(t.heroes.savePortraitFailed)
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
      setError(t.heroes.saveHeroFailed)
    }
  }

  return (
    <>
      <div className={styles.card}>
        <div className={styles.cardMain}>
          <div className={styles.cardText}>
            <h2 className={styles.cardTitle}>
              {quest.title} <QuestFlag language={quest.language} />
            </h2>
            <p className={quest.description?.trim() ? undefined : styles.twoLines}>{questDescription(quest)}</p>
          </div>
          <button type="button" onClick={onChangeQuest}>
            {t.heroes.change}
          </button>
        </div>
      </div>

      {error && <p className={styles.error}>{error}</p>}

      <div className={styles.columns}>
        <section className={styles.section}>
          <h2>{t.heroes.party}</h2>
          <p className={styles.hint}>{t.heroes.partyHint}</p>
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
          {!full && <p className={styles.emptyPlace}>{setups.length === 0 ? t.heroes.addWhoPlays : t.heroes.addOrPlay}</p>}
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
              <h2 className={styles.grow}>{t.heroes.yourHeroes}</h2>
              <button type="button" onClick={() => setManaging(true)}>
                {t.heroes.manage}
              </button>
            </div>
            {others.length === 0 && <p className={styles.hint}>{roster.length === 0 ? t.heroes.noHeroes : t.heroes.allInParty}</p>}
            <ul className={styles.list}>
              {others.map((h) => {
                const cls = heroClass(h.heroClass)
                return (
                  <li key={h.id} className={styles.item}>
                    <HeroFace className={styles.face} classId={h.heroClass} portrait={portraitsOf([h]).get(h.id)} name={h.name} />
                    <div className={styles.grow}>
                      <HeroName name={h.name} classId={h.heroClass} />
                      <div className={styles.meta}>{t.heroes.stats(cls.body, cls.mind, cls.attack, cls.defend)}</div>
                    </div>
                    <button type="button" disabled={full} aria-label={t.heroes.addNamed(heroName(t, h.name))} onClick={() => add(h.id)}>
                      {t.heroes.add}
                    </button>
                  </li>
                )
              })}
            </ul>
            {creating ? (
              <NewHeroForm onAdd={create} onCancel={() => setCreating(false)} />
            ) : (
              <button type="button" onClick={() => setCreating(true)}>
                {t.heroes.newHero}
              </button>
            )}
          </section>
        )}
      </div>

      {problem && (
        <p className={styles.hint} role="status">
          {say(t, problem)}
          {sameClass && t.heroes.sameClassHint}.
        </p>
      )}
      <button type="button" className={styles.primary} disabled={problem !== null} onClick={() => onStart(setups)}>
        {t.heroes.start}
      </button>
    </>
  )
}

/** The name, and the class when the name does not already say it. */
function HeroName({ name, classId }: { name: string; classId: string }) {
  const t = useT()
  const shown = heroName(t, name)
  const className = heroClassName(t, classId)
  return (
    <span className={styles.name}>
      {shown} {shown !== className && <span className={styles.meta}>{className}</span>}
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
  const t = useT()
  const [choosing, setChoosing] = useState<'spells' | 'portrait' | null>(null)
  const toggle = (what: 'spells' | 'portrait') => setChoosing((c) => (c === what ? null : what))
  const cls = heroClass(hero.heroClass)
  const { spellElements } = hero
  const name = heroName(t, hero.name)
  return (
    <li className={`${styles.item} ${styles.wrap}`}>
      <span className={styles.position}>{position}</span>
      <button
        type="button"
        className={styles.faceButton}
        aria-expanded={choosing === 'portrait'}
        aria-label={t.heroes.changePortrait(name)}
        onClick={() => toggle('portrait')}
      >
        <HeroFace classId={hero.heroClass} portrait={hero.portrait} name={hero.name} />
      </button>
      <div className={styles.grow}>
        <HeroName name={hero.name} classId={hero.heroClass} />
        {spellElements && (
          <div className={styles.meta}>{t.heroes.spellsOf(spellElements.map((e) => elementName(t, e)).join(', ') || t.heroes.noSpells)}</div>
        )}
      </div>
      {spellElements && (
        <button type="button" aria-expanded={choosing === 'spells'} onClick={() => toggle('spells')}>
          {t.heroes.spells}
        </button>
      )}
      <button type="button" className={styles.small} disabled={position === 1} onClick={() => onMove(-1)} aria-label={t.heroes.moveUp(name)}>
        ↑
      </button>
      <button type="button" className={styles.small} disabled={last} onClick={() => onMove(1)} aria-label={t.heroes.moveDown(name)}>
        ↓
      </button>
      <button type="button" className={styles.small} onClick={onRemove} aria-label={t.heroes.remove(name)}>
        ✕
      </button>
      {choosing === 'portrait' && (
        <div className={styles.below}>
          <PortraitPicker heroClassId={hero.heroClass} chosen={hero.portrait} taken={takenPortraits} onChoose={onPortrait} />
          {takenPortraits.length > 0 && <p className={styles.hint}>{t.heroes.portraitTaken}</p>}
        </div>
      )}
      {spellElements && choosing === 'spells' && (
        <div className={styles.below}>
          <p className={styles.hint}>{t.heroes.elementsHint(cls.spellGroups ?? 0)}</p>
          {SPELL_ELEMENTS.map((e) => (
            <label key={e} className={styles.check}>
              <input type="checkbox" checked={spellElements.includes(e)} onChange={() => onElement(e)} />
              <span>
                {elementName(t, e)}{' '}
                <span className={styles.meta}>
                  {SPELLS.filter((s) => s.element === e)
                    .map((s) => spellName(t, s.id))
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
  const t = useT()
  return (
    <div className={styles.portraits} role="group" aria-label={t.heroes.portrait}>
      {portraitIds(heroClassId).map((id, i) => (
        <button
          key={id}
          type="button"
          aria-label={t.heroes.portraitNumber(i + 1)}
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
  const t = useT()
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
      setError(t.heroes.deleteHeroFailed)
    }
  }

  /** Imported heroes join the roster; a name already there gets "(copy)", "(copy 2)"… */
  const importFiles = async (files: { name: string; text: string }[]) => {
    const lines: string[] = []
    const names = roster.map((h) => h.name)
    for (const file of files) {
      const result = parseHeroesFile(file.text, HERO_CLASSES.map((c) => c.id))
      if (!result.ok) {
        lines.push(`${file.name}: ${say(t, result.reason)}`)
        continue
      }
      try {
        for (const hero of result.heroes) {
          const name = uniqueName(hero.name, names)
          names.push(name)
          await addHero(db, { id: crypto.randomUUID(), name, heroClass: hero.heroClass, portrait: hero.portrait, createdAt: Date.now() })
        }
        lines.push(t.heroes.importedHeroes(file.name, result.heroes.length))
      } catch {
        lines.push(t.heroes.saveHeroesFailed(file.name))
      }
    }
    setImported(lines)
    onRosterChange()
  }

  return (
    <section className={styles.section}>
      <div className={styles.row}>
        <h2 className={styles.grow}>{t.heroes.manage}</h2>
        <button type="button" onClick={onDone}>
          {t.common.done}
        </button>
      </div>
      {error && <p className={styles.error}>{error}</p>}
      <ul className={styles.list}>
        {roster.map((h) => {
          return (
            <li key={h.id} className={styles.item}>
              <HeroFace className={styles.face} classId={h.heroClass} portrait={portraitsOf([h]).get(h.id)} name={h.name} />
              <div className={styles.grow}>
                <HeroName name={h.name} classId={h.heroClass} />
              </div>
              {deleting === h.id ? (
                <>
                  <button type="button" className={styles.danger} onClick={() => remove(h.id)}>
                    {t.heroes.deleteHero}
                  </button>
                  <button type="button" onClick={() => setDeleting(null)}>
                    {t.common.keep}
                  </button>
                </>
              ) : (
                <button type="button" aria-label={t.heroes.deleteNamed(heroName(t, h.name))} onClick={() => setDeleting(h.id)}>
                  {t.common.delete}
                </button>
              )}
            </li>
          )
        })}
      </ul>
      <div className={styles.row}>
        <button type="button" disabled={roster.length === 0} onClick={() => downloadFile('heroes.heroes.json', heroesToFile(roster))}>
          {t.heroes.exportHeroes}
        </button>
        <ImportButton label={t.heroes.importHeroes} report={imported} onFiles={importFiles} />
      </div>
      <label className={styles.check}>
        <input type="checkbox" checked={allowDuplicates} onChange={(e) => onAllowDuplicates(e.target.checked)} />
        <span>{t.heroes.allowDuplicates}</span>
      </label>
    </section>
  )
}

function NewHeroForm({ onAdd, onCancel }: { onAdd: (name: string, heroClass: string, portrait: string | undefined) => void; onCancel: () => void }) {
  const t = useT()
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
      <input type="text" placeholder={t.heroes.newHeroName} aria-label={t.heroes.newHeroName} autoFocus value={name} onChange={(e) => setName(e.target.value)} />
      <select value={cls} onChange={(e) => {
          setCls(e.target.value)
          setChosen(null)
        }} aria-label={t.heroes.heroClass}>
        {HERO_CLASSES.map((c) => (
          <option key={c.id} value={c.id}>
            {heroClassName(t, c.id)}
          </option>
        ))}
      </select>
      <PortraitPicker heroClassId={cls} chosen={portrait} onChoose={setChosen} />
      <button type="submit" disabled={name.trim() === ''}>
        {t.heroes.addHero}
      </button>
      <button type="button" onClick={onCancel}>
        {t.common.cancel}
      </button>
    </form>
  )
}
