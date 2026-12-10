import config from '@/payload.config'
import {
  BAKERY_INBOX,
  getOwnerContactNotificationRecipients,
} from '@/utilities/email/contactChannels'
import { formatBakeryDateTime } from '@/utilities/businessInfo'
import { sendBakeryEmail } from '@/utilities/email/sendBakeryEmail'
import { getServerSideURL } from '@/utilities/getURL'
import { clientAddressOf, takeRateLimit } from '@/utilities/rateLimit'
import { getPayload } from 'payload'

type ContactInput = Record<string, unknown>

class ContactSubmissionError extends Error {
  status: number

  constructor(message: string, status = 400) {
    super(message)
    this.name = 'ContactSubmissionError'
    this.status = status
  }
}

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const cleanText = (value: unknown, maxLength: number) => {
  if (typeof value !== 'string') return ''
  return value.replace(/\s+/g, ' ').trim().slice(0, maxLength)
}

const cleanMultilineText = (value: unknown, maxLength: number) => {
  if (typeof value !== 'string') return ''
  return value
    .replace(/\r\n/g, '\n')
    .replace(/\n{4,}/g, '\n\n\n')
    .trim()
    .slice(0, maxLength)
}

const escapeHTML = (value: unknown) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')

const TEN_MINUTES = 10 * 60 * 1000
const ONE_HOUR = 60 * 60 * 1000

// Every message here emails all the owners, and the email plan has a daily allowance that
// order emails share. A script posting to this address could use it up, so one address gets
// a few messages every ten minutes and the form as a whole gets a ceiling per hour.
const contactRateLimit = (request: Request) => {
  const fromThisAddress = takeRateLimit({
    key: `contact:${clientAddressOf(request)}`,
    limit: 4,
    windowMs: TEN_MINUTES,
  })

  return fromThisAddress.ok
    ? takeRateLimit({ key: 'contact:everyone', limit: 20, windowMs: ONE_HOUR })
    : fromThisAddress
}

export const POST = async (request: Request) => {
  const limited = contactRateLimit(request)

  if (!limited.ok) {
    return Response.json(
      {
        error:
          'The contact form has had a lot of messages in a short time. Please wait a few minutes and try again.',
        success: false,
      },
      { headers: { 'Retry-After': String(limited.retryAfterSeconds) }, status: 429 },
    )
  }

  const payload = await getPayload({ config })

  try {
    const input = (await request.json()) as ContactInput
    const honeypot = cleanText(input.company, 160)

    if (honeypot) {
      return Response.json({ success: true })
    }

    const name = cleanText(input.name, 120)
    const email = cleanText(input.email, 180).toLowerCase()
    const phone = cleanText(input.phone, 80)
    const subject = cleanText(input.subject, 160)
    const message = cleanMultilineText(input.message, 3000)
    const ownerEmail = getOwnerContactNotificationRecipients()

    if (!ownerEmail.length) {
      throw new ContactSubmissionError(
        'The contact email is not configured yet. Owner alert recipients resolved empty.',
        503,
      )
    }

    if (!name) {
      throw new ContactSubmissionError('Enter your name.')
    }

    if (email && !emailPattern.test(email)) {
      throw new ContactSubmissionError('Enter a valid email address.')
    }

    if (!email && !phone) {
      throw new ContactSubmissionError('Enter an email address or phone number.')
    }

    if (!message) {
      throw new ContactSubmissionError('Write a message before sending.')
    }

    const companyName =
      process.env.COMPANY_NAME?.trim() || process.env.SITE_NAME?.trim() || 'Baked with Blessings'
    const safeSubject = subject || 'Website contact message'
    const submittedAt = formatBakeryDateTime(new Date())
    const sourceURL = getServerSideURL()
    const emailSubject = `New ${companyName} contact message - ${safeSubject}`

    const text = [
      `New contact message for ${companyName}`,
      '',
      `Name: ${name}`,
      email ? `Email: ${email}` : null,
      phone ? `Phone: ${phone}` : null,
      `Subject: ${safeSubject}`,
      `Submitted: ${submittedAt}`,
      `Source: ${sourceURL}/contact`,
      '',
      'Message',
      message,
    ]
      .filter((line): line is string => typeof line === 'string')
      .join('\n')

    const html = `
      <h1>New contact message</h1>
      <p><strong>Name:</strong> ${escapeHTML(name)}</p>
      ${email ? `<p><strong>Email:</strong> ${escapeHTML(email)}</p>` : ''}
      ${phone ? `<p><strong>Phone:</strong> ${escapeHTML(phone)}</p>` : ''}
      <p><strong>Subject:</strong> ${escapeHTML(safeSubject)}</p>
      <p><strong>Submitted:</strong> ${escapeHTML(submittedAt)}</p>
      <p><strong>Source:</strong> <a href="${escapeHTML(`${sourceURL}/contact`)}">${escapeHTML(
        `${sourceURL}/contact`,
      )}</a></p>
      <h2>Message</h2>
      <p>${escapeHTML(message).replace(/\n/g, '<br />')}</p>
    `

    await sendBakeryEmail(payload, {
      html,
      replyTo: email || undefined,
      subject: emailSubject,
      text,
      to: ownerEmail,
    })

    return Response.json({ success: true })
  } catch (error) {
    if (error instanceof ContactSubmissionError) {
      return Response.json({ error: error.message, success: false }, { status: error.status })
    }

    // The message is kept nowhere but this email, so if it does not go out it
    // is gone. Leave a trace, and give the visitor a way to reach the bakery
    // instead of the mail provider's own error text.
    payload.logger.error({ err: error, msg: 'contact.message_not_sent' })

    return Response.json(
      {
        error: `We could not send your message. Please email us directly at ${BAKERY_INBOX}.`,
        success: false,
      },
      { status: 502 },
    )
  }
}
