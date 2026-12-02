import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './tester.css'
import Tester from './Tester.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Tester />
  </StrictMode>,
)
