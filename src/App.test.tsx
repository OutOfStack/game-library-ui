import { render, screen } from '@testing-library/react'
import { afterEach, test, expect, vi } from 'vitest'
import App from './App'

afterEach(() => vi.unstubAllGlobals())

test('renders the lazily loaded landing page through the router', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => Response.json([])))
  render(<App />)
  expect(await screen.findByRole('banner')).toBeInTheDocument()
})
