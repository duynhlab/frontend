import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import {
  EmptyState,
  ErrorState,
  GridSkeleton,
  LineSkeleton,
  StaleNotice,
} from '@/components/states'
import { ApiError } from '@/lib/api'

describe('EmptyState', () => {
  it('announces the title, and the optional description and action', () => {
    render(<EmptyState title="No orders yet" description="Your orders show here." action={<a href="/">Shop</a>} />)
    expect(screen.getByRole('status')).toHaveTextContent('No orders yet')
    expect(screen.getByText('Your orders show here.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Shop' })).toBeInTheDocument()
  })

  it('renders the title alone', () => {
    render(<EmptyState title="Nothing here" />)
    expect(screen.getByRole('status').textContent).toBe('Nothing here')
  })
})

describe('ErrorState', () => {
  it('shows shopper copy, never the raw backend message', async () => {
    const onRetry = vi.fn()
    render(<ErrorState error={new ApiError(500, 'X', 'pq: connection refused')} onRetry={onRetry} />)
    expect(screen.getByRole('alert')).toHaveTextContent('Service temporarily unavailable')
    expect(screen.queryByText(/pq:/)).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(onRetry).toHaveBeenCalledOnce()
  })

  it('uses the fallback and offers no retry without a handler', () => {
    render(<ErrorState error={new Error('x')} fallback="Could not load the cart" />)
    expect(screen.getByRole('alert')).toHaveTextContent('Could not load the cart')
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})

describe('StaleNotice', () => {
  it('says the data is stale and retries', async () => {
    const onRetry = vi.fn()
    render(<StaleNotice onRetry={onRetry} />)
    expect(screen.getByRole('status')).toHaveTextContent('Showing the last known data')
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(onRetry).toHaveBeenCalledOnce()
  })
})

describe('skeletons', () => {
  it('are busy and draw the requested number of rows', () => {
    const { container } = render(
      <>
        <GridSkeleton count={2} />
        <LineSkeleton rows={4} className="mt-4" />
      </>,
    )
    expect(screen.getByLabelText('Loading products')).toHaveAttribute('aria-busy', 'true')
    expect(screen.getByLabelText('Loading products').children).toHaveLength(2)
    const lines = container.querySelector('.mt-4')
    expect(lines?.children).toHaveLength(4)
  })

  it('default to twelve tiles and three lines', () => {
    const { container } = render(
      <>
        <GridSkeleton />
        <LineSkeleton />
      </>,
    )
    const [grid, lines] = container.querySelectorAll('[aria-busy="true"]')
    expect(grid?.children).toHaveLength(12)
    expect(lines?.children).toHaveLength(3)
  })
})
