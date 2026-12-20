import { type Board, hasBoardWall, isOnBoard } from '../board/board'
import { type Coord, edgeKey, type EdgeKey, sameSquare, squareKey, type SquareKey } from '../board/coords'
import { furnitureSquares, type Quest, type QuestDoor } from '../quest/quest'
import { type RulesPack, trapStats } from '../rules'

// ---------------------------------------------------------------------------
// Setup
// ---------------------------------------------------------------------------

export interface HeroSetup {
  readonly id: string
  readonly name: string
  /** Hero class id from the rules pack. */
  readonly heroClass: string
  /** Which picture the app shows for the hero; it has no effect on the rules. */
  readonly portrait?: string
  /** Spell elements chosen for this quest, for spellcasting classes. */
  readonly spellElements?: readonly string[]
}

export interface GameSetup {
  readonly board: Board
  readonly quest: Quest
  /** Heroes in turn order. They start on the stairs squares, in this order. */
  readonly heroes: readonly HeroSetup[]
  readonly rules: RulesPack
  /** Seed for the game's random choices (e.g. ties between monster targets). */
  readonly seed: number
}

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------

export interface HeroState extends HeroSetup {
  readonly position: Coord
  readonly body: number
  readonly mind: number
  readonly dead: boolean
  /** Set once the hero has left the dungeon: through the exit, or back through the entrance. */
  readonly left?: 'exit' | 'entrance'
  /** Still outside the entrance door: not on the board yet; the hero's first move brings them in. */
  readonly outside?: boolean
  readonly gold: number
  /** Potions and items found, by name. */
  readonly items: readonly string[]
}

export interface MonsterState {
  readonly id: string
  readonly type: string
  readonly position: Coord
  /** The second square of a large monster (a dragon), in line with its head. */
  readonly tail?: Coord
  readonly body: number
  readonly dead: boolean
}

export interface MovementState {
  readonly heroId: string
  /** Movement points entered from the physical dice. */
  readonly points: number
  /** Squares visited, starting square included. */
  readonly path: readonly Coord[]
  /** Steps from one stairs square to another: they cost no movement point (decided with the user). */
  readonly freeSteps?: number
  /** Set when a trap stops the hero: no more steps, the movement must be closed. */
  readonly stoppedByTrap: boolean
  /** Spell powers for this movement (Pass Through Rock, Veil of Mist). */
  readonly through?: MovementPowers
}

/** What a hero may move through, from a spell: walls, closed doors and rubble, or monsters. */
export interface MovementPowers {
  readonly walls: boolean
  readonly monsters: boolean
}

/** What the active hero has already done this turn: one movement and one action. */
export interface HeroTurn {
  readonly moved: boolean
  readonly acted: boolean
  /**
   * Heroic Brew: the attack of this turn is two attacks. 'ready' once drunk, 'second' when the first
   * attack is made and the other is still to come.
   */
  readonly twoAttacks?: 'ready' | 'second'
}

/** The app's instruction for one monster: where to move it and whom it attacks. */
export interface MonsterPlan {
  readonly monsterId: string
  readonly from: Coord
  readonly to: Coord
  /** Where a large monster's tail ends up. */
  readonly tailTo?: Coord
  readonly targetHeroId: string | null
  readonly attackDice: number
  /** The monster is under a sleep spell: a wake roll decides whether it acts. */
  readonly asleep?: boolean
}

/** The last three end the quest: no hero is left in the dungeon. */
export type Phase = 'heroes' | 'monsters' | 'defeat' | 'victory' | 'unfinished'

/** A hero at 0 body points who can still be saved: play waits until they heal or die. */
export interface PendingDeath {
  readonly heroId: string
  /** How play goes on afterwards: the wound came from a trap (next hero) or a monster (next monster). */
  readonly resume: 'nextHero' | 'nextMonster'
}

/** What a hero left on a square (a fallen hero's things, a thrown weapon) until a hero picks it up. */
export interface DroppedItems {
  readonly heroId: string
  readonly at: Coord
  readonly gold: number
  readonly items: readonly string[]
}

