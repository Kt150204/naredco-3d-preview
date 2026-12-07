import { createRoot } from 'react-dom/client'
import '@fontsource/jost/400.css'
import '@fontsource/jost/500.css'
import '@fontsource/jost/600.css'
import './styles.css'
import App from './App'
import { useStore } from './store'

// for automated checks / debugging: window.__viewer.getState()
window.__viewer = useStore

// keep pinch / double-tap for the 3D view (iOS Safari)
document.addEventListener('gesturestart', (e) => e.preventDefault())
document.addEventListener('dblclick', (e) => e.preventDefault(), { passive: false })

createRoot(document.getElementById('root')).render(<App />)
