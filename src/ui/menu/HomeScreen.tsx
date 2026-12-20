import { useCallback, useEffect, useState } from 'react'
import { STANDARD_BOARD } from '../../data/board'
import { FURNITURE_TYPES } from '../../data/rules'
import { db } from '../../db'
import type { SavedGame } from '../../db/database'
import { deleteGame, listGames, saveGame } from '../../db/games'
import { gameFileName, gameToFile, parseGameFile } from '../../engine/files/gameFile'
import { useGameStore } from '../../store/gameStore'
import { Archway } from './Archway'
import { downloadFile } from './files'
import { ImportButton } from './ImportButton'
import styles from './Menu.module.css'
import { MoreActions } from './MoreActions'
import { ENDED, isEnded } from './questGames'

// The game's own rules pack: a class may have been renamed since.
const className = (game: SavedGame, id: string) => game.setup.rules.heroClasses.find((c) => c.id === id)?.name ?? id

/** The heroes, with the class of those whose name does not say it. */
const party = (game: SavedGame) =>
  game.setup.heroes
    .map((h) => {
      const cls = className(game, h.heroClass)
      return h.name === cls ? h.name : `${h.name} (${cls})`
    })
    .join(', ')

const gameStatus = (game: SavedGame) =>
  `${ENDED[game.summary.phase] ?? `Round ${game.summary.round}`} · ${new Date(game.updatedAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}`

/** Opening screen: the last game to go on with, the way to a new one, the other saved games. */
export function HomeScreen({ onNewGame, onQuests }: { onNewGame: () => void; onQuests: () => void }) {
  const openGame = useGameStore((s) => s.openGame)
  const [games, setGames] = useState<SavedGame[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [imported, setImported] = useState<string[]>([])

  const reload = useCallback(() => {
    listGames(db)
      .then(setGames)
      .catch(() => {
        setGames([])
        setError('Could not read the saved games')
      })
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
    try {
      await deleteGame(db, id)
      setError(null)
    } catch {
      setError('Could not delete the game')
    }
    reload()
  }

  const more = (g: SavedGame) => (
    <MoreActions
      of={g.setup.quest.title}
      actions={[
        { name: 'Export', run: () => downloadFile(gameFileName(g.setup, g.createdAt), gameToFile(g)) },
        { name: 'Delete', confirm: 'Delete this saved game?', run: () => void remove(g.id) },
      ]}
    />
  )

  // The games are listed from the most recently played.
  const last = games?.find((g) => !isEnded(g))
  const others = games?.filter((g) => g !== last) ?? []

  return (
    <div className={styles.home}>
      <Archway className={styles.picture} />
      <div className={styles.page}>
        <div className={styles.content}>
          <header>
            <h1 className={styles.title}>Quest Chronicler</h1>
            <p className={styles.subtitle}>Virtual game master compatible with HeroQuest</p>
          </header>

          {error && <p className={styles.error}>{error}</p>}

          {last && (
            <section className={`${styles.card} ${styles.lastGame}`} aria-label="Last game">
              <div className={styles.cardMain}>
                <div className={styles.cardText}>
                  <h2 className={styles.cardTitle}>{last.setup.quest.title}</h2>
                  <p>{party(last)}</p>
                  <p className={styles.meta}>{gameStatus(last)}</p>
                </div>
                <button type="button" className={`${styles.primary} ${styles.big}`} onClick={() => open(last.id)}>
                  Continue
                </button>
                {more(last)}
              </div>
            </section>
          )}

          {games && (
            <div className={styles.pair}>
              <button type="button" className={last ? undefined : `${styles.primary} ${styles.big}`} onClick={onNewGame}>
                New game
              </button>
              <button type="button" onClick={onQuests}>
                Quests
              </button>
            </div>
          )}

          <section className={styles.section}>
            <div className={styles.row}>
              <h2 className={styles.grow}>{last ? 'Other saved games' : 'Saved games'}</h2>
              <ImportButton label="Import" report={imported} onFiles={importFiles} />
            </div>
            {games && others.length === 0 && <p className={styles.hint}>{last ? 'No other saved games.' : 'No saved games yet.'}</p>}
            <ul className={styles.list}>
              {others.map((g) => (
                <li key={g.id} className={`${styles.item} ${styles.wrap}`}>
                  <div className={styles.grow}>
                    <div className={styles.name}>{g.setup.quest.title}</div>
                    <div className={styles.meta}>{party(g)}</div>
                    <div className={styles.meta}>{gameStatus(g)}</div>
                  </div>
                  <button type="button" onClick={() => open(g.id)}>
                    {isEnded(g) ? 'View' : 'Continue'}
                  </button>
                  {more(g)}
                </li>
              ))}
            </ul>
          </section>

          <p className={styles.hint}>Version {__APP_VERSION__}</p>
        </div>
      </div>
    </div>
  )
}