export interface GameState {
  readonly setup: GameSetup
  readonly round: number
  readonly phase: Phase
  readonly heroes: readonly HeroState[]
  readonly monsters: readonly MonsterState[]
  readonly activeHeroId: string
  readonly heroTurn: HeroTurn
  readonly movement: MovementState | null
  /** Monsters still to act in the current monster phase, in order. */
  readonly monsterQueue: readonly string[]
  readonly monsterPlan: MonsterPlan | null
  /** A trap just sprung on a hero: its effect (damage) must be entered before play goes on. */
  /** `from`: where the hero stood before the trap sprang, for stepping out of a falling block ahead or back. */
  readonly pendingTrap: { readonly trapId: string; readonly heroId: string; readonly from?: Coord } | null
  readonly pendingDeath: PendingDeath | null
  readonly droppedItems: readonly DroppedItems[]
  /** Pseudo-random generator state, see random.ts. */
  readonly rng: number
  readonly revealedSquares: ReadonlySet<SquareKey>
  readonly revealedDoors: ReadonlySet<string>
  readonly openDoors: ReadonlySet<string>
  readonly revealedMonsters: ReadonlySet<string>
  readonly revealedFurniture: ReadonlySet<string>
  readonly sprungTraps: ReadonlySet<string>
  /** Traps found by searching: pointed at, can be jumped or disarmed; stepping on one springs it. */
  readonly discoveredTraps: ReadonlySet<string>
  readonly disarmedTraps: ReadonlySet<string>
  /** Quest treasures already found. */
  readonly foundTreasures: ReadonlySet<string>
  /** `${heroId}|${areaKey}` of treasure searches already made. */
  readonly treasureSearches: ReadonlySet<string>
  /** Rooms whose cupboard has already given its extra treasure card (sly storage). */
  readonly cupboardsDrawn: ReadonlySet<string>
  /** `${heroId}|${areaKey}` of trap searches already made. */
  readonly trapSearches: ReadonlySet<string>
  /** `${heroId}|${areaKey}` of secret door searches already made. */
  readonly doorSearches: ReadonlySet<string>
  /** Wandering monsters placed so far (used for their ids). */
  readonly wanderingCount: number
  /** `${heroId}|${spellId}` of spells already cast in this quest. */
  readonly castSpells: ReadonlySet<string>
  /** Monsters that miss their next turn. */
  readonly stunnedMonsters: ReadonlySet<string>
  /** Monsters under a sleep spell. */
  readonly asleepMonsters: ReadonlySet<string>
  /** Spell powers waiting for each hero's next movement, by hero id. */
  readonly nextMovement: ReadonlyMap<string, MovementPowers>
  /** Lettered quest notes already shown. */
  readonly notesRead: ReadonlySet<string>
  readonly objectiveDone: boolean
}

// ---------------------------------------------------------------------------
// Actions and events
// ---------------------------------------------------------------------------

/** What the players drew from the physical treasure deck. */
export type TreasureDraw =
  | { readonly kind: 'gold'; readonly amount: number }
  | { readonly kind: 'item'; readonly name: string }
  | { readonly kind: 'hazard' }
  | { readonly kind: 'wanderingMonster' }

