import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { I18nextProvider } from 'react-i18next'
import SettingsWindow from './components/SettingsWindow'
import i18n from './i18n'
import './index.css'

const root = document.getElementById('root')
if (root) {
  createRoot(root).render(
    <StrictMode>
      <I18nextProvider i18n={i18n}>
        <SettingsWindow />
      </I18nextProvider>
    </StrictMode>
  )
}
