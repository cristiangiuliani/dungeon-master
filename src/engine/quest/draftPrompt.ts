import type { Board } from '../board/board'
import { CORRIDOR_ID } from '../board/board'
import { LANGUAGES } from './languages'
import { DRAFT_CORRIDOR, QUEST_DRAFT_FORMAT, QUEST_DRAFT_VERSION } from './questDraft'

// The prompt that lets any chat model write a quest draft: the app copies it, the player pastes it
// into a chat, and pastes the answer back. It carries everything the model needs (the rooms, the
// type ids, the format), because a chat model knows nothing about this board.

export interface PromptContext {
  readonly board: Board
  readonly monsters: readonly { readonly id: string; readonly name: string; readonly body?: number; readonly size?: 2 }[]
  readonly traps: readonly { readonly id: string; readonly name: string }[]
  readonly furniture: readonly { readonly id: string; readonly name: string; readonly width: number; readonly height: number }[]
}

/** Each room with its size and the areas it touches, and the type ids a draft may use. */
export function boardSummary(ctx: PromptContext): string {
  const { board } = ctx
  const lines = ['Rooms (letter: width×height, squares; touches):']
  const rooms = [...board.areas.values()].filter((a) => a.kind === 'room').sort((a, b) => a.id.localeCompare(b.id))
  for (const area of rooms) {
    const xs = area.squares.map((c) => c.x)
    const ys = area.squares.map((c) => c.y)
    const touches = new Set<string>()
    for (const c of area.squares) {
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const id = board.areaIds[c.y + dy]?.[c.x + dx]
        if (id !== undefined && id !== area.id) touches.add(id === CORRIDOR_ID ? DRAFT_CORRIDOR : id)
      }
    }
    const shape = `${Math.max(...xs) - Math.min(...xs) + 1}×${Math.max(...ys) - Math.min(...ys) + 1}`
    lines.push(`  ${area.id}: ${shape}, ${area.squares.length} squares; touches ${[...touches].sort().join(', ')}`)
  }
  const list = <T extends { id: string; name: string }>(items: readonly T[], extra: (t: T) => string = () => '') =>
    items.map((t) => `  ${t.id} (${t.name}${extra(t)})`)
  lines.push(
    'Monsters:',
    ...list(ctx.monsters, (m) => `${m.body === undefined ? '' : `, body ${m.body}`}${m.size === 2 ? ', takes 2 squares' : ''}`),
  )
  lines.push('Traps:', ...list(ctx.traps))
  lines.push('Furniture:', ...list(ctx.furniture, (f) => `, ${f.width}×${f.height}`))
  return lines.join('\n')
}

/** How the texts of a generated quest sound. The only copy: the app's prompt and `quest:compile -- --board` both carry it. */
export const STORY_VOICE = `Voice of the texts:
- An old narrator remembers things the world has almost forgotten: slow, solemn and dreamlike, like a legend told by firelight or the voice that opens an epic tale. Write for the ear, because the texts are read aloud: long calm sentences broken by short ones.
- Distant times, omens and melancholy; images of mist, stone, water and fading light. One or two strong images per text, not a pile of adjectives.
- Short description: one or two short, plain sentences (about 25 words in all) that make the players want this quest: what is wrong and what the heroes must do. It gives away nothing the introduction does not say.
- Introduction: how the world was, what was broken, and why it now falls to the heroes.
- Room notes: one or two sentences in the same voice, about what the heroes see, hear or sense.
- The objective stays plain: what to do and how to leave must be clear at once. So do notes that matter for play.
- The same voice in any language, easy to follow: no parody, no archaic words the players would not understand.
- Every name, place and sentence is your own: the mood of old legends, never the words, names or events of existing books, films or games.`

