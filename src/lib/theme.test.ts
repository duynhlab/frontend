import { beforeEach, describe, expect, it, vi } from 'vitest'

type ChangeListener = () => void

async function loadTheme(prefersDark: boolean) {
  const listeners: Array<ChangeListener> = []
  const media = {
    matches: prefersDark,
    addEventListener: vi.fn((_: string, listener: ChangeListener) => listeners.push(listener)),
  }
  vi.mocked(window.matchMedia).mockReturnValue(media as unknown as MediaQueryList)
  vi.resetModules()
  const theme = await import('@/lib/theme')
  return { theme, media, listeners }
}

const isDark = () => document.documentElement.classList.contains('dark')

beforeEach(() => {
  document.documentElement.classList.remove('dark')
})

describe('theme', () => {
  it('defaults to system and ignores an unknown stored value', async () => {
    const { theme } = await loadTheme(false)
    expect(theme.getTheme()).toBe('system')
    localStorage.setItem('theme', 'sepia')
    expect(theme.getTheme()).toBe('system')
  })

  it('remembers an explicit choice and forgets system', async () => {
    const { theme } = await loadTheme(false)
    theme.setTheme('dark')
    expect(localStorage.getItem('theme')).toBe('dark')
    expect(isDark()).toBe(true)

    theme.setTheme('system')
    expect(localStorage.getItem('theme')).toBeNull()
    expect(isDark()).toBe(false)
  })

  it('follows the OS while on system, and only then', async () => {
    const { theme, media, listeners } = await loadTheme(true)
    theme.initTheme()
    expect(isDark()).toBe(true)

    media.matches = false
    listeners.forEach((listener) => listener())
    expect(isDark()).toBe(false)

    theme.setTheme('dark')
    listeners.forEach((listener) => listener())
    expect(isDark()).toBe(true)
  })

  it('notifies subscribers until they unsubscribe', async () => {
    const { theme } = await loadTheme(false)
    const listener = vi.fn()
    const unsubscribe = theme.onThemeChange(listener)
    theme.setTheme('light')
    unsubscribe()
    theme.setTheme('dark')
    expect(listener).toHaveBeenCalledOnce()
  })
})
