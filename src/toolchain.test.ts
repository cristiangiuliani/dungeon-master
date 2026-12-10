import 'fake-indexeddb/auto'
import Dexie, { type EntityTable } from 'dexie'
import { describe, expect, it } from 'vitest'
import { createStore } from 'zustand/vanilla'

// Smoke tests that verify the toolchain works; safe to delete once real tests exist.
describe('toolchain', () => {
  it('runs a Zustand vanilla store', () => {
    const store = createStore<{ value: number; add: (n: number) => void }>((set) => ({
      value: 1,
      add: (n) => set((state) => ({ value: state.value + n })),
    }))

    store.getState().add(2)

    expect(store.getState().value).toBe(3)
  })

  it('stores and reads data with Dexie', async () => {
    type Note = { id: number; text: string }
    const db = new Dexie('toolchain-test') as Dexie & { notes: EntityTable<Note, 'id'> }
    db.version(1).stores({ notes: '++id' })

    const id = await db.notes.add({ text: 'hello' })

    expect(await db.notes.get(id)).toEqual({ id, text: 'hello' })
    await db.delete()
  })
})
