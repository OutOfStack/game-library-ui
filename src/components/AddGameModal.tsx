import React, { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import {
  Autocomplete, AutocompleteChangeReason, AutocompleteChangeDetails, Grid, TextField, Typography, useMediaQuery, useTheme
} from '@mui/material'
import { LocalizationProvider, MobileDatePicker, DesktopDatePicker } from '@mui/x-date-pickers'
import { AdapterMoment as DateAdapter } from '@mui/x-date-pickers/AdapterMoment'
import moment from 'moment'

import Modal from './Modal'
import ImageUploader from './ImageUploader'
import { ICreateGame, isCoverImage, isScreenshotImage } from '../types/Game'
import { IPlatform } from '../types/Platform'
import { IGenre } from '../types/Genre'
import { useGames } from '../hooks/useGames'
import { useGenres } from '../hooks/useGenres'
import { usePlatforms } from '../hooks/usePlatforms'
import { isTouchDevice } from '../utils/devices'
import { IsValidUrl } from '../utils/validators'


const fieldWidthLarge = '520px'
const fieldWidthSmall = '210px'
const dateFormat="YYYY-MM-DD"

interface IAddGameModal {
  handleAddGameDialogClose: () => void,
  handleGameAdded: () => void,
  addGameDialogOpen: boolean
}

const AddGameModal = (props: IAddGameModal) => {
  const { handleAddGameDialogClose, handleGameAdded, addGameDialogOpen } = props

  const { create: createGame, uploadGameImages, refreshGames } = useGames()
  const genresQuery = useGenres(addGameDialogOpen)
  const platformsQuery = usePlatforms(addGameDialogOpen)
  const genres = genresQuery.data ?? []
  const platforms = platformsQuery.data ?? []
  const theme = useTheme()
  const matchesMd = useMediaQuery(theme.breakpoints.up('md'))
  const DatePicker = isTouchDevice() ? MobileDatePicker : DesktopDatePicker

  const [cover, setCover] = useState<File | null>(null)
  const [screenshots, setScreenshots] = useState<File[]>([])

  //#region add game

  interface IAddGameValidation {
    name: string,
    developer: string,
    releaseDate: string,
    summary: string,
    genres: string,
    platforms: string,
    logo: string,
    screenshots: string,
    websites: string,
    [index: string]: string
  }

  const [addGame, setAddGame] = useState<ICreateGame>({} as ICreateGame)
  const [addGameValidation, setAddGameValidation] = useState<IAddGameValidation>({
    name: "",
    developer: "",
    releaseDate: "",
    summary: "",
    genres: "",
    platforms: "",
    logo: "",
    screenshots: "",
    websites: ""
  })

  const handleAddGameFieldChange = (e: React.ChangeEvent<HTMLTextAreaElement | HTMLInputElement>, field: string) => {
    const value = e.target.value?.trimStart()
    setAddGame(g => ({ ...g, [field]: value }))
    // remove error if there is a value now
    if (addGameValidation[field]?.length > 0 && value?.length > 0) {
      setAddGameValidation(v => ({ ...v, [field]: '' }))
    }
  }

  const handleAddGameWebsitesChange = (e: React.ChangeEvent<HTMLTextAreaElement | HTMLInputElement>) => {
    const value = e.target.value?.trimStart()
    const websites = value ? value.split(",").map(g => g.trim()) : []
    setAddGame(g => ({ ...g, websites: websites }))
    // remove error if there is a value now
    if (addGameValidation.websites?.length > 0) {
      setAddGameValidation(v => ({ ...v, websites: '' }))
    }
  }

  const validateAddGameForm = (): boolean => {
    let valid = true
    if (!addGame.name) {
      setAddGameValidation(v => ({ ...v, name: 'Name is required' }))
      valid = false
    }

    if (!addGame.developer) {
      setAddGameValidation(v => ({ ...v, developer: 'Developer is required' }))
      valid = false
    }

    if (!addGame.releaseDate) {
      setAddGameValidation(v => ({ ...v, releaseDate: 'Release date is required' }))
      valid = false
    } else if (!moment(addGame.releaseDate).isValid()) {
      setAddGameValidation(v => ({ ...v, releaseDate: `Invalid date or format. Should be ${dateFormat}` }))
      valid = false
    }

    if (!addGame.summary) {
      setAddGameValidation(v => ({ ...v, summary: 'Summary is required' }))
      valid = false
    }

    if (!addGame.genresIds?.length) {
      setAddGameValidation(v => ({ ...v, genres: 'At least one genre is required' }))
      valid = false
    }

    if (!addGame.platformsIds?.length) {
      setAddGameValidation(v => ({ ...v, platforms: 'At least one platform is required' }))
      valid = false
    }

    if (!cover) {
      setAddGameValidation(v => ({ ...v, logo: 'Cover is required' }))
      valid = false
    }

    if (screenshots.length === 0) {
      setAddGameValidation(v => ({ ...v, screenshots: 'Screenshots are required' }))
      valid = false
    }

    if (addGame.websites?.length > 0) {
      let msg = "" 
      addGame.websites.forEach(url => {
        if (!IsValidUrl(url)) {
          msg += `Website ${url} is not valid. `
        }
      })

      if (msg.length > 0) {
        setAddGameValidation(v => ({ ...v, websites: msg }))
        valid = false
      }
    }

    return valid
  }

  const creation = useMutation({
    mutationFn: async () => {
      const { files } = await uploadGameImages(cover!, screenshots)
      if (!files?.length) throw new Error('An error occurred on image upload. Try again later')

      const game = await createGame({
        ...addGame,
        releaseDate: moment(addGame.releaseDate).format(dateFormat),
        logoUrl: files.find(isCoverImage)?.fileUrl,
        screenshots: files.filter(isScreenshotImage).map(image => image.fileUrl)
      })
      if (!game.id) throw new Error('An error occurred. Try again later')
    },
    onSuccess: () => {
      void refreshGames('top')
      // the parent unmounts the form, so images and autocompletes start empty next time
      setTimeout(handleGameAdded, 300)
    }
  })

  const handleAddGame = () => {
    if (validateAddGameForm()) creation.mutate()
  }

  //#endregion

  //#region upload images

  const handleCoverUpdate = (file: File | null) => {
    setCover(file)
    // remove error if there is a value now
    if (addGameValidation.logo?.length > 0 && file) {
      setAddGameValidation(v => ({ ...v, logo: '' }))
    }
  }

  const handleScreenshotsUpdate = (files: File[]) => {
    setScreenshots(files)
    // remove error if there is a value now
    if (addGameValidation.screenshots?.length > 0 && files.length) {
      setAddGameValidation(v => ({ ...v, screenshots: '' }))
    }
  }

  //#endregion

  return (
    <Modal
      fullScreen
      matchesMd={matchesMd}
      isOpen={addGameDialogOpen}
      closeDialog={() => {
        // a failed attempt shouldn't greet the next open; a pending one keeps running
        if (creation.isError) creation.reset()
        handleAddGameDialogClose()
      }}
      title='Add new game'
      dialogText={creation.isSuccess ? 'Game has been successfully added' : ''}
      dialogErrorText={creation.error?.message ?? genresQuery.error?.message ?? platformsQuery.error?.message ?? ''}
      submitActionName={creation.isPending ? 'Uploading...' : 'Add game'}
      submitDisabled={creation.isPending}
      handleSubmit={handleAddGame}
    >
      <>
        <Grid sx={{ width: matchesMd ? fieldWidthLarge : '100%' }}>
          <TextField
            required
            error={!!addGameValidation.name}
            helperText={addGameValidation.name}
            fullWidth
            label="Title"
            margin="normal"
            value={addGame?.name || ""}
            onChange={(e: React.ChangeEvent<HTMLTextAreaElement | HTMLInputElement>) => handleAddGameFieldChange(e, 'name')}
          />
        </Grid>
        <Grid sx={{ width: matchesMd ? fieldWidthLarge : '100%' }}>
          <TextField
            required
            error={!!addGameValidation.developer}
            helperText={addGameValidation.developer}
            fullWidth
            label="Developer"
            margin="normal"
            value={addGame?.developer || ""}
            onChange={(e: React.ChangeEvent<HTMLTextAreaElement | HTMLInputElement>) => handleAddGameFieldChange(e, 'developer')}
          />
        </Grid>
        <Grid sx={{ width: matchesMd ? fieldWidthLarge : '100%' }}>
          <LocalizationProvider dateAdapter={DateAdapter}>
            <DatePicker
              label="Release date"
              format={dateFormat}
              value={addGame?.releaseDate ? moment(addGame.releaseDate) : null}
              onChange={(d: moment.Moment | null) => {
                setAddGameValidation(v => ({ ...v, releaseDate: "" }))
                setAddGame(g => ({ ...g, releaseDate: d?.format(dateFormat) || "" }))
              }}
              slotProps={{
                textField: {
                  fullWidth: true,
                  margin: "normal",
                  required: true,
                  error: !!addGameValidation.releaseDate,
                  helperText: addGameValidation.releaseDate
                }
              }}
            />
          </LocalizationProvider>
        </Grid>
        <Grid sx={{ width: matchesMd ? fieldWidthLarge : '100%' }}>
          <TextField
            required
            error={!!addGameValidation.summary}
            helperText={addGameValidation.summary}
            fullWidth
            multiline
            margin="normal"
            label="Summary"
            value={addGame?.summary || ""}
            onChange={(e: React.ChangeEvent<HTMLTextAreaElement | HTMLInputElement>) => handleAddGameFieldChange(e, "summary")}
          />
        </Grid>
        <Grid sx={{ width: matchesMd ? fieldWidthLarge : '100%' }}>
          <TextField
            error={!!addGameValidation.websites}
            helperText={addGameValidation.websites}
            fullWidth
            margin="normal"
            label="Websites"
            placeholder="https://mygame.com,https://twitch.com/mygame"
            value={addGame?.websites?.join(",") || ""}
            onChange={(e: React.ChangeEvent<HTMLTextAreaElement | HTMLInputElement>) => handleAddGameWebsitesChange(e)}
          />
        </Grid>
        <Grid sx={{ width: matchesMd ? fieldWidthLarge : '100%' }}>
        <Autocomplete
          multiple
          disableCloseOnSelect
          filterSelectedOptions
          id="genres"
          options={genres}
          getOptionLabel={(option: IGenre) => option.name}
          onChange={(e: React.SyntheticEvent, value: IGenre[], reason: AutocompleteChangeReason, details?: AutocompleteChangeDetails<IGenre> | undefined) => {
            setAddGame(g => ({
              ...g,
              genresIds: value?.map(g => g.id)
            }))
            
            if (addGameValidation.genres?.length !== 0 && value?.length > 0) {
              setAddGameValidation(v => ({ ...v, genres: '' }))
            }
          }}
          renderInput={(params) => (
            <TextField
              {...params}
              required
              fullWidth
              error={!!addGameValidation.genres}
              helperText={addGameValidation.genres}
              margin="normal"
              label="Genres"
            />
          )}
        />
        <Autocomplete
          multiple
          disableCloseOnSelect
          filterSelectedOptions
          id="platforms"
          options={platforms}
          getOptionLabel={(option: IPlatform) => option.name}
          onChange={(e: React.SyntheticEvent, value: IPlatform[], reason: AutocompleteChangeReason, details?: AutocompleteChangeDetails<IPlatform> | undefined) => {
            setAddGame(g => ({
              ...g,
              platformsIds: value?.map(p => p.id)
            }))

            if (addGameValidation.platforms?.length !== 0 && value?.length > 0) {
              setAddGameValidation(v => ({ ...v, platforms: '' }))
            }
          }}
          renderInput={(params) => (
            <TextField
              {...params}
              required
              fullWidth
              error={!!addGameValidation.platforms}
              helperText={addGameValidation.platforms}
              margin="normal"
              label="Platforms"
            />
          )}
        />
        </Grid>
        <Grid sx={{ width: matchesMd ? fieldWidthLarge : '100%', pb: 2 }}>
          <Typography variant="subtitle1">Cover</Typography>
          <Typography variant="subtitle2" color="secondary"> (max size 500 KB, ratio 3:4)</Typography>
          <ImageUploader
            fileSizeLimitKb={500}
            cropAspect={3 / 4}
            onSelectComplete={(files: File[]) => handleCoverUpdate(files[0]!)}
          />
          <Typography variant="caption" color="#f44336">
            {addGameValidation.logo}
          </Typography>
        </Grid>
        <Grid sx={{ width: matchesMd ? fieldWidthLarge : '100%' }}>
          <Typography variant="subtitle1">Screenshots</Typography>
          <Typography variant="subtitle2" color="secondary"> (max size 500 KB, max 8 files, ratio 9:5)</Typography>
          <ImageUploader
            maxFiles={8}
            fileSizeLimitKb={500}
            cropAspect={9 / 5}
            onSelectComplete={handleScreenshotsUpdate}
          />
          <Typography variant="caption" color="#f44336">
            {addGameValidation.screenshots}
          </Typography>
        </Grid>
      </>
    </Modal>
  )
}

export default AddGameModal
