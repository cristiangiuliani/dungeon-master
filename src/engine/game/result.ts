import { type Message, type MessageArgs, type MessageKey, msg } from '../messages'
import { updateReveal } from './reveal'
import type { GameEvent, GameState } from './state'

export type ActionResult =
  | { readonly ok: true; readonly state: GameState; readonly events: readonly GameEvent[] }
  | { readonly ok: false; readonly reason: Message }

export const fail = <K extends MessageKey>(key: K, ...values: MessageArgs<K>): ActionResult => ({ ok: false, reason: msg(key, ...values) })

/** Refuses the action for a reason found by another check. */
export const failWith = (reason: Message): ActionResult => ({ ok: false, reason })

/** Accepts the new state, adding whatever the heroes can now see. */
export function succeed(state: GameState, events: GameEvent[] = []): ActionResult {
  const { state: revealedState, event } = updateReveal(state)
  return { ok: true, state: revealedState, events: event ? [...events, event] : events }
}
