import type { Coord } from '../board/coords'
import { type FileKind, type Message, msg } from '../messages'

// Reading files made by the app (quests, heroes, saved games). They come from outside, so every
// field is checked and only the known ones are kept.

/** A file name made from a title: lower case, dashes for anything else. */
export function fileSlug(title: string, fallback: string): string {
  const slug = title
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return slug || fallback
}

/** Reads the JSON header every file of the app has: its format name and version. */
export function readFile(
  text: string,
  format: string,
  version: number,
  what: FileKind,
): { readonly ok: true; readonly data: Record<string, unknown> } | { readonly ok: false; readonly reason: Message } {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return { ok: false, reason: msg('notAFile', { what }) }
  }
  if (!isRecord(data) || data.format !== format) return { ok: false, reason: msg('notAFile', { what }) }
  if (typeof data.version !== 'number' || data.version > version) {
    return { ok: false, reason: msg('newerVersion', { what }) }
  }
  return { ok: true, data }
}

/** The refusal for a file whose content does not read. */
export function damaged(e: unknown, what: FileKind): { readonly ok: false; readonly reason: Message } {
  return { ok: false, reason: msg('damagedFile', e instanceof FileError ? { what, detail: e.message } : { what }) }
}

export const optBool = (v: unknown, what: string): true | undefined => {
  if (v === undefined || v === false) return undefined
  if (v === true) return true
  throw new FileError(`${what} is not valid`)
}

export class FileError extends Error {}

const MAX_TEXT = 20_000
const MAX_ITEMS = 1_000

export const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

export function record(v: unknown, what: string): Record<string, unknown> {
  if (!isRecord(v)) throw new FileError(`${what} is missing`)
  return v
}

export function str(v: unknown, what: string): string {
  if (typeof v !== 'string' || v.length > MAX_TEXT) throw new FileError(`${what} is not valid text`)
  return v
}

export const optStr = (v: unknown, what: string) => (v === undefined ? undefined : str(v, what))

export function int(v: unknown, what: string, min = 0, max = 10_000): number {
  if (typeof v !== 'number' || !Number.isInteger(v) || v < min || v > max) throw new FileError(`${what} is not a valid number`)
  return v
}

export function coord(v: unknown, what: string): Coord {
  const r = record(v, what)
  return { x: int(r.x, what, 0, 99), y: int(r.y, what, 0, 99) }
}

export const optCoord = (v: unknown, what: string) => (v === undefined ? undefined : coord(v, what))

export function list<T>(v: unknown, what: string, read: (item: unknown, what: string) => T, optional = false): T[] {
  if (v === undefined && optional) return []
  if (!Array.isArray(v) || v.length > MAX_ITEMS) throw new FileError(`${what} is not a valid list`)
  return v.map((item) => read(item, what))
}

/** Adds the optional fields that are present, so the quest carries no `undefined` keys. */
export function withOptional<T extends object>(base: T, optional: Record<string, unknown>): T {
  const present = Object.entries(optional).filter(([, value]) => value !== undefined)
  return { ...base, ...Object.fromEntries(present) }
}