const EXAMPLE = {
  format: QUEST_DRAFT_FORMAT,
  version: QUEST_DRAFT_VERSION,
  draft: {
    title: 'The Drowned Chapel',
    language: 'en',
    description: 'Shown when choosing a quest: one or two short sentences.',
    intro: 'Read aloud at the start: 3 to 6 sentences.',
    generalNotes: 'Optional notes for the game master.',
    start: 'corridor',
    exit: 'H',
    wanderingMonster: 'zombie',
    rewardGold: 120,
    objective: { text: 'Destroy the drowned priest, then go back to the stairs.', goal: 'monster' },
    rooms: [
      {
        room: 'G',
        name: 'Flooded nave',
        note: 'Read when the room is revealed.',
        monsters: [
          { type: 'zombie', count: 2 },
          { type: 'mummy', count: 1, boss: true },
        ],
        furniture: ['tomb', { type: 'chest', trap: 'spear' }],
        traps: ['pit'],
        treasure: { description: 'Silver chalice', gold: 40 },
      },
      { room: 'H', name: 'Bell tower', monsters: [{ type: 'skeleton', count: 2 }] },
    ],
    doors: [{ between: ['corridor', 'G'] }, { between: ['G', 'H'], secret: true }],
    corridorMonsters: [{ type: 'skeleton', near: 'G' }],
    corridorTraps: [{ type: 'pit', near: 'G' }],
  },
}

const INTRO =
  'You are helping me create an original quest for a fantasy dungeon board game played on a 26×19 square board with rooms and a corridor. A companion app turns your draft into the quest: you say what each room holds, never squares or coordinates, and the app places everything.'

/** How to write a good draft, in which format, on which board: the same for the chat prompt and the brief prompt. */
function draftRules(step2: string, step3: string): string {
  return `${step2}
- Use only the room letters and the type ids listed below under "Board and types".
- The wandering monster cannot be one that takes 2 squares.
- Start: a room letter or "corridor" (the corridor is the usual choice). Exit: optional; without it the heroes leave by the entrance stairs.
- Doors: only between two areas that touch (see "touches" in the room list). Every room in the draft must be reachable from the start through doors; a room may open on the corridor. Secret doors are fine on side routes.
- Fit the contents to the room: small rooms (6 squares) take at most one small piece of furniture and 1–2 monsters; large furniture (3×2) needs a room of 15 squares or more.
- Balance for 4 heroes: easy about 8–12 of the weaker monsters, normal 12–16 with a few strong ones, hard 16 or more, or a strong boss. Fewer heroes, fewer monsters. A few traps (in the corridor and in furniture), one or two treasures, a reward of 50–200 gold.
- Objective "goal": "treasure" (mark exactly that treasure with "objective": true), "monster" (exactly one monster with "boss": true and "count": 1) or "other". Say in the objective text how to leave, e.g. "then go back to the stairs".
- "language": the two-letter code of the language of the texts (${LANGUAGES.map((l) => l.code).join(', ')}).
- Texts: a title, a short description for the list of quests, an introduction read aloud (3–6 sentences), room names, and a short note for the rooms worth describing. Write original texts: never copy or paraphrase published quests, cards or their texts, and never use the names of commercial games. Follow the voice described below.
- Optional fields may be left out; "monsters", "furniture" and "traps" default to empty.

${STORY_VOICE}

${step3}

${JSON.stringify(EXAMPLE, null, 2)}
`
}

/** The whole prompt to paste into a chat: the steps, the rules of a good draft, the board and the format. */
export function draftPrompt(ctx: PromptContext): string {
  return `${INTRO}

STEP 1. Before writing anything, ask me these questions in one message, in the language I write in, offering a default for each (I may answer "you decide"):
1. theme and story idea (e.g. undead in a crypt, orcs in a mine, a sorcerer's tower);
2. objective: find a treasure, defeat a boss, or something else (e.g. escape, rescue);
3. length: short (3–4 rooms), medium (5–7) or long (8–10);
4. difficulty: easy, normal or hard, and how many heroes (1–4, default 4);
5. language of the quest texts (default English).

${draftRules('STEP 2. Then write the draft, following these rules:', 'STEP 3. Answer with the draft only, as one JSON block in exactly this format (the example shows every field):')}
If I send you back errors from the app, fix the draft and answer again with the whole corrected JSON.

Board and types:
${boardSummary(ctx)}
`
}

