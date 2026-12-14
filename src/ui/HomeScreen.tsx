import { useCallback, useEffect, useState } from 'react'
import { STANDARD_BOARD } from '../data/board'
import { FURNITURE_TYPES } from '../data/rules'
import { db } from '../db'
import type { SavedGame } from '../db/database'
import { deleteGame, listGames, saveGame } from '../db/games'
import { gameFileName, gameToFile, parseGameFile } from '../engine/gameFile'
import { useGameStore } from '../store/gameStore'
import { downloadFile } from './files'
import { ImportButton } from './ImportButton'
import styles from './Menu.module.css'

// The game's own rules pack: a class may have been renamed since.
const className = (game: SavedGame, id: string) => game.setup.rules.heroClasses.find((c) => c.id === id)?.name ?? id

/** Opening screen: saved games to continue, and the way to a new game. */
const ENDED: Partial<Record<string, string>> = { defeat: 'Lost', victory: 'Won', unfinished: 'Unfinished' }

export function HomeScreen({ onNewGame, onQuests }: { onNewGame: () => void; onQuests: () => void }) {
  const openGame = useGameStore((s) => s.openGame)
  const [games, setGames] = useState<SavedGame[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<string | null>(null)
  const [imported, setImported] = useState<string[]>([])

  const reload = useCallback(() => {
    listGames(db)
      .then(setGames)
      .catch(() => setError('Could not read the saved games'))
  }, [])

  useEffect(reload, [reload])

  const open = async (id: string) => {
    setError(await openGame(id))
  }

  /** Each file becomes a new saved game, never replacing one on the device. */
  const importFiles = async (files: { name: string; text: string }[]) => {
    const lines: string[] = []
    for (const file of files) {
      const result = parseGameFile(file.text, { board: STANDARD_BOARD, furniture: FURNITURE_TYPES })
      if (!result.ok) {
        lines.push(`${file.name}: ${result.reason}`)
        continue
      }
      const { setup, log, createdAt } = result.game
      try {
        await saveGame(db, { id: crypto.randomUUID(), setup, log, summary: result.summary, createdAt, updatedAt: Date.now() })
        lines.push(`${file.name}: imported "${setup.quest.title}"`)
      } catch {
        lines.push(`${file.name}: could not save the game`)
      }
    }
    setImported(lines)
    reload()
  }

  const remove = async (id: string) => {
    await deleteGame(db, id)
    setDeleting(null)
    reload()
  }

  return (
    <div className={styles.page}>
      <div className={styles.content}>
        <header>
          <h1 className={styles.title}>Dungeon Master</h1>
          <p className={styles.subtitle}>Virtual game master compatible with HeroQuest</p>
        </header>

        <div className={styles.row}>
          <button type="button" className={`${styles.primary} ${styles.grow}`} onClick={onNewGame}>
            New game
          </button>
          <button type="button" onClick={onQuests}>
            Quests
          </button>
        </div>

        {error && <p className={styles.error}>{error}</p>}

        <ImportButton label="Import saved games" report={imported} onFiles={importFiles} />

        <section className={styles.section}>
          <h2>Saved games</h2>
          {games?.length === 0 && <p className={styles.hint}>No saved games yet.</p>}
          <ul className={styles.list}>
            {games?.map((g) => (
              <li key={g.id} className={styles.item}>
                <div className={styles.grow}>
                  <div className={styles.name}>{g.setup.quest.title}</div>
                  <div className={styles.meta}>
                    {g.setup.heroes.map((h) => `${h.name} (${className(g, h.heroClass)})`).join(', ')}
                  </div>
                  <div className={styles.meta}>
                    {ENDED[g.summary.phase] ?? `Round ${g.summary.round}`} · {new Date(g.updatedAt).toLocaleString()}
                  </div>
                </div>
                {deleting === g.id ? (
                  <>
                    <button type="button" className={styles.danger} onClick={() => remove(g.id)}>
                      Delete
                    </button>
                    <button type="button" onClick={() => setDeleting(null)}>
                      Keep
                    </button>
                  </>
                ) : (
                  <>
                    <button type="button" className={styles.primary} onClick={() => open(g.id)}>
                      Continue
                    </button>
                    <button type="button" onClick={() => downloadFile(gameFileName(g.setup, g.createdAt), gameToFile(g))}>
                      Export
                    </button>
                    <button type="button" onClick={() => setDeleting(g.id)}>
                      Delete
                    </button>
                  </>
                )}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  )
}
