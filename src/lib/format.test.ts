import { describe, expect, it } from 'vitest'
import {
  formatDate,
  formatDateTime,
  formatMoney,
  productHue,
  productInitials,
} from '@/lib/format'

describe('formatMoney', () => {
  it('formats major units as US dollars', () => {
    expect(formatMoney(1999.9)).toBe('$1,999.90')
    expect(formatMoney('12.5')).toBe('$12.50')
    expect(formatMoney(0)).toBe('$0.00')
  })

  it('renders a gap as a dash, never as $0.00', () => {
    expect(formatMoney(null)).toBe('—')
    expect(formatMoney(undefined)).toBe('—')
    expect(formatMoney('not a number')).toBe('—')
  })
})

describe('formatDateTime and formatDate', () => {
  it('format a valid timestamp', () => {
    expect(formatDate('2026-03-04T10:00:00Z')).toMatch(/Mar \d, 2026/)
    expect(formatDateTime('2026-03-04T10:00:00Z')).toMatch(/Mar \d, 2026/)
  })

  it('render missing or invalid values as a dash', () => {
    for (const value of [null, undefined, '', 'yesterday']) {
      expect(formatDate(value)).toBe('—')
      expect(formatDateTime(value)).toBe('—')
    }
  })
})

describe('productHue', () => {
  it('is stable for a name and stays within 0..359', () => {
    expect(productHue('Desk Lamp')).toBe(productHue('Desk Lamp'))
    for (const name of ['', 'a', 'Desk Lamp', 'x'.repeat(500)]) {
      const hue = productHue(name)
      expect(hue).toBeGreaterThanOrEqual(0)
      expect(hue).toBeLessThan(360)
    }
  })

  it('differs between names', () => {
    expect(productHue('Desk Lamp')).not.toBe(productHue('Desk Chair'))
  })
})

describe('productInitials', () => {
  it('takes the first letter of up to two words', () => {
    expect(productInitials('desk lamp pro')).toBe('DL')
    expect(productInitials('  mug  ')).toBe('M')
    expect(productInitials('')).toBe('')
  })
})
