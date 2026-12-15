import React, { Fragment, useEffect, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Box, Card, CardActionArea, CardContent, Chip, Container, Dialog, DialogContent, Grid, IconButton, Link, Rating, Skeleton,
  Stack, Typography, useMediaQuery } from '@mui/material'
import { useTheme } from '@mui/material/styles'
import RateIcon from '@mui/icons-material/StarBorderRounded'
import CloseIcon from '@mui/icons-material/CloseRounded'
import LanguageIcon from '@mui/icons-material/LanguageRounded'
import StoreIcon from '@mui/icons-material/StorefrontRounded'
import SportsEsportsIcon from '@mui/icons-material/SportsEsportsRounded'
import YouTubeIcon from '@mui/icons-material/YouTube'
import TwitterIcon from '@mui/icons-material/Twitter'
import ForumIcon from '@mui/icons-material/ForumRounded'
import LiveTvIcon from '@mui/icons-material/LiveTvRounded'
import FacebookIcon from '@mui/icons-material/Facebook'
import moment from 'moment'

import { useGames } from '../hooks/useGames'
import { To1Precision, ToHostname } from '../utils/format'
import { IGameDetails, IGameSummary } from '../types/Game'
import { ICompany } from '../types/Company'
import { IGenre } from '../types/Genre'
import { IPlatform } from '../types/Platform'
import Carousel from './Carousel'
import Notification from './Notification'


interface IGameDetailsProps {
  open: boolean,
  handleClose: () => void,
  game: IGameDetails | null,
  handleSelectGame: (game: IGameSummary) => void,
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

interface IRelatedGamesRowProps {
  title: string
  games: IGameSummary[]
  handleSelectGame: (game: IGameSummary) => void
}

const RelatedGamesRow = ({ title, games, handleSelectGame }: IRelatedGamesRowProps) => {
  if (games.length === 0) return null

  return (
    <Grid size={{ xs: 12 }}>
      <Typography variant="h6" color="primary" sx={{ mb: 1 }}>{title}</Typography>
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
                alt={`${related.name} logo`}
                loading="lazy"
                sx={{ width: '100%', aspectRatio: '3 / 4', objectFit: 'cover', display: 'block', bgcolor: 'action.hover' }}
              />
              <CardContent sx={{ p: 1, '&:last-child': { pb: 1 } }}>
                <Typography variant="subtitle2" noWrap>{related.name}</Typography>
                <Stack direction="row" sx={{ justifyContent: 'space-between', color: 'text.secondary', mt: 0.5 }}>
                  <Typography variant="caption">{related.rating > 0 ? To1Precision(related.rating) : ''}</Typography>
                  <Typography variant="caption">{related.releaseDate?.split('-')[0]}</Typography>
                </Stack>
              </CardContent>
            </CardActionArea>
          </Card>
        ))}
      </Box>
    </Grid>
  )
}

