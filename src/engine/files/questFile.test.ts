import { describe, expect, it } from 'vitest'
import type { Quest } from '../quest/quest'
import { parseQuestFile, questFileName, questToFile } from './questFile'
import { emptyQuest, inEnglish } from '../testUtils'

const fullQuest: Quest = emptyQuest({
  title: 'The Lost Tomb',
  doors: [{ id: 'd1', a: { x: 2, y: 1 }, b: { x: 2, y: 2 }, secret: true }],
  monsters: [{ id: 'm1', type: 'dragon', at: { x: 3, y: 3 }, tail: { x: 4, y: 3 } }],
  traps: [
    { id: 't1', type: 'pit', at: { x: 1, y: 0 } },
    { id: 't2', type: 'spear', furnitureId: 'f1' },
  ],
  furniture: [{ id: 'f1', type: 'chest', at: { x: 1, y: 2 }, width: 1, height: 1 }],
  blocked: [{ x: 5, y: 0 }],
  treasures: [{ id: 'g', room: 'A', description: 'Gold idol', gold: 50 }],
  description: 'An idol is lost in a tomb.',
  intro: 'Long ago…',
  generalNotes: 'No wandering monsters.',
  notes: [{ id: 'n1', letter: 'A', text: 'A cold wind.', squares: [{ x: 2, y: 2 }], shownWhen: 'seen' }],
  objective: { text: 'Find the idol', goal: { kind: 'treasure', treasureId: 'g' } },
  rewardGold: 100,
  roomNames: { A: 'Crypt' },
  entranceDoor: { x: 0, y: 2 },
  exitDoor: { x: 7, y: 2 },
})

describe('quest files', () => {
  it('a quest exported to a file reads back the same', () => {
    expect(inEnglish(parseQuestFile(questToFile(fullQuest)))).toEqual({ ok: true, quest: fullQuest })
    expect(inEnglish(parseQuestFile(questToFile(emptyQuest())))).toEqual({ ok: true, quest: emptyQuest() })
  })

  it('the language of the texts is kept; one the app does not know is left out', () => {
    expect(inEnglish(parseQuestFile(questToFile({ ...emptyQuest(), language: 'it' })))).toEqual({ ok: true, quest: { ...emptyQuest(), language: 'it' } })
    const unknown = questToFile(emptyQuest()).replace('"title"', '"language": "tlh",\n    "title"')
    expect(inEnglish(parseQuestFile(unknown))).toEqual({ ok: true, quest: emptyQuest() })
  })

  it('the file name comes from the title', () => {
    expect(questFileName(fullQuest)).toBe('the-lost-tomb.quest.json')
    expect(questFileName(emptyQuest({ title: '  ' }))).toBe('quest.quest.json')
  })

  it('a file that is not a quest file is refused', () => {
    expect(inEnglish(parseQuestFile('not json'))).toEqual({ ok: false, reason: 'The file is not a quest file' })
    expect(inEnglish(parseQuestFile('{"title":"x"}'))).toEqual({ ok: false, reason: 'The file is not a quest file' })
    expect(inEnglish(parseQuestFile(JSON.stringify({ format: 'dungeon-master-quest', version: 99, quest: fullQuest }))).ok).toBe(false)
  })

  it('a damaged quest is refused with the reason', () => {
    const broken = { ...fullQuest, monsters: [{ id: 'm1', type: 'orc', at: { x: -1, y: 0 } }] }
    expect(inEnglish(parseQuestFile(JSON.stringify({ format: 'dungeon-master-quest', version: 1, quest: broken })))).toEqual({
      ok: false,
      reason: 'The quest file is damaged: A monster is not a valid number',
    })
  })

  it('unknown fields are dropped', () => {
    const extra = { ...emptyQuest(), script: '<b>x</b>', doors: [{ id: 'd', a: { x: 0, y: 0 }, b: { x: 1, y: 0 }, color: 'red' }] }
    const result = parseQuestFile(JSON.stringify({ format: 'dungeon-master-quest', version: 1, quest: extra }))
    expect(result).toEqual({ ok: true, quest: { ...emptyQuest(), doors: [{ id: 'd', a: { x: 0, y: 0 }, b: { x: 1, y: 0 } }] } })
  })

  it('old-style notes are kept for the upgrade', () => {
    const old = { ...emptyQuest(), notes: [{ id: 'n', letter: 'A', text: 'x', anchor: { kind: 'room', room: 'A' } }] }
    const result = parseQuestFile(JSON.stringify({ format: 'dungeon-master-quest', version: 1, quest: old }))
    expect(result).toEqual({ ok: true, quest: old })
  })
})
