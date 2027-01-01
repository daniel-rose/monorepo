import { useEffect, useRef, type KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import type { AddableAccount } from '../../bindings/AddableAccount'
import { CANCEL_CODE } from '../../constants'
import { formatShortcut } from '../../shortcut'

type Props = {
  addable: readonly AddableAccount[]
  onAdd: (uid: number) => void
  onClose: () => void
}

// The accounts that can become a target, each with the shortcut it would get.
const AddTargetMenu = ({ addable, onAdd, onClose }: Props) => {
  const { t } = useTranslation()
  const first = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    first.current?.focus()
  }, [])

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.code === CANCEL_CODE) {
      event.stopPropagation()
      onClose()
    }
  }

  return (
    // Esc reaches the menu from its focused items.
    <div
      role='menu'
      tabIndex={-1}
      aria-label={t('settings.addTarget')}
      onKeyDown={onKeyDown}
      className='absolute bottom-7 left-0 z-20 min-w-56 rounded-lg bg-[#f6f6f8] p-1 shadow-[0_10px_30px_rgba(0,0,0,0.25),0_0_0_0.5px_rgba(0,0,0,0.2)] dark:bg-[#323236]'
    >
      {addable.length === 0 ? (
        <p className='px-2.5 py-1 opacity-60'>{t('settings.noAccountsLeft')}</p>
      ) : (
        addable.map(({ account, suggestion }, index) => (
          <button
            key={account.uid}
            ref={index === 0 ? first : undefined}
            type='button'
            role='menuitem'
            onClick={() => onAdd(account.uid)}
            className='hover:bg-accent focus:bg-accent flex w-full justify-between gap-6 rounded-[5px] px-2.5 py-1 text-left whitespace-nowrap outline-none hover:text-white focus:text-white'
          >
            {account.fullName}
            <span className='tracking-wider opacity-60'>
              {suggestion ? formatShortcut(suggestion) : ''}
            </span>
          </button>
        ))
      )}
    </div>
  )
}

export default AddTargetMenu
