import { useEffect, useState, type KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import type { CommandError } from '../../bindings/CommandError'
import type { TargetView } from '../../bindings/TargetView'
import { COMMAND_ERROR_KIND, RECORDING_KIND } from '../../constants'
import { errorMessage } from '../../errors'
import ipc from '../../ipc'
import { formatShortcut, fromKeyboardEvent } from '../../shortcut'

type Props = {
  /** The target's name, for screen readers. */
  name: string
  shortcut: string | null
  targets: readonly TargetView[]
  onChange: (shortcut: string | null) => Promise<CommandError | null>
}

// Click, then press the keys. Esc or leaving the field stops without a change.
const ShortcutField = ({ name, shortcut, targets, onChange }: Props) => {
  const { t } = useTranslation()
  const [recording, setRecording] = useState(false)
  const [error, setError] = useState<CommandError | null>(null)

  // No shortcut may switch while one is being typed.
  useEffect(() => {
    if (!recording) {
      return
    }
    void ipc.pauseShortcuts(true)
    return () => {
      void ipc.pauseShortcuts(false)
    }
  }, [recording])

  const save = async (next: string | null) => {
    setRecording(false)
    setError(await onChange(next))
  }

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (!recording) {
      return
    }
    event.preventDefault()
    const result = fromKeyboardEvent(event.nativeEvent)
    switch (result.kind) {
      case RECORDING_KIND.pending:
        return
      case RECORDING_KIND.cancel:
        setRecording(false)
        return
      case RECORDING_KIND.modifierRequired:
        setRecording(false)
        setError({ kind: COMMAND_ERROR_KIND.modifierRequired })
        return
      case RECORDING_KIND.shortcut:
        void save(result.shortcut)
    }
  }

  const label = recording
    ? t('settings.shortcutRecording')
    : shortcut
      ? formatShortcut(shortcut)
      : t('settings.shortcutNone')

  return (
    <div className='flex flex-col items-end'>
      <div className='flex items-center gap-1'>
        <button
          type='button'
          aria-label={t('settings.shortcutFor', { name })}
          aria-pressed={recording}
          onClick={() => {
            setError(null)
            setRecording(true)
          }}
          onKeyDown={onKeyDown}
          onBlur={() => setRecording(false)}
          className={[
            'min-w-32 rounded-md border border-black/25 bg-[#f6f6f6] px-2.5 py-0.5 text-center dark:border-white/15 dark:bg-[#46464a]',
            recording
              ? 'outline-accent outline-2 outline-offset-1'
              : shortcut
                ? 'tracking-wider'
                : 'opacity-70',
          ].join(' ')}
        >
          {label}
        </button>
        <button
          type='button'
          aria-label={t('settings.shortcutClear', { name })}
          disabled={!shortcut}
          onClick={() => void save(null)}
          className='px-1 opacity-50 disabled:opacity-15'
        >
          ⌫
        </button>
      </div>
      {error && (
        <p
          role='alert'
          className='mt-1 text-[11px] text-red-600 dark:text-red-400'
        >
          {errorMessage(t, error, targets)}
        </p>
      )}
    </div>
  )
}

export default ShortcutField
