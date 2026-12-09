import { cn } from '@/utilities/cn'

/**
 * The one small mark of the holiday run: an evergreen sprig, drawn in the
 * current text color so it follows whatever scenery or theme it sits on.
 * Decorative only; the words next to it carry the meaning.
 */
export function HolidayMark({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      className={cn('holidayMark', className)}
      fill="none"
      focusable="false"
      stroke="currentColor"
      strokeLinecap="round"
      strokeWidth="1.5"
      viewBox="0 0 16 16"
    >
      <path d="M8 14.6V2.4" />
      <path d="M8 5.8 5.4 3.7M8 5.8l2.6-2.1" />
      <path d="M8 9.1 4.4 6.4M8 9.1l3.6-2.7" />
      <path d="M8 12.4 3.4 9.2M8 12.4l4.6-3.2" />
    </svg>
  )
}
