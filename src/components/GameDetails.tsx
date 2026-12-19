import React, { Fragment, ReactElement, ReactNode, useEffect, useId, useRef, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Box, Card, CardActionArea, CardContent, Chip, Dialog, DialogContent, Grid, IconButton, Link, Rating, Skeleton,
  Stack, Typography, useMediaQuery } from '@mui/material'
import { alpha, useTheme } from '@mui/material/styles'
import RateIcon from '@mui/icons-material/StarBorderRounded'
import StarIcon from '@mui/icons-material/Star'
import CloseIcon from '@mui/icons-material/CloseRounded'
import BackIcon from '@mui/icons-material/ArrowBackRounded'
import LanguageIcon from '@mui/icons-material/LanguageRounded'
import StoreIcon from '@mui/icons-material/StorefrontRounded'
import SportsEsportsIcon from '@mui/icons-material/SportsEsportsRounded'
import YouTubeIcon from '@mui/icons-material/YouTube'
import XIcon from '@mui/icons-material/X'
import ForumIcon from '@mui/icons-material/ForumRounded'
import LiveTvIcon from '@mui/icons-material/LiveTvRounded'
import FacebookIcon from '@mui/icons-material/Facebook'
import moment from 'moment'

import { useGames } from '../hooks/useGames'
import { To1Precision, ToHostname, monoFont } from '../utils/format'
import { IGameDetails, IGameSummary } from '../types/Game'
import Carousel from './Carousel'
import { GameMeta } from './GameCard'
import Notification from './Notification'


interface IGameDetailsProps {
  open: boolean,
  handleClose: () => void,
  game: IGameDetails | null,
  handleSelectGame: (game: IGameSummary) => void,
  handleBack?: () => void,
  userRating?: number,
  showUserRating?: boolean,
  darkMode?: boolean
}

const maxWidth = "lg"
const maxScreenshotWidth = 889
const maxScreenshotHeight = 500
const maxLogoHeightMd = 571
const maxLogoHeightSm = 471
const maxLogoHeightXs = 271

