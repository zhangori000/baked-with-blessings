export const rotationsHref = '/rotations'
export const menuHref = '/menu'
/** Deep link that opens /menu with the Catering tab active. */
export const cateringMenuHref = `${menuHref}?section=catering`
export const oldFlavorsHref = '/old-flavors'
export const aboutHref = '/about'
export const contactHref = '/contact'
export const privacyHref = '/privacy'
export const termsHref = '/terms'
export const blogHref = '/blog'
export const discussionBoardHref = '/discussion-board'
export const reviewsHref = '/reviews'
export const blessingsNetworkHref = '/blessings-network'
export const communityHref = '/community'
export const featureRequestsHref = '/feature-requests'
export const flavorVoteHref = '/vote'
export const blessingBoxesHref = '/blessing-boxes'
export const blessingBoxDeliveriesHref = `${blessingBoxesHref}/deliveries`
export const flavorVoteResultsHref = (pollID: number | string) => `/vote/results/${pollID}`
export const customerLoginHref = `${rotationsHref}?account=login`
export const createAccountHref = `${rotationsHref}?account=create`

export const buildCustomerLoginHref = ({
  mode = 'login',
  redirect,
  warning,
}: {
  mode?: 'create' | 'login'
  redirect?: null | string
  warning?: null | string
} = {}) => {
  const params = new URLSearchParams({
    account: mode,
  })

  if (redirect?.startsWith('/') && !redirect.startsWith('//')) {
    params.set('redirect', redirect)
  }

  if (warning?.trim()) {
    params.set('warning', warning.trim())
  }

  return `${rotationsHref}?${params.toString()}`
}

const normalizeRouteHint = (value?: string | null) =>
  value?.trim().toLowerCase().replace(/\/+$/, '')

export const isContactLinkHint = ({
  href,
  label,
  slug,
}: {
  href?: string | null
  label?: string | null
  slug?: string | null
}) => {
  const normalizedHref = normalizeRouteHint(href)
  const normalizedLabel = normalizeRouteHint(label)
  const normalizedSlug = normalizeRouteHint(slug)

  return (
    normalizedHref === 'contact' ||
    normalizedHref === contactHref ||
    normalizedLabel === 'contact' ||
    normalizedLabel === 'contact us' ||
    normalizedSlug === 'contact'
  )
}
