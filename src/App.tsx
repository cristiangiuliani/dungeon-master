import { useState } from 'react'
import { useGameStore } from './store/gameStore'
import { GameScreen } from './ui/GameScreen'
import { HomeScreen } from './ui/HomeScreen'
import { NewGameScreen } from './ui/NewGameScreen'

function App() {
  const game = useGameStore((s) => s.game)
  const [creating, setCreating] = useState(false)

  if (game) return <GameScreen game={game} />
  if (creating) return <NewGameScreen onBack={() => setCreating(false)} />
  return <HomeScreen onNewGame={() => setCreating(true)} />
}

export default App
