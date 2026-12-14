import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { expect, test, vi } from 'vitest'

import Header from './Header'

let needsVerification = false
vi.mock('../hooks/useAuth', () => ({ useAuth: () => ({
  claims: { username: 'tester', vrf_required: needsVerification },
  isAuthenticated: needsVerification
}) }))
vi.mock('@react-oauth/google', () => ({ GoogleLogin: () => null }))

const renderHeader = (verify = false) => {
  needsVerification = verify
  render(
    <MemoryRouter>
      <Header darkModeProps={{ darkMode: false, changeMode: vi.fn() }} searchFieldProps={{ text: '' }} />
    </MemoryRouter>
  )
}

test.each(['Login', 'Register'])('opens and closes the %s dialog on demand', async name => {
  renderHeader()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name }))
  const dialog = await screen.findByRole('dialog', { name })
  fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

test('opens verification automatically when required and respects dismissal', async () => {
  renderHeader(true)
  const dialog = await screen.findByRole('dialog', { name: 'Verify Your Email' })
  fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})
