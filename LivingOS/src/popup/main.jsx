import '@fontsource-variable/geist'
import '@fontsource-variable/geist-mono'
import '../ui/base.css'
import './popup.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Popup } from './Popup.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Popup />
  </StrictMode>,
)