const trailerEmbedURL = (url: string) => {
  try {
    const id = new URL(url).searchParams.get('v')
    return id ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}` : ''
  } catch {
    return ''
  }
}

// Stores come first: they answer "where can I play this?"
const linkKinds: { match: string, label: string, icon: ReactElement, store?: boolean }[] = [
  { match: 'steam', label: 'Steam', icon: <StoreIcon />, store: true },
  { match: 'epic', label: 'Epic Games', icon: <StoreIcon />, store: true },
  { match: 'gog', label: 'GOG', icon: <StoreIcon />, store: true },
  { match: 'xbox', label: 'Xbox', icon: <SportsEsportsIcon />, store: true },
  { match: 'playstation', label: 'PlayStation', icon: <SportsEsportsIcon />, store: true },
  { match: 'nintendo', label: 'Nintendo', icon: <SportsEsportsIcon />, store: true },
  { match: 'twitch', label: 'Twitch', icon: <LiveTvIcon /> },
  { match: 'youtube', label: 'YouTube', icon: <YouTubeIcon /> },
  { match: 'twitter', label: 'X', icon: <XIcon /> },
  { match: 'x.com', label: 'X', icon: <XIcon /> },
  { match: 'facebook', label: 'Facebook', icon: <FacebookIcon /> },
  { match: 'discord', label: 'Discord', icon: <ForumIcon /> },
]

const describeLink = (url: string) => {
  const host = ToHostname(url)
  const name = host.toLowerCase()
  // brand names start a host label (store.steampowered.com); a full domain must be the host or its parent (not roblox.com for x.com)
  const kind = linkKinds.find(k => k.match.includes('.')
    ? name === k.match || name.endsWith(`.${k.match}`)
    : `.${name}`.includes(`.${k.match}`))
  return { url, host, label: kind?.label ?? host, icon: kind?.icon ?? <LanguageIcon />, store: !!kind?.store }
}

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name)
const names = (items: { name: string }[]) => [...items].sort(byName).map(i => i.name).join(', ')

const Section = ({ title, children }: { title: string, children: ReactNode }) => (
  <Grid size={{ xs: 12 }} component="section">
    <Typography variant="h5" component="h3" sx={{ fontSize: { xs: 18, sm: 20 }, mb: 1.5 }}>{title}</Typography>
    {children}
  </Grid>
)

const MetaRow = ({ label, children }: { label: string, children: ReactNode }) => (
  <>
    <Typography component="dt" variant="overline" sx={{ color: 'text.secondary', lineHeight: '24px' }}>{label}</Typography>
    <Typography component="dd" variant="body2" sx={{ m: 0, lineHeight: '24px', mb: { xs: 1, sm: 0 } }}>{children}</Typography>
  </>
)

const metaListSx = {
  display: 'grid',
  gridTemplateColumns: { xs: '1fr', sm: 'max-content 1fr' },
  columnGap: 3,
  rowGap: { xs: 0, sm: 1 },
  alignItems: 'center',
  m: 0
}

const GameRating = ({ rating, count }: { rating: number, count?: number }) => {
  if (rating <= 0) {
    return <Typography variant="body2" sx={{ color: 'text.secondary' }}>Not rated yet</Typography>
  }
  return (
    <Stack direction="row" sx={{ alignItems: 'center', gap: 0.75 }}>
      <StarIcon sx={{ fontSize: 22, color: 'primary.main' }} />
      <Box sx={{ fontFamily: monoFont, fontSize: 18, fontWeight: 600 }}>
        {To1Precision(rating)}
        <Box component="span" sx={{ color: 'text.secondary', fontWeight: 400 }}> / 5</Box>
      </Box>
      {count !== undefined && (
        <Typography sx={{ fontFamily: monoFont, fontSize: 12, color: 'text.secondary', ml: 0.5 }}>
          {count.toLocaleString()} {count === 1 ? 'rating' : 'ratings'}
        </Typography>
      )}
    </Stack>
  )
}

const LinkChips = ({ links }: { links: ReturnType<typeof describeLink>[] }) => (
  <Stack direction="row" component="span" sx={{ flexWrap: 'wrap', gap: 1, py: 0.5 }}>
    {links.map((link, i) => (
      <Chip
        key={`${i}-${link.host}`}
        component="a"
        href={link.url}
        target="_blank"
        rel="noopener"
        clickable
        size="small"
        icon={link.icon}
        label={link.label}
        variant="outlined"
        title={`${link.label} (${link.host})`}
        sx={{
          px: 0.5,
          '& .MuiChip-icon': { ml: 0.25, mr: 0.5, fontSize: 18 },
          '& .MuiChip-label': { px: 0.5 },
          '&:hover': { borderColor: 'primary.main' }
        }}
      />
    ))}
  </Stack>
)

interface IRelatedGamesRowProps {
  title: string
  games: IGameSummary[]
  handleSelectGame: (game: IGameSummary) => void
}

const RelatedGamesRow = ({ title, games, handleSelectGame }: IRelatedGamesRowProps) => {
  if (games.length === 0) return null

  return (
    <Section title={title}>
      <Box sx={{
        display: 'grid',
        gridAutoFlow: 'column',
        gridAutoColumns: { xs: '42%', sm: '28%', md: 'calc((100% - 40px) / 6)' },
        gap: 1,
        overflowX: 'auto',
        pb: 1
      }}>
        {games.map(related => (
          <Card key={related.id} variant="outlined">
            <CardActionArea aria-label={`Open ${related.name}`} onClick={() => handleSelectGame(related)}>
              <Box
                component="img"
                src={related.logoUrl}
                alt={`${related.name} cover`}
                loading="lazy"
                sx={{ width: '100%', aspectRatio: '3 / 4', objectFit: 'cover', display: 'block', bgcolor: 'action.hover' }}
              />
              <CardContent sx={{ p: 1, '&:last-child': { pb: 1 } }}>
                <Typography noWrap sx={{ fontWeight: 600, fontSize: 13, lineHeight: 1.3 }}>{related.name}</Typography>
                <GameMeta rating={related.rating} releaseDate={related.releaseDate} />
              </CardContent>
            </CardActionArea>
          </Card>
        ))}
      </Box>
    </Section>
  )
}

const GameDetails = (props: IGameDetailsProps) => {
  const { open, handleClose, game, handleSelectGame, handleBack, userRating, showUserRating } = props

  const theme = useTheme()
  const fullscreen = useMediaQuery(theme.breakpoints.down('md'))
  const matchesMd = useMediaQuery(theme.breakpoints.up('md'))
  const matchesXs = useMediaQuery(theme.breakpoints.only('xs'))
  const matchesSm = useMediaQuery(theme.breakpoints.only('sm'))
  const titleId = useId()
  const topRef = useRef<HTMLDivElement>(null)

  const { rate, refreshGames } = useGames()

  const rating = useMutation({
    mutationFn: ({ id, value }: { id: number, value: number }) => rate({ rating: value }, id),
    onSuccess: () => refreshGames('ratings')
  })

  const mediaQueryToSize = (): "small" | "medium" | "large" => {
    return matchesXs ? "small" : matchesSm ? "medium" : "large"
  }

  const [logoLoaded, setLogoLoaded] = useState<boolean>(false)
  const [scrDimensions, setScrDimensions] = useState<{width: number, height: number}>({width: maxScreenshotWidth, height: maxScreenshotHeight})

  useEffect(() => {
    setScrDimensions({
      height: matchesXs ? maxScreenshotHeight * 0.45 : matchesSm ? maxScreenshotHeight * 0.7 : maxScreenshotHeight,
      width: matchesXs ? maxScreenshotWidth * 0.45 : matchesSm ? maxScreenshotWidth * 0.7 : maxScreenshotWidth
    })
  }, [matchesXs, matchesSm, matchesMd])

  useEffect(() => {
    topRef.current?.scrollIntoView({ block: 'start' })
  }, [game?.id])

  const handleCloseDialog = () => {
    handleClose()
    setLogoLoaded(false)
    rating.reset()
  }

  if (!game) {
    return <Fragment />
  }

  const trailerURL = trailerEmbedURL(game.trailers[0])
  const links = (game.websites ?? []).map(describeLink)
  const storeLinks = links.filter(l => l.store)
  const otherLinks = links.filter(l => !l.store)
  const canRate = showUserRating && game.releaseDate && moment(game.releaseDate) <= moment()

  const barButtonSx = {
    m: { xs: 0.5, md: 1 },
    bgcolor: alpha(theme.palette.background.paper, 0.8),
    backdropFilter: 'blur(8px)',
    '&:hover': { bgcolor: alpha(theme.palette.background.paper, 0.95) }
  }

  return (
    <Fragment>
      <Notification
        message={rating.variables?.id === game.id ? rating.error?.message : undefined}
        resetMessage={rating.reset}
      />
      <Dialog
        fullWidth={true}
        maxWidth={maxWidth}
        fullScreen={fullscreen}
        open={open}
        onClose={handleCloseDialog}
        scroll="body"
        aria-labelledby={titleId}
        // visible overflow lets the top bar stick to the scrolling dialog container
        slotProps={{ paper: { sx: { overflowY: 'visible', '&.MuiDialog-paperFullScreen': { m: 0, width: '100%', maxWidth: '100%', height: 'auto', minHeight: '100%' } } } }}
      >
        <Box sx={{
          position: 'sticky', top: 0, zIndex: 2, display: 'flex', justifyContent: 'space-between',
          height: { xs: 'auto', md: 0 }, bgcolor: { xs: 'background.paper', md: 'transparent' }
        }}>
          {handleBack
            ? <IconButton aria-label="Back to previous game" onClick={handleBack} sx={barButtonSx}><BackIcon /></IconButton>
            : <span />
          }
          <IconButton aria-label="Close" onClick={handleCloseDialog} sx={barButtonSx}>
            <CloseIcon />
          </IconButton>
        </Box>

        <DialogContent ref={topRef} sx={{ p: { xs: 2, sm: 3 } }}>
          <Grid container direction="row" spacing={{ xs: 2, md: 3 }}>
            <Grid size={{ xs: 12 }} sx={{
              display: 'grid',
              columnGap: { xs: 2, md: 3 },
              rowGap: 2,
              gridTemplateColumns: { xs: '2fr 3fr', sm: '1fr 1fr', md: '4.5fr 7.5fr' },
              gridTemplateRows: { md: 'auto 1fr' },
              gridTemplateAreas: { xs: '"title title" "cover facts"', md: '"cover title" "cover facts"' }
            }}>
              <Box sx={{ gridArea: 'cover' }}>
                <Box
                  component="img"
                  src={game.logoUrl || ""}
                  alt={`${game.name} cover`}
                  sx={{ maxWidth: '100%', borderRadius: 1, display: logoLoaded ? 'block' : 'none', mx: 'auto' }}
                  onLoad={() => setLogoLoaded(true)}
                />
                {!logoLoaded &&
                  <Skeleton
                    height={ matchesXs ? maxLogoHeightXs : matchesSm ? maxLogoHeightSm : maxLogoHeightMd }
                    variant="rounded"
                    animation="wave"
                  />
                }
              </Box>

              <Stack spacing={{ xs: 1, sm: 2 }} sx={{ gridArea: 'title' }}>
                <Typography
                  id={titleId}
                  component="h2"
                  variant={matchesMd ? 'h3' : 'h4'}
                  sx={{ pr: { md: 5 }, overflowWrap: 'break-word' }}
                >
                  {game.name}
                </Typography>
                <GameRating rating={game.rating} count={game.ratingCount} />
              </Stack>

              <Box component="dl" sx={{ ...metaListSx, gridArea: 'facts', alignSelf: 'start' }}>
                <MetaRow label="Released">
                  <Box component="span" sx={{ fontFamily: monoFont, fontSize: 13 }}>
                    {game.releaseDate ? moment(game.releaseDate).format('D MMM YYYY') : 'TBA'}
                  </Box>
                </MetaRow>
                {game.publishers.length > 0 && <MetaRow label="Publishers">{names(game.publishers)}</MetaRow>}
                {game.developers.length > 0 && <MetaRow label="Developers">{names(game.developers)}</MetaRow>}
                {game.genres.length > 0 && <MetaRow label="Genres">{names(game.genres)}</MetaRow>}
                {game.platforms.length > 0 && <MetaRow label="Platforms">{names(game.platforms)}</MetaRow>}
                {game.gameModes.length > 0 && <MetaRow label="Game modes">{names(game.gameModes)}</MetaRow>}
                {canRate &&
                  <MetaRow label="Your rating">
                    <Chip
                      component="span"
                      label={
                        <Rating
                          value={userRating || null}
                          disabled={rating.isPending}
                          max={5}
                          size={mediaQueryToSize()}
                          icon={<RateIcon fontSize={mediaQueryToSize()} sx={{ color: 'primary.main' }} />}
                          emptyIcon={<RateIcon fontSize={mediaQueryToSize()} />}
                          onChange={(_, value) => { if (value !== null) rating.mutate({ id: game.id, value }) }}
                        />
                      }
                      variant="outlined"
                      onDelete={userRating && !rating.isPending ? () => rating.mutate({ id: game.id, value: 0 }) : undefined}
                      size={matchesXs || matchesSm ? "small" : "medium"}
                    />
                  </MetaRow>
                }
              </Box>
            </Grid>

            {game.summary && (
              <Grid size={{ xs: 12 }}>
                <Typography variant={matchesXs ? "body2" : "body1"} sx={{ maxWidth: '70ch', whiteSpace: 'pre-line' }}>
                  {game.summary}
                </Typography>
              </Grid>
            )}

            {trailerURL && (
              <Section title="Trailer">
                <Box sx={{ position: 'relative', width: '100%', aspectRatio: '16 / 9', overflow: 'hidden', borderRadius: 1.5, bgcolor: 'black' }}>
                  <Box
                    component="iframe"
                    title="Game trailer"
                    src={trailerURL}
                    loading="lazy"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0 }}
                  />
                </Box>
                {game.trailers[1] && (
                  <Link href={game.trailers[1]} target="_blank" rel="noopener" sx={{ display: 'inline-block', mt: 1 }}>
                    Watch another trailer
                  </Link>
                )}
              </Section>
            )}

            {game.screenshots.length > 0 && (
              <Section title="Screenshots">
                <Carousel
                  imgUrls={game.screenshots}
                  scrDimensions={{height: scrDimensions.height, width: scrDimensions.width}}
                  maxImgHeight={maxScreenshotHeight}
                  maxImgWidth={maxScreenshotWidth}
                />
              </Section>
            )}

            {links.length > 0 && (
              <Section title="Links">
                <Box component="dl" sx={metaListSx}>
                  {storeLinks.length > 0 && <MetaRow label="Get it on"><LinkChips links={storeLinks} /></MetaRow>}
                  {otherLinks.length > 0 && <MetaRow label={storeLinks.length > 0 ? 'More' : 'Websites'}><LinkChips links={otherLinks} /></MetaRow>}
                </Box>
              </Section>
            )}

            <RelatedGamesRow title="Similar games" games={game.similarGames} handleSelectGame={handleSelectGame} />
            <RelatedGamesRow title="More from this franchise" games={game.franchiseGames} handleSelectGame={handleSelectGame} />
          </Grid>
        </DialogContent>
      </Dialog>
    </Fragment>
  )
}

export default GameDetails
