import { type Board, CORRIDOR_ID, isOnBoard } from '../board/board'
import { type Coord, edgeKey, neighbors, sameSquare, squareKey } from '../board/coords'
import { damaged, FileError, int, list, optBool, optStr, readFile, record, str, withOptional } from '../files/fileRead'
import {
  nextNoteLetter,
  type ObjectiveGoal,
  type Quest,
  type QuestDoor,
  type QuestFurniture,
  type QuestMonster,
  type QuestNote,
  type QuestTrap,
  type QuestTreasure,
  furnitureSquares,
  squaresOf2x2,
} from './quest'
import { english } from '../messages'
import { languageOf } from './languages'
import { validateQuest } from './questValidation'
import { nextRandom } from '../random'

// A quest draft says what a quest holds room by room, without squares: an AI model (or, later, the
// procedural generator) writes the draft, and compileDraft chooses the squares, so the quest always
// fits the board. Models are good at stories and poor at grid coordinates.

/** Marks a file as a quest draft. */
export const QUEST_DRAFT_FORMAT = 'dungeon-master-quest-draft'
export const QUEST_DRAFT_VERSION = 1
/** How a draft names the corridor, instead of the board's corridor id. */
export const DRAFT_CORRIDOR = 'corridor'

export interface DraftMonster {
  readonly type: string
  readonly count: number
  /** The monster to defeat, when the objective is a monster. */
  readonly boss?: true
}

export interface DraftFurniture {
  readonly type: string
  /** Trap type hidden in the piece (e.g. a trapped chest). */
  readonly trap?: string
}

export interface DraftTreasure {
  readonly description: string
  readonly gold?: number
  /** The treasure to find, when the objective is a treasure. */
  readonly objective?: true
}

export interface DraftRoom {
  /** Room letter of the board. */
  readonly room: string
  readonly name?: string
  /** Read aloud when the room is revealed. */
  readonly note?: string
  readonly monsters: readonly DraftMonster[]
  readonly furniture: readonly DraftFurniture[]
  /** Floor trap types. */
  readonly traps: readonly string[]
  readonly treasure?: DraftTreasure
}

export interface DraftDoor {
  /** Two room letters, or a room letter and "corridor". */
  readonly between: readonly [string, string]
  readonly secret?: true
}

/** A monster or a trap in the corridor, next to a room. */
export interface DraftCorridorItem {
  readonly type: string
  readonly near: string
}

export interface QuestDraft {
  readonly title: string
  /** Code of the language of the texts (see LANGUAGES). */
  readonly language?: string
  readonly description?: string
  readonly intro?: string
  readonly generalNotes?: string
  /** Area of the entrance stairs: a room letter or "corridor". */
  readonly start: string
  /** Area of separate exit stairs; without it the heroes leave by the entrance. */
  readonly exit?: string
  readonly wanderingMonster: string
  readonly rewardGold?: number
  readonly objective: { readonly text: string; readonly goal: ObjectiveGoal['kind'] }
  readonly rooms: readonly DraftRoom[]
  readonly doors: readonly DraftDoor[]
  readonly corridorMonsters: readonly DraftCorridorItem[]
  readonly corridorTraps: readonly DraftCorridorItem[]
}

export type DraftFileResult = { readonly ok: true; readonly draft: QuestDraft } | { readonly ok: false; readonly reason: string }

/**
 * Reads a draft file. Chat models often wrap their answer in text or a code block, so the JSON is
 * taken from the first "{" to the last "}".
 */
export function parseQuestDraft(text: string): DraftFileResult {
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  const json = start >= 0 && end > start ? text.slice(start, end + 1) : text
  const result = readFile(json, QUEST_DRAFT_FORMAT, QUEST_DRAFT_VERSION, 'quest draft')
  // Drafts are written by AI models: what is wrong with them stays in English, for the model to fix.
  if (!result.ok) return { ok: false, reason: english(result.reason) }
  try {
    return { ok: true, draft: readDraft(result.data.draft) }
  } catch (e) {
    return { ok: false, reason: english(damaged(e, 'quest draft').reason) }
  }
}

const GOALS: readonly ObjectiveGoal['kind'][] = ['treasure', 'monster', 'other']

