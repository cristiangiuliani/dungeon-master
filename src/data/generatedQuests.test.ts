import { describe, expect, it } from 'vitest'
import { questToFile } from '../engine/files/questFile'
import { readGeneratedQuests } from './generatedQuests'
import { SAMPLE_QUEST } from './sampleQuest'

describe('generated quests', () => {
  it('quest files in the folder become playable quests', () => {
    const { quests, problems } = readGeneratedQuests({ '/generated-quests/cellar.quest.json': questToFile(SAMPLE_QUEST) })
    expect(quests).toEqual([SAMPLE_QUEST])
    expect(problems).toEqual([])
  })

  it('a damaged or unplayable file is left out with the reason', () => {
    const unplayable = questToFile({ ...SAMPLE_QUEST, id: 'other', title: '' })
    const { quests, problems } = readGeneratedQuests({
      '/generated-quests/a.quest.json': 'not json',
      '/generated-quests/b.quest.json': unplayable,
      '/generated-quests/c.quest.json': questToFile(SAMPLE_QUEST),
      '/generated-quests/d.quest.json': questToFile(SAMPLE_QUEST),
    })
    expect(quests).toEqual([SAMPLE_QUEST])
    expect(problems).toEqual([
      'a.quest.json: The file is not a quest file',
      'b.quest.json: The quest needs a title',
      'd.quest.json: the same quest as another file',
    ])
  })
})
