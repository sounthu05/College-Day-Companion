// Must stay first: it starts Firebase Auth's start-up check before the rest of the
// app code is evaluated (see services/authInit.js).
import './services/authInit'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/index.css'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
