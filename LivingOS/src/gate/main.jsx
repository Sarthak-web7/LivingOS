import '@fontsource-variable/geist'
import '@fontsource-variable/geist-mono'
import '../ui/base.css'
import './gate.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Gate } from './Gate.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Gate />
  </StrictMode>,
)
