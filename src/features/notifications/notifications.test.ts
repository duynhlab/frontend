import { describe, expect, it, vi } from 'vitest'
import {
  getNotificationCount,
  listNotifications,
  markAllAsRead,
  markAsRead,
} from '@/features/notifications/api'
import {
  notificationCountQuery,
  notificationKeys,
  notificationsQuery,
} from '@/features/notifications/queries'
import { fetched, queryContext } from '@/test/api-mock'

vi.mock('@/lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api')>()),
  apiFetch: vi.fn(() => Promise.resolve(undefined)),
}))

const BASE = '/notification/v1/private/notifications'

describe('notifications', () => {
  it('lists, counts in the background, and marks read', () => {
    void listNotifications()
    void getNotificationCount()
    void markAsRead('n/1')
    void markAllAsRead()
    expect(fetched().mock.calls).toEqual([
      [BASE, { signal: undefined }],
      [`${BASE}/count`, { signal: undefined, background: true }],
      [`${BASE}/n%2F1`, { method: 'PATCH' }],
      [`${BASE}/read-all`, { method: 'PATCH' }],
    ])
  })

  it('polls the bell less often than the cart', async () => {
    const count = notificationCountQuery(true)
    expect(count.queryKey).toEqual(notificationKeys.count)
    expect(count.refetchInterval).toBe(30_000)
    await count.queryFn!(queryContext())
    const list = notificationsQuery(false)
    expect(list.enabled).toBe(false)
    await list.queryFn!(queryContext())
    expect(fetched()).toHaveBeenCalledTimes(2)
  })
})
