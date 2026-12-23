import { describe, expect, it, vi } from 'vitest'
import { keepPreviousData } from '@tanstack/react-query'
import {
  canCancel,
  cancelOrder,
  getOrderDetails,
  listOrders,
  statusTone,
} from '@/features/orders/api'
import { ORDERS_PAGE_SIZE, orderDetailsQuery, ordersQuery } from '@/features/orders/queries'
import { fetched, queryContext } from '@/test/api-mock'

vi.mock('@/lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api')>()),
  apiFetch: vi.fn(() => Promise.resolve(undefined)),
}))

describe('orders api', () => {
  it('lists, reads details and cancels on the private paths', () => {
    void listOrders({ page: 1, page_size: 10 })
    void getOrderDetails('o/1')
    void cancelOrder('o/1')
    expect(fetched().mock.calls).toEqual([
      ['/order/v1/private/orders', { query: { page: 1, page_size: 10 }, signal: undefined }],
      ['/order/v1/private/orders/o%2F1/details', { signal: undefined }],
      ['/order/v1/private/orders/o%2F1/cancel', { method: 'POST' }],
    ])
  })

  it('maps statuses across the three FSMs, case-insensitively', () => {
    expect(statusTone('COMPLETED')).toBe('success')
    expect(statusTone('in_transit')).toBe('info')
    expect(statusTone('declined')).toBe('destructive')
    expect(statusTone('manual_review')).toBe('warning')
    expect(statusTone('something_new')).toBe('muted')
    expect(statusTone(undefined)).toBe('muted')
  })

  it('allows cancelling only confirmed or completed orders', () => {
    expect(canCancel('confirmed')).toBe(true)
    expect(canCancel('completed')).toBe(true)
    expect(canCancel('pending')).toBe(false)
    expect(canCancel('cancelled')).toBe(false)
  })
})

describe('orders queries', () => {
  it('pages the list with the fixed page size', async () => {
    const options = ordersQuery(2, true)
    expect(options.queryKey).toEqual(['orders', 'list', 2])
    expect(options.placeholderData).toBe(keepPreviousData)
    await options.queryFn!(queryContext())
    expect(fetched().mock.calls[0]?.[1]?.query).toEqual({ page: 2, page_size: ORDERS_PAGE_SIZE })
  })

  it('reads details only when enabled', async () => {
    const options = orderDetailsQuery('o1', false)
    expect(options.enabled).toBe(false)
    await options.queryFn!(queryContext())
    expect(fetched().mock.calls[0]?.[0]).toBe('/order/v1/private/orders/o1/details')
  })
})
