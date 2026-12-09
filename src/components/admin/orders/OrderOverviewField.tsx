import { areOrderEmailsLive } from '@/utilities/orderEmailStatus'

import { OrderOverview } from './OrderOverview.client'

/**
 * The summary at the top of an order in the admin. Rendered on the server only
 * to tell the summary whether this deployment sends real order emails, which
 * the browser cannot know.
 */
export const OrderOverviewField = () => <OrderOverview emailsAreLive={areOrderEmailsLive()} />
