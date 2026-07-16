import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './i18n'
import './index.css'
import App from './App.tsx'
import { ColorModeProvider } from './context/ColorModeContext'
import { QuickAddProvider } from './context/QuickAddContext'
import { AppDataProvider } from './context/AppDataContext'
import { AuthProvider } from './context/AuthContext'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ColorModeProvider>
      <AuthProvider>
        <AppDataProvider>
          <QuickAddProvider>
            <App />
          </QuickAddProvider>
        </AppDataProvider>
      </AuthProvider>
    </ColorModeProvider>
  </StrictMode>,
)
