import { type ReactNode, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { monsterType } from '../../data/rules'
import type { Texts } from '../../i18n/en'
import { heroName as shownName, itemName, monsterName, say, spellDescription, spellName, useT } from '../../i18n/i18n'
import { type Coord, sameSquare, squareLabel } from '../../engine/board/coords'
import {
  activeHero,
  castableSpells,
  type DroppedItems,
  endMovementError,
  type GameAction,
  type GameState,
  heroPhaseError,
  leaveError,
  monsterSquares,
  openableDoors,
  pitDice,
  spellNeedsDamage,
  type SpellTarget,
  validSteps,
} from '../../engine/game/game'
import { monsterStats } from '../../engine/rules'
import { type ActiveGame, canUndo, useGameStore } from '../../store/gameStore'
import { BoardPieces } from './BoardPieces'
import styles from './Game.module.css'
import { GameMap } from './GameMap'
import { GameMenu } from './GameMenu'
import { type AutoPopup, autoPopups, firstStep, isTurnDone, type TurnStep } from './gamePopups'
import { HeroSheet } from './HeroSheet'
import { KnownTrap } from './KnownTrap'
import { dropText, heroName, powersText, questEndTitle, spellTargetName, trapName } from './labels'
import { type BoardPoint, type Picking, pickTargets, squareOf, type Target, tapOnMap, targetsAt, targetSquares, trapOptions, withMovementEnd } from './mapTaps'
import { BOTTOM_BAND } from './mapView'
import { MonsterPopup } from './MonsterPopup'
import { MonsterTurn } from './MonsterTurn'
import { News } from './News'
import { eventLines, newsLines } from './newsLines'
import { Numbers } from './Numbers'
import panel from '../Panel.module.css'
import { Popup, POPUP_WIDTH, WIDE_POPUP_WIDTH } from './Popup'
import { portraitsOf } from '../art/portraits'
import { DyingHero } from './Potions'
import { QuestEnd, QuestInfo } from './QuestInfo'
import { HeroFace, MonsterFace } from '../art/tokens'
import { TopBar } from './TopBar'
import { TrapEffect } from './TrapEffect'
import { TurnPopup } from './TurnPopup'

/** A popup the players opened by tapping something; it covers the one due now. */
type Opened =
  | { readonly kind: 'menu' }
  | { readonly kind: 'quest' }
  | { readonly kind: 'hero'; readonly heroId: string }
  | { readonly kind: 'door'; readonly doorId: string }
  | { readonly kind: 'monster'; readonly monsterId: string }
  | { readonly kind: 'trap'; readonly trapId: string }
  | { readonly kind: 'drop'; readonly drop: DroppedItems }
  | { readonly kind: 'spellDamage'; readonly spellId: string; readonly target: SpellTarget }
  | { readonly kind: 'removeMonster'; readonly monsterId: string }
  /** Heroes in the same pit: which one? */
  | { readonly kind: 'which'; readonly picking: Picking; readonly targets: readonly Target[] }

interface PopupContent {
  readonly title: string
  readonly body: ReactNode
  readonly figure?: ReactNode
  readonly wide?: boolean
  readonly stop?: boolean
  readonly closable?: boolean
}

const NO_IDS: ReadonlySet<string> = new Set()
/** Longest time between the two taps of a double tap. */
const DOUBLE_TAP_MS = 300
/** Pixels between the lines at the bottom and the squares kept in sight above them. */
const HINT_GAP = 12

export function GameScreen({ game }: { game: ActiveGame }) {
  const t = useT()
  const store = useGameStore()
  const { state, lastEvents, lastError, news } = game
  const [opened, setOpened] = useState<Opened | null>(null)
  const [picking, setPicking] = useState<Picking | null>(null)
  const [minimised, setMinimised] = useState<readonly string[]>([])
  /** The step of the turn popup chosen by hand, for that popup only. */
  const [turnStep, setTurnStep] = useState<{ key: string; step: TurnStep } | null>(null)

  /** Set after a tap on the active hero, while a second one would make it a double tap. */
  const heroTap = useRef<number | undefined>(undefined)
  const clearHeroTap = useCallback(() => {
    clearTimeout(heroTap.current)
    heroTap.current = undefined
  }, [])
  useEffect(() => clearHeroTap, [clearHeroTap])

  const reset = useCallback(() => {
    clearHeroTap()
    setOpened(null)
    setPicking(null)
  }, [clearHeroTap])
  const { dispatch: apply } = store
  const dispatch = useCallback(
    (...actions: GameAction[]) => {
      const current = useGameStore.getState().game?.state
      if (current && apply(...withMovementEnd(current, actions))) reset()
    },
    [apply, reset],
  )
  const pick = (next: Picking) => {
    clearHeroTap()
    setOpened(null)
    setPicking(next)
  }
  const open = (next: Opened) => {
    clearHeroTap()
    setPicking(null)
    setOpened(next)
  }

  const lines = useMemo(() => newsLines(t, state, news).filter((l) => !l.minor), [t, state, news])
  const due = autoPopups(state, lines.length > 0 ? `${news.at(-1)!.at}-${lines.length}` : null)
  const auto = due.find((p) => !minimised.includes(p.key))

  const steps = useMemo(() => validSteps(state), [state])
  const targets = useMemo(() => (picking ? pickTargets(state, picking) : null), [state, picking])

  const portraits = useMemo(() => portraitsOf(state.setup.heroes), [state.setup.heroes])
  const heroFigure = (id: string) => {
    const { heroClass, name } = state.heroes.find((h) => h.id === id)!
    return <HeroFace classId={heroClass} portrait={portraits.get(id)} name={name} />
  }
  const monsterFigure = (type: string) => <MonsterFace type={type} label={monsterType(type).abbreviation} large={monsterType(type).size === 2} />

  // --- What each popup says -------------------------------------------------

  const autoContent = (popup: AutoPopup): PopupContent => {
    switch (popup.kind) {
      case 'dying':
        return { title: t.game.dying(heroName(t, state, state.pendingDeath!.heroId)), figure: heroFigure(state.pendingDeath!.heroId), stop: true, body: <DyingHero state={state} dispatch={dispatch} /> }
      case 'trap': {
        const trap = state.setup.quest.traps.find((t) => t.id === state.pendingTrap!.trapId)!
        return { title: `${trapName(t, state, trap)}!`, stop: true, body: <TrapEffect state={state} dispatch={dispatch} onPick={pick} /> }
      }
      case 'news': {
        const onlyTexts = lines.every((l) => l.title)
        return { title: news[0].at === 0 ? state.setup.quest.title : onlyTexts ? t.game.readAloud : t.game.onTheBoard, body: <News lines={lines} onDone={store.dismissNews} /> }
      }
      case 'monster': {
        const monster = state.monsters.find((m) => m.id === state.monsterPlan!.monsterId)!
        return { title: t.game.monsterAt(monsterName(t, monster.type), squareLabel(state.monsterPlan!.from)), figure: monsterFigure(monster.type), body: <MonsterTurn state={state} dispatch={dispatch} /> }
      }
      case 'turn': {
        const step = turnStep?.key === popup.key ? turnStep.step : firstStep(state)
        const name = shownName(t, activeHero(state).name)
        const titles: Record<TurnStep, string> = {
          roll: t.game.heroTurn(name),
          act: t.game.heroAction(name),
          spells: t.game.castSpell,
          treasure: t.game.searchTreasure,
        }
        return {
          title: titles[step],
          figure: heroFigure(state.activeHeroId),
          wide: step === 'spells',
          body: (
            <TurnPopup
              state={state}
              dispatch={dispatch}
              step={step}
              onStep={(next) => setTurnStep({ key: popup.key, step: next })}
              onPick={pick}
              onMonster={(monsterId) => open({ kind: 'monster', monsterId })}
              onTrap={(trapId) => open({ kind: 'trap', trapId })}
            />
          ),
        }
      }
      case 'end':
        return {
          title: questEndTitle(t, state),
          body: (
            <QuestEnd
              state={state}
              onHome={store.closeGame}
              onPlayAgain={() => {
                const { board, quest, heroes, rules } = state.setup
                store.startGame({ board, quest, heroes, rules })
              }}
            />
          ),
        }
    }
  }

  const openedContent = (popup: Opened): PopupContent | null => {
    const close = () => setOpened(null)
    const back = (
      <button type="button" onClick={close}>
        {t.common.cancel}
      </button>
    )
    switch (popup.kind) {
      case 'menu':
        return {
          title: t.game.menu,
          closable: true,
          body: <GameMenu state={state} onPick={pick} onRestart={store.restart} onExit={store.closeGame} />,
        }
      case 'quest':
        return { title: state.setup.quest.title, closable: true, body: <QuestInfo state={state} dispatch={dispatch} /> }
      case 'hero': {
        const hero = state.heroes.find((h) => h.id === popup.heroId)!
        return { title: shownName(t, hero.name), figure: heroFigure(hero.id), closable: true, body: <HeroSheet state={state} hero={hero} dispatch={dispatch} onPick={pick} /> }
      }
      case 'door':
        return {
          title: t.game.closedDoor,
          body: (
            <>
              <p>{t.game.doorHint}</p>
              <div className={panel.row}>
                <button type="button" className={panel.primary} onClick={() => dispatch({ type: 'openDoor', doorId: popup.doorId })}>
                  {t.common.open}
                </button>
                {back}
              </div>
            </>
          ),
        }
      case 'monster': {
        const monster = state.monsters.find((m) => m.id === popup.monsterId)!
        return { title: monsterName(t, monster.type), figure: monsterFigure(monster.type), body: <MonsterPopup state={state} monster={monster} dispatch={dispatch} onCancel={close} /> }
      }
      case 'trap': {
        const option = trapOptions(state).find((t) => t.trap.id === popup.trapId)
        if (!option) return null
        return { title: trapName(t, state, option.trap), body: <KnownTrap state={state} option={option} dispatch={dispatch} onBack={close} /> }
      }
      case 'drop':
        return {
          title: t.game.onTheFloor,
          body: (
            <>
              <p>{dropText(t, popup.drop)}</p>
              <div className={panel.row}>
                <button type="button" className={panel.primary} onClick={() => dispatch({ type: 'pickUp', fromHeroId: popup.drop.heroId })}>
                  {t.game.pickUp}
                </button>
                {back}
              </div>
            </>
          ),
        }
      case 'spellDamage': {
        const { spellId, target } = popup
        const monster = target.kind === 'monster' ? state.monsters.find((m) => m.id === target.monsterId) : undefined
        return {
          title: spellName(t, spellId),
          body: (
            <>
              <p>{t.game.spellOn(spellTargetName(t, state, target), spellDescription(t, spellId))}</p>
              {monster && (
                <p className={panel.hint}>{t.game.spellDefends(pitDice(state, monster.position, monsterStats(state.setup.rules, monster.type).defend))}</p>
              )}
              <h3>{t.game.damageDealt}</h3>
              <Numbers from={0} to={6} onPick={(damage) => dispatch({ type: 'castSpell', spellId, target, damage })} />
              {back}
            </>
          ),
        }
      }
      case 'removeMonster': {
        const monster = state.monsters.find((m) => m.id === popup.monsterId)!
        return {
          title: t.game.removeMonster(monsterName(t, monster.type)),
          body: (
            <>
              <p>{t.game.countsAsKilled}</p>
              <div className={panel.row}>
                <button type="button" className={panel.danger} onClick={() => dispatch({ type: 'removeMonster', monsterId: monster.id })}>
                  {t.game.yesRemove}
                </button>
                {back}
              </div>
            </>
          ),
        }
      }
      case 'which':
        return {
          title: t.game.whichHero,
          body: (
            <>
              {popup.targets.map((target) =>
                target.kind === 'hero' ? (
                  <button key={target.heroId} type="button" onClick={() => choose(popup.picking, target)}>
                    {heroName(t, state, target.heroId)}
                  </button>
                ) : null,
              )}
              {back}
            </>
          ),
        }
    }
  }

  // --- Taps on the map ------------------------------------------------------

  const choose = (from: Picking, target: Target) => {
    switch (from.kind) {
      case 'attack':
        if (target.kind === 'monster') open(target)
        return
      case 'removeMonster':
        if (target.kind === 'monster') open({ kind: 'removeMonster', monsterId: target.monsterId })
        return
      case 'give':
        if (target.kind === 'hero') dispatch({ type: 'giveItem', toHeroId: target.heroId, item: from.item })
        return
      case 'blockExit':
        if (target.kind === 'square') dispatch({ type: 'resolveTrap', damage: from.damage, moveTo: target.at })
        return
      case 'spell': {
        const spell = castableSpells(state).find((s) => s.id === from.spellId)
        if (!spell || target.kind === 'square') return
        if (spellNeedsDamage(spell, target)) open({ kind: 'spellDamage', spellId: spell.id, target })
        else dispatch({ type: 'castSpell', spellId: spell.id, target })
      }
    }
  }

  /** Waits for a second tap on the active hero; without one, does what the first tap meant. */
  const awaitSecondTap = (single: () => void) => {
    heroTap.current = window.setTimeout(() => {
      heroTap.current = undefined
      single()
    }, DOUBLE_TAP_MS)
  }

  /** Back to the popup of the hero's turn; the hero sheet when there is none, as while walking. */
  const openHeroTurn = () => {
    const turn = due.find((p) => p.kind === 'turn')
    if (!turn) return open({ kind: 'hero', heroId: activeHero(state).id })
    reset()
    setMinimised((m) => m.filter((k) => k !== turn.key))
  }

  const onTap = (point: BoardPoint) => {
    const onActiveHero = isOnActiveHero(state, point)
    const second = heroTap.current !== undefined
    clearHeroTap()
    if (second && onActiveHero) return openHeroTurn()

    // Outside a popup a tap only closes it: a step or a door behind it must not be taken by mistake.
    if (content) {
      closePopup()
      if (onActiveHero) awaitSecondTap(() => {})
      return
    }
    if (picking && targets) {
      const hit = targetsAt(state, targets, point)
      if (hit.length === 1) choose(picking, hit[0])
      else if (hit.length > 1) open({ kind: 'which', picking, targets: hit })
      return
    }
    const tap = tapOnMap(state, point)
    if (!tap) return
    if (tap.kind === 'step') walk(tap.to)
    else if (onActiveHero && tap.kind !== 'door') awaitSecondTap(() => open(tap))
    else open(tap)
  }

  /** One step of the movement. It reads the latest state: a fast drag makes several steps in a row. */
  const walk = (to: Coord) => {
    const current = useGameStore.getState().game?.state
    if (!current?.movement) return
    // While dragging, squares that are not a legal next step are skipped.
    if (!validSteps(current).some((c) => sameSquare(c, to))) return
    dispatch({ type: 'step', to })
  }

  // --- What the map shows ---------------------------------------------------

  const openContent = opened ? openedContent(opened) : null
  const content = openContent ?? (picking || !auto ? null : autoContent(auto))
  const contentKey = openContent ? JSON.stringify(opened) : auto?.key
  const closePopup = () => {
    clearHeroTap()
    if (openContent) setOpened(null)
    else if (auto) setMinimised((m) => [...m, auto.key])
  }

  const highlightIds = useMemo(() => {
    const ids = new Set<string>()
    for (const event of news.flatMap((n) => n.events)) {
      if (event.type === 'revealed') [...event.doorIds, ...event.monsterIds, ...event.furnitureIds].forEach((id) => ids.add(id))
      else if (event.type === 'searchResult') event.doorIds.forEach((id) => ids.add(id))
      else if (event.type === 'wanderingMonster') ids.add(event.monsterId)
    }
    // A trap found by searching is only pointed at: it flashes until the next action.
    for (const event of lastEvents) {
      if (event.type === 'searchResult') event.trapIds.forEach((id) => ids.add(id))
      else if (event.type === 'trapSprung') ids.add(event.trapId)
    }
    return ids
  }, [lastEvents, news])

  const trapIds = useMemo(() => new Set(trapOptions(state).map((t) => t.trap.id)), [state])
  // A popup with nothing left to say (a trap no longer within reach) gives way to the one due now.
  const shown = openContent ? opened : null
  const selected = useMemo(() => (shown ? openedSquares(state, shown) : []), [state, shown])
  const tapTargets = useMemo(() => targets ?? defaultTargets(state), [state, targets])
  const tapSquares = useMemo(() => tapTargets.flatMap((t) => (t.kind === 'door' ? [] : targetSquares(state, t))), [state, tapTargets])
  const tapDoorIds = useMemo(() => {
    const ids = tapTargets.flatMap((t) => (t.kind === 'door' ? [t.doorId] : []))
    return ids.length > 0 ? new Set(ids) : NO_IDS
  }, [tapTargets])

  const focus = [
    ...selected,
    ...(targets ? targets.flatMap((t) => targetSquares(state, t)) : !shown && auto ? autoSquares(state, auto, highlightIds) : []),
    ...heroSquares(state),
  ]

  // --- Lines at the bottom --------------------------------------------------

  // The map keeps the hero above the lines, however many there are.
  const hintsRef = useRef<HTMLDivElement>(null)
  const [bottomBand, setBottomBand] = useState(BOTTOM_BAND)
  useLayoutEffect(() => {
    const hints = hintsRef.current!
    const stage = hints.parentElement!
    const measure = () =>
      setBottomBand(Math.max(BOTTOM_BAND, Math.ceil(stage.getBoundingClientRect().bottom - hints.getBoundingClientRect().top) + HINT_GAP))
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(hints)
    observer.observe(stage)
    return () => observer.disconnect()
  }, [])

  const minor = eventLines(t, state, lastEvents).filter((l) => l.minor)
  const { movement } = state
  const canPlay = heroPhaseError(state) === null
  return (
    <div className={styles.screen}>
      <TopBar
        state={state}
        canUndo={canUndo(game)}
        onUndo={() => {
          store.undoLast()
          setMinimised([])
          reset()
        }}
        onQuest={() => open({ kind: 'quest' })}
        onMenu={() => open({ kind: 'menu' })}
        onHero={(heroId) => open({ kind: 'hero', heroId })}
        dispatch={dispatch}
      />
      <main className={styles.stage}>
        <GameMap
          board={state.setup.board}
          focus={focus}
          popupWidth={content ? (content.wide ? WIDE_POPUP_WIDTH : POPUP_WIDTH) : null}
          bottomBand={bottomBand}
          walker={movement && canPlay && !picking ? movement.path[movement.path.length - 1] : null}
          onTap={onTap}
          onWalk={walk}
        >
          <BoardPieces
            state={state}
            validSteps={steps}
            highlightIds={highlightIds}
            trapIds={trapIds}
            tapSquares={tapSquares}
            tapDoorIds={tapDoorIds}
            selected={selected}
          />
        </GameMap>

        {content && (
          <Popup
            key={contentKey}
            title={content.title}
            figure={content.figure}
            wide={content.wide}
            stop={content.stop}
            button={openContent ? (content.closable ? t.common.close : undefined) : t.game.showMap}
            onClose={closePopup}
          >
            {content.body}
          </Popup>
        )}

        <div ref={hintsRef} className={styles.hints} aria-live="polite">
          {lastError && <p className={`${styles.hint} ${styles.error}`}>{say(t, lastError)}</p>}
          {minor.map((l) => (
            <p key={l.key} className={styles.hint}>
              {l.text}
            </p>
          ))}
          {picking && (
            <p className={styles.hint}>
              <span>{pickingText(t, state, picking, targets!.length)}</span>
              <button type="button" onClick={() => setPicking(null)}>
                {t.game.back}
              </button>
            </p>
          )}
          {!picking && !content && movement && canPlay && (
            <p className={styles.hint}>
              {moveHint(t, state)}
            </p>
          )}
          {!picking && !content && !movement && canPlay && isTurnDone(state) && (
            <p className={styles.hint}>
              <span>{t.game.movedAndActed(shownName(t, activeHero(state).name))}</span>
              {leaveError(state) === null && (
                <button type="button" onClick={() => dispatch({ type: 'leaveDungeon' })}>
                  {t.game.leaveDungeon}
                </button>
              )}
              <button type="button" className={styles.main} onClick={() => dispatch({ type: 'endTurn' })}>
                {t.game.endTurn}
              </button>
            </p>
          )}
          {!picking &&
            due
              .filter((p) => minimised.includes(p.key))
              .map((p) => (
                <p key={p.key} className={styles.hint}>
                  <span>{autoContent(p).title}</span>
                  <button type="button" className={styles.main} onClick={() => setMinimised((m) => m.filter((k) => k !== p.key))}>
                    {t.game.open}
                  </button>
                </p>
              ))}
        </div>
      </main>
    </div>
  )
}

/** What can be tapped without picking a target first: monsters to attack, doors to open, things to pick up. */
function defaultTargets(state: GameState): Target[] {
  if (heroPhaseError(state)) return []
  const { acted, twoAttacks } = state.heroTurn
  const canAttack = !acted || twoAttacks === 'second'
  return [
    ...(canAttack ? pickTargets(state, { kind: 'attack' }) : []),
    ...openableDoors(state).map((d): Target => ({ kind: 'door', doorId: d.id })),
  ]
}

/** The squares a popup opened by a tap is about. */
function openedSquares(state: GameState, opened: Opened): Coord[] {
  switch (opened.kind) {
    case 'hero':
    case 'door':
    case 'monster':
      return opened.kind === 'hero' && !onBoard(state, opened.heroId) ? [] : targetSquares(state, opened)
    case 'removeMonster':
      return targetSquares(state, { kind: 'monster', monsterId: opened.monsterId })
    case 'trap':
      return [...(trapOptions(state).find((t) => t.trap.id === opened.trapId)?.squares ?? [])]
    case 'drop':
      return [opened.drop.at]
    case 'spellDamage':
      return targetSquares(state, opened.target)
    case 'which':
      return targetSquares(state, opened.targets[0])
    case 'menu':
    case 'quest':
      return []
  }
}

const onBoard = (state: GameState, heroId: string) => {
  const hero = state.heroes.find((h) => h.id === heroId)
  return !!hero && !hero.dead && !hero.left && !hero.outside
}

function isOnActiveHero(state: GameState, point: BoardPoint): boolean {
  if (state.phase !== 'heroes') return false
  const hero = activeHero(state)
  return onBoard(state, hero.id) && sameSquare(hero.position, squareOf(point))
}

/** The squares a popup that opened by itself is about, the most important first. */
function autoSquares(state: GameState, popup: AutoPopup, highlightIds: ReadonlySet<string>): Coord[] {
  switch (popup.kind) {
    case 'dying':
      return [state.heroes.find((h) => h.id === state.pendingDeath!.heroId)!.position]
    case 'trap':
      return [state.heroes.find((h) => h.id === state.pendingTrap!.heroId)!.position]
    case 'monster': {
      const { from, to, tailTo, targetHeroId } = state.monsterPlan!
      const target = state.heroes.find((h) => h.id === targetHeroId)
      return [to, ...(tailTo ? [tailTo] : []), from, ...(target ? [target.position] : [])]
    }
    case 'news': {
      const { quest } = state.setup
      return [
        // First the traps just found: they flash only until the next action, so they must be in sight.
        ...quest.traps.flatMap((t) => (highlightIds.has(t.id) && t.at ? [t.at] : [])),
        ...quest.furniture.filter((f) => quest.traps.some((t) => highlightIds.has(t.id) && t.furnitureId === f.id)).map((f) => f.at),
        ...state.monsters.filter((m) => highlightIds.has(m.id)).flatMap(monsterSquares),
        ...quest.furniture.filter((f) => highlightIds.has(f.id)).map((f) => f.at),
        ...quest.doors.filter((d) => highlightIds.has(d.id)).map((d) => d.a),
      ]
    }
    case 'turn':
    case 'end':
      return []
  }
}

/** The active hero, in the heroes' turn. */
const heroSquares = (state: GameState): Coord[] => (state.phase === 'heroes' ? [activeHero(state).position] : [])

function pickingText(t: Texts, state: GameState, picking: Picking, count: number): string {
  switch (picking.kind) {
    case 'attack':
      return t.game.pickAttack
    case 'removeMonster':
      return t.game.pickRemove
    case 'give':
      return t.game.pickGive(itemName(t, picking.item))
    case 'blockExit':
      return t.game.pickBlockExit(heroName(t, state, state.pendingTrap!.heroId))
    case 'spell': {
      const name = spellName(t, picking.spellId)
      return count === 0 ? t.game.pickSpellNone(name) : t.game.pickSpell(name, spellDescription(t, picking.spellId))
    }
  }
}

/** The line at the bottom while the hero walks. */
function moveHint(t: Texts, state: GameState): string {
  const error = endMovementError(state)
  if (error) return say(t, error)
  const through = state.movement?.through
  return through ? powersText(t, through) : t.game.tapSquares(shownName(t, activeHero(state).name))
}
