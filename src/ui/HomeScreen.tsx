import { useCallback, useEffect, useState } from 'react'
import { db } from '../db'
import type { SavedGame } from '../db/database'
import { deleteGame, listGames } from '../db/games'
import { useGameStore } from '../store/gameStore'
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

  const reload = useCallback(() => {
    listGames(db)
      .then(setGames)
      .catch(() => setError('Could not read the saved games'))
  }, [])

  useEffect(reload, [reload])

  const open = async (id: string) => {
    setError(await openGame(id))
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
