import { bakeryEmail } from '@/utilities/businessInfo'

type Device = 'android' | 'computer' | 'ios'

export type EmailAppLinks = { gmail: string; outlook: string; opensWebsite: boolean }

/** Opens a new message in one Android app, the way Chrome opens a mailto link. */
const androidApp = (appPackage: string) =>
  `intent:${bakeryEmail}#Intent;scheme=mailto;package=${appPackage};end`

/**
 * Links that start an email to the bakery. Computers get each mail website.
 * Phones get the app: Gmail's website drops the address there and only shows
 * the inbox.
 */
const emailAppLinks: Record<Device, EmailAppLinks> = {
  android: {
    gmail: androidApp('com.google.android.gm'),
    opensWebsite: false,
    outlook: androidApp('com.microsoft.office.outlook'),
  },
  computer: {
    gmail: `https://mail.google.com/mail/?view=cm&fs=1&to=${bakeryEmail}`,
    opensWebsite: true,
    outlook: `https://outlook.live.com/mail/0/deeplink/compose?to=${bakeryEmail}`,
  },
  ios: {
    gmail: `googlegmail:///co?to=${bakeryEmail}`,
    opensWebsite: false,
    outlook: `ms-outlook://compose?to=${bakeryEmail}`,
  },
}

export const computerEmailLinks = emailAppLinks.computer

export const emailLinksFor = ({
  maxTouchPoints,
  userAgent,
}: Pick<Navigator, 'maxTouchPoints' | 'userAgent'>): EmailAppLinks => {
  if (/Android/i.test(userAgent)) return emailAppLinks.android
  // iPads call themselves Macs, and no Mac has a touch screen.
  if (/iPhone|iPad|iPod/i.test(userAgent) || (/Macintosh/i.test(userAgent) && maxTouchPoints > 1)) {
    return emailAppLinks.ios
  }
  return emailAppLinks.computer
}
