import { ComponentProps } from 'react'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { ThemeProvider, createTheme } from '@mui/material/styles'
import { beforeEach, expect, test, vi } from 'vitest'

import { IGameDetails } from '../types/Game'
import { createQueryClient } from '../utils/queryClient'
import GameDetails from './GameDetails'

const rate = vi.fn()
vi.mock('../hooks/useGames', () => ({ useGames: () => ({ rate, refreshGames: vi.fn() }) }))

beforeEach(() => rate.mockReset())

const game: IGameDetails = {
  id: 1,
  name: 'Game',
  developers: [],
  publishers: [],
  releaseDate: '2020-01-01',
  rating: 4,
  genres: [],
  platforms: [],
  screenshots: [],
  websites: [],
  trailers: [
    'https://www.youtube.com/watch?v=first',
    'https://www.youtube.com/watch?v=second'
  ],
  gameModes: [{ id: 1, name: 'Single player' }],
  similarGames: [{ id: 2, name: 'Similar', releaseDate: '2021-01-01', logoUrl: 'similar.jpg', rating: 3, slug: 'similar' }],
  franchiseGames: [{ id: 3, name: 'Franchise', releaseDate: '2022-01-01', logoUrl: 'franchise.jpg', rating: 5, slug: 'franchise' }]
}

const renderDetails = (props: Partial<ComponentProps<typeof GameDetails>> = {}) => render(
  <ThemeProvider theme={createTheme()}>
    <QueryClientProvider client={createQueryClient()}>
      <GameDetails open handleClose={vi.fn()} game={game} handleSelectGame={vi.fn()} {...props} />
    </QueryClientProvider>
  </ThemeProvider>
)

test('renders rich detail sections and selects a related game', () => {
  const handleSelectGame = vi.fn()
  renderDetails({ handleSelectGame })

  expect(screen.getByText('Single player')).toBeInTheDocument()
  expect(screen.getByTitle('Game trailer')).toHaveAttribute('src', 'https://www.youtube-nocookie.com/embed/first')
  expect(screen.getByRole('link', { name: 'Watch another trailer' })).toHaveAttribute('href', game.trailers[1])
  expect(screen.getByText('Similar games')).toBeInTheDocument()
  expect(screen.getByText('More from this franchise')).toBeInTheDocument()

  fireEvent.click(screen.getByRole('button', { name: /Similar/ }))
  expect(handleSelectGame).toHaveBeenCalledWith(game.similarGames[0])
})

test('omits empty rich detail sections', () => {
  renderDetails({ game: { ...game, trailers: [], gameModes: [], similarGames: [], franchiseGames: [] } })

  expect(screen.queryByText('Game modes')).not.toBeInTheDocument()
  expect(screen.queryByTitle('Game trailer')).not.toBeInTheDocument()
  expect(screen.queryByText('Similar games')).not.toBeInTheDocument()
  expect(screen.queryByText('More from this franchise')).not.toBeInTheDocument()
})

test('clears a saved rating by rating the game 0', async () => {
  renderDetails({ showUserRating: true, userRating: 4 })
  fireEvent.click(screen.getByTestId('CancelIcon'))
  await waitFor(() => expect(rate).toHaveBeenCalledWith({ rating: 0 }, game.id))
})

test.each([
  ['a signed-out visitor', { showUserRating: false }],
  ['an unreleased game', { showUserRating: true, game: { ...game, releaseDate: '2999-01-01' } }]
])('does not offer rating for %s', (_, props) => {
  renderDetails(props)
  expect(screen.queryByText('Your rating')).not.toBeInTheDocument()
})

test('shows the rating out of 5 and lists stores before other links', () => {
  renderDetails({ game: { ...game, ratingCount: 12, websites: ['https://x.com/game', 'https://store.steampowered.com/app/1'] } })

  expect(document.body).toHaveTextContent('4.0 / 5')
  expect(screen.getByText('12 ratings')).toBeInTheDocument()
  const websites = screen.getAllByRole('link').map(l => l.textContent).filter(name => name === 'Steam' || name === 'X')
  expect(websites).toEqual(['Steam', 'X'])
})

test('names a website by its whole host, not a fragment of it', () => {
  renderDetails({ game: { ...game, websites: ['https://www.roblox.com/games/1', 'https://x.com.example.org/game', 'https://x.company/game', 'https://mobile.x.com/game'] } })
  const names = screen.getAllByRole('link').map(l => l.textContent)
  expect(names).toEqual(expect.arrayContaining(['roblox.com', 'x.com.example.org', 'x.company', 'X']))
  expect(names.filter(name => name === 'X')).toHaveLength(1)
})

test('says when a game has no rating yet', () => {
  renderDetails({ game: { ...game, rating: 0 } })
  expect(screen.getByText('Not rated yet')).toBeInTheDocument()
})

test('offers a way back only after moving to a related game', () => {
  const handleBack = vi.fn()
  const { unmount } = renderDetails()
  expect(screen.queryByRole('button', { name: 'Back to previous game' })).not.toBeInTheDocument()
  unmount()

  renderDetails({ handleBack })
  fireEvent.click(screen.getByRole('button', { name: 'Back to previous game' }))
  expect(handleBack).toHaveBeenCalled()
})