export function readDraft(v: unknown): QuestDraft {
  const r = record(v, 'The draft')
  const objective = record(r.objective, 'The objective')
  const goal = objective.goal
  if (!GOALS.includes(goal as ObjectiveGoal['kind'])) throw new FileError('The objective goal must be "treasure", "monster" or "other"')
  const base: QuestDraft = {
    title: str(r.title, 'The title'),
    start: str(r.start, 'The start'),
    wanderingMonster: str(r.wanderingMonster, 'The wandering monster'),
    objective: { text: str(objective.text, 'The objective text'), goal: goal as ObjectiveGoal['kind'] },
    rooms: list(r.rooms, 'A room', readRoom, true),
    doors: list(r.doors, 'A door', readDoor, true),
    corridorMonsters: list(r.corridorMonsters, 'A corridor monster', readCorridorItem, true),
    corridorTraps: list(r.corridorTraps, 'A corridor trap', readCorridorItem, true),
  }
  return withOptional(base, {
    language: optStr(r.language, 'The language'),
    description: optStr(r.description, 'The short description'),
    intro: optStr(r.intro, 'The introduction'),
    generalNotes: optStr(r.generalNotes, 'The general notes'),
    exit: optStr(r.exit, 'The exit'),
    rewardGold: r.rewardGold === undefined ? undefined : int(r.rewardGold, 'The reward', 0, 1_000_000),
  })
}

function readRoom(v: unknown, what: string): DraftRoom {
  const r = record(v, what)
  const treasure = r.treasure === undefined ? undefined : record(r.treasure, 'A treasure')
  const base: DraftRoom = {
    room: str(r.room, what),
    monsters: list(r.monsters, 'A monster', readMonster, true),
    furniture: list(r.furniture, 'A piece of furniture', readFurniture, true),
    traps: list(r.traps, 'A trap', str, true),
  }
  return withOptional(base, {
    name: optStr(r.name, 'A room name'),
    note: optStr(r.note, 'A room note'),
    treasure:
      treasure &&
      withOptional(
        { description: str(treasure.description, 'A treasure description') },
        {
          gold: treasure.gold === undefined ? undefined : int(treasure.gold, 'The treasure gold', 0, 1_000_000),
          objective: optBool(treasure.objective, 'The treasure objective'),
        },
      ),
  })
}

function readMonster(v: unknown, what: string): DraftMonster {
  const r = record(v, what)
  const base = { type: str(r.type, what), count: r.count === undefined ? 1 : int(r.count, 'A monster count', 1, 20) }
  return withOptional(base, { boss: optBool(r.boss, 'A monster boss') })
}

// A piece of furniture may be written as its type alone.
function readFurniture(v: unknown, what: string): DraftFurniture {
  if (typeof v === 'string') return { type: v }
  const r = record(v, what)
  return withOptional({ type: str(r.type, what) }, { trap: optStr(r.trap, 'A furniture trap') })
}

function readDoor(v: unknown, what: string): DraftDoor {
  const r = record(v, what)
  const between = list(r.between, what, str)
  if (between.length !== 2) throw new FileError(`${what} must be between two areas`)
  return withOptional({ between: [between[0], between[1]] as const }, { secret: optBool(r.secret, 'A secret door') })
}

function readCorridorItem(v: unknown, what: string): DraftCorridorItem {
  const r = record(v, what)
  return { type: str(r.type, what), near: str(r.near, what) }
}

/** What compileDraft needs to know about the board and the rules pack. */
export interface DraftContext {
  readonly board: Board
  readonly monsters: readonly { readonly id: string; readonly name: string; readonly size?: 2 }[]
  readonly traps: readonly { readonly id: string; readonly name: string }[]
  readonly furniture: readonly { readonly id: string; readonly name: string; readonly width: number; readonly height: number }[]
  /** Id of the quest to make. */
  readonly id: string
  /** Seed of the square choices: the same draft and seed always give the same quest. */
  readonly seed: number
}

export type DraftCompileResult = { readonly ok: true; readonly quest: Quest } | { readonly ok: false; readonly errors: readonly string[] }

/**
 * Turns a draft into a quest, choosing the squares: stairs, doors on the walls between the areas
 * named, furniture against the walls without cutting a room in two or blocking a door, monsters
 * and traps on free squares. Errors are written so that whoever wrote the draft can fix it.
 */
