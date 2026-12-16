import type { Metadata } from 'next'

/**
 * Google Search Console proves who owns a site by looking for a code in the head of its
 * front page. The owner copies that code into the `GOOGLE_SITE_VERIFICATION` setting in
 * Vercel. The code is not a secret: it is printed on every page. With the setting missing or
 * blank, no tag is printed.
 */
export const siteVerificationMetadata = (
  code: string | undefined = process.env.GOOGLE_SITE_VERIFICATION,
): Pick<Metadata, 'verification'> => {
  const google = code?.trim()

  return google ? { verification: { google } } : {}
}
