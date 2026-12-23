import { describe, expect, it } from 'vitest'
import { ApiError } from '@/lib/api'
import { errorCopy } from '@/lib/error-copy'

describe('errorCopy', () => {
  it('returns the fallback for anything that is not an ApiError', () => {
    expect(errorCopy(new Error('boom'))).toBe('Something went wrong')
    expect(errorCopy('boom', 'Could not add to cart')).toBe('Could not add to cart')
  })

  it('prefers the stable code over the message and the status', () => {
    const error = new ApiError(409, 'PROMO_EXPIRED', 'raw backend text')
    expect(errorCopy(error)).toBe('That promo code has expired.')
  })

  it('shows a passthrough message verbatim, trimmed', () => {
    const error = new ApiError(400, 'BAD_REQUEST', '  Promo code not found ')
    expect(errorCopy(error)).toBe('Promo code not found')
  })

  it('never shows an unknown raw backend message', () => {
    const error = new ApiError(400, 'BAD_REQUEST', 'pq: duplicate key value')
    expect(errorCopy(error)).toBe('Invalid request')
  })

  it.each([
    [400, 'Invalid request'],
    [401, 'Please sign in again'],
    [403, 'You do not have permission'],
    [404, 'Resource not found'],
    [409, 'Conflict. Please refresh and try again'],
    [422, 'Please check your input'],
    [500, 'Service temporarily unavailable'],
    [503, 'Service temporarily unavailable'],
  ])('maps status %i to its sentence', (status, copy) => {
    expect(errorCopy(new ApiError(status, 'UNMAPPED', 'x'))).toBe(copy)
  })

  it('falls back when the status has no sentence', () => {
    expect(errorCopy(new ApiError(418, 'UNMAPPED', 'x'), 'Try again')).toBe('Try again')
  })
})
