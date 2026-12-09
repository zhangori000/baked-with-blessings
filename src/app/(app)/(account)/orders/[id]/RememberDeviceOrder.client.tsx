'use client'

import { rememberDeviceOrder } from '@/features/reviews/deviceOrders'
import { useEffect } from 'react'

/** A guest viewing their own order: remember it so the review sheet can offer it in one tap. */
export function RememberDeviceOrder({ token }: { token: string }) {
  useEffect(() => {
    rememberDeviceOrder(token)
  }, [token])

  return null
}
