import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, useLocation, useNavigate } from 'react-router'
import { ReactNode } from 'react'
import moment from 'moment'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { ISearchFieldProps } from '../components/Header'
import { IGame, IGameDetails } from '../types/Game'
import { createQueryClient } from '../utils/queryClient'
import Landing from './Landing'
// Preload the lazy chunks, so their load time isn't counted against the tests' async waits
import '../components/AddGameModal'
import '../components/GameDetails'

let user = ''
let role = ''
let unverified = false
vi.mock('../hooks/useAuth', () => ({ useAuth: () => ({
  hasRole: (roles: string[]) => roles.includes(role),
  isAuthenticated: !!user,
  claims: { username: user, vrf_required: unverified },
  requireAccessToken: async () => 'test-token'
}) }))
vi.mock('../components/Layout', () => ({
  default: ({ children, searchFieldProps }: { children: ReactNode, searchFieldProps: ISearchFieldProps }) => <>
    <input aria-label="Search" value={searchFieldProps.text} onChange={searchFieldProps.changeText} />
    {children}
  </>
}))
vi.mock('../components/Footer', () => ({ default: () => null }))
vi.mock('../components/ImageUploader', () => ({
  default: ({ onSelectComplete }: { onSelectComplete: (files: File[]) => void }) =>
    <button onClick={() => onSelectComplete([new File([], 'image.png')])}>Choose image</button>
}))
vi.mock('@mui/x-date-pickers', async importOriginal => {
  const Picker = ({ onChange }: { onChange: (date: moment.Moment) => void }) =>
    <button onClick={() => onChange(moment('2021-01-01'))}>Choose date</button>
  return { ...await importOriginal<object>(), DesktopDatePicker: Picker, MobileDatePicker: Picker }
})

const catalogGame: IGame = {
  id: 1,
  name: 'Catalog Game',
  developers: [],
  publishers: [],
  releaseDate: '2020-01-01',
  rating: 4,
  genres: [],
  platforms: [],
  logoUrl: 'catalog.jpg',
  screenshots: [],
  websites: []
}

const details: IGameDetails = {
  ...catalogGame,
  trailers: [],
  gameModes: [],
  similarGames: [{ id: 2, name: 'Related Game', releaseDate: '2021-01-01', logoUrl: 'related.jpg', rating: 3, slug: 'related' }],
  franchiseGames: []
}

const fetchDetails = vi.fn()
const uploadImages = vi.fn()
const fetchRatings = vi.fn()
const request = vi.fn((url: string, config: RequestInit) => {
  const { pathname, searchParams } = new URL(url)
  if (pathname === '/api/genres/top') return Response.json([{ id: 1, name: 'Action' }])
  if (pathname === '/api/genres') return Response.json([{ id: 1, name: 'Action' }])
  if (pathname === '/api/platforms') return Response.json([{ id: 2, name: 'PC' }])
  if (pathname === '/api/games/images') return uploadImages()
  if (pathname === '/api/games') {
    if (config.method === 'POST') return Response.json({ id: 3 })
    const game = searchParams.get('page') === '2' ? { ...catalogGame, id: 2, name: 'Page Two' } : catalogGame
    return Response.json({ games: [game], count: 25 })
  }
  if (pathname.endsWith('/rate')) return new Response(null, { status: 204 })
  if (pathname.startsWith('/api/games/')) return fetchDetails()
  if (pathname === '/api/user/ratings') return fetchRatings(JSON.parse(config.body as string).gameIds)
  return Response.json([])
})

