import { describe, expect, it, vi } from 'vitest'
import { getProfile, updateProfile } from '@/features/profile/api'
import { fetched } from '@/test/api-mock'

vi.mock('@/lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api')>()),
  apiFetch: vi.fn(() => Promise.resolve(undefined)),
}))

describe('profile api', () => {
  it('reads and replaces the profile', () => {
    const input = { name: 'Alice', email: 'a@example.com', phone: '1' }
    void getProfile()
    void updateProfile(input)
    expect(fetched().mock.calls).toEqual([
      ['/user/v1/private/users/profile', { signal: undefined }],
      ['/user/v1/private/users/profile', { method: 'PUT', body: input }],
    ])
  })
})
