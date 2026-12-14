import { fireEvent, render, screen } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { ThemeProvider, createTheme } from '@mui/material/styles'
import { expect, test, vi } from 'vitest'

import { IGameDetails } from '../types/Game'
import { createQueryClient } from '../utils/queryClient'
import GameDetails from './GameDetails'

vi.mock('../hooks/useGames', () => ({ useGames: () => ({ rate: vi.fn() }) }))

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

const renderDetails = (details: IGameDetails = game, handleSelectGame = vi.fn()) => render(
  <ThemeProvider theme={createTheme()}>
    <QueryClientProvider client={createQueryClient()}>
      <GameDetails open handleClose={vi.fn()} game={details} handleSelectGame={handleSelectGame} />
    </QueryClientProvider>
  </ThemeProvider>
)

test('renders rich detail sections and selects a related game', () => {
  const handleSelectGame = vi.fn()
  renderDetails(game, handleSelectGame)

  expect(screen.getByText('Single player')).toBeInTheDocument()
  expect(screen.getByTitle('Game trailer')).toHaveAttribute('src', 'https://www.youtube-nocookie.com/embed/first')
  expect(screen.getByRole('link', { name: 'Watch another trailer' })).toHaveAttribute('href', game.trailers[1])
  expect(screen.getByText('Similar Games')).toBeInTheDocument()
  expect(screen.getByText('More from This Franchise')).toBeInTheDocument()

  fireEvent.click(screen.getByRole('button', { name: /Similar/ }))
  expect(handleSelectGame).toHaveBeenCalledWith(game.similarGames[0])
})

test('omits empty rich detail sections', () => {
  renderDetails({ ...game, trailers: [], gameModes: [], similarGames: [], franchiseGames: [] })

  expect(screen.queryByText('Game Modes')).not.toBeInTheDocument()
  expect(screen.queryByTitle('Game trailer')).not.toBeInTheDocument()
  expect(screen.queryByText('Similar Games')).not.toBeInTheDocument()
  expect(screen.queryByText('More from This Franchise')).not.toBeInTheDocument()
})
