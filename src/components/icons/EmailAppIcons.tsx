import type { ComponentProps } from 'react'

/* Lucide has no Gmail or Outlook marks, so these are drawn with its line weight. */

const strokes = {
  'aria-hidden': true,
  fill: 'none',
  stroke: 'currentColor',
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  strokeWidth: 2,
  viewBox: '0 0 24 24',
} as const

export function GmailIcon(props: ComponentProps<'svg'>) {
  return (
    <svg {...strokes} {...props}>
      <path d="M6.5 19H4a2 2 0 0 1-2-2V7.6c0-2 2.3-3.2 3.9-2L12 10.2l6.1-4.6c1.6-1.2 3.9 0 3.9 2V17a2 2 0 0 1-2 2h-2.5" />
      <path d="M6.5 19v-8.3l5.5 4.1 5.5-4.1V19" />
    </svg>
  )
}

export function OutlookIcon(props: ComponentProps<'svg'>) {
  return (
    <svg {...strokes} {...props}>
      <rect height="10" rx="2" width="10" x="2" y="7" />
      <circle cx="7" cy="12" r="2" />
      <path d="M9 7V6a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2v-1" />
      <path d="m12 10.5 4 2.5 6-4" />
    </svg>
  )
}
