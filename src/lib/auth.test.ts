import { beforeEach, describe, expect, it, vi } from 'vitest'

interface FakeKeycloak {
  authenticated?: boolean
  token?: string
  tokenParsed?: Record<string, unknown>
  init: ReturnType<typeof vi.fn>
  login: ReturnType<typeof vi.fn>
  logout: ReturnType<typeof vi.fn>
  updateToken: ReturnType<typeof vi.fn>
  onAuthSuccess?: () => void
  onTokenExpired?: () => void
}

const kc = vi.hoisted(() => ({ current: undefined as unknown }))

vi.mock('keycloak-js', () => ({
  default: vi.fn(function Keycloak(this: unknown, config: unknown) {
    const instance: FakeKeycloak & { config: unknown } = {
      config,
      init: vi.fn(() => Promise.resolve(true)),
      login: vi.fn(() => Promise.resolve()),
      logout: vi.fn(() => Promise.resolve()),
      updateToken: vi.fn(() => Promise.resolve(true)),
    }
    kc.current = instance
    return instance
  }),
}))

async function load() {
  vi.resetModules()
  const module = await import('@/lib/auth')
  return { ...module, keycloak: kc.current as FakeKeycloak & { config: unknown } }
}

beforeEach(() => {
  kc.current = undefined
})

describe('auth', () => {
  it('builds the adapter for the customer realm and client', async () => {
    const { keycloak } = await load()
    expect(keycloak.config).toEqual({
      url: 'http://localhost:8081',
      realm: 'duynhlab',
      clientId: 'customer-spa',
    })
  })

  it('initialises once, check-sso with PKCE', async () => {
    const { initAuth, keycloak } = await load()
    await Promise.all([initAuth(), initAuth()])
    expect(keycloak.init).toHaveBeenCalledOnce()
    expect(keycloak.init).toHaveBeenCalledWith({
      onLoad: 'check-sso',
      pkceMethod: 'S256',
      silentCheckSsoRedirectUri: `${window.location.origin}/silent-check-sso.html`,
    })
  })

  it('renders logged out when Keycloak cannot be reached', async () => {
    const { initAuth, keycloak } = await load()
    keycloak.init.mockRejectedValueOnce(new Error('unreachable'))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    await expect(initAuth()).resolves.toBe(false)
  })

  it('reads identity from the token claims', async () => {
    const { auth, keycloak } = await load()
    expect(auth.isAuthenticated()).toBe(false)
    expect(auth.subject()).toBeUndefined()

    keycloak.authenticated = true
    keycloak.tokenParsed = { sub: 'u-1', preferred_username: 'alice', email: 'a@example.com' }
    expect(auth.isAuthenticated()).toBe(true)
    expect(auth.subject()).toBe('u-1')
    expect(auth.username()).toBe('alice')
    expect(auth.email()).toBe('a@example.com')
  })

  it('logs in and out with same-origin redirects', async () => {
    const { auth, keycloak } = await load()
    void auth.login('/cart')
    void auth.login()
    void auth.logout()
    expect(keycloak.login).toHaveBeenNthCalledWith(1, { redirectUri: `${window.location.origin}/cart` })
    expect(keycloak.login).toHaveBeenNthCalledWith(2, { redirectUri: `${window.location.origin}/` })
    expect(keycloak.logout).toHaveBeenCalledWith({ redirectUri: window.location.origin })
  })

  it('getToken: null when anonymous, the token after a refresh otherwise', async () => {
    const { auth, keycloak } = await load()
    await expect(auth.getToken()).resolves.toBeNull()
    expect(keycloak.updateToken).not.toHaveBeenCalled()

    keycloak.authenticated = true
    keycloak.token = 'abc'
    await expect(auth.getToken()).resolves.toBe('abc')
    expect(keycloak.updateToken).toHaveBeenCalledWith(30)
  })

  it('getToken: a dead session redirects, except for a background call', async () => {
    const { auth, keycloak } = await load()
    keycloak.authenticated = true
    keycloak.updateToken.mockRejectedValue(new Error('expired'))

    await expect(auth.getToken({ background: true })).resolves.toBeNull()
    expect(keycloak.login).not.toHaveBeenCalled()

    await expect(auth.getToken()).resolves.toBeNull()
    expect(keycloak.login).toHaveBeenCalledWith({ redirectUri: window.location.href })
  })

  it('fans adapter events out to subscribers', async () => {
    const { auth, keycloak } = await load()
    const listener = vi.fn()
    const unsubscribe = auth.onChange(listener)
    keycloak.onAuthSuccess?.()
    expect(listener).toHaveBeenCalledOnce()

    keycloak.updateToken.mockRejectedValueOnce(new Error('expired'))
    keycloak.onTokenExpired?.()
    await vi.waitFor(() => expect(listener).toHaveBeenCalledTimes(2))

    unsubscribe()
    keycloak.onAuthSuccess?.()
    expect(listener).toHaveBeenCalledTimes(2)
  })
})
