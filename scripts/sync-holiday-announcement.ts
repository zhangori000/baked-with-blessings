import { loadScriptEnv } from './lib/load-script-env'

loadScriptEnv()

import {
  buildHolidayAnnouncement,
  HOLIDAY_ANNOUNCEMENT_TITLE,
} from '../src/features/holiday/holidayAnnouncement'
import { isHolidaySpecialActive } from '../src/features/holiday/holidaySpecial'

/**
 * Posts the holiday specials note to the Announcements inbox, or refreshes it.
 * Every other note the owner has written is left exactly as it is: this never
 * replaces the list (unlike `pnpm sync:announcement`, which does).
 *
 *   pnpm sync:holiday-announcement                                  (local Docker DB)
 *   vercel env run -e preview -- pnpm sync:holiday-announcement
 *   vercel env run -e production -- pnpm sync:holiday-announcement
 *
 * Safe to run more than once. The note is found by its title:
 *   - no holiday note yet      -> adds it at the top of the list
 *   - holiday note is there    -> rewrites that one note from the repo text
 *     (src/features/holiday/holidayAnnouncement.ts), so an edit made to it in
 *     the admin panel is overwritten; edit the repo text instead
 *   - holiday run is over (switch off, or past the end date in
 *     src/features/holiday/holidaySpecial.ts) -> hides the note by archiving
 *     it, and adds nothing
 */

const destroyWithTimeout = async (destroy: () => Promise<void>) => {
  await Promise.race([
    destroy(),
    new Promise<void>((resolve) => {
      setTimeout(() => {
        console.warn('Payload shutdown timed out after 2s. Forcing process exit.')
        resolve()
      }, 2000)
    }),
  ])
}

const run = async () => {
  const { getPayload } = await import('payload')
  const { default: config } = await import('../src/payload.config')
  const payload = await getPayload({ config })

  try {
    const current = await payload.findGlobal({
      slug: 'announcements',
      depth: 0,
      overrideAccess: true,
    })
    const items = current.items ?? []
    const isHolidayNote = (item: (typeof items)[number]) =>
      typeof item.title === 'string' && item.title.trim() === HOLIDAY_ANNOUNCEMENT_TITLE
    const existing = items.find(isHolidayNote)
    const isRunOn = isHolidaySpecialActive()

    if (!isRunOn) {
      if (!existing || existing.archived) {
        console.log('Holiday run is over and no holiday note is showing. Nothing changed.')
        return
      }

      await payload.updateGlobal({
        slug: 'announcements',
        data: {
          items: items.map((item) => (isHolidayNote(item) ? { ...item, archived: true } : item)),
        },
        depth: 0,
        overrideAccess: true,
      })
      console.log('Holiday run is over: archived the holiday note. Other notes untouched.')
      return
    }

    const note = buildHolidayAnnouncement()

    if (
      existing &&
      existing.message === note.message &&
      Boolean(existing.pinned) === note.pinned &&
      Boolean(existing.archived) === note.archived
    ) {
      console.log('Holiday note is already up to date. Nothing changed.')
      return
    }

    await payload.updateGlobal({
      slug: 'announcements',
      data: {
        items: existing
          ? // Keep the row's id and its posted date; refresh the rest.
            items.map((item) =>
              isHolidayNote(item)
                ? { ...item, ...note, postedOn: item.postedOn ?? note.postedOn }
                : item,
            )
          : [note, ...items],
      },
      depth: 0,
      overrideAccess: true,
    })

    console.log(
      existing
        ? 'Refreshed the holiday note. Other notes untouched.'
        : `Added the holiday note ("${note.title}"). Other notes untouched.`,
    )
  } finally {
    await destroyWithTimeout(() => payload.destroy())
  }
}

void run()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error)
    process.exit(1)
  })
