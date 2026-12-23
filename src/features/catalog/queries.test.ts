import { describe, expect, it, vi } from 'vitest'
import { keepPreviousData } from '@tanstack/react-query'
import {
  catalogKeys,
  catalogOverviewQuery,
  productDetailsQuery,
  productsQuery,
} from '@/features/catalog/queries'
import { fetched, queryContext } from '@/test/api-mock'

vi.mock('@/lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api')>()),
  apiFetch: vi.fn(() => Promise.resolve(undefined)),
}))

describe('catalog queries', () => {
  it('derives category buckets from one page of products', async () => {
    fetched().mockResolvedValueOnce({
      items: [
        { id: '1', name: 'a', price: 1, category: 'Lamps' },
        { id: '2', name: 'b', price: 1, category: ' Lamps ' },
        { id: '3', name: 'c', price: 1, category: '' },
        { id: '4', name: 'd', price: 1 },
        { id: '5', name: 'e', price: 1, category: 'Chairs' },
        { id: '6', name: 'f', price: 1, category: 'Beds' },
      ],
      page: 1,
      page_size: 100,
      total_items: 42,
      total_pages: 1,
    })

    const overview = await catalogOverviewQuery().queryFn!(queryContext())

    expect(fetched().mock.calls[0]?.[1]?.query).toMatchObject({ page: 1, limit: 100 })
    expect(overview).toEqual({
      total: 42,
      categories: [
        { name: 'Lamps', count: 2 },
        { name: 'Uncategorized', count: 2 },
        { name: 'Beds', count: 1 },
        { name: 'Chairs', count: 1 },
      ],
    })
  })

  it('keys a list by its query and keeps the previous page', async () => {
    const query = { page: 3, limit: 12 }
    const options = productsQuery(query)
    expect(options.queryKey).toEqual(catalogKeys.list(query))
    expect(options.placeholderData).toBe(keepPreviousData)
    await options.queryFn!(queryContext())
    expect(fetched().mock.calls[0]?.[1]?.query).toMatchObject(query)
  })

  it('keys details by id', async () => {
    const options = productDetailsQuery('p1')
    expect(options.queryKey).toEqual(['catalog', 'details', 'p1'])
    await options.queryFn!(queryContext())
    expect(fetched().mock.calls[0]?.[0]).toBe('/product/v1/public/products/p1/details')
  })
})
