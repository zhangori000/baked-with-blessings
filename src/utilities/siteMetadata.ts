export const siteName = 'Baked with Blessings'

export const siteDescription =
  'Baked with Blessings is a bakery and cafe sharing cookies, catering, and notes from the business.'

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
