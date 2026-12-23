import { english } from '../engine/messages'
import { type Quest, upgradeQuest } from '../engine/quest/quest'
import { parseQuestFile } from '../engine/files/questFile'
import { validateQuest } from '../engine/quest/questValidation'
import { STANDARD_BOARD } from './board'
import { QUEST_TYPES } from './rules'

// Quests written by the generate-quest skill into generated-quests/: the app loads every
// .quest.json there when it starts, so they need no import. The dev server reloads them on change.
const FILES = import.meta.glob<string>('/generated-quests/*.quest.json', { eager: true, query: '?raw', import: 'default' })

const roomSquares = (room: string) => STANDARD_BOARD.areas.get(room)?.squares ?? []

/** Reads the generated quest files: the playable quests, and why the others were left out. */
export function readGeneratedQuests(files: Readonly<Record<string, string>>): { quests: Quest[]; problems: string[] } {
  const quests: Quest[] = []
  const problems: string[] = []
  for (const [path, text] of Object.entries(files).sort(([a], [b]) => a.localeCompare(b))) {
    const name = path.split('/').pop()
    const result = parseQuestFile(text)
    if (!result.ok) {
      problems.push(`${name}: ${english(result.reason)}`)
      continue
    }
    const quest = upgradeQuest(result.quest, roomSquares)
    const errors = validateQuest(STANDARD_BOARD, QUEST_TYPES, quest)
    if (errors.length > 0) problems.push(`${name}: ${errors.map((m) => english(m)).join('; ')}`)
    else if (quests.some((q) => q.id === quest.id)) problems.push(`${name}: the same quest as another file`)
    else quests.push(quest)
  }
  return { quests, problems }
}

const generated = readGeneratedQuests(FILES)

/** Generated quests ready to play, by file name. */
export const GENERATED_QUESTS: readonly Quest[] = generated.quests
/** Generated files that could not be loaded, with the reason. */
export const GENERATED_QUEST_PROBLEMS: readonly string[] = generated.problems
