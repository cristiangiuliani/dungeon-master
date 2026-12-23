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
import { endedName, isEnded } from './questGames'
import { heroClassName, heroName, say, useT } from '../../i18n/i18n'
import type { Texts } from '../../i18n/en'
import { LanguagePicker } from '../LanguagePicker'

// The game's own rules pack: a class may have been renamed since.
const className = (t: Texts, game: SavedGame, id: string) => heroClassName(t, id, game.setup.rules.heroClasses.find((c) => c.id === id)?.name ?? id)

/** The heroes, with the class of those whose name does not say it. */
const party = (t: Texts, game: SavedGame) =>
  game.setup.heroes
    .map((h) => {
      const cls = className(t, game, h.heroClass)
      const name = heroName(t, h.name)
      return name === cls ? name : `${name} (${cls})`
    })
    .join(', ')

const gameStatus = (t: Texts, game: SavedGame) =>
  `${endedName(t, game.summary.phase) ?? t.games.round(game.summary.round)} · ${new Date(game.updatedAt).toLocaleString(t.locale, { dateStyle: 'medium', timeStyle: 'short' })}`

/** Opening screen: the last game to go on with, the way to a new one, the other saved games. */
export function HomeScreen({ onNewGame, onQuests }: { onNewGame: () => void; onQuests: () => void }) {
  const t = useT()
  const openGame = useGameStore((s) => s.openGame)
  const [games, setGames] = useState<SavedGame[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [imported, setImported] = useState<string[]>([])

  const reload = useCallback(() => {
    listGames(db)
      .then(setGames)
      .catch(() => {
        setGames([])
        setError(t.home.readGamesFailed)
      })
  }, [t])

  useEffect(reload, [reload])

  const open = async (id: string) => {
    const problem = await openGame(id)
    setError(problem && (problem === 'missing' ? t.home.gameMissing : t.home.gameTooOld))
  }

  /** Each file becomes a new saved game, never replacing one on the device. */
  const importFiles = async (files: { name: string; text: string }[]) => {
    const lines: string[] = []
    for (const file of files) {
      const result = parseGameFile(file.text, { board: STANDARD_BOARD, furniture: FURNITURE_TYPES })
      if (!result.ok) {
        lines.push(`${file.name}: ${say(t, result.reason)}`)
        continue
      }
      const { setup, log, createdAt } = result.game
      try {
        await saveGame(db, { id: crypto.randomUUID(), setup, log, summary: result.summary, createdAt, updatedAt: Date.now() })
        lines.push(t.home.imported(file.name, setup.quest.title))
      } catch {
        lines.push(t.home.saveGameFailed(file.name))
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
      setError(t.home.deleteGameFailed)
    }
    reload()
  }

  const more = (g: SavedGame) => (
    <MoreActions
      of={g.setup.quest.title}
      actions={[
        { name: t.common.export, run: () => downloadFile(gameFileName(g.setup, g.createdAt), gameToFile(g)) },
        { name: t.common.delete, confirm: t.home.deleteGame, run: () => void remove(g.id) },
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
            <p className={styles.subtitle}>{t.home.subtitle}</p>
          </header>

          {error && <p className={styles.error}>{error}</p>}

          {last && (
            <section className={`${styles.card} ${styles.lastGame}`} aria-label={t.home.lastGame}>
              <div className={styles.cardMain}>
                <div className={styles.cardText}>
                  <h2 className={styles.cardTitle}>{last.setup.quest.title}</h2>
                  <p>{party(t, last)}</p>
                  <p className={styles.meta}>{gameStatus(t, last)}</p>
                </div>
                <button type="button" className={`${styles.primary} ${styles.big}`} onClick={() => open(last.id)}>
                  {t.common.continue}
                </button>
                {more(last)}
              </div>
            </section>
          )}

          {games && (
            <div className={styles.pair}>
              <button type="button" className={last ? undefined : `${styles.primary} ${styles.big}`} onClick={onNewGame}>
                {t.home.newGame}
              </button>
              <button type="button" onClick={onQuests}>
                {t.home.quests}
              </button>
            </div>
          )}

          <section className={styles.section}>
            <div className={styles.row}>
              <h2 className={styles.grow}>{last ? t.home.otherSavedGames : t.home.savedGames}</h2>
              <ImportButton label={t.common.import} report={imported} onFiles={importFiles} />
            </div>
            {games && others.length === 0 && <p className={styles.hint}>{last ? t.home.noOtherSavedGames : t.home.noSavedGames}</p>}
            <ul className={styles.list}>
              {others.map((g) => (
                <li key={g.id} className={`${styles.item} ${styles.wrap}`}>
                  <div className={styles.grow}>
                    <div className={styles.name}>{g.setup.quest.title}</div>
                    <div className={styles.meta}>{party(t, g)}</div>
                    <div className={styles.meta}>{gameStatus(t, g)}</div>
                  </div>
                  <button type="button" onClick={() => open(g.id)}>
                    {isEnded(g) ? t.home.view : t.common.continue}
                  </button>
                  {more(g)}
                </li>
              ))}
            </ul>
          </section>

          <LanguagePicker />
          <p className={styles.hint}>{t.home.version(__APP_VERSION__)}</p>
        </div>
      </div>
    </div>
  )
}
