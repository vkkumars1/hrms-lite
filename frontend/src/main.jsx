import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { MotionConfig } from 'framer-motion'
import App from './App'
import { ScrollProvider } from './lib/scroll'
import { ToastProvider } from './components/Toast'
import './index.css'

// Providers wrap the whole app once:
// router for pages, smooth scroll, toasts, and MotionConfig which
// turns off animations for users who prefer reduced motion.
ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <MotionConfig reducedMotion="user">
        <ScrollProvider>
          <ToastProvider>
            <App />
          </ToastProvider>
        </ScrollProvider>
      </MotionConfig>
    </BrowserRouter>
  </React.StrictMode>,
)