export function compileDraft(draft: QuestDraft, ctx: DraftContext): DraftCompileResult {
  return new DraftCompiler(draft, ctx).compile()
}

class DraftCompiler {
  private readonly board: Board
  private readonly errors: string[] = []
  /** Squares holding the stairs, furniture, monsters or traps. */
  private readonly occupied = new Set<string>()
  /** Squares next to a door: kept free so the door can be used. */
  private readonly doorSquares = new Set<string>()
  private random: number
  private readonly counters = new Map<string, number>()

  private readonly doors: QuestDoor[] = []
  private readonly monsters: QuestMonster[] = []
  private readonly traps: QuestTrap[] = []
  private readonly furniture: QuestFurniture[] = []
  private readonly treasures: QuestTreasure[] = []
  private readonly notes: QuestNote[] = []
  private readonly roomNames: Record<string, string> = {}
  private readonly bosses: string[] = []
  private readonly objectiveTreasures: string[] = []

  private readonly draft: QuestDraft
  private readonly ctx: DraftContext

  constructor(draft: QuestDraft, ctx: DraftContext) {
    this.draft = draft
    this.ctx = ctx
    this.board = ctx.board
    this.random = ctx.seed | 0
  }

  compile(): DraftCompileResult {
    const { draft } = this
    if (draft.title.trim() === '') this.errors.push('The quest needs a title')
    if (!this.ctx.monsters.some((m) => m.id === draft.wanderingMonster)) {
      this.errors.push(`The wandering monster "${draft.wanderingMonster}" is unknown: use one of ${ids(this.ctx.monsters)}`)
    }

    const startArea = this.area(draft.start, 'The start')
    const exitArea = draft.exit === undefined ? undefined : this.area(draft.exit, 'The exit')
    const rooms = this.checkRooms()
    if (startArea === undefined || (draft.exit !== undefined && exitArea === undefined) || rooms === undefined) return this.fail()

    const stairs = this.placeStairs(startArea, 'the entrance stairs')
    const exit = exitArea === undefined || exitArea === startArea ? undefined : this.placeStairs(exitArea, 'the exit stairs')
    draft.doors.forEach((door) => this.placeDoor(door))
    this.checkReachable(startArea, [...rooms.map((r) => r.room), ...(exitArea ? [exitArea] : [])])
    if (this.errors.length > 0 || !stairs) return this.fail()

    for (const room of rooms) this.fillRoom(room)
    draft.corridorMonsters.forEach((m, i) => this.placeCorridorMonster(m, i))
    draft.corridorTraps.forEach((t, i) => this.placeCorridorTrap(t, i))
    const objective = this.objectiveGoal()
    if (this.errors.length > 0 || !objective) return this.fail()

    const language = draft.language === undefined ? undefined : languageOf(draft.language)
    const quest: Quest = {
      id: this.ctx.id,
      title: draft.title.trim(),
      stairs,
      doors: this.doors,
      monsters: this.monsters,
      traps: this.traps,
      furniture: this.furniture,
      blocked: [],
      treasures: this.treasures,
      wanderingMonster: draft.wanderingMonster,
      objective: { text: draft.objective.text, goal: objective },
      notes: this.notes,
      roomNames: this.roomNames,
      // A language the app does not know only loses its flag: the quest still plays.
      ...(language && { language }),
      ...(draft.description !== undefined && { description: draft.description }),
      ...(draft.intro !== undefined && { intro: draft.intro }),
      ...(draft.generalNotes !== undefined && { generalNotes: draft.generalNotes }),
      ...(draft.rewardGold !== undefined && { rewardGold: draft.rewardGold }),
      ...(exit && { exit }),
      draft,
    }
    const problems = validateQuest(this.board, this.ctx, quest).map((m) => english(m))
    return problems.length > 0 ? { ok: false, errors: problems } : { ok: true, quest }
  }

  private fail(): DraftCompileResult {
    return { ok: false, errors: this.errors }
  }

  /** The board area id for a room letter or "corridor". */
  private area(name: string, what: string): string | undefined {
    if (name.toLowerCase() === DRAFT_CORRIDOR) return CORRIDOR_ID
    if (this.board.areas.get(name)?.kind === 'room') return name
    this.errors.push(`${what} "${name}" is not an area of the board: use a room letter (${this.roomLetters()}) or "${DRAFT_CORRIDOR}"`)
    return undefined
  }

