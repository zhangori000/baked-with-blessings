'use client'

import { useState } from 'react'

import type { SceneTone } from '@/components/scenery/menuHeroScenery'
import { ScenePicker } from '@/components/scenery/ScenePicker'
import { usePersistentMenuSceneTone } from '@/components/scenery/usePersistentMenuSceneTone'
import { BakeryAction } from '@/design-system/bakery'

/** The site's own header is hidden on this page, so the scenery choice lives here. */
export function PitchScenery({ initialTone }: { initialTone: SceneTone }) {
  const [tone, setTone] = usePersistentMenuSceneTone(initialTone)
  const [open, setOpen] = useState(false)

  return (
    <ScenePicker
      activeTone={tone}
      className="pitchScenery"
      onClose={() => setOpen(false)}
      onSelect={setTone}
      open={open}
    >
      <BakeryAction
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((current) => !current)}
        size="sm"
        type="button"
        variant="secondary"
      >
        Change scenery
      </BakeryAction>
    </ScenePicker>
  )
}
