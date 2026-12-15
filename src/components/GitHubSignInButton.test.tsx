import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'

import GitHubSignInButton from './GitHubSignInButton'
import { githubAuthStateKey } from '../utils/githubAuth'

afterEach(() => {
  vi.unstubAllGlobals()
  sessionStorage.clear()
})

test('redirects to GitHub with a fresh state that the callback page can verify', () => {
  const assign = vi.fn()
  vi.stubGlobal('location', { origin: 'http://localhost:3000', assign })
  render(<GitHubSignInButton width={240} />)

  const states = [1, 2].map(() => {
    fireEvent.click(screen.getByRole('button', { name: /sign in with github/i }))
    const url = new URL(assign.mock.lastCall?.[0])
    const state = url.searchParams.get('state')
    expect(url.origin + url.pathname).toBe('https://github.com/login/oauth/authorize')
    expect(Object.fromEntries(url.searchParams)).toEqual({
      client_id: 'test-client-id',
      scope: 'read:user user:email',
      redirect_uri: 'http://localhost:3000/oauth/github/callback',
      state: sessionStorage.getItem(githubAuthStateKey)
    })
    return state
  })

  expect(states[0]).toBeTruthy()
  expect(states[0]).not.toBe(states[1])
})