  private roomLetters(): string {
    return [...this.board.areas.values()]
      .filter((a) => a.kind === 'room')
      .map((a) => a.id)
      .sort()
      .join(', ')
  }

  private checkRooms(): DraftRoom[] | undefined {
    const seen = new Set<string>()
    const ok = this.draft.rooms.filter((room) => {
      if (room.room.toLowerCase() === DRAFT_CORRIDOR) {
        this.errors.push('The corridor is not a room: put its monsters and traps in corridorMonsters and corridorTraps')
        return false
      }
      if (this.area(room.room, 'The room') === undefined) return false
      if (seen.has(room.room)) {
        this.errors.push(`Room ${room.room} is listed twice: put everything it holds in one entry`)
        return false
      }
      seen.add(room.room)
      return true
    })
    return ok.length === this.draft.rooms.length ? ok : undefined
  }

  private nextId(prefix: string): string {
    const n = (this.counters.get(prefix) ?? 0) + 1
    this.counters.set(prefix, n)
    return `${prefix}-${n}`
  }

  private shuffle<T>(items: readonly T[]): T[] {
    const out = [...items]
    for (let i = out.length - 1; i > 0; i--) {
      const { value, state } = nextRandom(this.random)
      this.random = state
      const j = Math.floor(value * (i + 1))
      ;[out[i], out[j]] = [out[j], out[i]]
    }
    return out
  }

  private squaresOf(area: string): readonly Coord[] {
    return this.board.areas.get(area)?.squares ?? []
  }

  private inArea = (c: Coord, area: string) => isOnBoard(this.board, c) && this.board.areaIds[c.y][c.x] === area

  private isFree = (c: Coord) => !this.occupied.has(squareKey(c)) && !this.doorSquares.has(squareKey(c))

  private placeStairs(area: string, what: string): Coord | undefined {
    const spots = this.squaresOf(area).filter((c) => squaresOf2x2(c).every((s) => this.inArea(s, area) && this.isFree(s)))
    const at = this.shuffle(spots)[0]
    if (!at) {
      this.errors.push(`${capitalize(what)} need 2×2 free squares: ${this.areaName(area)} has none`)
      return undefined
    }
    squaresOf2x2(at).forEach((s) => this.occupied.add(squareKey(s)))
    return at
  }

  private areaName = (area: string) => (area === CORRIDOR_ID ? 'the corridor' : `room ${area}`)

  private placeDoor(door: DraftDoor) {
    const [first, second] = door.between.map((name) => this.area(name, 'A door joins'))
    if (first === undefined || second === undefined) return
    const label = `The door between ${this.areaName(first)} and ${this.areaName(second)}`
    if (first === second) {
      this.errors.push(`${label} must join two different areas`)
      return
    }
    const taken = new Set(this.doors.map((d) => edgeKey(d.a, d.b)))
    const walls: [Coord, Coord][] = []
    for (const a of this.squaresOf(first)) {
      for (const b of neighbors(a)) {
        if (this.inArea(b, second) && !taken.has(edgeKey(a, b)) && !this.occupied.has(squareKey(a)) && !this.occupied.has(squareKey(b))) {
          walls.push([a, b])
        }
      }
    }
    const wall = this.shuffle(walls)[0]
    if (!wall) {
      const touching = this.touchingAreas(first).map((a) => this.areaName(a))
      this.errors.push(`${label} cannot be placed: they do not share a free wall. ${capitalize(this.areaName(first))} touches ${touching.join(', ')}`)
      return
    }
    const [a, b] = wall
    this.doors.push({ id: this.nextId('door'), a, b, ...(door.secret && { secret: true }) })
    this.doorSquares.add(squareKey(a))
    this.doorSquares.add(squareKey(b))
  }

  private touchingAreas(area: string): string[] {
    const found = new Set<string>()
    for (const c of this.squaresOf(area)) {
      for (const n of neighbors(c)) {
        if (isOnBoard(this.board, n) && this.board.areaIds[n.y][n.x] !== area) found.add(this.board.areaIds[n.y][n.x])
      }
    }
    return [...found].sort()
  }

