import React, { lazy, Suspense, useState, useEffect } from 'react'
import { keepPreviousData, skipToken, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Alert, Box, Button, ButtonBase, Chip, Divider, Grid, List, ListItem, ListItemText, ListItemButton, Pagination, Skeleton, Stack,
  Typography, ToggleButton, ToggleButtonGroup, alpha, useMediaQuery, useTheme
} from '@mui/material'
import AbcIcon from '@mui/icons-material/AbcRounded'
import WhatshotIcon from '@mui/icons-material/WhatshotRounded'
import DateRangeIcon from '@mui/icons-material/DateRangeRounded'
import StarIcon from '@mui/icons-material/StarHalfRounded'

import Layout from '../components/Layout'
import GameCard from '../components/GameCard'
import LoadingBackdrop from '../components/LoadingBackdrop'
import Notification from '../components/Notification'
import { IDarkModeProps, ISearchFieldProps } from '../components/Header'
import { IGame, IGameDetails, IGameSummary, IGamesFilter } from '../types/Game'
import { roles } from '../types/Auth/User'
import { monoFont } from '../utils/format'
import { useGames } from '../hooks/useGames'
import { useTopGenres } from '../hooks/useGenres'
import { useTopCompanies } from '../hooks/useCompanies'
import { useUserRatings } from '../hooks/useUser'
import { useAuth } from '../hooks/useAuth'
import { developerParam, genreParam, publisherParam, searchTextParam, useGamesNavigation } from '../hooks/useGamesNavigation'

const GameDetails = lazy(() => import('../components/GameDetails'))
const AddGameModal = lazy(() => import('../components/AddGameModal'))

const topCategoriesLimit = 8

interface IFacetGroupProps {
  title: string
  items: { id: number; name: string }[]
  selected: number
  onSelect: (type: 'genre' | 'publisher' | 'developer', id: number) => void
  type: 'genre' | 'publisher' | 'developer'
}

const FacetGroup = ({ title, items, selected, onSelect, type }: IFacetGroupProps) => {
  if (items.length === 0) return null

  return (
    <Box sx={{ mb: 3 }}>
      <Typography component="h2" variant="overline" sx={{ display: 'block', color: 'text.secondary', mb: 0.5 }}>
        {title}
      </Typography>
      <Divider sx={{ mb: 0.5 }} />
      <List dense disablePadding>
        {items.map(item => {
          const isSel = selected === item.id
          return (
            <ListItem key={item.id} disablePadding>
              <ListItemButton
                dense
                selected={isSel}
                aria-pressed={isSel}
                onClick={() => onSelect(type, item.id)}
                sx={{
                  borderRadius: 1.5,
                  pl: 1.25,
                  py: 0.75,
                  '&.Mui-selected': {
                    bgcolor: 'action.selected',
                    color: 'text.primary',
                    fontWeight: 500,
                    '&:hover': { bgcolor: 'action.selected' },
                  },
                }}
              >
                <ListItemText
                  primary={item.name}
                  slotProps={{ primary: { sx: { fontSize: 13, fontWeight: isSel ? 500 : 400 } } }}
                  sx={{ m: 0 }}
                />
              </ListItemButton>
            </ListItem>
          )
        })}
      </List>
    </Box>
  )
}

interface IMobilePillRowProps {
  title: string
  items: { id: number; name: string }[]
  selected: number
  onSelect: (type: 'genre' | 'publisher' | 'developer', id: number) => void
  type: 'genre' | 'publisher' | 'developer'
}

const MobilePillRow = ({ title, items, selected, onSelect, type }: IMobilePillRowProps) => {
  const theme = useTheme()
  if (items.length === 0) return null
  return (
    <Box role="group" aria-label={title} sx={{ display: 'flex', alignItems: 'center' }}>
      <Typography variant="overline" aria-hidden sx={{ flex: '0 0 76px', color: 'text.secondary', lineHeight: 1 }}>
        {title}
      </Typography>
      {/* vertical padding gives each 32px pill a 44px touch target without overlapping the next row */}
      <Box sx={{ display: 'flex', gap: 0.75, py: 0.75, overflowX: 'auto', '&::-webkit-scrollbar': { display: 'none' } }}>
        {items.map(item => {
          const isSel = selected === item.id
          return (
            <ButtonBase
              key={item.id}
              aria-pressed={isSel}
              onClick={() => onSelect(type, item.id)}
              sx={{
                flexShrink: 0,
                position: 'relative',
                '&::before': { content: '""', position: 'absolute', inset: '-6px 0' },
                height: 32, px: 1.5, borderRadius: 999,
                fontSize: 13, fontWeight: isSel ? 500 : 400,
                border: '1px solid',
                borderColor: isSel ? 'primary.main' : 'divider',
                bgcolor: isSel ? alpha(theme.palette.primary.main, 0.13) : 'transparent',
                color: isSel ? 'text.primary' : 'text.secondary',
                whiteSpace: 'nowrap',
                transition: 'border-color 120ms, background-color 120ms, color 120ms',
              }}
            >
              {item.name}
            </ButtonBase>
          )
        })}
      </Box>
    </Box>
  )
}

