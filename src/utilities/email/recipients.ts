const PLAIN_ADDRESS = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/
const NAMED_ADDRESS = /^[^<>]*<\s*[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}\s*>$/

/** "name@example.com" or "Name <name@example.com>". */
export const isEmailRecipient = (value: string) =>
  PLAIN_ADDRESS.test(value) || NAMED_ADDRESS.test(value)

const splitRecipients = (value?: null | string) =>
  (value || '')
    .split(/[,;\n]+/)
    .map((recipient) => recipient.trim())
    .filter(Boolean)

/** Entries in a recipient list that are not email addresses, such as a typo. */
export const findInvalidEmailRecipients = (value?: null | string) =>
  splitRecipients(value).filter((recipient) => !isEmailRecipient(recipient))

/**
 * Reads a comma, semicolon or newline separated list of addresses, without
 * duplicates. Entries that are not addresses are left out: the mail provider
 * rejects the whole message when one recipient is malformed, so a single typo
 * in an environment variable would otherwise stop the email for everyone on it.
 */
export const parseEmailRecipients = (value?: null | string) => {
  const seen = new Set<string>()

  return splitRecipients(value).filter((recipient) => {
    if (!isEmailRecipient(recipient)) return false

    const key = recipient.toLowerCase()
    if (seen.has(key)) return false

    seen.add(key)
    return true
  })
}

export const getFirstConfiguredEmailRecipients = (...values: Array<null | string | undefined>) => {
  for (const value of values) {
    const recipients = parseEmailRecipients(value)

    if (recipients.length) {
      return recipients
    }
  }

  return []
}
