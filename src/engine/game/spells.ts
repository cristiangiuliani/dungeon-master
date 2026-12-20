import { type Coord, edgeKey, squareKey } from '../board/coords'
import { hasLineOfSight, type SightBlockers } from '../board/lineOfSight'
import { type ActionResult, fail, succeed } from './result'
import { sightBlockers } from './reveal'
import { heroClassStats, monsterStats, type SpellStats } from '../rules'
import {
  actionError,
  activeHero,
  doorsByEdge,
  type GameState,
  type HeroState,
  hurtMonster,
  livingHeroes,
  livingMonsters,
  monsterSquares,
  type SpellTarget,
} from './state'

/**
 * Line of fire from `from` to `to`, for spells and ranged attacks (First Light): like sight,
 * blocked by walls, closed doors and rubble, and also by every other figure, hero or monster.
 * Through an open door only straight (decided with the user, the door frame being narrow): both
 * ends must be in the row or column the door opens along.
 */
export function fireBlockers(state: GameState, from: Coord, to: Coord): SightBlockers {
  const sight = sightBlockers(state)
  const doors = doorsByEdge(state.setup.quest)
  const figures = new Set(
    [
      ...livingHeroes(state).map((h) => h.position),
      ...livingMonsters(state)
        .filter((m) => state.revealedMonsters.has(m.id))
        .flatMap(monsterSquares),
    ].map(squareKey),
  )
  const straightThrough = (a: Coord, b: Coord) =>
    a.x === b.x ? from.x === a.x && to.x === a.x : from.y === a.y && to.y === a.y
  return {
    edgeBlocked: (a, b) => sight.edgeBlocked(a, b) || (doors.has(edgeKey(a, b)) && !straightThrough(a, b)),
    squareOpaque: (c) => sight.squareOpaque(c) || figures.has(squareKey(c)),
  }
}

export const inLineOfFire = (state: GameState, from: Coord, to: Coord) =>
  hasLineOfSight(from, to, fireBlockers(state, from, to))

const allSpells = (state: GameState) => state.setup.rules.spells ?? []

/** The hero's spells for this quest, in rules pack order, cast or not. */
export function heroSpells(state: GameState, hero: HeroState): SpellStats[] {
  const elements = hero.spellElements ?? []
  return allSpells(state).filter((s) => elements.includes(s.element))
}

export const isSpellCast = (state: GameState, heroId: string, spellId: string) => state.castSpells.has(`${heroId}|${spellId}`)

/** Spells the active hero can still cast this quest. */
export function castableSpells(state: GameState): SpellStats[] {
  if (state.phase !== 'heroes') return []
  const hero = activeHero(state)
  return heroSpells(state, hero).filter((s) => !isSpellCast(state, hero.id, s.id))
}

/** Who casts now: the active hero, or the hero at 0 body points saving themself, in the monsters' turn too. */
const casterOf = (state: GameState): HeroState =>
  state.heroes.find((h) => h.id === state.pendingDeath?.heroId) ?? activeHero(state)

/** Whom (or what) the active hero can cast `spell` on: targets in line of fire, the caster included. */
export function spellTargets(state: GameState, spell: SpellStats): SpellTarget[] {
  const caster = casterOf(state).position
  const heroes = (): SpellTarget[] =>
    livingHeroes(state)
      .filter((h) => inLineOfFire(state, caster, h.position))
      .map((h) => ({ kind: 'hero', heroId: h.id }))
  const monsters = (): SpellTarget[] =>
    livingMonsters(state)
      .filter((m) => state.revealedMonsters.has(m.id) && monsterSquares(m).some((c) => inLineOfFire(state, caster, c)))
      // First Light quest book: spells on mind points cannot be cast on monsters without any.
      .filter((m) => !spell.affectsMind || monsterStats(state.setup.rules, m.type).mind > 0)
      .map((m) => ({ kind: 'monster', monsterId: m.id }))
  // A closed door is in line of fire when the square in front of it, on the caster's side, is.
  const doors = (): SpellTarget[] =>
    state.setup.quest.doors
      .filter(
        (d) =>
          state.revealedDoors.has(d.id) &&
          !state.openDoors.has(d.id) &&
          (inLineOfFire(state, caster, d.a) || inLineOfFire(state, caster, d.b)),
      )
      .map((d) => ({ kind: 'door', doorId: d.id }))

  switch (spell.effect.kind) {
    case 'heal':
    case 'throughWalls':
    case 'throughMonsters':
    case 'reminder':
      return heroes()
    case 'damage':
    case 'skipTurn':
    case 'sleep':
      return monsters()
    case 'genie':
      return [...monsters(), ...doors()]
  }
}