interface ILandingProps {
  darkModeProps: IDarkModeProps
}

const Landing = (props: ILandingProps) => {
  const { darkModeProps } = props

  const { fetchPage: fetchGames, fetchById: fetchGameById } = useGames()
  const queryClient = useQueryClient()
  const { hasRole, isAuthenticated, claims } = useAuth()
  const vrfRequired = claims.vrf_required || false

  const {
    navigation,
    searchInput,
    pagesCount,
    handleSorting,
    handleSearchTextChange,
    handleCategoryChange,
    clearFilter,
    clearFilters,
    handleNavigation,
    resetToFirstPage,
    gameId: requestedId,
    canGoBackInGame,
    openGame,
    closeGame,
    gameBack,
    undoGame
  } = useGamesNavigation()

  const theme = useTheme()
  const matchesXs = useMediaQuery(theme.breakpoints.only('xs'))
  const matchesMd = useMediaQuery(theme.breakpoints.up('md'))

  const [alert, setAlert] = useState<string | null>(null)

  const mediaQueryToSize = (): 'small' | 'medium' => matchesXs ? 'small' : 'medium'

  //#region game details modal
  const [selectedGame, setSelectedGame] = useState<IGameDetails | null>(null)
  if (requestedId === undefined && selectedGame) setSelectedGame(null)
  const details = useQuery({
    queryKey: ['game', requestedId],
    queryFn: requestedId === undefined ? skipToken : ({ signal }) => fetchGameById(requestedId, signal)
  })

  // Keep the current dialog visible until the next game loads successfully.
  useEffect(() => {
    if (details.data) setSelectedGame(details.data)
    if (details.error) {
      setAlert(details.error.message)
      if (!details.data) undoGame()
    }
  }, [details.data, details.error])

  // ponytail: the details endpoint returns rating 0 for games without user ratings; drop once game-library's fix/details-rating-fallback is deployed
  const [listRatings, setListRatings] = useState<Record<number, number>>({})

  const handleOpenGameDetails = (game: IGame | IGameSummary, related = false) => {
    setListRatings(r => ({ ...r, [game.id]: game.rating }))
    openGame(game.id, related)
  }
  //#endregion

  //#region add game
  // Mount on first open, then keep the publisher's draft when the dialog closes.
  const [addGameDialogOpen, setAddGameDialogOpen] = useState<boolean>()

  const handleAddGameDialogOpen = () => {
    if (vrfRequired) {
      setAlert('Please verify your email address first. You can verify it from the user menu.')
      return
    }
    setAddGameDialogOpen(true)
  }
  const handleAddGameDialogClose = () => setAddGameDialogOpen(false)
  //#endregion

  const { page, pageSize, orderBy, searchText, genre, developer, publisher } = navigation
  const filter = { orderBy, name: searchText, genre, developer, publisher } as IGamesFilter
  const catalog = useQuery({
    queryKey: ['games', filter, pageSize, page],
    queryFn: ({ signal }) => fetchGames(filter, pageSize, page, signal),
    placeholderData: keepPreviousData
  })
  const { games: data = [], count = 0 } = catalog.data ?? {}

  useEffect(() => {
    if (catalog.data && !catalog.isPlaceholderData && page > 1 && page > pagesCount(count)) {
      resetToFirstPage()
    }
  }, [page, catalog.data, catalog.isPlaceholderData])

  const accountId = isAuthenticated ? claims.sub || claims.username : undefined
  const userId = hasRole([roles.user]) ? accountId : undefined
  const gameIds = data.map(game => game.id)
  const ratings = useUserRatings(userId, gameIds)
  const relatedRatings = useUserRatings(userId, selectedGame && !gameIds.includes(selectedGame.id) ? [selectedGame.id] : [])
  const genres = useTopGenres()
  const developers = useTopCompanies('dev')
  const publishers = useTopCompanies('pub')
  const topGenres = genres.data?.slice(0, topCategoriesLimit) ?? []
  const topDevelopers = developers.data?.slice(0, topCategoriesLimit) ?? []
  const topPublishers = publishers.data?.slice(0, topCategoriesLimit) ?? []
  // a failed catalog shows its own alert, so the same outage isn't reported twice
  const queryError = catalog.isError ? null : ratings.error ?? relatedRatings.error ?? genres.error ?? developers.error ?? publishers.error

  useEffect(() => {
    if (queryError) setAlert(queryError.message)
  }, [queryError])

  const searchFieldProps: ISearchFieldProps = {
    text: searchInput,
    changeText: handleSearchTextChange
  }

  const hasSidebarData = topGenres.length > 0 || topDevelopers.length > 0 || topPublishers.length > 0

  // a category picked from a link may be outside the top lists
  const facetName = (items: { id: number; name: string }[], id: number) => items.find(i => i.id === id)?.name ?? `#${id}`
  const activeFilters = ([
    [searchTextParam, 'Search', searchText],
    [genreParam, 'Genre', genre && facetName(topGenres, genre)],
    [publisherParam, 'Publisher', publisher && facetName(topPublishers, publisher)],
    [developerParam, 'Developer', developer && facetName(topDevelopers, developer)]
  ] as const).filter(([, , value]) => value)

  const shownGame = selectedGame && {
    ...selectedGame,
    // the catalog is refetched after rating; the snapshot only covers related games outside the page
    rating: selectedGame.rating || data.find(g => g.id === selectedGame.id)?.rating || listRatings[selectedGame.id] || 0
  }

  return (
    <>
      <Layout searchFieldProps={searchFieldProps} darkModeProps={darkModeProps}>
        <LoadingBackdrop open={details.isFetching && requestedId !== selectedGame?.id} />

        <Notification message={alert} resetMessage={() => setAlert(null)} />

        <Box sx={{ pb: 4 }}>
          {/* Publisher — add game */}
          {hasRole([roles.publisher]) && (
            <Box sx={{ display: 'flex', justifyContent: 'flex-end', pb: 2 }}>
              <Button variant="contained" size={mediaQueryToSize()} onClick={handleAddGameDialogOpen}>
                Add game
              </Button>
            </Box>
          )}

          {/* Sort row */}
          <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', pb: 2 }}>
            <ToggleButtonGroup
              value={navigation.orderBy}
              size="small"
              exclusive
              fullWidth={matchesXs}
              onChange={handleSorting}
              aria-label="Sort by"
              sx={{ '& .MuiToggleButton-root': { flexDirection: { xs: 'column', sm: 'row' }, gap: { xs: 0.25, sm: 0 }, minHeight: { xs: 48, sm: 'auto' }, fontSize: { xs: 12, sm: 13 } } }}
            >
              <ToggleButton value="default" size={mediaQueryToSize()}>
                <WhatshotIcon fontSize="small" sx={{ mr: { xs: 0, sm: 0.75 } }} />
                Trending
              </ToggleButton>
              <ToggleButton value="releaseDate" size={mediaQueryToSize()}>
                <DateRangeIcon fontSize="small" sx={{ mr: { xs: 0, sm: 0.75 } }} />
                Newest
              </ToggleButton>
              <ToggleButton value="name" size={mediaQueryToSize()}>
                <AbcIcon fontSize="small" sx={{ mr: { xs: 0, sm: 0.75 } }} />
                A–Z
              </ToggleButton>
              <ToggleButton value="rating" size={mediaQueryToSize()}>
                <StarIcon fontSize="small" sx={{ mr: { xs: 0, sm: 0.75 } }} />
                Top rated
              </ToggleButton>
            </ToggleButtonGroup>

          </Stack>

          {/* Mobile: horizontal scroll category pills */}
          {!matchesMd && hasSidebarData && (
            <Stack sx={{ pb: 1.5 }}>
              <MobilePillRow title="Genre" items={topGenres} selected={navigation.genre} onSelect={handleCategoryChange} type="genre" />
              <MobilePillRow title="Publisher" items={topPublishers} selected={navigation.publisher} onSelect={handleCategoryChange} type="publisher" />
              <MobilePillRow title="Developer" items={topDevelopers} selected={navigation.developer} onSelect={handleCategoryChange} type="developer" />
            </Stack>
          )}

          {/* 2-col layout: sidebar + grid */}
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: hasSidebarData ? '200px 1fr' : '1fr' }, gap: { xs: 2, md: 4 } }}>
            {/* Sidebar — md+ only */}
            {hasSidebarData && (
              <Box sx={{ display: { xs: 'none', md: 'block' }, position: 'sticky', top: 80, alignSelf: 'start' }}>
                <FacetGroup title="Genre" items={topGenres} selected={navigation.genre} onSelect={handleCategoryChange} type="genre" />
                <FacetGroup title="Publisher" items={topPublishers} selected={navigation.publisher} onSelect={handleCategoryChange} type="publisher" />
                <FacetGroup title="Developer" items={topDevelopers} selected={navigation.developer} onSelect={handleCategoryChange} type="developer" />
              </Box>
            )}

            {/* Games grid + pagination */}
            <Box id="games" tabIndex={-1} sx={{ scrollMarginTop: 80, '&:focus': { outline: 'none' } }}>
              <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center', gap: 1, mb: 1.5 }}>
                {count > 0 && (
                  <Typography component="h2" variant="caption" sx={{ color: 'text.secondary', fontFamily: monoFont }}>
                    {count.toLocaleString()} titles
                  </Typography>
                )}
                {activeFilters.map(([param, name, value]) => (
                  <Chip
                    key={param}
                    size="small"
                    variant="outlined"
                    label={`${name}: ${value}`}
                    aria-label={`Remove ${name.toLowerCase()} ${value}`}
                    onClick={() => clearFilter(param)}
                    onDelete={() => clearFilter(param)}
                  />
                ))}
                {activeFilters.length > 1 && (
                  <Button size="small" onClick={clearFilters}>Clear all</Button>
                )}
              </Stack>

              {catalog.isError && (
                <Alert
                  severity="error"
                  variant="outlined"
                  action={
                    // the outage that broke the catalog usually broke the sidebar too, so retry every failed query
                    <Button color="inherit" size="small" disabled={catalog.isFetching} onClick={() => queryClient.refetchQueries({ predicate: q => q.state.status === 'error' })}>
                      Retry
                    </Button>
                  }
                >
                  Couldn't load games: {catalog.error.message}
                </Alert>
              )}

              {catalog.isSuccess && !catalog.isPlaceholderData && count === 0 && (
                <Box sx={{ py: 8, textAlign: 'center' }}>
                  <Typography variant="h5" component="h2" sx={{ mb: 1 }}>
                    {searchText ? `No games match “${searchText}”` : activeFilters.length > 0 ? 'No games match these filters' : 'No games yet'}
                  </Typography>
                  {activeFilters.length > 0 && <>
                    <Typography sx={{ color: 'text.secondary', mb: 2.5 }}>
                      Try a shorter search or remove a filter.
                    </Typography>
                    <Button variant="outlined" onClick={clearFilters}>Show all games</Button>
                  </>}
                </Box>
              )}

              <Grid
                aria-busy={catalog.isLoading}
                container
                rowSpacing={{ xs: 0.5, sm: 1, md: 1.5, lg: 2 }}
                columnSpacing={{ xs: 0.5, sm: 1, md: 1.5, lg: 2 }}
              >
                {data.map((game: IGame) => (
                  <Grid key={game.id} size={{ xs: 6, sm: 4, md: 3, lg: 2 }}>
                    <GameCard
                      game={game}
                      handleOpenDetails={handleOpenGameDetails}
                      userRating={ratings.data?.[game.id]}
                    />
                  </Grid>
                ))}
                {catalog.isLoading && Array.from({ length: 12 }, (_, i) => (
                  <Grid key={i} size={{ xs: 6, sm: 4, md: 3, lg: 2 }}>
                    <Skeleton variant="rounded" sx={{ height: 'auto', aspectRatio: '528 / 748' }} />
                    <Skeleton width="75%" sx={{ mt: 1 }} />
                    <Skeleton width="45%" />
                  </Grid>
                ))}
              </Grid>

              {count > 0 && (
                <Stack sx={{ alignItems: 'center', pt: 3 }}>
                  <Pagination
                    siblingCount={0}
                    count={pagesCount(count)}
                    page={navigation.page}
                    variant="outlined"
                    shape="rounded"
                    size="large"
                    onChange={(_, page) => {
                      handleNavigation(page)
                      window.scrollTo({ top: 0 })
                    }}
                  />
                </Stack>
              )}
            </Box>
          </Box>
        </Box>
      </Layout>
      <Suspense fallback={<LoadingBackdrop />}>
        {hasRole([roles.publisher]) && addGameDialogOpen !== undefined && (
          <AddGameModal
            key={accountId}
            handleAddGameDialogClose={handleAddGameDialogClose}
            handleGameAdded={() => setAddGameDialogOpen(undefined)}
            addGameDialogOpen={addGameDialogOpen}
          />
        )}
        {requestedId !== undefined && (
          <GameDetails
            key={userId}
            game={shownGame}
            showUserRating={!!userId}
            userRating={selectedGame ? (relatedRatings.data ?? ratings.data)?.[selectedGame.id] : undefined}
            open={!!selectedGame}
            handleClose={closeGame}
            handleSelectGame={game => handleOpenGameDetails(game, true)}
            handleBack={canGoBackInGame ? gameBack : undefined}
          />
        )}
      </Suspense>
    </>
  )
}

export default Landing
