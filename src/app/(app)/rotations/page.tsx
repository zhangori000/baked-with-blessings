import { RotationsShowcase } from '@/app/(app)/RotationsShowcase'
import { getHolidayNotice } from '@/features/holiday/holidaySpecial'
import { buildStaticMetadata } from '@/utilities/buildStaticMetadata'

// A function, not a constant, so the holiday title drops back to the regular
// one on its own after the run's end date.
export function generateMetadata() {
  const holiday = getHolidayNotice()

  return buildStaticMetadata({
    description: holiday
      ? `Four holiday cookie flavors from Baked with Blessings, available ${holiday.navNote}. ${holiday.deadline}.`
      : 'Browse this week’s specials in the animated Baked with Blessings showcase.',
    path: '/rotations',
    title: holiday ? holiday.navLabel : 'Specials of the Week',
  })
}

export default function RotationsPage() {
  return <RotationsShowcase />
}
