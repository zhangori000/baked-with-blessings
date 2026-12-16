'use client'

import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Facebook,
  Instagram,
  Mail,
  PenLine,
} from 'lucide-react'
import React, { useEffect, useEffectEvent, useRef, useState } from 'react'

import { GmailIcon, OutlookIcon } from '@/components/icons/EmailAppIcons'
import { TikTokIcon } from '@/components/icons/TikTokIcon'
import { bakeryEmail, socialProfiles } from '@/utilities/businessInfo'

import {
  clearHash,
  contactEmailHash,
  contactEmailID,
  contactNoteHash,
  followHashWithoutJump,
} from './contactHashes'
import { computerEmailLinks, emailLinksFor } from './emailApps'

type RowIcon = React.ComponentType<{ className?: string }>

type ContactWay = {
  detail: string
  href: string
  icon: RowIcon
  label: string
  opensNewTab?: boolean
}

const otherWays: ContactWay[] = [
  {
    detail: 'Kayla Luo',
    href: socialProfiles.facebook,
    icon: Facebook,
    label: 'Facebook',
    opensNewTab: true,
  },
  {
    detail: '@_bakedwithblessings',
    href: socialProfiles.instagram,
    icon: Instagram,
    label: 'Instagram',
    opensNewTab: true,
  },
  {
    detail: '@bakedwithblessings',
    href: socialProfiles.tiktok,
    icon: TikTokIcon,
    label: 'TikTok',
    opensNewTab: true,
  },
  {
    detail: 'No email app needed',
    href: contactNoteHash,
    icon: PenLine,
    label: 'Send a note here',
  },
]

function RowContent({
  detail,
  icon: Icon,
  label,
}: {
  detail?: string
  icon: RowIcon
  label: string
}) {
  return (
    <>
      <Icon aria-hidden="true" className="heroCardRowIcon" />
      <span className="heroCardRowCopy">
        <span className="heroCardRowLabel">{label}</span>
        {detail ? <span className="heroCardRowDetail">{detail}</span> : null}
      </span>
    </>
  )
}

const newTab = { rel: 'noreferrer', target: '_blank' }

const glideToNote = (event: React.MouseEvent) => {
  // Opening the link in another tab keeps the browser's own behavior.
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return

  event.preventDefault()
  followHashWithoutJump(contactNoteHash)
}

type CopyState = 'copied' | 'failed' | 'idle'

const copyLabels: Record<CopyState, string> = {
  copied: 'Copied',
  failed: 'Select the address above to copy it',
  idle: 'Copy address',
}

/**
 * Every way to reach the bakery, on the first screen of the Contact page. Email
 * opens a second list in the same card, because a plain email link only works
 * for people whose device has a mail app set up.
 */
export function ContactBox() {
  const [choosingEmailApp, setChoosingEmailApp] = useState(false)
  const [emailLinks, setEmailLinks] = useState(computerEmailLinks)
  const [copyState, setCopyState] = useState<CopyState>('idle')
  const emailRowRef = useRef<HTMLButtonElement>(null)
  const firstAppRef = useRef<HTMLAnchorElement>(null)
  const wasChoosing = useRef(false)

  // Keep keyboards and screen readers with the card when its list changes.
  useEffect(() => {
    if (wasChoosing.current === choosingEmailApp) return
    wasChoosing.current = choosingEmailApp
    ;(choosingEmailApp ? firstAppRef : emailRowRef).current?.focus({ preventScroll: true })
  }, [choosingEmailApp])

  const openEmailApps = () => {
    setEmailLinks(emailLinksFor(window.navigator))
    setCopyState('idle')
    setChoosingEmailApp(true)
  }

  // The footer's Email link lands here with a hash.
  const openFromHash = useEffectEvent(() => {
    if (window.location.hash === contactEmailHash) openEmailApps()
  })

  useEffect(() => {
    const onHashChange = () => openFromHash()

    onHashChange()
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  const copyAddress = async () => {
    try {
      await navigator.clipboard.writeText(bakeryEmail)
      setCopyState('copied')
    } catch {
      setCopyState('failed')
    }
  }

  const appLinkProps = emailLinks.opensWebsite ? newTab : {}

  return (
    <div className="heroCard heroCardFaces contactBox" id={contactEmailID}>
      <ul
        aria-label="Ways to reach us"
        className="heroCardFace heroCardList"
        inert={choosingEmailApp}
      >
        <li>
          <button
            className="heroCardRow heroCardRow--more"
            onClick={openEmailApps}
            ref={emailRowRef}
            type="button"
          >
            <RowContent detail={bakeryEmail} icon={Mail} label="Email" />
            <ChevronRight aria-hidden="true" className="heroCardRowMore" />
          </button>
        </li>
        {otherWays.map(({ detail, href, icon, label, opensNewTab }) => (
          <li key={label}>
            <a
              className="heroCardRow"
              href={href}
              onClick={href === contactNoteHash ? glideToNote : undefined}
              {...(opensNewTab ? newTab : {})}
            >
              <RowContent detail={detail} icon={icon} label={label} />
            </a>
          </li>
        ))}
      </ul>

      <section
        aria-label="Email us"
        className="heroCardFace heroCardList"
        inert={!choosingEmailApp}
      >
        <div className="contactEmailHead">
          <button
            aria-label="Back to all the ways to reach us"
            className="contactEmailBack"
            onClick={() => {
              clearHash(contactEmailHash)
              setChoosingEmailApp(false)
            }}
            type="button"
          >
            <ChevronLeft aria-hidden="true" className="heroCardRowIcon" />
          </button>
          <p className="heroCardRowCopy contactEmailAddress">
            <span className="heroCardRowLabel">Email us</span>
            <span className="heroCardRowDetail">{bakeryEmail}</span>
          </p>
        </div>
        <ul className="heroCardList">
          <li>
            <a className="heroCardRow" href={emailLinks.gmail} ref={firstAppRef} {...appLinkProps}>
              <RowContent icon={GmailIcon} label="Gmail" />
            </a>
          </li>
          <li>
            <a className="heroCardRow" href={emailLinks.outlook} {...appLinkProps}>
              <RowContent icon={OutlookIcon} label="Outlook" />
            </a>
          </li>
          <li>
            <a className="heroCardRow" href={`mailto:${bakeryEmail}`}>
              <RowContent icon={Mail} label="Default mail app" />
            </a>
          </li>
          <li>
            <button className="heroCardRow" onClick={copyAddress} type="button">
              <RowContent
                icon={copyState === 'copied' ? Check : Copy}
                label={copyLabels[copyState]}
              />
            </button>
          </li>
        </ul>
        <p aria-live="polite" className="sr-only">
          {copyState === 'idle' ? '' : copyLabels[copyState]}
        </p>
      </section>
    </div>
  )
}
