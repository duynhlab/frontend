import { describe, expect, it } from 'vitest'
import { cn } from '@/lib/utils'

describe('cn', () => {
  it('joins conditional classes and lets the later Tailwind class win', () => {
    const hidden = false
    expect(cn('px-2', hidden && 'hidden', 'px-4')).toBe('px-4')
    expect(cn('text-sm', { 'font-bold': true, italic: false })).toBe('text-sm font-bold')
  })
})
