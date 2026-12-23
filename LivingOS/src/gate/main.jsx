import '@fontsource-variable/inter/opsz.css'
import '../ui/base.css'
import '../newtab/wallpaper.css'
import './gate.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Gate } from './Gate.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Gate />
  </StrictMode>,
)
