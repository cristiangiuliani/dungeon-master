import type { ElementChoices } from '../../engine/party'

/** What the players have put together so far; kept while they look at the quests again. */
export interface PartyChoice {
  /** Hero ids in turn order. */
  readonly heroIds: readonly string[]
  readonly elements: ElementChoices
  readonly allowDuplicateClasses: boolean
}

export const EMPTY_PARTY: PartyChoice = { heroIds: [], elements: {}, allowDuplicateClasses: false }