  /** Every room of the draft, and the exit, must be reachable from the start through the doors. */
  private checkReachable(start: string, areas: readonly string[]) {
    const reached = new Set([start])
    const queue = [start]
    while (queue.length > 0) {
      const area = queue.shift()!
      for (const door of this.doors) {
        const [x, y] = [this.board.areaIds[door.a.y][door.a.x], this.board.areaIds[door.b.y][door.b.x]]
        const other = x === area ? y : y === area ? x : undefined
        if (other !== undefined && !reached.has(other)) {
          reached.add(other)
          queue.push(other)
        }
      }
    }
    for (const area of new Set(areas)) {
      if (!reached.has(area)) this.errors.push(`${capitalize(this.areaName(area))} cannot be reached from the start: add a door`)
    }
  }

  private fillRoom(room: DraftRoom) {
    const area = room.room
    if (room.name?.trim()) this.roomNames[area] = room.name.trim()
    const pieces = room.furniture
      .map((f) => ({ draft: f, type: this.ctx.furniture.find((t) => t.id === f.type) }))
      .sort((p, q) => size(q.type) - size(p.type))
    for (const { draft, type } of pieces) {
      if (!type) {
        this.errors.push(`Room ${area}: furniture "${draft.type}" is unknown: use one of ${ids(this.ctx.furniture)}`)
        continue
      }
      const placed = this.placeFurniture(area, type)
      if (!placed) continue
      if (draft.trap !== undefined && this.knownTrap(draft.trap, `Room ${area}`)) {
        this.traps.push({ id: this.nextId('trap'), type: draft.trap, furnitureId: placed.id })
      }
    }
    for (const m of room.monsters) {
      for (let i = 0; i < m.count; i++) {
        if (!this.placeMonster(m.type, `Room ${area}`, this.squaresOf(area), m.boss === true && m.count === 1)) break
      }
      if (m.boss && m.count !== 1) this.errors.push(`Room ${area}: a boss must be a single monster (count 1)`)
    }
    for (const trap of room.traps) {
      if (!this.knownTrap(trap, `Room ${area}`)) continue
      const at = this.shuffle(this.squaresOf(area).filter(this.isFree))[0]
      if (!at) this.errors.push(`Room ${area} has no free square left for a ${trap} trap`)
      else this.addFloorTrap(trap, at)
    }
    if (room.treasure) {
      const id = this.nextId('treasure')
      this.treasures.push({
        id,
        room: area,
        description: room.treasure.description,
        ...(room.treasure.gold !== undefined && { gold: room.treasure.gold }),
      })
      if (room.treasure.objective) this.objectiveTreasures.push(id)
    }
    if (room.note?.trim()) {
      const squares = this.squaresOf(area)
      const top = Math.min(...squares.map((c) => c.y))
      // The letter goes on the first free square from the top-right corner, where it is easy to find.
      const ordered = [...squares].sort((p, q) => p.y - q.y || q.x - p.x)
      const at = ordered.find((c) => !this.occupied.has(squareKey(c))) ?? ordered.find((c) => c.y === top)!
      this.notes.push({ id: this.nextId('note'), letter: nextNoteLetter(this.notes), text: room.note.trim(), squares: [at], shownWhen: 'seen' })
    }
  }

  private knownTrap(type: string, where: string): boolean {
    if (this.ctx.traps.some((t) => t.id === type)) return true
    this.errors.push(`${where}: trap "${type}" is unknown: use one of ${ids(this.ctx.traps)}`)
    return false
  }

  private addFloorTrap(type: string, at: Coord) {
    this.traps.push({ id: this.nextId('trap'), type, at })
    this.occupied.add(squareKey(at))
  }

