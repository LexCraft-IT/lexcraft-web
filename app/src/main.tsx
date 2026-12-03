import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// Self-hosted faces (spec 2026-10-18-redesign-inchiostro §4.2): no request to a third-party font server.
import '@fontsource-variable/newsreader/opsz.css'
import '@fontsource-variable/newsreader/opsz-italic.css'
import '@fontsource-variable/schibsted-grotesk'
import '@fontsource-variable/geist-mono'
import './index.css'
// Spike (scrivania): the trial layouts' stylesheet and their switch. Not for develop.
import './spike/scrivania.css'
import './spike/banco.css'
import './spike/cartelle.css'
import './spike/pila.css'
import './spike/island-motion.css'
import { startScrivaniaSpike } from './spike/variante'
import App from './App.tsx'
import { preparePage } from './pageCode'

// A page loaded with its route, opened by its address: its code is fetched beside the sign-in check, not after it.
preparePage(window.location.pathname)

startScrivaniaSpike()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
