import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { CommandError } from '../../bindings/CommandError'
import type { SettingsView } from '../../bindings/SettingsView'
import { LANGUAGE_NAME, LANGUAGE_SETTING } from '../../constants'
import { errorMessage } from '../../errors'
import ipc from '../../ipc'
import type { Apply } from '../../types'
import Section from '../Section'

type Props = {
  view: SettingsView
  apply: Apply
}

const LANGUAGE_SELECT_ID = 'language'
const LANGUAGES = Object.values(LANGUAGE_SETTING)

// Launch at login, language, and the hint to confirm switches with Touch ID.
const GeneralSection = ({ view, apply }: Props) => {
  const { t } = useTranslation()
  const [error, setError] = useState<CommandError | null>(null)

  const run = async (action: () => Promise<SettingsView>) => {
    setError(await apply(action))
  }

  const changeLanguage = (value: string) => {
    const language = LANGUAGES.find(candidate => candidate === value)
    if (language) {
      void run(() => ipc.setLanguage(language))
    }
  }

  const openTouchIdSettings = () =>
    void run(async () => {
      await ipc.openTouchIdSettings()
      return view
    })

  return (
    <Section title={t('settings.general')}>
      <div className='flex min-h-10 items-center px-3 py-2'>
        <label className='flex items-center gap-2'>
          <input
            type='checkbox'
            checked={view.autostart}
            onChange={event =>
              void run(() => ipc.setAutostart(event.target.checked))
            }
            className='accent-accent size-3.5'
          />
          {t('settings.autostart')}
        </label>
      </div>
      <div className='flex min-h-10 items-center justify-between px-3 py-2'>
        <label htmlFor={LANGUAGE_SELECT_ID}>{t('settings.language')}</label>
        <select
          id={LANGUAGE_SELECT_ID}
          value={view.language}
          onChange={event => changeLanguage(event.target.value)}
          className='rounded-md border border-black/25 bg-white px-1.5 py-0.5 dark:border-white/20 dark:bg-[#46464a]'
        >
          {LANGUAGES.map(language => (
            <option key={language} value={language}>
              {language === LANGUAGE_SETTING.system
                ? t('settings.languageSystem')
                : LANGUAGE_NAME[language]}
            </option>
          ))}
        </select>
      </div>
      <div className='flex items-start justify-between gap-3 px-3 py-2.5'>
        <div className='flex gap-2.5'>
          <span aria-hidden='true' className='text-xl leading-none'>
            ☝︎
          </span>
          <div>
            <p className='font-semibold'>{t('settings.touchIdTitle')}</p>
            <p className='opacity-80'>{t('settings.touchIdText')}</p>
          </div>
        </div>
        <button
          type='button'
          onClick={openTouchIdSettings}
          className='rounded-md border border-black/25 bg-white px-2.5 py-0.5 whitespace-nowrap dark:border-white/15 dark:bg-[#55555a]'
        >
          {t('settings.touchIdOpen')}
        </button>
      </div>
      {error && (
        <p
          role='alert'
          className='px-3 py-2 text-[11px] text-red-600 dark:text-red-400'
        >
          {errorMessage(t, error, view.targets)}
        </p>
      )}
    </Section>
  )
}

export default GeneralSection