  /**
   * Furniture goes against a wall when it can, never on a square next to a door, and never so that
   * the free squares of the room are cut in two.
   */
  private placeFurniture(area: string, type: { id: string; name: string; width: number; height: number }): QuestFurniture | undefined {
    const shapes = type.width === type.height ? [[type.width, type.height]] : [[type.width, type.height], [type.height, type.width]]
    const fits: QuestFurniture[] = []
    for (const at of this.squaresOf(area)) {
      for (const [width, height] of shapes) {
        const piece = { id: '', type: type.id, at, width, height }
        const squares = furnitureSquares(piece)
        if (squares.every((c) => this.inArea(c, area) && this.isFree(c)) && this.staysConnected(area, squares)) fits.push(piece)
      }
    }
    const againstWall = fits.filter((p) => furnitureSquares(p).some((c) => neighbors(c).some((n) => !this.inArea(n, area))))
    const chosen = this.shuffle(againstWall.length > 0 ? againstWall : fits)[0]
    if (!chosen) {
      this.errors.push(`Room ${area}: no space for the ${type.name.toLowerCase()} (${type.width}×${type.height}); choose a bigger room or less furniture`)
      return undefined
    }
    const piece = { ...chosen, id: this.nextId(type.id) }
    furnitureSquares(piece).forEach((c) => this.occupied.add(squareKey(c)))
    this.furniture.push(piece)
    return piece
  }

  /** True when the room's squares not taken by furniture or stairs stay in one piece after adding `taken`. */
  private staysConnected(area: string, taken: readonly Coord[]): boolean {
    // Monsters and traps are placed after furniture, so everything occupied so far is solid.
    const blocked = new Set([...taken.map(squareKey), ...this.occupied])
    const free = this.squaresOf(area).filter((c) => !blocked.has(squareKey(c)))
    if (free.length === 0) return false
    const reached = new Set([squareKey(free[0])])
    const queue = [free[0]]
    while (queue.length > 0) {
      for (const n of neighbors(queue.shift()!)) {
        const key = squareKey(n)
        if (this.inArea(n, area) && !blocked.has(key) && !reached.has(key)) {
          reached.add(key)
          queue.push(n)
        }
      }
    }
    return reached.size === free.length
  }

  private placeMonster(type: string, where: string, squares: readonly Coord[], boss: boolean): boolean {
    const stats = this.ctx.monsters.find((m) => m.id === type)
    if (!stats) {
      this.errors.push(`${where}: monster "${type}" is unknown: use one of ${ids(this.ctx.monsters)}`)
      return false
    }
    const free = this.shuffle(squares.filter(this.isFree))
    let at: Coord | undefined
    let tail: Coord | undefined
    if (stats.size === 2) {
      for (const c of free) {
        tail = neighbors(c).find((n) => free.some((f) => sameSquare(f, n)) && this.sameArea(c, n))
        if (tail) {
          at = c
          break
        }
      }
    } else {
      at = free[0]
    }
    if (!at) {
      this.errors.push(`${where} has no free square left for the ${stats.name.toLowerCase()}`)
      return false
    }
    const id = this.nextId(type)
    this.monsters.push({ id, type, at, ...(tail && { tail }) })
    this.occupied.add(squareKey(at))
    if (tail) this.occupied.add(squareKey(tail))
    if (boss) this.bosses.push(id)
    return true
  }

  private sameArea = (a: Coord, b: Coord) => this.board.areaIds[a.y][a.x] === this.board.areaIds[b.y][b.x]

  /** Corridor squares next to a room, nearest first; doorways excluded. */
  private corridorNear(name: string, where: string): Coord[] | undefined {
    const room = this.area(name, `${where}: near`)
    if (room === undefined) return undefined
    if (room === CORRIDOR_ID) {
      this.errors.push(`${where} must be near a room, not the corridor`)
      return undefined
    }
    const near = new Set(this.squaresOf(room).map(squareKey))
    const corridor = this.squaresOf(CORRIDOR_ID).filter(this.isFree)
    const distance = (c: Coord) => Math.min(...this.squaresOf(room).map((r) => Math.abs(r.x - c.x) + Math.abs(r.y - c.y)))
    const close = corridor.filter((c) => !near.has(squareKey(c)) && distance(c) <= 3)
    const best = Math.min(...close.map(distance))
    return close.filter((c) => distance(c) === best)
  }

  private placeCorridorMonster(item: DraftCorridorItem, i: number) {
    const where = `Corridor monster ${i + 1}`
    const squares = this.corridorNear(item.near, where)
    if (squares) this.placeMonster(item.type, where, squares, false)
  }

