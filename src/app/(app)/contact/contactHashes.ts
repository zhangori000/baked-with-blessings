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
