import { describe, expect, it, vi } from 'vitest'
import {
  createReview,
  describeAvailability,
  getProductDetails,
  listProducts,
} from '@/features/catalog/api'
import { fetched } from '@/test/api-mock'

vi.mock('@/lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api')>()),
  apiFetch: vi.fn(() => Promise.resolve(undefined)),
}))

describe('catalog api', () => {
  it('lists products with limit, not page_size', () => {
    const signal = new AbortController().signal
    void listProducts({ page: 2, limit: 24, search: 'lamp' }, signal)
    expect(fetched()).toHaveBeenCalledWith('/product/v1/public/products', {
      query: { page: 2, limit: 24, category: undefined, search: 'lamp' },
      signal,
    })
  })

  it('reads the details aggregate with an encoded id', () => {
    void getProductDetails('a/b')
    expect(fetched()).toHaveBeenCalledWith(
      '/product/v1/public/products/a%2Fb/details',
      { signal: undefined },
    )
  })

  it('posts a review in the service field names', () => {
    void createReview({ productId: 'p1', userId: 'u1', rating: 5, title: 't', comment: 'c' })
    expect(fetched()).toHaveBeenCalledWith('/review/v1/private/reviews', {
      method: 'POST',
      body: { product_id: 'p1', user_id: 'u1', rating: 5, title: 't', comment: 'c' },
    })
  })
})

describe('describeAvailability', () => {
  it('says nothing when there is no answer', () => {
    expect(describeAvailability(undefined)).toBeNull()
  })

  it('shows the quantity only when it is known and positive', () => {
    expect(describeAvailability({ status: 'in_stock', available_to_promise: 7 })).toEqual({
      tone: 'success',
      label: 'In stock (7)',
      purchasable: true,
    })
    expect(describeAvailability({ status: 'low_stock', available_to_promise: 0 })?.label).toBe('Low stock')
  })

  it('blocks purchase only on a known out-of-stock', () => {
    expect(describeAvailability({ status: 'out_of_stock' })?.purchasable).toBe(false)
    expect(describeAvailability({ status: 'unknown', available_to_promise: 3 })).toEqual({
      tone: 'muted',
      label: 'Availability unknown',
      purchasable: true,
    })
  })

  it('treats an unexpected status as unknown, not as stock', () => {
    const view = describeAvailability({ status: 'backordered' as never })
    expect(view?.label).toBe('Availability unknown')
    expect(view?.purchasable).toBe(true)
  })
})
