import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/grenze/latin-500.css'
import '@fontsource/grenze/latin-500-italic.css'
import '@fontsource/grenze/latin-600.css'
import '@fontsource/grenze/latin-ext-500.css'
import '@fontsource/grenze/latin-ext-600.css'
import '@fontsource-variable/grenze-gotisch/wght.css'
import './index.css'
import App from './App.tsx'
import { ErrorBoundary } from './ui/ErrorBoundary'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)
