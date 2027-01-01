import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { CommandError } from '../../bindings/CommandError'
import type { SettingsView } from '../../bindings/SettingsView'
import { errorMessage } from '../../errors'
import ipc from '../../ipc'
import type { Apply } from '../../types'
import AddTargetMenu from '../AddTargetMenu'
import Section from '../Section'
import TargetRow from '../TargetRow'

type Props = {
  view: SettingsView
  apply: Apply
}

/** A click that moves less than this many pixels selects instead of dragging. */
const DRAG_DISTANCE = 4

// The targets in the person's order, with + and − below, as in System Settings.
const TargetsSection = ({ view, apply }: Props) => {
  const { t } = useTranslation()
  const [selected, setSelected] = useState<number | null>(null)
  const [adding, setAdding] = useState(false)
  const [error, setError] = useState<CommandError | null>(null)
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: DRAG_DISTANCE },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  )
  const uids = view.targets.map(target => target.uid)

  const run = async (action: () => Promise<SettingsView>) => {
    setError(await apply(action))
  }

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) {
      return
    }
    const order = arrayMove(
      uids,
      uids.indexOf(Number(active.id)),
      uids.indexOf(Number(over.id))
    )
    void run(() => ipc.reorderTargets(order))
  }

  const add = (uid: number) => {
    setAdding(false)
    setSelected(uid)
    void run(() => ipc.addTarget(uid))
  }

  const remove = () => {
    if (selected === null) {
      return
    }
    setSelected(null)
    void run(() => ipc.removeTarget(selected))
  }

  return (
    <Section title={t('settings.targets')}>
      {view.targets.length === 0 ? (
        <p className='px-3 py-6 text-center opacity-60'>
          {t('settings.targetsEmpty')}
        </p>
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={onDragEnd}
        >
          <SortableContext items={uids} strategy={verticalListSortingStrategy}>
            <ul className='divide-y divide-black/10 dark:divide-white/10'>
              {view.targets.map(target => (
                <TargetRow
                  key={target.uid}
                  target={target}
                  targets={view.targets}
                  selected={selected === target.uid}
                  onSelect={() => setSelected(target.uid)}
                  onShortcutChange={shortcut =>
                    apply(() => ipc.setShortcut(target.uid, shortcut))
                  }
                />
              ))}
            </ul>
          </SortableContext>
        </DndContext>
      )}
      <div className='relative flex'>
        <button
          type='button'
          aria-label={t('settings.addTarget')}
          aria-expanded={adding}
          onClick={() => setAdding(open => !open)}
          className='h-6 w-7 border-r border-black/10 text-base dark:border-white/10'
        >
          +
        </button>
        <button
          type='button'
          aria-label={t('settings.removeTarget')}
          disabled={selected === null}
          onClick={remove}
          className='h-6 w-7 border-r border-black/10 text-base disabled:opacity-30 dark:border-white/10'
        >
          −
        </button>
        {adding && (
          <AddTargetMenu
            addable={view.addable}
            onAdd={add}
            onClose={() => setAdding(false)}
          />
        )}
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

export default TargetsSection
