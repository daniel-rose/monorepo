import { AVATAR_COLOR } from '../../constants'

type Props = {
  uid: number
  name: string
  gone?: boolean
}

const GONE_COLOR = '#9a9a9a'
const INITIALS = 2

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .map(part => part[0]?.toUpperCase())
    .join('')
    .slice(0, INITIALS)

// The account's initials on a colour that stays the same for the account.
const Avatar = ({ uid, name, gone = false }: Props) => (
  <span
    aria-hidden='true'
    className='grid size-7 flex-none place-items-center rounded-full text-[11px] font-semibold text-white'
    style={{
      backgroundColor: gone
        ? GONE_COLOR
        : AVATAR_COLOR[uid % AVATAR_COLOR.length],
    }}
  >
    {initials(name)}
  </span>
)

export default Avatar