beforeEach(() => {
  user = role = ''
  unverified = false
  // also drops unused one-time responses, so a failing test can't break the ones after it
  vi.resetAllMocks()
  vi.stubGlobal('fetch', request)
  fetchDetails.mockImplementation(() => Response.json(details))
  uploadImages.mockImplementation(() => Response.json({ files: [
    { type: 'cover', fileUrl: 'cover.png' }, { type: 'screenshot', fileUrl: 'screen.png' }
  ] }))
  fetchRatings.mockImplementation(() => Response.json({}))
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const CurrentUrl = () => <>
  <output>{useLocation().search}</output>
  <button onClick={useNavigate().bind(null, 1)}>History forward</button>
</>

const renderLanding = (path = '/') => {
  const client = createQueryClient()
  const view = () => (
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Landing darkModeProps={{ darkMode: false, changeMode: vi.fn() }} />
        <CurrentUrl />
      </MemoryRouter>
    </QueryClientProvider>
  )
  const { rerender } = render(view())
  return { client, refresh: () => rerender(view()) }
}

const catalogRequests = () => request.mock.calls
  .filter(([url, config]) => url.includes('/games?') && config.method !== 'POST')
  .map(([url]) => new URL(url))

const lastCatalogQuery = () => Object.fromEntries(catalogRequests().at(-1)!.searchParams)
const currentUrl = () => Object.fromEntries(new URLSearchParams(screen.getByRole('status', { hidden: true }).textContent ?? ''))

const openDetails = async () => {
  fireEvent.click(await screen.findByRole('button', { name: /Catalog Game cover/ }))
  return screen.findByRole('dialog')
}

const openAddGame = async () => {
  // a closing dialog keeps the page inaccessible until its transition ends
  fireEvent.click(await screen.findByRole('button', { name: 'Add game' }))
  return within(await screen.findByRole('dialog'))
}

const fillAddGameForm = async (dialog: ReturnType<typeof within>) => {
  for (const label of [/Title/, /Developer/, /Summary/]) {
    fireEvent.change(dialog.getByLabelText(label), { target: { value: 'Game' } })
  }
  fireEvent.click(dialog.getByText('Choose date'))
  for (const button of dialog.getAllByText('Choose image')) fireEvent.click(button)
  for (const input of dialog.getAllByRole('combobox')) {
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    fireEvent.click(await screen.findByRole('option'))
    fireEvent.keyDown(input, { key: 'Escape' })
  }
}

test('waits for game details before opening the modal', async () => {
  let resolveDetails: (value: Response) => void = () => undefined
  fetchDetails.mockReturnValueOnce(new Promise(resolve => { resolveDetails = resolve }))
  renderLanding()

  fireEvent.click(await screen.findByRole('button', { name: /Catalog Game cover/ }))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

  resolveDetails(Response.json(details))
  expect(await screen.findByRole('dialog')).toBeInTheDocument()
})

test('keeps the current modal state when detail requests fail', async () => {
  fetchDetails
    .mockReturnValueOnce(Response.json({ error: 'initial failed' }, { status: 500 }))
    .mockReturnValueOnce(Response.json(details))
    .mockReturnValueOnce(Response.json({ error: 'related failed' }, { status: 500 }))
  renderLanding()

  const catalogCard = await screen.findByRole('button', { name: /Catalog Game cover/ })
  fireEvent.click(catalogCard)
  expect(await screen.findByText('initial failed')).toBeInTheDocument()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  await waitFor(() => expect(currentUrl()).toEqual({}))

  fireEvent.click(catalogCard)
  const dialog = await screen.findByRole('dialog')
  fireEvent.click(within(dialog).getByRole('button', { name: 'Open Related Game' }))

  expect(await screen.findByText('related failed')).toBeInTheDocument()
  await waitFor(() => expect(currentUrl()).toEqual({ game: '1' }))
  expect(within(dialog).getByRole('heading', { name: 'Catalog Game' })).toBeInTheDocument()
})

test('closing the dialog cancels a pending related game request', async () => {
  renderLanding()
  const dialog = await openDetails()
  fetchDetails.mockReturnValueOnce(new Promise(() => {}))
  fireEvent.click(within(dialog).getByRole('button', { name: 'Open Related Game' }))
  const signal = request.mock.calls.find(([url]) => url.endsWith('/games/2'))?.[1].signal
  expect(signal?.aborted).toBe(false)
  fireEvent.keyDown(dialog, { key: 'Escape' })
  await waitFor(() => expect(signal?.aborted).toBe(true))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

test('caches catalog pages, keeps the old page while loading and skips out-of-range pages', async () => {
  renderLanding('/?page=3')
  await screen.findByText('Catalog Game')
  await waitFor(() => expect(catalogRequests()).toHaveLength(2))
  fireEvent.click(screen.getByRole('button', { name: 'Go to page 2' }))
  expect(screen.getByText('Catalog Game')).toBeInTheDocument()
  await screen.findByText('Page Two')
  fireEvent.click(screen.getByRole('button', { name: 'Go to page 1' }))
  await screen.findByText('Catalog Game')
  expect(catalogRequests()).toHaveLength(3)
})

test('loads lookups on first open and keeps the Add game draft when reopened', async () => {
  user = role = 'publisher'
  renderLanding()
  await screen.findByText('Catalog Game')
  const lookups = () => request.mock.calls.filter(([url]) => /\/(genres|platforms)$/.test(url))
  expect(lookups()).toHaveLength(0)
  const dialog = await openAddGame()
  await waitFor(() => expect(lookups()).toHaveLength(2))
  fireEvent.change(dialog.getByLabelText(/Title/), { target: { value: 'Draft title' } })
  fireEvent.click(dialog.getByRole('button', { name: 'Cancel' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect((await openAddGame()).getByLabelText(/Title/)).toHaveValue('Draft title')
  expect(lookups()).toHaveLength(2)
})

test('uploads images, creates the game and refreshes the catalog, sidebar and cached details', async () => {
  user = role = 'publisher'
  const { client } = renderLanding()
  client.setQueryData(['game', details.id], details)
  await screen.findByText('Catalog Game')
  const dialog = await openAddGame()
  await fillAddGameForm(dialog)
  fireEvent.click(dialog.getByRole('button', { name: 'Add game' }))
  await screen.findByText('Game has been successfully added')
  const create = request.mock.calls.find(([url, config]) => url.endsWith('/games') && config.method === 'POST')
  expect(JSON.parse(create?.[1].body as string)).toMatchObject({
    logoUrl: 'cover.png', screenshots: ['screen.png'], genresIds: [1], platformsIds: [2]
  })
  expect(catalogRequests()).toHaveLength(2)
  expect(request.mock.calls.filter(([url]) => url.includes('/top'))).toHaveLength(6)
  expect(client.getQueryState(['game', details.id])?.isInvalidated).toBe(true)

  // the next game starts from an empty form, not the one just added
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect((await openAddGame()).getByLabelText(/Title/)).toHaveValue('')
})

test('does not show a failed upload error again after the dialog is reopened', async () => {
  user = role = 'publisher'
  uploadImages.mockReturnValueOnce(Response.json({ error: 'upload failed' }, { status: 500 }))
  renderLanding()
  await screen.findByText('Catalog Game')
  const dialog = await openAddGame()
  await fillAddGameForm(dialog)
  fireEvent.click(dialog.getByRole('button', { name: 'Add game' }))
  expect(await dialog.findByText('upload failed')).toBeInTheDocument()

  fireEvent.click(dialog.getByRole('button', { name: 'Cancel' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  const reopened = await openAddGame()
  expect(reopened.getByLabelText(/Title/)).toHaveValue('Game')
  expect(reopened.queryByText('upload failed')).not.toBeInTheDocument()
})

test('shows a spinner while the next game loads in an open dialog', async () => {
  renderLanding()
  const dialog = await openDetails()
  // the open dialog aria-hides the page behind it, so check what is actually visible
  const spinners = () => screen.queryAllByRole('progressbar', { hidden: true, name: 'Loading' })
  await waitFor(() => spinners().forEach(spinner => expect(spinner).not.toBeVisible()))

  fetchDetails.mockReturnValueOnce(new Promise(() => {}))
  fireEvent.click(within(dialog).getByRole('button', { name: 'Open Related Game' }))
  await waitFor(() => expect(spinners().at(-1)).toBeVisible())
})

test('searches from the first page with the text typed once the debounce settles', async () => {
  renderLanding('/?page=2')
  await screen.findByText('Page Two')
  const type = (value: string) => fireEvent.change(screen.getByLabelText('Search'), { target: { value } })
  const wait = (ms: number) => act(() => { vi.advanceTimersByTime(ms) })

  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  type('zel')
  wait(200)
  type('zelda & co')
  wait(200)
  expect(catalogRequests()).toHaveLength(1)
  wait(200)

  expect(catalogRequests()).toHaveLength(2)
  expect(lastCatalogQuery()).toMatchObject({ name: 'zelda & co', page: '1' })
  expect(currentUrl()).toEqual({ search: 'zelda & co' })
})

test('restores sorting and filters from the url and keeps both in sync', async () => {
  renderLanding('/?page=2&orderBy=name&genre=7&search=mario')
  await screen.findByText('Page Two')
  expect(lastCatalogQuery()).toMatchObject({ page: '2', orderBy: 'name', genre: '7', name: 'mario' })

  fireEvent.click(screen.getByRole('button', { name: 'Newest' }))
  expect(lastCatalogQuery()).toMatchObject({ page: '1', orderBy: 'releaseDate', genre: '7' })
  expect(currentUrl()).toEqual({ orderBy: 'releaseDate', genre: '7', search: 'mario' })

  // the mobile pills and the sidebar both list the genre
  const toggleGenre = () => fireEvent.click(screen.getAllByText('Action')[0])
  await screen.findAllByText('Action')
  toggleGenre()
  expect(lastCatalogQuery()).toMatchObject({ orderBy: 'releaseDate', genre: '1' })
  expect(currentUrl()).toEqual({ orderBy: 'releaseDate', genre: '1', search: 'mario' })
  // both the sidebar facet and the mobile pill report the selection to assistive tech
  expect(screen.getAllByRole('button', { name: 'Action', pressed: true })).toHaveLength(2)

  toggleGenre()
  expect(lastCatalogQuery()).not.toHaveProperty('genre')
  expect(currentUrl()).toEqual({ orderBy: 'releaseDate', search: 'mario' })
})

test('shows an error when the catalog cannot be loaded and retries it', async () => {
  request.mockReturnValueOnce(Response.json({ error: 'catalog failed' }, { status: 500 }))
  renderLanding()
  expect(await screen.findByRole('alert')).toHaveTextContent('catalog failed')
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
  expect(await screen.findByText('Catalog Game')).toBeInTheDocument()
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

test('shows the open game and filters in the url, and closing steps back through history', async () => {
  renderLanding('/?genre=1&game=1')
  const dialog = within(await screen.findByRole('dialog'))
  // a shared link has no catalog behind it, so closing drops the game in place
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
  await waitFor(() => expect(currentUrl()).toEqual({ genre: '1' }))
  await waitFor(() => expect(dialog.queryByText('Catalog Game')).not.toBeInTheDocument())

  fireEvent.click(await screen.findByRole('button', { name: /Catalog Game cover/ }))
  await waitFor(() => expect(currentUrl()).toEqual({ genre: '1', game: '1' }))
  fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Open Related Game' }))
  await waitFor(() => expect(currentUrl()).toEqual({ genre: '1', game: '2' }))
  // closing after a related game returns to the catalog entry, not the previous game
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
  await waitFor(() => expect(currentUrl()).toEqual({ genre: '1' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

  fireEvent.click(screen.getByRole('button', { name: 'History forward', hidden: true }))
  await waitFor(() => expect(currentUrl()).toEqual({ genre: '1', game: '1' }))
  expect(await screen.findByRole('dialog')).toBeInTheDocument()
})


test('a search still settling waits for the dialog to close instead of rewriting its entry', async () => {
  renderLanding()
  const cover = await screen.findByRole('button', { name: /Catalog Game cover/ })
  fireEvent.change(screen.getByLabelText('Search'), { target: { value: 'mario' } })
  fireEvent.click(cover)
  await waitFor(() => expect(currentUrl()).toEqual({ game: '1' }))
  await act(() => new Promise(resolve => setTimeout(resolve, 400)))
  expect(currentUrl()).toEqual({ game: '1' })

  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
  await waitFor(() => expect(currentUrl()).toEqual({ search: 'mario' }))
})

test('clear all also drops a search that has not settled yet', async () => {
  renderLanding('/?genre=1&publisher=2')
  await screen.findByRole('button', { name: 'Clear all' })
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  fireEvent.change(screen.getByLabelText('Search'), { target: { value: 'mario' } })
  fireEvent.click(screen.getByRole('button', { name: 'Clear all' }))
  act(() => { vi.advanceTimersByTime(400) })
  expect(currentUrl()).toEqual({})
  expect(screen.getByLabelText('Search')).toHaveValue('')
})

test('loads each complete filter list on demand and keeps selections outside the top eight', async () => {
  request.mockImplementation((url: string) => {
    const { pathname, searchParams } = new URL(url)
    if (pathname === '/api/games') return Response.json({ games: [catalogGame], count: 25 })
    const group = searchParams.get('type') ?? 'genre'
    const full = pathname === '/api/genres' || searchParams.get('all') === 'true'
    return Response.json(Array.from({ length: full ? 100 : 10 }, (_, i) => ({ id: i + 1, name: `${group} ${i + 1}` })))
  })
  const lists = () => request.mock.calls.filter(([url]) => url.endsWith('/genres') || url.includes('all=true'))
  renderLanding('/?page=2')
  expect(await screen.findAllByRole('button', { name: 'All genres' })).toHaveLength(2)
  expect(lists()).toHaveLength(0)
  expect(screen.queryByText('genre 9')).not.toBeInTheDocument()

  for (const [type, group] of [['genre', 'genre'], ['developer', 'dev'], ['publisher', 'pub']]) {
    fireEvent.click(screen.getAllByRole('button', { name: `All ${type}s` })[0])
    const dialog = within(await screen.findByRole('dialog', { name: `All ${type}s` }))
    fireEvent.change(dialog.getByRole('searchbox'), { target: { value: 'missing' } })
    expect(await dialog.findByText('No matches')).toBeInTheDocument()
    fireEvent.change(dialog.getByRole('searchbox'), { target: { value: ' 100 ' } })
    fireEvent.click(await dialog.findByRole('button', { name: `${group} 100` }))
    expect(await screen.findByRole('button', { name: `Remove ${type} ${group} 100` })).toBeInTheDocument()
    await waitFor(() => expect(lastCatalogQuery()[type]).toBe('100'))
  }
  expect(currentUrl()).toEqual({ genre: '100', publisher: '100', developer: '100' })
  fireEvent.click(screen.getAllByRole('button', { name: 'All developers' })[1])
  const dialog = within(await screen.findByRole('dialog'))
  expect(dialog.getByRole('searchbox')).toHaveValue('')
  fireEvent.click(dialog.getByRole('button', { name: 'Show more' }))
  expect(dialog.getByRole('button', { name: 'dev 100' })).toHaveAttribute('aria-pressed', 'true')
  fireEvent.click(dialog.getByRole('button', { name: 'Close' }))
  expect(lists()).toHaveLength(3)
})

test('resolves linked filters from the top response before requesting a full list', async () => {
  request.mockImplementation((url: string) => {
    const { pathname, searchParams } = new URL(url)
    if (pathname === '/api/games') return Response.json({ games: [], count: 0 })
    if (pathname === '/api/genres/top') return Response.json([{ id: 1, name: 'Action' }])
    if (searchParams.has('all')) return Response.json([{ id: 42, name: 'Studio' }])
    return Response.json([{ id: 2, name: 'Press' }])
  })
  renderLanding('/?genre=1&publisher=2&developer=42')
  await screen.findByRole('button', { name: 'Remove developer Studio' })
  expect(screen.getByRole('button', { name: 'Remove publisher Press' })).toBeInTheDocument()
  const lists = request.mock.calls.filter(([url]) => url.endsWith('/genres') || url.includes('all=true'))
  expect(lists).toHaveLength(1)
  expect(new URL(lists[0][0]).searchParams.get('type')).toBe('dev')
})

test('retries a failed full list without losing the current filter', async () => {
  renderLanding('/?genre=1')
  await screen.findByRole('button', { name: 'Remove genre Action' })
  request.mockReturnValueOnce(Response.json({ error: 'Lookup failed' }, { status: 500 }))
  fireEvent.click(screen.getAllByRole('button', { name: 'All genres' })[0])
  const dialog = within(await screen.findByRole('dialog'))
  fireEvent.click(await dialog.findByRole('button', { name: 'Retry' }))
  expect(await dialog.findByRole('button', { name: 'Action' })).toHaveAttribute('aria-pressed', 'true')
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
  expect(currentUrl()).toEqual({ genre: '1' })
})

test('lists active filters, removes them one by one or all at once, and explains an empty result', async () => {
  request.mockImplementation((url: string) => {
    const { pathname } = new URL(url)
    if (pathname === '/api/genres/top') return Response.json([{ id: 1, name: 'Action' }])
    if (pathname === '/api/games') return Response.json({ games: [], count: 0 })
    return Response.json([])
  })
  renderLanding('/?search=zzz&genre=1')
  expect(await screen.findByRole('heading', { name: 'No games match “zzz”' })).toBeInTheDocument()
  fireEvent.click(await screen.findByRole('button', { name: 'Remove genre Action' }))
  await waitFor(() => expect(currentUrl()).toEqual({ search: 'zzz' }))
  expect(screen.queryByRole('button', { name: 'Clear all' })).not.toBeInTheDocument()

  fireEvent.click(await screen.findByRole('button', { name: 'Show all games' }))
  await waitFor(() => expect(currentUrl()).toEqual({}))
  expect(await screen.findByRole('heading', { name: 'No games yet' })).toBeInTheDocument()
  expect(screen.getByLabelText('Search')).toHaveValue('')
})

test('lets only verified publishers add games', async () => {
  user = role = 'user'
  const { refresh } = renderLanding()
  await screen.findByText('Catalog Game')
  expect(screen.queryByRole('button', { name: 'Add game' })).not.toBeInTheDocument()

  user = role = 'publisher'
  unverified = true
  refresh()
  fireEvent.click(screen.getByRole('button', { name: 'Add game' }))
  expect(await screen.findByText(/verify your email address first/)).toBeInTheDocument()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

test('saving before the initial ratings arrive cancels the stale request and loads the saved rating', async () => {
  user = role = 'user'
  let resolveInitial: (value: Response) => void = () => undefined
  fetchRatings.mockReturnValueOnce(new Promise(resolve => { resolveInitial = resolve }))
    .mockReturnValueOnce(Response.json({ 1: 4 }))
  renderLanding()
  const dialog = await openDetails()
  const signal = request.mock.calls.find(([url]) => url.endsWith('/ratings'))?.[1].signal
  expect(signal?.aborted).toBe(false)
  fireEvent.click(within(dialog).getByRole('radio', { name: '4 Stars' }))
  await waitFor(() => expect(signal?.aborted).toBe(true))
  resolveInitial(Response.json({ 1: 2 }))
  await waitFor(() => expect(dialog.querySelector('input[value="4"]:checked')).toBeTruthy())
  expect(fetchRatings).toHaveBeenCalledTimes(2)
})

test('refreshes ratings and game data after saving and loads related ratings separately', async () => {
  user = role = 'user'
  fetchRatings.mockReturnValueOnce(Response.json({ 1: 2 })).mockReturnValueOnce(Response.json({ 1: 4 }))
  const { client } = renderLanding()
  const dialog = await openDetails()
  await waitFor(() => expect(dialog.querySelector('input[value="2"]:checked')).toBeTruthy())
  fireEvent.click(within(dialog).getByRole('radio', { name: '4 Stars' }))
  await waitFor(() => expect(dialog.querySelector('input[value="4"]:checked')).toBeTruthy())
  expect(fetchDetails).toHaveBeenCalledTimes(2)
  expect(catalogRequests()).toHaveLength(2)

  fetchDetails.mockReturnValueOnce(Response.json({ ...details, id: 2, name: 'Related Game' }))
  fireEvent.click(within(dialog).getByRole('button', { name: 'Open Related Game' }))
  await waitFor(() => expect(fetchRatings).toHaveBeenCalledWith([2]))
  expect(dialog.querySelector('input[value="4"]:checked')).toBeNull()
  expect(client.getQueryData(['ratings', user, [1]])).toEqual({ 1: 4 })
})

test('shows the refreshed details rating after rating', async () => {
  user = role = 'user'
  let averageRating = 4
  fetchDetails.mockImplementation(() => Response.json({ ...details, rating: averageRating }))
  renderLanding()
  const dialog = await openDetails()
  await waitFor(() => expect(dialog).toHaveTextContent('4.0 / 5'))

  averageRating = 4.5
  fireEvent.click(within(dialog).getByRole('radio', { name: '5 Stars' }))
  await waitFor(() => expect(dialog).toHaveTextContent('4.5 / 5'))
})

test('clears private ratings on account change and logout', async () => {
  user = 'first'
  role = 'user'
  fetchRatings.mockReturnValueOnce(Response.json({ 1: 5 }))
  const { client, refresh } = renderLanding()
  await waitFor(() => expect(client.getQueryData(['ratings', user, [1]])).toEqual({ 1: 5 }))
  user = 'second'
  refresh()
  await waitFor(() => expect(client.getQueryData(['ratings', user, [1]])).toEqual({}))
  expect(client.getQueryData(['ratings', 'first', [1]])).toBeUndefined()
  user = role = ''
  refresh()
  await waitFor(() => expect(client.getQueryData(['ratings', 'second', [1]])).toBeUndefined())
  expect(fetchRatings).toHaveBeenCalledTimes(2)
})

test('shows rating validation errors without refreshing or replacing the saved rating', async () => {
  user = role = 'user'
  fetchRatings.mockReturnValueOnce(Response.json({ 1: 2 }))
  renderLanding()
  const dialog = await openDetails()
  await waitFor(() => expect(dialog.querySelector('input[value="2"]:checked')).toBeTruthy())
  request.mockReturnValueOnce(Response.json({
    error: 'Invalid input', fields: [{ field: 'rating', error: 'Invalid rating' }]
  }, { status: 422 }))
  fireEvent.click(within(dialog).getByRole('radio', { name: '4 Stars' }))
  expect(await screen.findByText('rating: Invalid rating')).toBeInTheDocument()
  expect(dialog.querySelector('input[value="2"]:checked')).toBeTruthy()
  expect(fetchRatings).toHaveBeenCalledTimes(1)
})

test('steps back through related games', async () => {
  fetchDetails
    .mockReturnValueOnce(Response.json(details))
    .mockReturnValueOnce(Response.json({ ...details, id: 2, name: 'Related Game', rating: 3, similarGames: [] }))
    .mockImplementation(() => Response.json(details))
  renderLanding()

  const dialog = within(await openDetails())
  expect(dialog.getByText('4.0')).toBeInTheDocument()
  expect(dialog.queryByRole('button', { name: 'Back to previous game' })).not.toBeInTheDocument()

  fireEvent.click(dialog.getByRole('button', { name: 'Open Related Game' }))
  expect(await dialog.findByRole('heading', { name: 'Related Game' })).toBeInTheDocument()
  expect(dialog.getByText('3.0')).toBeInTheDocument()

  fireEvent.click(dialog.getByRole('button', { name: 'Back to previous game' }))
  expect(await dialog.findByRole('heading', { name: 'Catalog Game' })).toBeInTheDocument()
  expect(dialog.queryByRole('button', { name: 'Back to previous game' })).not.toBeInTheDocument()
})
