import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { SettingsView } from '../../bindings/SettingsView'
import { isCommandError } from '../../errors'
import ipc from '../../ipc'
import type { Apply } from '../../types'
import GeneralSection from '../GeneralSection'
import TargetsSection from '../TargetsSection'

// The whole settings window. It shows nothing until UserHop has said which
// language to speak, so no text appears in the wrong one first.
const SettingsWindow = () => {
  const { i18n } = useTranslation()
  const [view, setView] = useState<SettingsView | null>(null)

  const show = useCallback(
    async (next: SettingsView) => {
      await i18n.changeLanguage(next.locale)
      document.documentElement.lang = next.locale
      setView(next)
    },
    [i18n]
  )

  useEffect(() => {
    void ipc.getSettings().then(show)
  }, [show])

  const apply: Apply = useCallback(
    async action => {
      try {
        await show(await action())
        return null
      } catch (error) {
        if (isCommandError(error)) {
          return error
        }
        throw error
      }
    },
    [show]
  )

  if (!view) {
    return null
  }
  return (
    <main className='bg-window dark:bg-window-dark min-h-screen px-5 pt-4 pb-5 font-sans text-[13px] leading-normal text-[#1d1d1f] dark:text-[#f2f2f2]'>
      <GeneralSection view={view} apply={apply} />
      <TargetsSection view={view} apply={apply} />
    </main>
  )
}

export default SettingsWindow
