import type { ReactNode } from 'react'

type Props = {
  title: string
  children: ReactNode
}

// A titled group of rows, like a group in System Settings.
const Section = ({ title, children }: Props) => (
  <section className='mt-4 first:mt-0'>
    <h2 className='mb-2 text-[13px] font-semibold'>{title}</h2>
    <div className='bg-group dark:bg-group-dark divide-y divide-black/10 rounded-lg shadow-[0_0_0_0.5px_rgba(0,0,0,0.12)] dark:divide-white/10 dark:shadow-[0_0_0_0.5px_rgba(255,255,255,0.1)]'>
      {children}
    </div>
  </section>
)

export default Section