const GameDetails = (props: IGameDetailsProps) => {
  const { open, handleClose, game, handleSelectGame, userRating, showUserRating } = props

  const theme = useTheme()
  const fullscreen = useMediaQuery(theme.breakpoints.down('md'))
  const matchesMd = useMediaQuery(theme.breakpoints.up('md'))
  const matchesXs = useMediaQuery(theme.breakpoints.only('xs'))
  const matchesSm = useMediaQuery(theme.breakpoints.only('sm'))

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

  const gridRowSx = {
    paddingTop: matchesXs ? '1px' : theme.spacing(1),
    paddingBottom: matchesXs ? '1px' : theme.spacing(1),
    lineHeight: matchesXs ? 1 : 'normal'
  }

  const chipSx = {
    fontSize: matchesXs ? 11 : 'default',
    mr: theme.spacing(1)
  }

  const handleCloseDialog = () => {
    handleClose()
    setLogoLoaded(false)
    rating.reset()
  }

  if (!game) {
    return <Fragment />
  }

  const trailerURL = trailerEmbedURL(game.trailers[0])
  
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
      >
        <Container maxWidth={maxWidth} disableGutters={true}>
          <DialogContent sx={{padding: matchesXs ? theme.spacing(1) : theme.spacing(2)}}>
            <Grid container direction="row" spacing={matchesXs ? 1 : 2} sx={{ justifyContent: "space-between" }}>
              {/* Logo */}
              <Grid size={{ xs: 6, sm: 6, md: 4.5 }}>
                <Box sx={{
                  textAlign: 'center',
                  maxWidth: '100%'
                }}>
                  <img
                    src={game?.logoUrl || ""}
                    alt={game?.name + " logo"}
                    style={{maxWidth: '100%', display: logoLoaded ? 'inline' : 'none'}}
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
              </Grid>

              {/* Close button, release date, publishers, developers, genres, platforms, rating */}
              <Grid container size={{ xs: 6, sm: 6, md: 7.5 }} spacing={matchesXs ? 1 : 2} sx={{ flexDirection: "column" }}>
                <Grid sx={{textAlign: 'right', pt: matchesXs ? 0 : theme.spacing(1), pb: 0}}>
                  <IconButton
                    sx={{padding: 0}}
                    onClick={handleCloseDialog} 
                    color="secondary" 
                    size={matchesXs ? "small" : "medium"}
                  >
                    <CloseIcon />
                  </IconButton>
                </Grid>
                <Grid sx={{...gridRowSx, pt: 0}}>
                  <Typography variant={matchesXs ? 'h6' : matchesSm ? 'h4' : 'h3'} sx={{fontWeight: matchesXs ? 'normal' : 'bold'}}>{game?.name}</Typography>
                </Grid>
                {game.rating > 0 &&
                  <Grid size={{ xs: 12 }} sx={gridRowSx}>
                    <Chip 
                      label={<Typography variant={matchesXs ? "h6" : "h5"}>{To1Precision(game.rating)}</Typography>}
                      variant="outlined"
                      color={game.rating >= 4 ? "success" : game.rating === 3 ? "warning" : "error"}
                      size={matchesXs || matchesSm ? "small" : "medium"}
                    />
                  </Grid>
                }
                <Grid sx={gridRowSx}>
                  <Typography variant={matchesXs ? "body2" : "h6"} color="primary">Released {moment(game?.releaseDate).format('DD MMM, YYYY')}</Typography>
                </Grid>
                <Grid size={{ xs: 12 }} sx={gridRowSx}>
                  <Typography variant={matchesXs ? "caption" : "subtitle1"} color="primary" sx={chipSx}>Publishers</Typography>
                  {[...game?.publishers ?? []].sort((a, b) => a.name.length - b.name.length).map((p: ICompany) => (
                    <Typography key={p.name} variant={matchesXs ? "caption" : "subtitle2"} color="secondary" sx={{ ...chipSx, display: "inline-block" }}>{p.name}</Typography>
                  ))}
                </Grid>
                <Grid size={{ xs: 12 }} sx={gridRowSx}>
                  <Typography variant={matchesXs ? "caption" : "subtitle1"} color="primary" sx={chipSx}>Developers</Typography>
                  {[...game?.developers ?? []].sort((a, b) => a.name.length - b.name.length).map((d: ICompany) => (
                    <Typography key={d.name} variant={matchesXs ? "caption" : "subtitle2"} color="secondary" sx={{ ...chipSx, display: "inline-block" }}>{d.name}</Typography>
                  ))}
                </Grid>
                <Grid size={{ xs: 12 }} sx={gridRowSx}>
                  <Typography variant={matchesXs ? "caption" : "subtitle1"} color="primary" sx={chipSx}>Genres</Typography>
                  {[...game?.genres ?? []].sort((a, b) => a.name.length - b.name.length).map((g: IGenre) => (
                    <Typography key={g.name} variant={matchesXs ? "caption" : "subtitle2"} color="secondary" sx={{ ...chipSx, display: "inline-block" }}>{g.name}</Typography>
                  ))}
                </Grid>
                <Grid size={{ xs: 12 }} sx={gridRowSx}>
                <Typography variant={matchesXs ? "caption" : "subtitle1"} color="primary" sx={chipSx}>Platforms</Typography>
                  {[...game?.platforms ?? []].sort((a, b) => a.name.localeCompare(b.name)).map((p: IPlatform) => (
                    <Typography key={p.name} variant={matchesXs ? "caption" : "subtitle2"} color="secondary" sx={{ ...chipSx, display: "inline-block" }}>{p.abbreviation}</Typography>
                  ))}
                </Grid>
                {game.gameModes.length > 0 &&
                  <Grid size={{ xs: 12 }} sx={gridRowSx}>
                    <Typography variant={matchesXs ? "caption" : "subtitle1"} color="primary" sx={chipSx}>Game Modes</Typography>
                    <Stack direction="row" sx={{ display: 'inline-flex', flexWrap: 'wrap', gap: 0.75 }}>
                      {game.gameModes.map(mode => <Chip key={mode.id} label={mode.name} size="small" variant="outlined" />)}
                    </Stack>
                  </Grid>
                }
                {showUserRating && game.releaseDate && moment(game.releaseDate) <= moment() &&
                  <Grid size={{ xs: 12 }} sx={gridRowSx}>
                    <Stack direction="row" sx={{ alignItems: "center" }}>
                      <Typography variant={matchesXs ? "caption" : "subtitle1"} color="primary" sx={chipSx}>Your rating </Typography>
                      <Chip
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
                    </Stack>
                  </Grid>
                }
              </Grid>

              {/* Trailers */}
              {trailerURL && (
                <Grid size={{ xs: 12 }}>
                  <Typography variant={matchesXs ? 'body1' : 'h6'} color="primary" sx={{ mb: 1 }}>Trailer</Typography>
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
                </Grid>
              )}

              {/* Summary */} 
              <Grid size={{ xs: 12 }}>
                <Typography 
                  variant={matchesXs ? "body2" : "body1"} 
                  sx={{
                    letterSpacing: matchesXs ? 0 : 'normal', 
                    fontStyle: 'italic', 
                    mr: matchesXs ? theme.spacing(1) : theme.spacing(5),
                    ml: matchesXs ? theme.spacing(1) : theme.spacing(5)
                  }}
                >
                  {game?.summary}
                </Typography>
              </Grid>

              {/* Screenshots */}
              <Grid size={{ xs: 12 }}>
                <Carousel 
                  imgUrls={game.screenshots} 
                  scrDimensions={{height: scrDimensions.height, width: scrDimensions.width}} 
                  maxImgHeight={maxScreenshotHeight}
                  maxImgWidth={maxScreenshotWidth}
                />
              </Grid>

              {/* websites */}
              {game?.websites?.length && (
                <Grid size={{ xs: 12 }}>
                  <Box sx={{ ml: matchesXs ? theme.spacing(1) : theme.spacing(5) }}>
                    <Typography variant={matchesXs ? 'body1' : 'h6'} color="primary" sx={{ mb: 1 }}>Links</Typography>
                    <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1 }}>
                      {game.websites.map((url, i) => {
                        const host = ToHostname(url)
                        const lower = host.toLowerCase()
                        let label = host
                        let icon = <LanguageIcon fontSize="small" />
                        if (lower.includes('steam')) { label = 'Steam'; icon = <StoreIcon fontSize="small" /> }
                        else if (lower.includes('epic')) { label = 'Epic Games'; icon = <StoreIcon fontSize="small" /> }
                        else if (lower.includes('gog')) { label = 'GOG'; icon = <StoreIcon fontSize="small" /> }
                        else if (lower.includes('xbox')) { label = 'Xbox'; icon = <SportsEsportsIcon fontSize="small" /> }
                        else if (lower.includes('playstation')) { label = 'PlayStation'; icon = <SportsEsportsIcon fontSize="small" /> }
                        else if (lower.includes('nintendo')) { label = 'Nintendo'; icon = <SportsEsportsIcon fontSize="small" /> }
                        else if (lower.includes('twitch')) { label = 'Twitch'; icon = <LiveTvIcon fontSize="small" /> }
                        else if (lower.includes('youtube')) { label = 'YouTube'; icon = <YouTubeIcon fontSize="small" /> }
                        else if (lower.includes('twitter') || lower === 'x.com') { label = 'Twitter'; icon = <TwitterIcon fontSize="small" /> }
                        else if (lower.includes('facebook')) { label = 'Facebook'; icon = <FacebookIcon fontSize="small" /> }
                        else if (lower.includes('discord')) { label = 'Discord'; icon = <ForumIcon fontSize="small" /> }
                        return (
                          <Chip
                            key={`${i}-${host}`}
                            component="a"
                            href={url}
                            target="_blank"
                            rel="noopener"
                            clickable
                            size={'small'}
                            icon={icon}
                            label={label}
                            color="info"
                            variant="outlined"
                            sx={{
                              px: 0.5,
                              '& .MuiChip-icon': {
                                ml: 0.25,
                                mr: 0.5,
                                fontSize: 18,
                                width: 18,
                                height: 18,
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center'
                              },
                              '& .MuiChip-label': {
                                px: 0.5
                              },
                              '&:hover': { borderColor: 'primary.main' }
                            }}
                            title={`${label} (${host})`}
                          />
                        )
                      })}
                    </Stack>
                  </Box>
                </Grid>
              )}

              <RelatedGamesRow title="Similar Games" games={game.similarGames} handleSelectGame={handleSelectGame} />
              <RelatedGamesRow title="More from This Franchise" games={game.franchiseGames} handleSelectGame={handleSelectGame} />
            </Grid>
          </DialogContent>
        </Container>
      </Dialog>
    </Fragment>
  )
}

export default GameDetails
