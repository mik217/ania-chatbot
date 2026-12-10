import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/nunito/400.css'
import '@fontsource/nunito/600.css'
import '@fontsource/nunito/700.css'
import '@fontsource/nunito/800.css'
import './tester.css'
import Tester from './Tester.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Tester />
  </StrictMode>,
)