  private placeCorridorTrap(item: DraftCorridorItem, i: number) {
    const where = `Corridor trap ${i + 1}`
    if (!this.knownTrap(item.type, where)) return
    const squares = this.corridorNear(item.near, where)
    if (!squares) return
    const at = this.shuffle(squares)[0]
    if (!at) this.errors.push(`${where} has no free corridor square near room ${item.near}`)
    else this.addFloorTrap(item.type, at)
  }

  private objectiveGoal(): ObjectiveGoal | undefined {
    const { goal, text } = this.draft.objective
    if (text.trim() === '') this.errors.push('Describe the objective')
    switch (goal) {
      case 'other':
        return { kind: 'other' }
      case 'treasure': {
        // A single treasure in the quest is the objective even when it is not marked.
        const marked = this.objectiveTreasures.length > 0 ? this.objectiveTreasures : this.treasures.map((t) => t.id)
        if (marked.length !== 1) {
          this.errors.push('The objective is a treasure: mark exactly one room treasure with "objective": true')
          return undefined
        }
        return { kind: 'treasure', treasureId: marked[0] }
      }
      case 'monster':
        if (this.bosses.length !== 1) {
          this.errors.push('The objective is a monster: mark exactly one monster with "boss": true and "count": 1')
          return undefined
        }
        return { kind: 'monster', monsterId: this.bosses[0] }
    }
  }
}

const size = (t: { width: number; height: number } | undefined) => (t ? t.width * t.height : 0)
const ids = (items: readonly { id: string }[]) => items.map((i) => `"${i.id}"`).join(', ')
const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

/** Where things stand on the board: two quests with the same layout look the same to the players. */
const layoutKey = (q: Quest) =>
  JSON.stringify([
    q.stairs,
    q.exit,
    q.doors.map((d) => [d.a, d.b]),
    q.monsters.map((m) => [m.at, m.tail]),
    q.furniture.map((f) => [f.at, f.width, f.height]),
    q.traps.map((t) => t.at),
    q.notes?.map((n) => n.squares),
  ])

/**
 * Makes the quest again from its draft in other rooms of the board and on other squares: same
 * contents, texts and connections between rooms, so it can be played again without knowing the map.
 * Seeds are tried from `seed` on until a layout compiles and differs from the quest's; the new quest
 * keeps the original draft.
 */
export function shuffleQuest(quest: Quest, ctx: Omit<DraftContext, 'seed'>, seed: number): DraftCompileResult {
  const draft = quest.draft
  if (!draft) return { ok: false, errors: ['The quest was not made from a draft: it cannot be shuffled'] }
  let failure: DraftCompileResult = { ok: false, errors: ['This draft leaves no room for a different layout'] }
  for (let i = 0; i < 60; i++) {
    // The last tries keep the rooms of the draft, in case no other rooms fit it.
    const rooms = i < 40 ? moveRooms(draft, ctx, seed + i) : draft
    if (!rooms) continue
    const result = compileDraft(rooms, { ...ctx, seed: seed + i })
    if (!result.ok) failure = result
    else if (layoutKey(result.quest) !== layoutKey(quest)) {
      // The language set on the quest (in the editor too) goes with it, else the draft's.
      const language = quest.language ?? result.quest.language
      return { ok: true, quest: { ...result.quest, ...(language && { language }), draft } }
    }
  }
  return failure
}

/**
 * The draft with its rooms moved to other rooms of the board, chosen at random among those that
 * keep every door possible (two rooms joined by a door must touch) and are large enough for what
 * the room holds. Undefined when no such choice is found.
 */
