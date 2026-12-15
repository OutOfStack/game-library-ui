import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { githubAuthStateKey } from '../utils/githubAuth'
import GitHubCallbackPage from './GitHubCallback'

const exchange = vi.fn<() => Response | Promise<Response>>()
// anything but the code exchange is the session restore, which has no cookie to use here
const request = vi.fn(async (url: string, _: RequestInit) => url === 'http://localhost:8001/oauth/github'
  ? exchange()
  : Response.json({ error: 'no session' }, { status: 401 }))
const exchanges = () => request.mock.calls.filter(([url]) => url.endsWith('/oauth/github'))

beforeEach(() => {
  localStorage.clear()
  sessionStorage.setItem(githubAuthStateKey, 'valid-state')
  request.mockClear()
  exchange.mockReset()
  vi.stubGlobal('fetch', request)
})

afterEach(() => {
  vi.unstubAllGlobals()
  sessionStorage.clear()
})

const page = (query: string) => (
  <MemoryRouter initialEntries={[`/callback?${query}`]}>
    <Routes>
      <Route path="/" element="Home page" />
      <Route path="/callback" element={<GitHubCallbackPage />} />
    </Routes>
  </MemoryRouter>
)

test('exchanges the code once, stores the token, and redirects home', async () => {
  let resolveExchange: (value: Response) => void = () => {}
  exchange.mockReturnValue(new Promise(resolve => { resolveExchange = resolve }))
  const { rerender } = render(page('code=github-code&state=valid-state'))

  // a render while the exchange is pending must neither repeat it nor fail the used-up state
  rerender(page('code=github-code&state=valid-state'))
  expect(screen.getByText('Signing in with GitHub...')).toBeInTheDocument()

  resolveExchange(Response.json({ accessToken: 'github-token' }))
  expect(await screen.findByText('Home page')).toBeInTheDocument()
  expect(JSON.parse(localStorage.getItem('gl_user_token')!)).toEqual({ accessToken: 'github-token' })
  expect(sessionStorage.getItem(githubAuthStateKey)).toBeNull()
  expect(exchanges()).toHaveLength(1)
  expect(exchanges()[0][1]).toMatchObject({
    method: 'POST', credentials: 'include', body: JSON.stringify({ code: 'github-code' })
  })
})

test.each([
  ['does not match', 'code=github-code&state=tampered-state', 'valid-state'],
  ['was never issued', 'code=github-code', null]
])('rejects the callback when the state %s', async (_, query, storedState) => {
  if (!storedState) sessionStorage.clear()
  render(page(query))

  expect(await screen.findByText('Invalid GitHub authorization state.')).toBeInTheDocument()
  expect(exchanges()).toHaveLength(0)
  expect(sessionStorage.getItem(githubAuthStateKey)).toBeNull()
})

test.each([
  [403, /github email is not verified/i],
  [409, /cannot use github sign-in/i],
  [500, 'backend error']
])('explains a %i from the code exchange', async (status, message) => {
  exchange.mockReturnValue(Response.json({ error: 'backend error' }, { status }))
  render(page('code=github-code&state=valid-state'))

  expect(await screen.findByText(message)).toBeInTheDocument()
  expect(localStorage.getItem('gl_user_token')).toBeNull()
})
