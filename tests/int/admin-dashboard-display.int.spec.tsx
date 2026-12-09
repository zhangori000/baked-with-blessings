import { AttentionOrders } from '@/components/AdminDashboard/AttentionOrders'
import { businessTimeZone } from '@/utilities/businessInfo'
import { cleanup, render } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('@payloadcms/ui', () => ({
  Link: ({ children, href }: { children: ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}))

afterEach(cleanup)

describe('admin dashboard order display', () => {
  it.each([
    ['2026-07-13T00:30:00.000Z', 'Jul 12'],
    ['2026-07-13T05:30:00.000Z', 'Jul 13'],
    ['2026-01-01T05:30:00.000Z', 'Dec 31'],
  ])('formats %s in the bakery business day', (createdAt, expectedDate) => {
    const { container } = render(
      <AttentionOrders
        state={{
          docs: [
            {
              alertMissing: false,
              amount: 1800,
              createdAt,
              customerName: 'Test customer',
              id: 10,
              payment: { label: 'Not paid yet', tone: 'unpaid' },
              status: 'processing',
            },
          ],
          kind: 'ready',
          totalDocs: 1,
        }}
      />,
    )

    const time = container.querySelector('time')
    expect(businessTimeZone).toBe('America/Chicago')
    expect(time?.textContent).toBe(expectedDate)
    expect(time?.getAttribute('datetime')).toBe(createdAt)
  })

  it('says whether each waiting order has been paid, next to where it is in the workflow', () => {
    const { container } = render(
      <AttentionOrders
        state={{
          docs: [
            {
              alertMissing: true,
              amount: 1800,
              createdAt: '2026-07-13T05:30:00.000Z',
              customerName: 'Test customer',
              id: 10,
              payment: { label: 'Paid online', tone: 'paid' },
              status: 'ready',
            },
          ],
          kind: 'ready',
          totalDocs: 1,
        }}
      />,
    )

    expect(container.textContent).toContain('Paid online')
    expect(container.textContent).toContain('Ready for pickup')
    // This order's new-order email never went out.
    expect(container.textContent).toContain('No email sent')
  })
})
