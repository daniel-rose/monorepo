import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { useTranslation } from 'react-i18next'
import type { CommandError } from '../../bindings/CommandError'
import type { TargetView } from '../../bindings/TargetView'
import Avatar from '../Avatar'
import ShortcutField from '../ShortcutField'

type Props = {
  target: TargetView
  targets: readonly TargetView[]
  selected: boolean
  onSelect: () => void
  onShortcutChange: (shortcut: string | null) => Promise<CommandError | null>
}

// One target: drag handle, account and shortcut. A removed account stays listed,
// crossed out, until the person removes the target.
const TargetRow = ({
  target,
  targets,
  selected,
  onSelect,
  onShortcutChange,
}: Props) => {
  const { t } = useTranslation()
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: target.uid })
  const gone = target.account === null

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={[
        'flex min-h-11 items-center gap-3 px-3 py-2',
        selected ? 'bg-accent/10' : '',
        isDragging ? 'relative z-10 opacity-60' : '',
      ].join(' ')}
    >
      <button
        type='button'
        ref={setActivatorNodeRef}
        aria-label={t('settings.dragHandle', { name: target.fullName })}
        className='cursor-grab px-0.5 text-sm tracking-[-2px] opacity-35'
        {...attributes}
        {...listeners}
      >
        ⋮⋮
      </button>
      <button
        type='button'
        aria-pressed={selected}
        onClick={onSelect}
        className='flex min-w-0 flex-1 items-center gap-2.5 text-left'
      >
        <Avatar uid={target.uid} name={target.fullName} gone={gone} />
        <span className='min-w-0'>
          <span className={gone ? 'line-through opacity-60' : ''}>
            {target.fullName}
          </span>{' '}
          <small
            className={[
              'block text-[11px]',
              gone ? 'text-orange-700 dark:text-orange-400' : 'opacity-55',
            ].join(' ')}
          >
            {target.account?.name ?? t('settings.accountGone')}
          </small>
        </span>
      </button>
      {!gone && (
        <ShortcutField
          name={target.fullName}
          shortcut={target.shortcut}
          targets={targets}
          onChange={onShortcutChange}
        />
      )}
    </li>
  )
}

export default TargetRow
