import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { NotFound, RouteError } from '@/components/route-fallbacks'

const invalidate = vi.hoisted(() => vi.fn())

vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, children, ...props }: { to: string; children?: ReactNode }) => (
    <a href={to} {...props}>{children}</a>
  ),
  useRouter: () => ({ invalidate }),
}))

describe('route fallbacks', () => {
  it('NotFound leads back to the store', () => {
    render(<NotFound />)
    expect(screen.getByRole('heading', { name: 'There is nothing at this address' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to the store' })).toHaveAttribute('href', '/')
  })

  it('RouteError explains with shopper copy and retries through the router', async () => {
    render(<RouteError error={new Error('render blew up')} />)
    expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong while rendering this page.')
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(invalidate).toHaveBeenCalledOnce()
  })
})