/** True when casting `spell` on `target` needs the damage rolled with the physical dice. */
export const spellNeedsDamage = (spell: SpellStats, target: SpellTarget) =>
  target.kind === 'monster' && (spell.effect.kind === 'damage' || spell.effect.kind === 'genie')

const sameTarget = (a: SpellTarget, b: SpellTarget) =>
  (a.kind === 'hero' && b.kind === 'hero' && a.heroId === b.heroId) ||
  (a.kind === 'monster' && b.kind === 'monster' && a.monsterId === b.monsterId) ||
  (a.kind === 'door' && b.kind === 'door' && a.doorId === b.doorId)

/** Casting a spell is the hero's action; each spell can be cast once per quest. */
export function castSpell(state: GameState, spellId: string, target: SpellTarget, damage: number | undefined): ActionResult {
  const error = state.pendingDeath ? dyingCastError(state, spellId, target) : actionError(state)
  if (error) return fail(error)
  const hero = casterOf(state)
  const spell = heroSpells(state, hero).find((s) => s.id === spellId)
  if (!spell) return fail('The hero does not have this spell')
  if (isSpellCast(state, hero.id, spell.id)) return fail('This spell has already been cast in this quest')
  if (!spellTargets(state, spell).some((t) => sameTarget(t, target))) return fail('The target is not in line of fire')
  const needsDamage = spellNeedsDamage(spell, target)
  if (needsDamage && (damage === undefined || !Number.isInteger(damage) || damage < 0)) {
    return fail('Damage must be zero or a positive whole number')
  }
  if (!needsDamage && damage !== undefined) return fail('This spell deals no damage')

  const cast: GameState = {
    ...state,
    castSpells: new Set(state.castSpells).add(`${hero.id}|${spell.id}`),
    heroTurn: { ...state.heroTurn, acted: true },
  }
  const event = { type: 'spellCast', heroId: hero.id, spellId: spell.id, target } as const

  if (target.kind === 'door') return succeed({ ...cast, openDoors: new Set(cast.openDoors).add(target.doorId) }, [event])
  if (target.kind === 'hero') {
    const effect = spell.effect.kind
    if (effect === 'throughWalls' || effect === 'throughMonsters') {
      const before = cast.nextMovement.get(target.heroId) ?? { walls: false, monsters: false }
      const powers = effect === 'throughWalls' ? { ...before, walls: true } : { ...before, monsters: true }
      return succeed({ ...cast, nextMovement: new Map(cast.nextMovement).set(target.heroId, powers) }, [event])
    }
    if (effect !== 'heal') return succeed(cast, [event])
    const amount = spell.effect.body
    const heroes = cast.heroes.map((h) =>
      h.id === target.heroId ? { ...h, body: Math.min(heroClassStats(state.setup.rules, h.heroClass).body, h.body + amount) } : h,
    )
    return succeed({ ...cast, heroes, pendingDeath: null }, [event])
  }
  if (needsDamage) {
    const [hurt, events] = hurtMonster(cast, target.monsterId, damage!)
    return succeed(hurt, [event, ...events])
  }
  if (spell.effect.kind === 'skipTurn') {
    return succeed({ ...cast, stunnedMonsters: new Set(cast.stunnedMonsters).add(target.monsterId) }, [event])
  }
  return succeed({ ...cast, asleepMonsters: new Set(cast.asleepMonsters).add(target.monsterId) }, [event])
}

/**
 * A hero at 0 body points may save themself with a healing spell: outside their own turn always, in
 * their own turn only if they have not acted yet (decided with the user). Their movement may still
 * be open, stopped by a trap.
 */
function dyingCastError(state: GameState, spellId: string, target: SpellTarget): string | null {
  const dying = state.pendingDeath!
  const spell = allSpells(state).find((s) => s.id === spellId)
  if (state.phase === 'heroes' && state.activeHeroId === dying.heroId && state.heroTurn.acted) {
    return 'A hero who has already acted this turn cannot cast a healing spell'
  }
  if (spell?.effect.kind !== 'heal' || target.kind !== 'hero' || target.heroId !== dying.heroId) {
    return 'The dying hero can only cast a healing spell on themself'
  }
  return null
}
