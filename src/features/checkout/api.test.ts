import { describe, expect, it, vi } from 'vitest'
import {
  applyPromo,
  cancelSession,
  clearIdempotencyKey,
  confirmSession,
  createSession,
  idempotencyKeyFor,
  removePromo,
  setAddress,
  setPayment,
  setShipping,
  type Address,
} from '@/features/checkout/api'
import { fetched } from '@/test/api-mock'

vi.mock('@/lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api')>()),
  apiFetch: vi.fn(() => Promise.resolve(undefined)),
}))

const BASE = '/checkout/v1/private/checkout/sessions'

describe('checkout api', () => {
  it('drives the session funnel on the checkout paths', () => {
    const address = { full_name: 'A', line1: '1' } as Address
    void createSession()
    void setAddress('s1', address)
    void setShipping('s1', 'express')
    void setPayment('s1', 'tok_visa')
    void applyPromo('s1', 'SAVE10')
    void removePromo('s1')
    void cancelSession('s1')
    expect(fetched().mock.calls).toEqual([
      [BASE, { method: 'POST' }],
      [`${BASE}/s1/address`, { method: 'PUT', body: address }],
      [`${BASE}/s1/shipping`, { method: 'PUT', body: { shipping_method: 'express' } }],
      [`${BASE}/s1/payment`, { method: 'PUT', body: { payment_method_token: 'tok_visa' } }],
      [`${BASE}/s1/promo`, { method: 'POST', body: { code: 'SAVE10' } }],
      [`${BASE}/s1/promo`, { method: 'DELETE' }],
      [`${BASE}/s1`, { method: 'DELETE' }],
    ])
  })

  it('confirms with the idempotency key', () => {
    void confirmSession('s1', 'key-1')
    expect(fetched()).toHaveBeenCalledWith(`${BASE}/s1/confirm`, {
      method: 'POST',
      idempotencyKey: 'key-1',
    })
  })
})

describe('idempotency key', () => {
  it('is minted once per session and reused until cleared', () => {
    const first = idempotencyKeyFor('s1')
    expect(idempotencyKeyFor('s1')).toBe(first)
    expect(idempotencyKeyFor('s2')).not.toBe(first)
    expect(localStorage.getItem('checkoutIdemKey:s1')).toBe(first)

    clearIdempotencyKey('s1')
    expect(localStorage.getItem('checkoutIdemKey:s1')).toBeNull()
    expect(idempotencyKeyFor('s1')).not.toBe(first)
  })
})
