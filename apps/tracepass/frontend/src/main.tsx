import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { Notifications } from './components/Notifications'
import { locale, t } from './i18n'

document.documentElement.lang = locale
document.title = t('TracePass | Rastreabilidade Empresarial')

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Notifications><App /></Notifications>
  </StrictMode>,
)
