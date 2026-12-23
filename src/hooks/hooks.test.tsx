import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { useAuth } from '@/hooks/use-auth'
import { useTheme } from '@/hooks/use-theme'
import { auth } from '@/lib/auth'

vi.mock('@/lib/auth', () => {
  const listeners = new Set<() => void>()
  return {
    auth: {
      isAuthenticated: vi.fn(() => false),
      subject: vi.fn((): string | undefined => undefined),
      username: vi.fn(() => 'alice'),
      email: vi.fn(() => 'a@example.com'),
      onChange: (listener: () => void) => {
        listeners.add(listener)
        return () => listeners.delete(listener)
      },
      emit: () => listeners.forEach((listener) => listener()),
    },
  }
})

const fake = auth as typeof auth & { emit: () => void }

describe('useAuth', () => {
  it('reads the adapter and re-renders on an auth change', () => {
    const { result } = renderHook(() => useAuth())
    expect(result.current.isAuthenticated).toBe(false)
    expect(result.current.userId).toBeUndefined()

    vi.mocked(auth.isAuthenticated).mockReturnValue(true)
    vi.mocked(auth.subject).mockReturnValue('u-1')
    act(() => fake.emit())
    expect(result.current).toEqual({
      isAuthenticated: true,
      userId: 'u-1',
      username: 'alice',
      email: 'a@example.com',
    })
  })

  it('names a session without a subject anonymous', () => {
    vi.mocked(auth.isAuthenticated).mockReturnValue(true)
    vi.mocked(auth.subject).mockReturnValue(undefined)
    const { result } = renderHook(() => useAuth())
    expect(result.current.userId).toBe('anonymous')
  })
})

describe('useTheme', () => {
  it('returns the stored theme and updates when it is set', () => {
    const { result } = renderHook(() => useTheme())
    expect(result.current[0]).toBe('system')
    act(() => result.current[1]('dark'))
    expect(result.current[0]).toBe('dark')
  })
})
