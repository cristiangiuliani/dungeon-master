// Compiles a quest draft (.questdraft.json) into a quest file (.quest.json) that the app imports
// with "Import quest files". Used by the generate-quest skill to check and fix drafts.
//
//   npm run quest:compile -- <draft file> [--seed N] [--out <quest file>]
//   npm run quest:compile -- --board     (the rooms and the types a draft may use)
//
// Errors go to stderr with exit code 1, so whoever wrote the draft can fix it and try again.
import { randomUUID } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { createServer } from 'vite'

const args = process.argv.slice(2)
const option = (name) => {
  const i = args.indexOf(name)
  if (i < 0) return undefined
  const [value] = args.splice(i, 2).slice(1)
  return value
}
const boardOnly = args.includes('--board')
const seedText = option('--seed')
const outOption = option('--out')
const draftPath = args[0]
if (!draftPath && !boardOnly) {
  console.error('Usage: npm run quest:compile -- <draft file> [--seed N] [--out <quest file>]')
  process.exit(2)
}

// Vite loads the TypeScript sources as the app sees them, so the script needs no build step.
const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
let ok = true
try {
  const load = (path) => server.ssrLoadModule(path)
  const [draftModule, { questToFile }, { STANDARD_BOARD }, rules] = await Promise.all([
    load('/src/engine/questDraft.ts'),
    load('/src/engine/questFile.ts'),
    load('/src/data/board.ts'),
    load('/src/data/rules.ts'),
  ])
  if (boardOnly) printBoard(STANDARD_BOARD, rules)
  else ok = await compile(draftModule, questToFile, STANDARD_BOARD, rules)
} finally {
  await server.close()
}
process.exit(ok ? 0 : 1)

async function compile({ parseQuestDraft, compileDraft }, questToFile, board, rules) {
  const parsed = parseQuestDraft(await readFile(draftPath, 'utf8'))
  if (!parsed.ok) {
    console.error(parsed.reason)
    return false
  }
  const seed = seedText === undefined ? Math.floor(Math.random() * 2 ** 31) : Number(seedText)
  const result = compileDraft(parsed.draft, {
    board,
    monsters: rules.MONSTER_TYPES,
    traps: rules.TRAP_TYPES,
    furniture: rules.FURNITURE_TYPES,
    id: randomUUID(),
    seed,
  })
  if (!result.ok) {
    console.error(`The draft does not compile:\n${result.errors.map((e) => `- ${e}`).join('\n')}`)
    return false
  }
  const outPath = outOption ?? draftPath.replace(/(\.questdraft)?\.json$/, '') + '.quest.json'
  await writeFile(outPath, questToFile(result.quest))
  const q = result.quest
  console.log(
    `"${q.title}" written to ${outPath} (seed ${seed}): ${q.doors.length} doors, ${q.monsters.length} monsters, ` +
      `${q.furniture.length} pieces of furniture, ${q.traps.length} traps, ${q.treasures.length} treasures, ${q.notes?.length ?? 0} notes`,
  )
  return true
}

/** What a draft writer needs to know: each room with its size and the areas it touches, and the type ids. */
function printBoard(board, rules) {
  const lines = ['Rooms (letter: width×height, squares; touches):']
  for (const area of [...board.areas.values()].filter((a) => a.kind === 'room').sort((a, b) => a.id.localeCompare(b.id))) {
    const xs = area.squares.map((c) => c.x)
    const ys = area.squares.map((c) => c.y)
    const touches = new Set()
    for (const c of area.squares) {
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const id = board.areaIds[c.y + dy]?.[c.x + dx]
        if (id !== undefined && id !== area.id) touches.add(id === '.' ? 'corridor' : id)
      }
    }
    const shape = `${Math.max(...xs) - Math.min(...xs) + 1}×${Math.max(...ys) - Math.min(...ys) + 1}`
    lines.push(`  ${area.id}: ${shape}, ${area.squares.length} squares; touches ${[...touches].sort().join(', ')}`)
  }
  const list = (items, extra = () => '') => items.map((t) => `  ${t.id} (${t.name}${extra(t)})`).join('\n')
  lines.push('Monsters:', list(rules.MONSTER_TYPES, (m) => `, body ${m.body}${m.size === 2 ? ', takes 2 squares' : ''}`))
  lines.push('Traps:', list(rules.TRAP_TYPES))
  lines.push('Furniture:', list(rules.FURNITURE_TYPES, (f) => `, ${f.width}×${f.height}`))
  console.log(lines.join('\n'))
}
