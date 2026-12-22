import '@fontsource-variable/inter/opsz.css'
import '../ui/base.css'
import './popup.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Popup } from './Popup.jsx'

// Over a page (public/panel.js) the glass is behind this frame, so the page here is clear.
if (window.parent !== window) document.documentElement.classList.add('over')

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Popup />
  </StrictMode>,
)