export type GameAction =
  | { readonly type: 'startMovement'; readonly points: number }
  | { readonly type: 'step'; readonly to: Coord }
  | { readonly type: 'endMovement' }
  | { readonly type: 'openDoor'; readonly doorId: string }
  /** `weapon` is the item attacked with; omitted when the hero has none for this attack. */
  | { readonly type: 'attack'; readonly monsterId: string; readonly damage: number; readonly weapon?: string }
  /** `draw` is the treasure card drawn; omitted when the quest places a treasure in the room. */
  /**
   * `secondDraw`: the extra card of a room with a cupboard. `hearth`: the hero heals 1 body point
   * by the fireplace instead of drawing.
   */
  | { readonly type: 'searchTreasure'; readonly draw?: TreasureDraw; readonly secondDraw?: TreasureDraw; readonly hearth?: boolean }
  | { readonly type: 'searchTraps' }
  | { readonly type: 'searchSecretDoors' }
  /** `success` is the roll result: heroes without tools fail on a skull, those who disarm without tools (the Dwarf) on a black shield. */
  | { readonly type: 'disarmTrap'; readonly trapId: string; readonly success: boolean }
  | { readonly type: 'endTurn' }
  /** Confirms the current monster plan, with the damage the target hero took. */
  | { readonly type: 'resolveMonster'; readonly damage: number }
  /** Body points the hero lost to the trap that just sprung (rolled with the physical dice). */
  | {
      readonly type: 'resolveTrap'
      readonly damage: number
      /** Where the hero steps out of a falling block (ahead or back), required for that trap. */
      readonly moveTo?: Coord
    }
  /** `damage` is entered for spells that hurt a monster. */
  | { readonly type: 'castSpell'; readonly spellId: string; readonly target: SpellTarget; readonly damage?: number }
  /** The sleeping monster's wake roll, in the monsters' turn. */
  | { readonly type: 'wakeRoll'; readonly wakes: boolean }
  /** Drinking a potion is not an action: any living hero, at any time. */
  | {
      readonly type: 'drinkPotion'
      readonly heroId: string
      readonly item: string
      /** Body points healed, rolled with the physical dice: required for healing potions only. */
      readonly body?: number
    }
  /** The active hero hands a potion to an adjacent hero. */
  | { readonly type: 'giveItem'; readonly toHeroId: string; readonly item: string }
  /** Old name of giveItem, kept so saved games still replay. */
  | { readonly type: 'givePotion'; readonly toHeroId: string; readonly item: string }
  /** The active hero picks up what a dead hero left in the same room or corridor. */
  | { readonly type: 'pickUp'; readonly fromHeroId: string }
  /** The hero at 0 body points is not saved and dies. */
  | { readonly type: 'acceptDeath' }
  /** The players take a monster off the board, to settle a case the app does not cover. It counts as killed. */
  | { readonly type: 'removeMonster'; readonly monsterId: string }
  /** Jump over the known trap or sprung pit next to the hero; `success` is false on a skull. */
  | { readonly type: 'jump'; readonly over: Coord; readonly success: boolean }
  /** The players say the objective is achieved (objectives the app cannot see by itself). */
  | { readonly type: 'confirmObjective' }
  /** The active hero leaves the dungeon from the exit or entrance stairs. */
  | { readonly type: 'leaveDungeon' }
  /** The players open a note not shown yet: those shown only by hand, or any the app missed. */
  | { readonly type: 'readNote'; readonly noteId: string }

export type SpellTarget =
  | { readonly kind: 'hero'; readonly heroId: string }
  | { readonly kind: 'monster'; readonly monsterId: string }
  | { readonly kind: 'door'; readonly doorId: string }

