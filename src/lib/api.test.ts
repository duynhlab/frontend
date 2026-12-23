import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError, apiFetch } from '@/lib/api'
import { auth } from '@/lib/auth'

vi.mock('@/lib/auth', () => ({
  auth: {
    getToken: vi.fn(),
    isAuthenticated: vi.fn(),
    login: vi.fn(),
  },
}))

const getToken = vi.mocked(auth.getToken)
const isAuthenticated = vi.mocked(auth.isAuthenticated)
const login = vi.mocked(auth.login)

function json(status: number, body: unknown, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  })
}

function stubFetch(response: Response | Promise<Response>) {
  const fetchMock = vi.fn((_url: URL, _init: RequestInit) => Promise.resolve(response))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

/** Settles to 'pending' when the promise is parked forever. */
async function settles(promise: Promise<unknown>): Promise<string> {
  return Promise.race([
    promise.then(() => 'resolved', () => 'rejected'),
    new Promise<string>((resolve) => setTimeout(() => resolve('pending'), 20)),
  ])
}

async function caught(promise: Promise<unknown>): Promise<ApiError> {
  const error = await promise.catch((e: unknown) => e)
  expect(error).toBeInstanceOf(ApiError)
  return error as ApiError
}

beforeEach(() => {
  getToken.mockResolvedValue('token-1')
  isAuthenticated.mockReturnValue(true)
  vi.unstubAllGlobals()
})

describe('apiFetch request', () => {
  it('sends the token, a request id, the query and a JSON body', async () => {
    const fetchMock = stubFetch(json(200, { ok: true }))

    const result = await apiFetch<{ ok: boolean }>('/cart/v1/private/cart', {
      method: 'POST',
      body: { quantity: 2 },
      query: { page: 2, search: 'lamp', category: undefined },
      idempotencyKey: 'key-1',
    })

    expect(result).toEqual({ ok: true })
    const [url, init] = fetchMock.mock.calls[0]!
    expect(url.pathname).toBe('/cart/v1/private/cart')
    expect(url.searchParams.get('page')).toBe('2')
    expect(url.searchParams.get('search')).toBe('lamp')
    expect(url.searchParams.has('category')).toBe(false)
    const headers = init.headers as Headers
    expect(headers.get('Authorization')).toBe('Bearer token-1')
    expect(headers.get('Content-Type')).toBe('application/json')
    expect(headers.get('Idempotency-Key')).toBe('key-1')
    expect(headers.get('X-Request-ID')).toMatch(/^[0-9a-f-]{36}$/)
    expect(init.method).toBe('POST')
    expect(init.body).toBe('{"quantity":2}')
  })

  it('sends an anonymous GET without auth or content headers', async () => {
    getToken.mockResolvedValue(null)
    isAuthenticated.mockReturnValue(false)
    const fetchMock = stubFetch(json(200, []))

    await apiFetch('/product/v1/public/products')

    const [, init] = fetchMock.mock.calls[0]!
    const headers = init.headers as Headers
    expect(init.method).toBe('GET')
    expect(init.body).toBeUndefined()
    expect(headers.has('Authorization')).toBe(false)
    expect(headers.has('Content-Type')).toBe(false)
  })

  it('returns undefined for 204', async () => {
    stubFetch(new Response(null, { status: 204 }))
    await expect(apiFetch('/x')).resolves.toBeUndefined()
  })

  it('parks the request while a login redirect is under way', async () => {
    getToken.mockResolvedValue(null)
    const fetchMock = stubFetch(json(200, {}))

    expect(await settles(apiFetch('/x'))).toBe('pending')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('still sends a background call when the token is gone', async () => {
    getToken.mockResolvedValue(null)
    const fetchMock = stubFetch(json(200, { count: 1 }))

    await expect(apiFetch('/x', { background: true })).resolves.toEqual({ count: 1 })
    expect(getToken).toHaveBeenCalledWith({ background: true })
    expect(fetchMock).toHaveBeenCalledOnce()
  })
})

describe('apiFetch transport failures', () => {
  it('maps an unreachable edge to NETWORK_ERROR', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))))
    const error = await caught(apiFetch('/x'))
    expect(error.status).toBe(0)
    expect(error.code).toBe('NETWORK_ERROR')
  })

  it('maps its own timeout to TIMEOUT', async () => {
    const timeout = new AbortController()
    vi.spyOn(AbortSignal, 'timeout').mockReturnValue(timeout.signal)
    vi.stubGlobal('fetch', vi.fn(() => {
      timeout.abort()
      return Promise.reject(new DOMException('aborted', 'AbortError'))
    }))
    const error = await caught(apiFetch('/x'))
    expect(error.code).toBe('TIMEOUT')
  })

  it('rethrows a caller abort as is, not as an ApiError', async () => {
    const caller = new AbortController()
    const abort = new DOMException('aborted', 'AbortError')
    vi.stubGlobal('fetch', vi.fn(() => {
      caller.abort()
      return Promise.reject(abort)
    }))
    await expect(apiFetch('/x', { signal: caller.signal })).rejects.toBe(abort)
  })
})

