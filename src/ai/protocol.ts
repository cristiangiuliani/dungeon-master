import type { QuestBrief } from '../engine/quest/draftPrompt'

// What the app and the AI proxy (worker/) say to each other. The proxy holds the keys of the AI
// services and builds the prompt itself from the brief: the app never sends free text to a model.

/** The AI services, in the order the proxy tries them. */
export const PROVIDERS = ['gemini', 'groq', 'openrouter'] as const
export type Provider = (typeof PROVIDERS)[number]

export const PROVIDER_NAMES: Record<Provider, string> = { gemini: 'Gemini', groq: 'Groq', openrouter: 'OpenRouter' }

export const isProvider = (v: unknown): v is Provider => (PROVIDERS as readonly unknown[]).includes(v)

export interface DraftRequest {
  readonly brief: QuestBrief
  /** The ticket of this quest, from the proxy's first answer: needed by every later request. Without it, a request is a new quest. */
  readonly ticket?: string
  /** Services that already failed for this quest. */
  readonly exclude?: readonly Provider[]
  /**
   * Ask the service that wrote a draft to fix it, with the errors of the app's compiler. Only an
   * answer the proxy gave (with its signature) can be sent back.
   */
  readonly repair?: { readonly provider: Provider; readonly answer: string; readonly signature: string; readonly errors: readonly string[] }
}

export type DraftResponse =
  | {
      readonly ok: true
      readonly provider: Provider
      readonly answer: string
      readonly signature: string
      readonly ticket: string
      /** Services that failed before this one answered. */
      readonly failed: readonly Provider[]
    }
  /** `busy`: no service could answer (limits, errors); `limit`: this device asked too often; `refused`: a request the proxy does not take. */
  | { readonly ok: false; readonly reason: 'busy' | 'limit' | 'refused'; readonly retryAfter?: number }

/** Caps that keep a repair request small: the proxy cuts longer texts. */
export const REPAIR_ANSWER_MAX = 30_000
export const REPAIR_ERRORS_MAX = 10
export const REPAIR_ERROR_LENGTH_MAX = 200
