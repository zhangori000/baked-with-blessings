'use client'

import {
  HolidayInboxFeature,
  isFeaturedHolidayNote,
} from '@/components/holiday/HolidayInboxFeature'
import { BakeryPressable } from '@/design-system/bakery'
import { cn } from '@/utilities/cn'
import { type KeyboardEvent, useId, useMemo, useState } from 'react'

import { BackGlyph, PinGlyph } from './HeaderGlyphs'

type InboxItem = {
  id?: null | string
  message: string
  pinned?: boolean | null
  postedOn?: null | string
  title: string
}

type Props = {
  items: InboxItem[]
  onClose: () => void
}

type Tab = 'pinned' | 'updates'

const signoffName = 'Baked with Blessings'

const tabLabels: Record<Tab, string> = { pinned: 'Pinned', updates: 'Updates' }

function previewOf(message: string) {
  const compact = message.replace(/\s+/g, ' ').trim()
  if (compact.length <= 72) return compact
  return `${compact.slice(0, 69).trim()}…`
}

function formatPostedOn(value?: null | string) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

function sortInbox(items: InboxItem[]) {
  return [...items].sort((left, right) => {
    if (Boolean(left.pinned) !== Boolean(right.pinned)) {
      return left.pinned ? -1 : 1
    }

    const leftTime = left.postedOn ? Date.parse(left.postedOn) : 0
    const rightTime = right.postedOn ? Date.parse(right.postedOn) : 0
    return rightTime - leftTime
  })
}

export function AnnouncementsInbox({ items, onClose }: Props) {
  const [selectedId, setSelectedId] = useState<string | null>(null)
  // News first: the inbox opens on Updates, where new notes land.
  const [tab, setTab] = useState<Tab>('updates')
  const tabIdBase = useId()

  const rows = useMemo(() => sortInbox(items ?? []), [items])
  const idOf = (entry: InboxItem) => entry.id || String(rows.indexOf(entry))
  const groups: Record<Tab, InboxItem[]> = {
    pinned: rows.filter((row) => row.pinned),
    // The holiday note leads Updates while the run is on.
    updates: rows
      .filter((row) => !row.pinned)
      .sort(
        (left, right) => Number(isFeaturedHolidayNote(right)) - Number(isFeaturedHolidayNote(left)),
      ),
  }
  const tabs = (['updates', 'pinned'] as const).filter((value) => groups[value].length > 0)
  const activeTab = tabs.includes(tab) ? tab : (tabs[0] ?? 'updates')
  const selected = rows.find((item) => idOf(item) === selectedId) ?? null
  const showDetail = Boolean(selected)

  const onTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    const next = tabs[(tabs.indexOf(activeTab) + 1) % tabs.length]
    if (!next) return
    setTab(next)
    document.getElementById(`${tabIdBase}-tab-${next}`)?.focus()
  }

  const renderRow = (entry: InboxItem) => {
    const rowId = idOf(entry)
    const posted = formatPostedOn(entry.postedOn)

    if (isFeaturedHolidayNote(entry)) {
      return (
        <li key={rowId}>
          <HolidayInboxFeature
            message={entry.message}
            onOpen={() => setSelectedId(rowId)}
            title={entry.title}
          />
        </li>
      )
    }

    return (
      <li key={rowId}>
        <button
          className={cn('announcementsInboxRow', entry.pinned && 'is-pinned')}
          onClick={() => setSelectedId(rowId)}
          type="button"
        >
          <span className="announcementsInboxRowMark" aria-hidden="true">
            {entry.pinned ? (
              <PinGlyph className="announcementsInboxPin" />
            ) : (
              <span className="announcementsInboxUnread" />
            )}
          </span>
          <span className="announcementsInboxRowCopy">
            <span className="announcementsInboxRowHeadline">
              <strong>{entry.title}</strong>
              {posted ? <time dateTime={entry.postedOn ?? undefined}>{posted}</time> : null}
            </span>
            <span>{previewOf(entry.message)}</span>
          </span>
        </button>
      </li>
    )
  }

  return (
    <div className="announcementsInbox">
      <div className={cn('announcementsInboxTrack', showDetail && 'is-detail')}>
        <div className="announcementsInboxPane announcementsInboxListPane">
          <div className="announcementsInboxHeader">
            <div>
              <p className="announcementsInboxEyebrow">Inbox</p>
              <h2 className="announcementsInboxTitle">From the baker</h2>
            </div>
            <BakeryPressable
              aria-label="Close announcements"
              className="announcementsInboxClose"
              onClick={onClose}
              type="button"
            >
              Close
            </BakeryPressable>
          </div>
          {rows.length ? (
            <>
              {tabs.length > 1 ? (
                <div aria-label="Inbox sections" className="announcementsInboxTabs" role="tablist">
                  {tabs.map((value) => (
                    <button
                      aria-controls={`${tabIdBase}-panel-${value}`}
                      aria-selected={value === activeTab}
                      className={cn('announcementsInboxTab', value === activeTab && 'is-active')}
                      id={`${tabIdBase}-tab-${value}`}
                      key={value}
                      onClick={() => setTab(value)}
                      onKeyDown={onTabKeyDown}
                      role="tab"
                      tabIndex={value === activeTab ? 0 : -1}
                      type="button"
                    >
                      {tabLabels[value]}
                      <span className="announcementsInboxTabCount">{groups[value].length}</span>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="announcementsInboxGroupLabel">{tabLabels[activeTab]}</p>
              )}
              <ul
                aria-labelledby={tabs.length > 1 ? `${tabIdBase}-tab-${activeTab}` : undefined}
                className="announcementsInboxRows"
                id={`${tabIdBase}-panel-${activeTab}`}
                role={tabs.length > 1 ? 'tabpanel' : undefined}
              >
                {groups[activeTab].map(renderRow)}
              </ul>
            </>
          ) : (
            <p className="announcementsInboxEmpty">Nothing new right now. Check back soon.</p>
          )}
        </div>

        <div className="announcementsInboxPane announcementsInboxDetailPane">
          {selected ? (
            <>
              <BakeryPressable
                className="announcementsInboxBack"
                onClick={() => setSelectedId(null)}
                type="button"
              >
                <BackGlyph className="h-4 w-4" />
                <span>Back</span>
              </BakeryPressable>
              <p className="announcementsInboxDetailMeta">
                {selected.pinned ? (
                  <span className="announcementsInboxDetailPin">
                    <PinGlyph className="announcementsInboxPin" />
                    Pinned
                  </span>
                ) : null}
                {selected.postedOn ? (
                  <time dateTime={selected.postedOn}>{formatPostedOn(selected.postedOn)}</time>
                ) : null}
              </p>
              <h2 className="announcementsInboxDetailTitle">{selected.title}</h2>
              <p className="announcementsInboxDetailMessage">{selected.message}</p>
              <p className="announcementsInboxSignoff">
                Sincerely,
                <span className="announcementsInboxSignoffName">{signoffName}</span>
              </p>
            </>
          ) : null}
        </div>
      </div>
    </div>
  )
}