describe('apiFetch error responses', () => {
  it('redirects to login on 401 and parks the request', async () => {
    stubFetch(json(401, { error: 'unauthorized' }))
    expect(await settles(apiFetch('/x'))).toBe('pending')
    expect(login).toHaveBeenCalledWith('/')
  })

  it('does not redirect a background call on 401', async () => {
    stubFetch(json(401, { error: 'unauthorized', code: 'UNAUTHORIZED' }))
    const error = await caught(apiFetch('/x', { background: true }))
    expect(login).not.toHaveBeenCalled()
    expect(error.status).toBe(401)
    expect(error.code).toBe('UNAUTHORIZED')
  })

  it('turns 429 into RATE_LIMITED with the Retry-After wait', async () => {
    stubFetch(json(429, {}, { 'Retry-After': '3' }))
    const error = await caught(apiFetch('/x'))
    expect(error.code).toBe('RATE_LIMITED')
    expect(error.retryAfterMs).toBe(3000)
    expect(error.message).toContain('wait 3s')
  })

  it('turns 429 without Retry-After into a generic wait', async () => {
    stubFetch(json(429, {}))
    const error = await caught(apiFetch('/x'))
    expect(error.retryAfterMs).toBe(0)
    expect(error.message).toContain('wait a moment')
  })

  it('reads the flat envelope', async () => {
    stubFetch(json(400, { error: 'Promo code not found', code: 'PROMO_INVALID' }))
    const error = await caught(apiFetch('/x'))
    expect(error.status).toBe(400)
    expect(error.code).toBe('PROMO_INVALID')
    expect(error.message).toBe('Promo code not found')
    expect(error.retryAfterMs).toBe(0)
  })

  it('reads the nested envelope and keeps the requote session', async () => {
    const session = { id: 's-1', total: 10 }
    stubFetch(json(409, { error: { code: 'PRICE_CHANGED', message: 'changed' }, session }))
    const error = await caught(apiFetch('/x'))
    expect(error.code).toBe('PRICE_CHANGED')
    expect(error.message).toBe('changed')
    expect(error.session).toEqual(session)
  })

  it('fills defaults for a nested envelope without fields', async () => {
    stubFetch(json(409, { error: {} }))
    const error = await caught(apiFetch('/x'))
    expect(error.code).toBe('INTERNAL_ERROR')
    expect(error.message).toBe('An error occurred')
  })

  it('carries Retry-After on 503, defaulting to two seconds', async () => {
    stubFetch(json(503, { error: 'unavailable' }, { 'Retry-After': '5' }))
    expect((await caught(apiFetch('/x'))).retryAfterMs).toBe(5000)

    stubFetch(json(503, { error: 'unavailable' }))
    expect((await caught(apiFetch('/x'))).retryAfterMs).toBe(2000)
  })

  it('survives a body that is not JSON', async () => {
    stubFetch(new Response('<html>bad gateway</html>', { status: 502 }))
    const error = await caught(apiFetch('/x'))
    expect(error.status).toBe(502)
    expect(error.code).toBe('INTERNAL_ERROR')
    expect(error.message).toBe('Request failed with status 502')
  })
})