function moveRooms(draft: QuestDraft, ctx: Omit<DraftContext, 'seed'>, seed: number): QuestDraft | undefined {
  const { board } = ctx
  const isRoom = (name: string) => board.areas.get(name)?.kind === 'room'
  const touching = new Map<string, Set<string>>()
  for (const area of board.areas.values()) {
    if (area.kind !== 'room') continue
    const set = new Set<string>()
    for (const c of area.squares) {
      for (const n of neighbors(c)) if (isOnBoard(board, n) && board.areaIds[n.y][n.x] !== area.id) set.add(board.areaIds[n.y][n.x])
    }
    touching.set(area.id, set)
  }

  // The rooms the draft uses, and which of them a door joins.
  const used = new Set<string>()
  const mark = (name: string | undefined) => name !== undefined && isRoom(name) && used.add(name)
  ;[draft.start, draft.exit, ...draft.rooms.map((r) => r.room), ...draft.doors.flatMap((d) => d.between)].forEach(mark)
  ;[...draft.corridorMonsters, ...draft.corridorTraps].forEach((item) => mark(item.near))
  const links = draft.doors.map((d) => d.between).filter(([a, b]) => isRoom(a) && isRoom(b) && a !== b)
  const opensOnCorridor = new Set(draft.doors.flatMap((d) => (d.between.some((n) => n.toLowerCase() === DRAFT_CORRIDOR) ? d.between : [])))

  const roomOf = new Map(draft.rooms.map((r) => [r.room, r]))
  const fits = (from: string, to: string) => {
    const target = board.areas.get(to)!.squares
    if (target.length >= board.areas.get(from)!.squares.length) return true
    const room = roomOf.get(from)
    const pieces = room?.furniture.map((f) => ctx.furniture.find((t) => t.id === f.type)) ?? []
    const width = Math.max(...target.map((c) => c.x)) - Math.min(...target.map((c) => c.x)) + 1
    const height = Math.max(...target.map((c) => c.y)) - Math.min(...target.map((c) => c.y)) + 1
    const shapeFits = pieces.every((t) => !t || (Math.max(t.width, t.height) <= Math.max(width, height) && Math.min(t.width, t.height) <= Math.min(width, height)))
    const monsters = room?.monsters.reduce((n, m) => n + m.count * (ctx.monsters.find((t) => t.id === m.type)?.size ?? 1), 0) ?? 0
    const stairs = (draft.start === from ? 4 : 0) + (draft.exit === from ? 4 : 0)
    // Two squares are left over so the heroes can move in the room.
    const needed = pieces.reduce((n, t) => n + size(t), 0) + monsters + (room?.traps.length ?? 0) + stairs + 2
    return shapeFits && needed <= target.length
  }

  let random = seed | 0
  const shuffled = <T>(items: readonly T[]): T[] => {
    const out = [...items]
    for (let i = out.length - 1; i > 0; i--) {
      const next = nextRandom(random)
      random = next.state
      const j = Math.floor(next.value * (i + 1))
      ;[out[i], out[j]] = [out[j], out[i]]
    }
    return out
  }

  // Rooms with the most doors first: they are the hardest to place.
  const degree = (name: string) => links.filter((l) => l.includes(name)).length
  const order = [...used].sort((a, b) => degree(b) - degree(a))
  const boardRooms = [...touching.keys()]
  const chosen = new Map<string, string>()
  const taken = new Set<string>()
  const place = (i: number): boolean => {
    if (i === order.length) return true
    const from = order[i]
    for (const to of shuffled(boardRooms)) {
      if (taken.has(to) || !fits(from, to)) continue
      if (opensOnCorridor.has(from) && !touching.get(to)!.has(CORRIDOR_ID)) continue
      const linked = links.filter((l) => l.includes(from)).map(([a, b]) => (a === from ? b : a))
      if (linked.some((other) => chosen.has(other) && !touching.get(to)!.has(chosen.get(other)!))) continue
      chosen.set(from, to)
      taken.add(to)
      if (place(i + 1)) return true
      chosen.delete(from)
      taken.delete(to)
    }
    return false
  }
  if (!place(0)) return undefined

  const move = (name: string) => chosen.get(name) ?? name
  return {
    ...draft,
    start: move(draft.start),
    ...(draft.exit !== undefined && { exit: move(draft.exit) }),
    rooms: draft.rooms.map((r) => ({ ...r, room: move(r.room) })),
    doors: draft.doors.map((d) => ({ ...d, between: [move(d.between[0]), move(d.between[1])] as const })),
    corridorMonsters: draft.corridorMonsters.map((m) => ({ ...m, near: move(m.near) })),
    corridorTraps: draft.corridorTraps.map((t) => ({ ...t, near: move(t.near) })),
  }
}

/** The JSON of a draft file, as a model is asked to write it. */
export function draftToFile(draft: QuestDraft): string {
  return JSON.stringify({ format: QUEST_DRAFT_FORMAT, version: QUEST_DRAFT_VERSION, draft }, null, 2)
}
