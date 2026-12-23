import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Pagination } from '@/components/pagination'
import { ProductTile } from '@/components/product-tile'
import { StarRating } from '@/components/star-rating'
import { StatusChip } from '@/components/status-chip'

describe('StatusChip', () => {
  it('always shows the status word, with underscores as spaces', () => {
    render(<StatusChip status="manual_review" />)
    expect(screen.getByText('manual review')).toHaveClass('bg-warning/10')
  })

  it('renders nothing without a status', () => {
    const { container } = render(<StatusChip status={undefined} />)
    expect(container).toBeEmptyDOMElement()
  })
})

describe('StarRating', () => {
  it('states the value in text and fills the rounded number of stars', () => {
    const { container } = render(<StarRating value={3.6} size="md" />)
    expect(screen.getByRole('img', { name: '3.6 out of 5' })).toBeInTheDocument()
    expect(container.querySelectorAll('svg.fill-warning')).toHaveLength(4)
    expect(container.querySelectorAll('svg.size-4')).toHaveLength(5)
  })
})

describe('ProductTile', () => {
  it('shows initials on a hue derived from the name, hidden from assistive tech', () => {
    const { container } = render(<ProductTile name="desk lamp" />)
    const tile = container.firstElementChild as HTMLElement
    expect(tile).toHaveAttribute('aria-hidden', 'true')
    expect(tile).toHaveTextContent('DL')
    expect(tile.style.backgroundColor).toContain('oklch')
  })
})

describe('Pagination', () => {
  it('hides itself for a single page', () => {
    const { container } = render(<Pagination page={1} totalPages={1} onChange={vi.fn()} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('moves one page at a time and disables the ends', async () => {
    const onChange = vi.fn()
    const { rerender } = render(<Pagination page={1} totalPages={3} onChange={onChange} />)
    expect(screen.getByText('Page 1 of 3')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled()
    await userEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(onChange).toHaveBeenLastCalledWith(2)

    rerender(<Pagination page={3} totalPages={3} onChange={onChange} />)
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled()
    await userEvent.click(screen.getByRole('button', { name: 'Previous' }))
    expect(onChange).toHaveBeenLastCalledWith(2)
  })
})