/** Things that happened because of an action, shown to the players. */
export type GameEvent =
  | {
      readonly type: 'revealed'
      readonly squares: readonly Coord[]
      readonly doorIds: readonly string[]
      readonly monsterIds: readonly string[]
      readonly furnitureIds: readonly string[]
    }
  | { readonly type: 'trapSprung'; readonly trapId: string; readonly heroId: string }
  | { readonly type: 'monsterKilled'; readonly monsterId: string }
  | { readonly type: 'heroDied'; readonly heroId: string }
  | { readonly type: 'heroDying'; readonly heroId: string }
  | { readonly type: 'weaponThrown'; readonly heroId: string; readonly item: string; readonly at: Coord }
  | { readonly type: 'potionDrunk'; readonly heroId: string; readonly item: string; readonly body?: number }
  | { readonly type: 'itemGiven'; readonly fromHeroId: string; readonly toHeroId: string; readonly item: string }
  | { readonly type: 'hearthHealed'; readonly heroId: string }
  | {
      readonly type: 'itemsPickedUp'
      readonly heroId: string
      readonly fromHeroId: string
      readonly gold: number
      readonly items: readonly string[]
    }
  | { readonly type: 'treasureFound'; readonly heroId: string; readonly treasureId: string }
  | { readonly type: 'treasureDrawn'; readonly heroId: string; readonly draw: TreasureDraw }
  | { readonly type: 'wanderingMonster'; readonly monsterId: string }
  | {
      readonly type: 'searchResult'
      readonly heroId: string
      readonly lookedFor: 'traps' | 'secretDoors'
      readonly trapIds: readonly string[]
      readonly doorIds: readonly string[]
    }
  | { readonly type: 'trapDisarmed'; readonly trapId: string }
  | { readonly type: 'spellCast'; readonly heroId: string; readonly spellId: string; readonly target: SpellTarget }
  | { readonly type: 'monsterWoke'; readonly monsterId: string }
  /** A lettered quest note to read aloud. */
  | { readonly type: 'noteShown'; readonly noteId: string }
  | { readonly type: 'objectiveAchieved' }
  | { readonly type: 'heroLeft'; readonly heroId: string; readonly way: 'exit' | 'entrance' }
  /** A hero came in through the entrance door, onto the square inside it. */
  | { readonly type: 'heroEntered'; readonly heroId: string; readonly at: Coord }
  /** `rewardEach` is the reward gold each surviving hero got, on victory. */
  | { readonly type: 'questEnded'; readonly outcome: 'victory' | 'unfinished' | 'defeat'; readonly rewardEach: number }

// ---------------------------------------------------------------------------
// Shared queries
// ---------------------------------------------------------------------------

export const isInDungeon = (hero: HeroState): boolean => !hero.dead && !hero.left && !hero.outside

/** Heroes alive and not gone: in the dungeon or still waiting outside the entrance door. They take turns. */
export const isInPlay = (hero: HeroState): boolean => !hero.dead && !hero.left

/** No hero is left to play: all dead or gone. */
export const nobodyInPlay = (state: GameState): boolean => !state.heroes.some(isInPlay)

/** Heroes alive and still in the dungeon: the ones on the board. */
export const livingHeroes = (state: GameState): HeroState[] => state.heroes.filter(isInDungeon)

export const isQuestOver = (state: GameState): boolean =>
  state.phase === 'defeat' || state.phase === 'victory' || state.phase === 'unfinished'

export const livingMonsters = (state: GameState): MonsterState[] => state.monsters.filter((m) => !m.dead)

export function activeHero(state: GameState): HeroState {
  const hero = state.heroes.find((h) => h.id === state.activeHeroId)
  if (!hero) throw new Error('Active hero not found')
  return hero
}

export const doorsByEdge = (quest: Quest): Map<EdgeKey, QuestDoor> =>
  new Map(quest.doors.map((d) => [edgeKey(d.a, d.b), d]))

/** True when movement and sight cannot cross the edge between two adjacent squares. */
export function isEdgeClosed(state: GameState, a: Coord, b: Coord): boolean {
  if (!hasBoardWall(state.setup.board, a, b)) return false
  const door = doorsByEdge(state.setup.quest).get(edgeKey(a, b))
  return !door || !state.openDoors.has(door.id)
}

export const isArmed = (state: GameState, trapId: string): boolean =>
  !state.sprungTraps.has(trapId) && !state.disarmedTraps.has(trapId)

/** A pit that has sprung: it stays on the board. */
export const isSprungPit = (state: GameState, trapId: string) => {
  const trap = state.setup.quest.traps.find((t) => t.id === trapId)!
  return state.sprungTraps.has(trapId) && trapStats(state.setup.rules, trap.type).whenSprung === 'stays'
}

/** Whether the square is a sprung pit: a hero standing there is inside it. */
export function inPit(state: GameState, square: Coord): boolean {
  return state.setup.quest.traps.some((t) => t.at && sameSquare(t.at, square) && isSprungPit(state, t.id))
}

