import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/instrument-sans/standard.css'
import './popup.css'
import Popup from './Popup.jsx'
import { applyTheme, readTheme } from './theme.js'

// Before the first render, so the panel opens in the right theme.
applyTheme(readTheme())

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Popup />
  </StrictMode>,
)
