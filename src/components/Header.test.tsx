import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import Header from './Header'
// Preload the lazy chunks, so their load time isn't counted against the tests' async waits
import './SignInModal'
import './SignUpModal'
import './EmailVerificationModal'

vi.mock('@react-oauth/google', () => ({ GoogleLogin: () => null, GoogleOAuthProvider: ({ children }: { children: React.ReactNode }) => children }))

const accessToken = (claims: object) => `.${btoa(JSON.stringify(claims))}.`

const request = vi.fn(async (url: string, _: RequestInit) => /\/(signin|signup)$/.test(url)
  ? Response.json({ accessToken: accessToken({ username: 'tester' }) })
  : Response.json({ error: 'no session' }, { status: 401 }))

beforeEach(() => {
  localStorage.clear()
  request.mockClear()
  vi.stubGlobal('fetch', request)
})

afterEach(() => vi.unstubAllGlobals())

const renderHeader = () => render(
  <MemoryRouter>
    <Header darkModeProps={{ darkMode: false, changeMode: vi.fn() }} searchFieldProps={{ text: '' }} />
  </MemoryRouter>
)

const openDialog = async (name: string) => {
  fireEvent.click(screen.getByRole('button', { name }))
  return within(await screen.findByRole('dialog', { name }))
}

test.each([
  ['Login', '/signin', { username: 'tester', password: 'password' }],
  ['Register', '/signup', { username: 'tester', 'display name': 'Test User', password: 'password', 'confirm password': 'password' }]
])('%s can be cancelled, and signs the user in when submitted', async (name, path, fields) => {
  renderHeader()
  const cancelled = await openDialog(name)
  fireEvent.click(cancelled.getByRole('button', { name: 'Cancel' }))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

  const dialog = await openDialog(name)
  for (const [label, value] of Object.entries(fields)) {
    fireEvent.change(dialog.getByLabelText(new RegExp(`^${label}`, 'i')), { target: { value } })
  }
  const terms = dialog.queryByRole('checkbox', { name: /I agree/ })
  if (terms) fireEvent.click(terms)
  fireEvent.click(dialog.getByRole('button', { name }))

  // the dialog shows a success message for half a second before it hands the token over
  expect(await screen.findByText('tester')).toBeInTheDocument()
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  const submitted = request.mock.calls.find(([url]) => url === `http://localhost:8001${path}`)?.[1]
  expect(submitted).toMatchObject({ method: 'POST', credentials: 'include' })
  expect(JSON.parse(submitted?.body as string)).toMatchObject({ username: 'tester', password: 'password' })
})

test('opens verification automatically when required and respects dismissal', async () => {
  localStorage.setItem('gl_user_token', JSON.stringify({ accessToken: accessToken({ username: 'tester', vrf_required: true }) }))
  renderHeader()
  const dialog = await screen.findByRole('dialog', { name: 'Verify Your Email' })
  fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})
