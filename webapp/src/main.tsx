import './app/polyfills'
import './styles/base.css'
import './ui/ui.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { startNavigation } from './app/nav'
import { applyPreferences } from './app/preferences'
import { openStore } from './app/store'
// Chrome offers to install the app once, before Settings is loaded.
import './screens/settings/install'

applyPreferences()

// A tab left open over a new version asks for chunks that are gone.
addEventListener('vite:preloadError', (event) => {
  const last = Number(sessionStorage.getItem('macrorunner.reloaded') ?? 0)
  if (Date.now() - last < 60_000) return
  event.preventDefault()
  sessionStorage.setItem('macrorunner.reloaded', String(Date.now()))
  location.reload()
})

const opened = await openStore()
startNavigation(localStorage.getItem('macrorunner.opened') || opened.imported === 'imported' ? 'today' : 'opening')
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App opened={opened} />
  </StrictMode>,
)

if (import.meta.env.PROD) navigator.serviceWorker?.register('/sw.js').catch(console.error)
