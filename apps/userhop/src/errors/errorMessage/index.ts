import type { TFunction } from 'i18next'
import type { CommandError } from '../../bindings/CommandError'
import type { TargetView } from '../../bindings/TargetView'
import { COMMAND_ERROR_KIND } from '../../constants'

/** The text to show for an error; `targets` name the owner of a taken shortcut. */
const errorMessage = (
  t: TFunction,
  error: CommandError,
  targets: readonly TargetView[]
): string => {
  switch (error.kind) {
    case COMMAND_ERROR_KIND.takenByTarget: {
      const owner = targets.find(target => target.uid === error.uid)
      const name = owner?.fullName ?? String(error.uid)
      return t('errors.takenByTarget', { name })
    }
    case COMMAND_ERROR_KIND.autostart:
    case COMMAND_ERROR_KIND.storage:
    case COMMAND_ERROR_KIND.systemSettings:
      return t(`errors.${error.kind}`, { message: error.message })
    default:
      return t(`errors.${error.kind}`)
  }
}

export default errorMessage
