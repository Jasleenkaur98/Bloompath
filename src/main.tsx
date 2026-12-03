import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

// Hosted viewers run the app in a sandboxed frame where confirm() is blocked (returns false).
// There, treat confirmations as accepted so stage changes and deletions still work.
try {
  if (window.self !== window.top) window.confirm = () => true
} catch {
  window.confirm = () => true
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
