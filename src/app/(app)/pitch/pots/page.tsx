import type { Metadata } from 'next'
import Link from 'next/link'

import { BakeryPageLead, BakeryPageShell, BakeryPageTitle } from '@/design-system/bakery'
import { formatCents } from '@/features/giving-pots/describe'
import { levelGoals } from '@/features/giving-pots/levels'
import { samplePots } from '@/features/giving-pots/sampleWorld'

import { levelFinish, MuseumPot, potKind } from './MuseumPot'
import '../pitch.css'
import './pots.css'

export const metadata: Metadata = {
  description: 'Every giving pot at every level, on one sheet.',
  // A sheet for reviewing the drawings. It is not in the menu or the sitemap.
  robots: { follow: false, index: false },
  title: 'Giving pots, every level',
}

export default function PotSheetPage() {
  return (
    <BakeryPageShell className="pitchPage" tone="transparent" width="wide">
      <BakeryPageTitle>Every pot at every level</BakeryPageTitle>
      <BakeryPageLead>
        Each cause has its own pot, drawn after a kind of pot that museums keep. A pot gets finer
        each time its all-time total passes a goal. <Link href="/pitch">Back to the story</Link>
      </BakeryPageLead>
      <div className="potSheet">
        {samplePots.map((pot) => (
          <section className="potSheetRow" key={pot.id}>
            <h2>{pot.shortName}</h2>
            <p>{potKind[pot.id]}</p>
            <ol className="potSheetLevels">
              {levelGoals.map((goal, index) => (
                <li key={goal}>
                  <MuseumPot cause={pot.id} cents={1800} level={index + 1} />
                  <strong>Level {index + 1}</strong>
                  <span>{levelFinish[index]}</span>
                  <span>
                    {goal === 0 ? 'where a pot starts' : `at ${formatCents(goal)} all time`}
                  </span>
                </li>
              ))}
            </ol>
          </section>
        ))}
      </div>
    </BakeryPageShell>
  )
}
