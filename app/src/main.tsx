import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { MotionConfig } from 'framer-motion'
// Self-hosted faces (spec 2026-10-18-redesign-inchiostro §4.2): no request to a third-party font server.
import '@fontsource-variable/eb-garamond/wght.css'
import '@fontsource-variable/eb-garamond/wght-italic.css'
import '@fontsource-variable/inter'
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
import { startTextWidth } from './utils/textWidth'

// A page loaded with its route, opened by its address: its code is fetched beside the sign-in check, not after it.
preparePage(window.location.pathname)

startScrivaniaSpike()
startTextWidth()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* Reduced motion for every Framer animation, also the ones that do not ask (16 files): transforms and layout stop, opacity stays. */}
    <MotionConfig reducedMotion="user">
      <App />
    </MotionConfig>
  </StrictMode>,
)
