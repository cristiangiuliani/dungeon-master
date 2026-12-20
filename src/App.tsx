import { useState } from 'react'
import type { Quest } from './engine/quest/quest'
import { useGameStore } from './store/gameStore'
import { GameScreen } from './ui/game/GameScreen'
import { HomeScreen } from './ui/menu/HomeScreen'
import { NewGameScreen } from './ui/menu/NewGameScreen'
import { QuestEditor } from './ui/editor/QuestEditor'
import { QuestsScreen } from './ui/menu/QuestsScreen'

type Screen = { name: 'home' } | { name: 'newGame' } | { name: 'quests' } | { name: 'editor'; quest: Quest }

function App() {
  const game = useGameStore((s) => s.game)
  const [screen, setScreen] = useState<Screen>({ name: 'home' })
  const home = () => setScreen({ name: 'home' })
  const quests = () => setScreen({ name: 'quests' })

  if (game) return <GameScreen key={game.id} game={game} />
  switch (screen.name) {
    case 'newGame':
      return <NewGameScreen onBack={home} />
    case 'quests':
      return <QuestsScreen onBack={home} onEdit={(quest) => setScreen({ name: 'editor', quest })} />
    case 'editor':
      return <QuestEditor initial={screen.quest} onBack={quests} />
    case 'home':
      return <HomeScreen onNewGame={() => setScreen({ name: 'newGame' })} onQuests={quests} />
  }
}

export default App
