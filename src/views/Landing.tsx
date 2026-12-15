import React, { lazy, Suspense, useState, useEffect } from 'react'
import { keepPreviousData, skipToken, useQuery } from '@tanstack/react-query'
import {
  Box, Button, Grid, Pagination, Stack, Typography, ToggleButton, ToggleButtonGroup, useMediaQuery, useTheme, ListItem,
  List, ListItemText, ListItemButton, Divider, alpha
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
import { useGames } from '../hooks/useGames'
import { useTopGenres } from '../hooks/useGenres'
import { useTopCompanies } from '../hooks/useCompanies'
import { useUserRatings } from '../hooks/useUser'
import { useAuth } from '../hooks/useAuth'
import { useGamesNavigation } from '../hooks/useGamesNavigation'
import Footer from '../components/Footer'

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
  const theme = useTheme()
  const accent = theme.palette.primary.main

  if (items.length === 0) return null

  return (
    <Box sx={{ mb: 3 }}>
      <Typography variant="overline" sx={{ display: 'block', color: 'text.secondary', mb: 0.5 }}>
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
                onClick={() => onSelect(type, item.id)}
                sx={{
                  borderRadius: 1.5,
                  borderLeft: `2px solid ${isSel ? accent : 'transparent'}`,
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
  items: { id: number; name: string }[]
  selected: number
  onSelect: (type: 'genre' | 'publisher' | 'developer', id: number) => void
  type: 'genre' | 'publisher' | 'developer'
}

const MobilePillRow = ({ items, selected, onSelect, type }: IMobilePillRowProps) => {
  const theme = useTheme()
  if (items.length === 0) return null
  return (
    <Box sx={{ display: 'flex', gap: 0.75, overflowX: 'auto', '&::-webkit-scrollbar': { display: 'none' } }}>
      {items.map(item => {
        const isSel = selected === item.id
        return (
          <Box
            key={item.id}
            onClick={() => onSelect(type, item.id)}
            sx={{
              flexShrink: 0,
              px: 1.5, py: 0.625, borderRadius: 999,
              fontSize: 12, fontWeight: isSel ? 500 : 400,
              border: '1px solid',
              borderColor: isSel ? 'primary.main' : 'divider',
              bgcolor: isSel ? alpha(theme.palette.primary.main, 0.13) : 'transparent',
              color: isSel ? 'text.primary' : 'text.secondary',
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              userSelect: 'none',
              transition: 'all 120ms',
            }}
          >
            {item.name}
          </Box>
        )
      })}
    </Box>
  )
}

interface ILandingProps {
  darkModeProps: IDarkModeProps
}

const Landing = (props: ILandingProps) => {
  const { darkModeProps } = props

  const { fetchPage: fetchGames, fetchById: fetchGameById } = useGames()
  const { hasRole, isAuthenticated, claims } = useAuth()
  const vrfRequired = claims.vrf_required || false

  const {
    navigation,
    searchInput,
    defaultNavigation,
    pagesCount,
    handleSorting,
    handleSearchTextChange,
    handleCategoryChange,
    handleNavigation,
    resetToFirstPage
  } = useGamesNavigation()

  const theme = useTheme()
  const matchesXs = useMediaQuery(theme.breakpoints.only('xs'))
  const matchesMd = useMediaQuery(theme.breakpoints.up('md'))

  const [alert, setAlert] = useState<string | null>(null)

  const mediaQueryToSize = (): 'small' | 'medium' => matchesXs ? 'small' : 'medium'

  //#region game details modal
  const [selectedGame, setSelectedGame] = useState<IGameDetails | null>(null)
  const [requestedId, setRequestedId] = useState<number>()
  const details = useQuery({
    queryKey: ['game', requestedId],
    queryFn: requestedId === undefined ? skipToken : ({ signal }) => fetchGameById(requestedId, signal)
  })

  // Keep the current dialog visible until the next game loads successfully.
  useEffect(() => {
    if (details.data) setSelectedGame(details.data)
    if (details.error) {
      setAlert(details.error.message)
      if (!details.data) setRequestedId(selectedGame?.id)
    }
  }, [details.data, details.error])

  const handleCloseGameDetails = () => {
    setRequestedId(undefined)
    setSelectedGame(null)
  }

  const handleOpenGameDetails = (game: IGame | IGameSummary) => setRequestedId(game.id)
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
  const queryError = catalog.error ?? ratings.error ?? relatedRatings.error ?? genres.error ?? developers.error ?? publishers.error

  useEffect(() => {
    if (queryError) setAlert(queryError.message)
  }, [queryError])

  const searchFieldProps: ISearchFieldProps = {
    text: searchInput,
    changeText: handleSearchTextChange
  }

  const hasSidebarData = topGenres.length > 0 || topDevelopers.length > 0 || topPublishers.length > 0

  return (
    <>
      <Layout searchFieldProps={searchFieldProps} darkModeProps={darkModeProps}>
        <LoadingBackdrop open={catalog.isLoading || (details.isFetching && requestedId !== selectedGame?.id)} />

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
              onChange={handleSorting}
              aria-label="sorting"
            >
              <ToggleButton value="default" title="Trending" size={mediaQueryToSize()}>
                <WhatshotIcon fontSize="small" sx={{ mr: matchesXs ? 0 : 0.75 }} />
                {!matchesXs && 'Trending'}
              </ToggleButton>
              <ToggleButton value="releaseDate" title="Newest" size={mediaQueryToSize()}>
                <DateRangeIcon fontSize="small" sx={{ mr: matchesXs ? 0 : 0.75 }} />
                {!matchesXs && 'Newest'}
              </ToggleButton>
              <ToggleButton value="name" title="A–Z" size={mediaQueryToSize()}>
                <AbcIcon fontSize="small" sx={{ mr: matchesXs ? 0 : 0.75 }} />
                {!matchesXs && 'A–Z'}
              </ToggleButton>
              <ToggleButton value="rating" title="Top rated" size={mediaQueryToSize()}>
                <StarIcon fontSize="small" sx={{ mr: matchesXs ? 0 : 0.75 }} />
                {!matchesXs && 'Top rated'}
              </ToggleButton>
            </ToggleButtonGroup>

          </Stack>

          {/* Mobile: horizontal scroll category pills */}
          {!matchesMd && hasSidebarData && (
            <Stack spacing={1} sx={{ pb: 2 }}>
              <MobilePillRow items={topGenres} selected={navigation.genre} onSelect={handleCategoryChange} type="genre" />
              <MobilePillRow items={topPublishers} selected={navigation.publisher} onSelect={handleCategoryChange} type="publisher" />
              <MobilePillRow items={topDevelopers} selected={navigation.developer} onSelect={handleCategoryChange} type="developer" />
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
            <Box>
              {count > 0 && (
                <Typography variant="caption" sx={{ display: 'block', color: 'text.disabled', mb: 1.5, fontFamily: 'JetBrains Mono, monospace' }}>
                  {count.toLocaleString()} titles
                </Typography>
              )}
              <Grid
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
              </Grid>

              {count > 0 && (
                <Stack sx={{ alignItems: 'center', pt: 3 }}>
                  <Pagination
                    defaultPage={defaultNavigation.page}
                    hidePrevButton={navigation.page === defaultNavigation.page}
                    hideNextButton={navigation.page >= pagesCount(count)}
                    siblingCount={0}
                    count={pagesCount(count)}
                    page={navigation.page}
                    variant="outlined"
                    shape="rounded"
                    size="large"
                    onChange={(_, page) => handleNavigation(page)}
                  />
                </Stack>
              )}
            </Box>
          </Box>
        </Box>
        <Footer />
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
            game={selectedGame}
            showUserRating={!!userId}
            userRating={selectedGame ? (relatedRatings.data ?? ratings.data)?.[selectedGame.id] : undefined}
            open={!!selectedGame}
            handleClose={handleCloseGameDetails}
            handleSelectGame={handleOpenGameDetails}
          />
        )}
      </Suspense>
    </>
  )
}

export default Landing
