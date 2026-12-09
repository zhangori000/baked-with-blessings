import Stripe from 'stripe'

/** Server-side Stripe client, or null when the secret key is not configured. */
export const getStripeServerClient = (): null | Stripe => {
  const secretKey = process.env.STRIPE_SECRET_KEY?.trim()

  return secretKey ? new Stripe(secretKey) : null
}
