import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// The worker caches files by name, which only suits a real build. Vite reuses names in development,
// so an old copy there would break the page; remove any that is left over.
if ('serviceWorker' in navigator) {
  if (import.meta.env.PROD) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch((error) => console.warn('Offline mode is not available:', error))
    })
  } else {
    navigator.serviceWorker.getRegistrations().then((all) => all.forEach((one) => one.unregister()))
  }
}
