import { renderHook, act, waitFor } from '@testing-library/react'
import { test, expect, beforeEach, afterEach, vi } from 'vitest'

const lsKey = 'gl_user_token'
const authUrl = 'http://localhost:8001'

const makeToken = (username: string, expiresIn = 3600) => {
  const now = Math.floor(Date.now() / 1000)
  return `.${btoa(JSON.stringify({ username, user_role: 'user', nbf: now - 7200, exp: now + expiresIn }))}.`
}

const validToken = makeToken('valid')
const expiredToken = makeToken('expired', -100)
const refreshedToken = makeToken('refreshed')

const store = (accessToken: string) => localStorage.setItem(lsKey, JSON.stringify({ accessToken }))
const stored = () => JSON.parse(localStorage.getItem(lsKey) ?? 'null')?.accessToken

const refreshed = () => Response.json({ accessToken: refreshedToken })
const rejected = () => Response.json({ error: 'invalid' }, { status: 401 })

const request = vi.fn<(url: string, config: RequestInit) => Promise<Response>>()
let useAuth: typeof import('./useAuth').useAuth

beforeEach(async () => {
  localStorage.clear()
  request.mockReset().mockImplementation(async () => rejected())
  vi.stubGlobal('fetch', request)
  // a fresh module is a fresh page load, so tests don't share the once-per-load session restore
  vi.resetModules()
  useAuth = (await import('./useAuth')).useAuth
})

afterEach(() => vi.unstubAllGlobals())

const renderAuth = () => renderHook(() => useAuth()).result

test('signing in through one hook updates every mounted hook', () => {
  const form = renderAuth()
  const page = renderAuth()
  expect(page.current.isAuthenticated).toBe(false)
  expect(page.current.hasRole(['user'])).toBe(false)

  act(() => form.current.setUserTokenStorage({ accessToken: validToken }))

  expect(page.current.isAuthenticated).toBe(true)
  expect(page.current.claims.username).toBe('valid')
  expect(page.current.hasRole(['user'])).toBe(true)
  expect(page.current.hasRole(['publisher'])).toBe(false)
})

test('logout drops the token and revokes the refresh cookie', async () => {
  request.mockImplementation(async () => new Response(null, { status: 204 }))
  store(validToken)
  const auth = renderAuth()
  expect(auth.current.isAuthenticated).toBe(true)

  await act(() => auth.current.logout())

  expect(auth.current.isAuthenticated).toBe(false)
  expect(stored()).toBeUndefined()
  // without this call the next page load would restore the session from the cookie
  expect(request).toHaveBeenCalledExactlyOnceWith(`${authUrl}/logout`, expect.objectContaining({ method: 'POST', credentials: 'include' }))
})

test('syncs authentication across tabs via storage event', () => {
  const auth = renderAuth()
  expect(auth.current.isAuthenticated).toBe(false)

  store(validToken)
  act(() => { window.dispatchEvent(new StorageEvent('storage', { key: lsKey })) })
  expect(auth.current.isAuthenticated).toBe(true)

  localStorage.removeItem(lsKey)
  act(() => { window.dispatchEvent(new StorageEvent('storage', { key: lsKey })) })
  expect(auth.current.isAuthenticated).toBe(false)
})

test('uses a valid token without refreshing it', async () => {
  store(validToken)
  const auth = renderAuth()
  expect(await auth.current.getAccessToken()).toBe(validToken)
  expect(request).not.toHaveBeenCalled()
})

test.each([
  ['expired', -100],
  ['about to expire', 30]
])('refreshes an %s token with the refresh cookie', async (_, expiresIn) => {
  request.mockImplementation(async () => refreshed())
  store(makeToken('old', expiresIn))
  const auth = renderAuth()
  expect(request).not.toHaveBeenCalled()

  expect(await act(() => auth.current.getAccessToken())).toBe(refreshedToken)

  expect(request).toHaveBeenCalledExactlyOnceWith(`${authUrl}/refresh`, expect.objectContaining({ method: 'POST', credentials: 'include' }))
  expect(stored()).toBe(refreshedToken)
})

test('signs out when the refresh is rejected', async () => {
  store(expiredToken)
  const auth = renderAuth()

  expect(await act(() => auth.current.getAccessToken())).toBe('')

  expect(stored()).toBeUndefined()
  expect(auth.current.isAuthenticated).toBe(false)
})

test('coalesces concurrent refreshes, then refreshes again when needed', async () => {
  request.mockImplementation(async () => refreshed())
  store(expiredToken)
  const auth = renderAuth()

  const tokens = await act(() => Promise.all([auth.current.getAccessToken(), auth.current.getAccessToken()]))
  expect(tokens).toEqual([refreshedToken, refreshedToken])
  expect(request).toHaveBeenCalledTimes(1)

  store(expiredToken)
  await act(() => auth.current.getAccessToken())
  expect(request).toHaveBeenCalledTimes(2)
})

test('restores the session from the refresh cookie once per page load', async () => {
  request.mockImplementation(async () => refreshed())
  const auth = renderAuth()
  await waitFor(() => expect(auth.current.isAuthenticated).toBe(true))
  expect(stored()).toBe(refreshedToken)

  // later mounts on the same page don't retry, even with no token stored
  localStorage.removeItem(lsKey)
  renderAuth()
  expect(request).toHaveBeenCalledTimes(1)
})

test.each([
  ['succeeds', refreshed],
  ['fails', rejected]
])('keeps a sign-in that lands while a refresh %s', async (_, respond) => {
  let resolveFetch: (value: Response) => void = () => {}
  request.mockReturnValue(new Promise(resolve => { resolveFetch = resolve }))
  store(expiredToken)
  const auth = renderAuth()

  const token = await act(() => {
    const pending = auth.current.getAccessToken()
    auth.current.setUserTokenStorage({ accessToken: validToken })
    resolveFetch(respond())
    return pending
  })

  expect(token).toBe(validToken)
  expect(stored()).toBe(validToken)
})
