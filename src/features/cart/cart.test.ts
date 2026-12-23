import { describe, expect, it, vi } from 'vitest'
import {
  addToCart,
  countUnits,
  getCart,
  getCartCount,
  removeCartItem,
  updateCartItem,
  type Cart,
} from '@/features/cart/api'
import { cartCountQuery, cartKeys, cartQuery } from '@/features/cart/queries'
import { fetched, queryContext } from '@/test/api-mock'

vi.mock('@/lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api')>()),
  apiFetch: vi.fn(() => Promise.resolve(undefined)),
}))

describe('cart api', () => {
  it('reads the cart, and the badge count in the background', () => {
    void getCart()
    void getCartCount()
    expect(fetched()).toHaveBeenNthCalledWith(1, '/cart/v1/private/cart', { signal: undefined })
    expect(fetched()).toHaveBeenNthCalledWith(2, '/cart/v1/private/cart/count', {
      signal: undefined,
      background: true,
    })
  })

  it('writes with the service field names and encoded item ids', () => {
    void addToCart({ productId: 'p1', productName: 'Lamp', productPrice: 9.5, quantity: 2 })
    void updateCartItem('i/1', 3)
    void removeCartItem('i/1')
    expect(fetched()).toHaveBeenNthCalledWith(1, '/cart/v1/private/cart', {
      method: 'POST',
      body: { product_id: 'p1', product_name: 'Lamp', product_price: 9.5, quantity: 2 },
    })
    expect(fetched()).toHaveBeenNthCalledWith(2, '/cart/v1/private/cart/items/i%2F1', {
      method: 'PATCH',
      body: { quantity: 3 },
    })
    expect(fetched()).toHaveBeenNthCalledWith(3, '/cart/v1/private/cart/items/i%2F1', {
      method: 'DELETE',
    })
  })

  it('counts units, not lines', () => {
    const cart = { items: [{ quantity: 2 }, { quantity: 3 }] } as Cart
    expect(countUnits(cart)).toBe(5)
    expect(countUnits(undefined)).toBe(0)
  })
})

describe('cart queries', () => {
  it('polls the badge only when enabled', async () => {
    const options = cartCountQuery(false)
    expect(options.queryKey).toEqual(cartKeys.count)
    expect(options.enabled).toBe(false)
    expect(options.refetchInterval).toBe(10_000)
    await options.queryFn!(queryContext())
    await cartQuery().queryFn!(queryContext())
    expect(fetched()).toHaveBeenCalledTimes(2)
  })
})
