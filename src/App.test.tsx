import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, test, expect, vi } from 'vitest'
import App from './App'
// Preload the lazy chunks, so their load time isn't counted against the tests' async waits
import './views/Landing'

beforeEach(() => {
  localStorage.clear()
  vi.stubGlobal('fetch', vi.fn(async () => Response.json([])))
})

afterEach(() => vi.unstubAllGlobals())

const renderAt = (path: string) => {
  window.history.replaceState(null, '', path)
  return render(<App />)
}

test('serves the lazily loaded catalog at the root', async () => {
  renderAt('/')
  expect(await screen.findByRole('group', { name: 'sorting' })).toBeInTheDocument()
})

test('serves the GitHub callback at the redirect path registered with GitHub', async () => {
  renderAt('/oauth/github/callback')
  expect(await screen.findByText('Missing GitHub authorization code.')).toBeInTheDocument()
})

test('shows a not found page for unknown paths', async () => {
  renderAt('/unknown')
  expect(await screen.findByText('Page Not Found')).toBeInTheDocument()
})

test('remembers the chosen colour mode after a reload', async () => {
  const { unmount } = renderAt('/unknown')
  fireEvent.click(await screen.findByLabelText('Dark mode'))
  expect(await screen.findByLabelText('Light mode')).toBeInTheDocument()
  unmount()

  renderAt('/unknown')
  expect(await screen.findByLabelText('Light mode')).toBeInTheDocument()
})