/** What the players choose before the app asks an AI service for a quest (the same questions as the chat prompt). */
export interface QuestBrief {
  /** Theme and story idea; empty: the model decides. */
  readonly theme: string
  readonly objective: 'treasure' | 'monster' | 'other' | 'any'
  readonly length: 'short' | 'medium' | 'long'
  readonly difficulty: 'easy' | 'normal' | 'hard'
  readonly heroes: 1 | 2 | 3 | 4
  readonly language: string
}

export const BRIEF_THEME_MAX = 200
export const BRIEF_OBJECTIVES = ['any', 'treasure', 'monster', 'other'] as const
export const BRIEF_LENGTHS = ['short', 'medium', 'long'] as const
export const BRIEF_DIFFICULTIES = ['easy', 'normal', 'hard'] as const
export const BRIEF_LANGUAGES: readonly string[] = LANGUAGES.map((l) => l.name)

export const DEFAULT_BRIEF: QuestBrief = { theme: '', objective: 'any', length: 'medium', difficulty: 'normal', heroes: 4, language: 'English' }

/**
 * A brief received from outside (the proxy reads it from the network): only the known choices and a
 * short theme pass, so the proxy cannot be used to send free prompts to the AI services.
 */
export function readBrief(v: unknown): QuestBrief | null {
  if (typeof v !== 'object' || v === null) return null
  const r = v as Record<string, unknown>
  const pick = <T extends string>(value: unknown, allowed: readonly T[]) => (allowed as readonly unknown[]).includes(value) ? (value as T) : null
  const trimmed = typeof r.theme === 'string' ? r.theme.trim() : null
  const theme = trimmed !== null && trimmed.length <= BRIEF_THEME_MAX ? trimmed : null
  const objective = pick(r.objective, BRIEF_OBJECTIVES)
  const length = pick(r.length, BRIEF_LENGTHS)
  const difficulty = pick(r.difficulty, BRIEF_DIFFICULTIES)
  const language = pick(r.language, BRIEF_LANGUAGES)
  const heroes = r.heroes === 1 || r.heroes === 2 || r.heroes === 3 || r.heroes === 4 ? r.heroes : null
  if (theme === null || !objective || !length || !difficulty || !language || heroes === null) return null
  return { theme, objective, length, difficulty, heroes, language }
}

const BRIEF_OBJECTIVE_TEXT: Record<QuestBrief['objective'], string> = {
  any: 'you decide',
  treasure: 'find a treasure ("goal": "treasure")',
  monster: 'defeat a boss ("goal": "monster")',
  other: 'something else, such as an escape or a rescue ("goal": "other")',
}
const BRIEF_LENGTH_TEXT: Record<QuestBrief['length'], string> = { short: 'short (3–4 rooms)', medium: 'medium (5–7 rooms)', long: 'long (8–10 rooms)' }

/** The prompt for an AI service called by the app: the answers are already chosen, the model writes the draft at once. */
export function briefPrompt(ctx: PromptContext, brief: QuestBrief): string {
  // The theme is the players' own words: quoted as data, so it can only shape the story.
  const theme = brief.theme === '' ? 'you decide' : JSON.stringify(brief.theme)
  return `${INTRO}

The players chose:
1. theme and story idea: ${theme};
2. objective: ${BRIEF_OBJECTIVE_TEXT[brief.objective]};
3. length: ${BRIEF_LENGTH_TEXT[brief.length]};
4. difficulty: ${brief.difficulty}, for ${brief.heroes} hero${brief.heroes === 1 ? '' : 'es'};
5. language of the quest texts: ${brief.language} (the JSON keys, type ids and room letters stay as in the format).

${draftRules('Write the draft at once, without questions, following these rules:', 'Answer with the draft only: one JSON object in exactly this format, with no text before or after it (the example shows every field):')}
Board and types:
${boardSummary(ctx)}
`
}

/** What to send back to the chat when the draft does not compile, so the model can fix it. */
export const draftErrorsMessage = (errors: readonly string[]) =>
  `The app could not use the draft:\n${errors.map((e) => `- ${e}`).join('\n')}\nPlease fix the draft and send the whole corrected JSON again.`
