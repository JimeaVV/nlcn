import './app/polyfills'
import './styles/base.css'
import './ui/ui.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { readMark } from './app/device'
import { startNavigation } from './app/nav'
import { applyPreferences } from './app/preferences'
import { openStore } from './app/store'
// Chrome offers to install the app once, before Settings is loaded.
import './screens/settings/install'

applyPreferences()

const opened = await openStore()
startNavigation(readMark('opened') || opened.imported === 'imported' ? 'today' : 'opening')
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App opened={opened} />
  </StrictMode>,
)

if (import.meta.env.PROD) navigator.serviceWorker?.register('/sw.js').catch(console.error)
