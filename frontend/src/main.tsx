import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

// StrictMode is left off: it mounts effects twice in development, which makes
// html5-qrcode start two camera streams on the Scan page.
createRoot(document.getElementById('root')!).render(<App />)
