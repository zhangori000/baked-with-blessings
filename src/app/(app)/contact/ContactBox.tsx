import { Facebook, Instagram, Mail, PenLine } from 'lucide-react'
import type { ComponentType } from 'react'

import { TikTokIcon } from '@/components/icons/TikTokIcon'
import { bakeryEmail, socialProfiles } from '@/utilities/businessInfo'

import { contactNoteHash } from './contactNote'

type ContactWay = {
  detail: string
  href: string
  icon: ComponentType<{ className?: string }>
  label: string
  opensNewTab?: boolean
}

const contactWays: ContactWay[] = [
  { detail: bakeryEmail, href: `mailto:${bakeryEmail}`, icon: Mail, label: 'Email' },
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

/** Every way to reach the bakery, on the first screen of the Contact page. */
export function ContactBox() {
  return (
    <ul aria-label="Ways to reach us" className="heroCard heroCardList">
      {contactWays.map(({ detail, href, icon: Icon, label, opensNewTab }) => (
        <li key={label}>
          <a
            className="heroCardRow"
            href={href}
            rel={opensNewTab ? 'noreferrer' : undefined}
            target={opensNewTab ? '_blank' : undefined}
          >
            <Icon aria-hidden="true" className="heroCardRowIcon" />
            <span className="heroCardRowCopy">
              <span className="heroCardRowLabel">{label}</span>
              <span className="heroCardRowDetail">{detail}</span>
            </span>
          </a>
        </li>
      ))}
    </ul>
  )
}
