import { RotationsShowcase } from '@/app/(app)/RotationsShowcase'
import { getHolidayNotice } from '@/features/holiday/holidaySpecial'
import { buildStaticMetadata } from '@/utilities/buildStaticMetadata'

// The page's name, in its title and as its main heading. A function, not a constant, so
// the holiday name drops back to the regular one on its own after the run's end date.
const pageTitle = () => getHolidayNotice()?.navLabel ?? 'Specials of the Week'

export function generateMetadata() {
  const holiday = getHolidayNotice()

  return buildStaticMetadata({
    description: holiday
      ? `Four holiday cookie flavors from Baked with Blessings, available ${holiday.navNote}. ${holiday.deadline}.`
      : 'Browse this week’s specials in the animated Baked with Blessings showcase.',
    path: '/rotations',
    title: pageTitle(),
  })
}

export default function RotationsPage() {
  return <RotationsShowcase heading={pageTitle()} />
}