/** Rubble placed by the quest, plus the squares of sprung falling blocks. */
export function rubbleSquares(state: GameState): Coord[] {
  const { quest, rules } = state.setup
  const fallen = quest.traps.flatMap((t) =>
    t.at && state.sprungTraps.has(t.id) && trapStats(rules, t.type).whenSprung === 'rubble' ? [t.at] : [],
  )
  return [...quest.blocked, ...fallen]
}

/** Squares nobody can stand on: outside the board, rubble, furniture. */
export function isStaticallyBlocked(state: GameState, c: Coord): boolean {
  const { board, quest } = state.setup
  if (!isOnBoard(board, c)) return true
  if (rubbleSquares(state).some((b) => sameSquare(b, c))) return true
  return quest.furniture.some((f) => furnitureSquares(f).some((s) => sameSquare(s, c)))
}

/** The squares a monster stands on: one, or two in a line for a large monster (its head first). */
export const monsterSquares = (m: { readonly position: Coord; readonly tail?: Coord }): Coord[] =>
  m.tail ? [m.position, m.tail] : [m.position]

export const monsterAt = (state: GameState, c: Coord): MonsterState | undefined =>
  livingMonsters(state).find((m) => monsterSquares(m).some((s) => sameSquare(s, c)))

/** Whether a figure on `from` reaches `to` next to it: across an open edge, or diagonally past an open corner. */
export function touches(state: GameState, from: Coord, to: Coord, diagonal: boolean): boolean {
  if (Math.abs(from.x - to.x) + Math.abs(from.y - to.y) === 1) return !isEdgeClosed(state, from, to)
  return diagonal && isDiagonal(from, to) && openCorner(state, from, to)
}

export const isDiagonal = (a: Coord, b: Coord) => Math.abs(a.x - b.x) === 1 && Math.abs(a.y - b.y) === 1

/**
 * A diagonal attack passes the corner the two squares share: no wall (doors included, open or
 * closed) may touch it, on either side (decided with the user). Figures there do not block it.
 */
export function openCorner(state: GameState, a: Coord, b: Coord): boolean {
  const { board } = state.setup
  const sideA = { x: b.x, y: a.y }
  const sideB = { x: a.x, y: b.y }
  return ![
    [a, sideA],
    [sideA, b],
    [a, sideB],
    [sideB, b],
  ].some(([p, q]) => hasBoardWall(board, p, q))
}



/** Applies damage to a monster; at 0 body points it dies. */
export function hurtMonster(state: GameState, monsterId: string, damage: number): [GameState, GameEvent[]] {
  const events: GameEvent[] = []
  const monsters = state.monsters.map((m) => {
    if (m.id !== monsterId) return m
    const body = Math.max(0, m.body - damage)
    if (body === 0) events.push({ type: 'monsterKilled', monsterId })
    return { ...m, body, dead: body === 0 }
  })
  return [{ ...state, monsters }, events]
}

export const heroAt = (state: GameState, c: Coord): HeroState | undefined =>
  livingHeroes(state).find((h) => sameSquare(h.position, c))

export const squareKeys = (squares: readonly Coord[]): Set<SquareKey> => new Set(squares.map(squareKey))

/** Why the heroes cannot act right now, or null. */
export function heroPhaseError(state: GameState): string | null {
  if (state.phase !== 'heroes') return "It is the monsters' turn"
  if (state.pendingTrap) return "Apply the trap's effect first"
  if (state.pendingDeath) return 'A hero at 0 body points must be saved first, or die'
  return null
}

/** Why the active hero cannot take an action now (attack, search, disarm…), or null. */
export function actionError(state: GameState): string | null {
  const error = heroPhaseError(state)
  if (error) return error
  if (state.movement) return 'Finish the movement first'
  if (state.heroTurn.acted) return 'This hero has already acted this turn'
  return null
}

/** Like actionError, for an attack: the second attack of a Heroic Brew comes after the action. */
export function attackError(state: GameState): string | null {
  return state.heroTurn.twoAttacks === 'second' ? heroPhaseError(state) : actionError(state)
}
