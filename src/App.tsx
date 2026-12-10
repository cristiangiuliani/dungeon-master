import { create } from 'zustand'
import styles from './App.module.css'

// Temporary placeholder used to verify the toolchain (React, CSS Modules, Zustand).
// It will be replaced by the real app shell.
const useCounter = create<{ count: number; increment: () => void }>((set) => ({
  count: 0,
  increment: () => set((state) => ({ count: state.count + 1 })),
}))

function App() {
  const { count, increment } = useCounter()

  return (
    <main className={styles.app}>
      <h1>Dungeon Designer</h1>
      <button type="button" className={styles.button} onClick={increment}>
        Count is {count}
      </button>
    </main>
  )
}

export default App
