/** Where the contact form sits on the Contact page. Linking to the hash opens the form. */
export const contactNoteID = 'bakery-note'
export const contactNoteHash = `#${contactNoteID}`

/** The contact box. Linking to the hash opens its list of email apps. */
export const contactEmailID = 'email'
export const contactEmailHash = `#${contactEmailID}`

/** Drops the hash once its panel is closed, so the same link works again. */
export const clearHash = (hash: string) => {
  if (window.location.hash !== hash) return
  window.history.replaceState(
    window.history.state,
    '',
    window.location.pathname + window.location.search,
  )
}

/**
 * Follows a hash link without the browser's jump to it, so the panel it opens can scroll
 * itself into view. The address, the back button and the panel's hash listener all still work.
 */
export const followHashWithoutJump = (hash: string) => {
  const oldURL = window.location.href

  if (window.location.hash !== hash) window.history.pushState(null, '', hash)
  window.dispatchEvent(new HashChangeEvent('hashchange', { newURL: window.location.href, oldURL }))
}
