import { businessCity, businessState, serviceAreaShort } from './businessInfo'

export const siteName = 'Baked with Blessings'

// What the bakery sells and where, in the words people type into a search: the line under
// the name in the home page's title, and the home page's heading.
export const siteTagline = `Small-batch cookies in ${businessCity}, ${businessState}`

// The home page's title in search results and browser tabs. Every other page is
// "<its name> | Baked with Blessings".
export const homeTitle = `${siteName} | ${siteTagline}`

// The home page's main heading. The page is a scene with no words of its own, so the heading
// is there for screen readers and search engines and is not drawn.
export const homeHeading = `${siteName}: ${siteTagline}`

// The two lines under the title in a search result, and the text of a shared link. It is
// the description of any page that does not give its own, so it says what the whole
// business is. Search results cut it off at about 160 characters.
export const siteDescription = `Homemade small-batch cookies from a home kitchen in ${businessCity}, ${businessState}. Order ahead for pickup or a meetup hand-off in ${serviceAreaShort}.`

// The picture apps show when a link to the site is shared (a text message, Facebook, Slack).
// For the winter season it is the Cozy Christmas room. `scripts/capture-share-image.mjs`
// takes a new one. Give a new picture a new file name: apps remember a link's picture by its
// address, so a changed file under the old name can go unnoticed for weeks.
export const defaultSocialImage = {
  alt: 'The Baked with Blessings cookie sheep in a living room at Christmas, with cats on the windowsill and by the fire',
  height: 630,
  type: 'image/jpeg',
  url: '/baked-with-blessings-social-cozy-christmas.jpg',
  width: 1200,
}
