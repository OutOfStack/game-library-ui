import { lazy, Suspense, useState, useEffect } from 'react'
import { Link as RouterLink } from 'react-router'
import {
  Alert, AlertColor, AppBar, Avatar, Box, Button,
  IconButton, Link, Snackbar, Toolbar, Tooltip, Typography, useMediaQuery, useScrollTrigger
} from '@mui/material'
import { useTheme } from '@mui/material/styles'
import LoginIcon from '@mui/icons-material/LoginRounded'
import PersonAddIcon from '@mui/icons-material/PersonAdd'
import DarkModeIcon from '@mui/icons-material/DarkModeRounded'
import LightModeIcon from '@mui/icons-material/LightModeRounded'
import SearchIcon from '@mui/icons-material/SearchRounded'
import MenuIcon from '@mui/icons-material/Menu'

import { Search, SearchIconWrapper, StyledInputBase } from './SearchField'
import LoadingBackdrop from './LoadingBackdrop'
import { IToken } from '../types/Auth/Claims'
import { IValidationResponse } from '../types/Validation'
import { stringAvatar } from '../utils/avatar'
import { useAuth } from '../hooks/useAuth'

const SignUpModal = lazy(() => import('./SignUpModal'))
const SignInModal = lazy(() => import('./SignInModal'))
const EmailVerificationModal = lazy(() => import('./EmailVerificationModal'))
const UserMenu = lazy(() => import('./UserMenu'))

export interface ISearchFieldProps {
  text: string,
  changeText?: (e: React.ChangeEvent<HTMLTextAreaElement | HTMLInputElement>) => void,
  disabled?: boolean
}

export interface IDarkModeProps {
  darkMode: boolean,
  changeMode: () => void
}

export interface IHeaderProps {
  searchFieldProps: ISearchFieldProps,
  darkModeProps: IDarkModeProps,
}

const Header = (props: IHeaderProps) => {
  const { searchFieldProps, darkModeProps } = props

  const { claims, isAuthenticated, setUserTokenStorage, logout, verifyEmail, resendVerification } = useAuth()
  const theme = useTheme()
  const matchesMd = useMediaQuery(theme.breakpoints.up('md'))
  const matchesXs = useMediaQuery(theme.breakpoints.only('xs'))
  const hideHeader = useScrollTrigger() && matchesXs

  const { name, username, vrf_required } = claims
  const avatar = stringAvatar(name || username || '')

  //#region notification

  const defaultAlert = {
    open: false,
    message: "",
    severity: "success" as AlertColor
  }
  const [alert, setAlert] = useState(defaultAlert)
  const [menuAnchorEl, setMenuAnchorEl] = useState<null | HTMLElement>(null)
  // stays mounted after the first open, so the delete confirmation outlives the closed menu
  const [userMenuLoaded, setUserMenuLoaded] = useState(false)
  const [registerDialogOpen, setRegisterDialogOpen] = useState(false)
  const [loginDialogOpen, setLoginDialogOpen] = useState(false)
  const [verifyEmailDialogOpen, setVerifyEmailDialogOpen] = useState(false)
  const [verifyEmailDismissed, setVerifyEmailDismissed] = useState(false)

  // Show verification modal automatically when vrf_required is true, but only if not manually dismissed
  useEffect(() => {
    if (isAuthenticated && vrf_required && !verifyEmailDialogOpen && !verifyEmailDismissed) {
      setVerifyEmailDialogOpen(true)
    }
  }, [isAuthenticated, vrf_required, verifyEmailDialogOpen, verifyEmailDismissed])

  const handleCloseAlert = (_: Event | React.SyntheticEvent<any, Event>, reason?: string) => {
    if (reason === 'clickaway') {
      return
    }
    setAlert(a => ({ ...defaultAlert, severity: a.severity }))
  }

  //#endregion

  //#region modal handlers

  const handleSignUpSuccess = (token: IToken) => {
    setUserTokenStorage(token)
    setRegisterDialogOpen(false)
  }

  const handleSignInSuccess = (token: IToken) => {
    setUserTokenStorage(token)
    setLoginDialogOpen(false)
  }

  const handleMenuOpen = (event: React.MouseEvent<HTMLElement>) => {
    setUserMenuLoaded(true)
    setMenuAnchorEl(event.currentTarget)
  }

  const handleMenuClose = () => {
    setMenuAnchorEl(null)
  }

  const handleDeleteSuccess = () => {
    setAlert({
      open: true,
      message: 'Account deleted successfully',
      severity: 'success'
    })
    setTimeout(() => {
      logout()
    }, 1000)
  }

  const handleDeleteError = (error: string) => {
    setAlert({
      open: true,
      message: error,
      severity: 'error'
    })
  }

  //#endregion

  //#region email verification

  const handleVerifyEmail = async (code: string): Promise<void> => {
    const [resp, err] = await verifyEmail({ code })
    if (err) {
      const errorMessage = typeof err === 'string' ? err : (err as IValidationResponse).error
      throw errorMessage
    }
    const token = resp as IToken
    setUserTokenStorage(token)
    setVerifyEmailDialogOpen(false)
  }

  const handleResendVerification = async (): Promise<void> => {
    const err = await resendVerification()
    if (err) {
      throw err
    }
  }

  //#endregion


  const DarkThemeIcon = () => {
    return (
      <Tooltip title={darkModeProps.darkMode ? "Light mode" : "Dark mode"}>
        <IconButton color="inherit" onClick={() => darkModeProps.changeMode()}>
          {darkModeProps.darkMode ? <LightModeIcon /> : <DarkModeIcon />}
        </IconButton>
      </Tooltip>
    )
  }

  return (
    <Box sx={{ position: 'sticky', top: 0, zIndex: 'appBar' }}>
      <Snackbar
        anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
        open={alert.open}
        autoHideDuration={5000}
        onClose={handleCloseAlert}
      >
        <Alert
          onClose={handleCloseAlert}
          severity={alert.severity}
          sx={{ width: '100%' }}
        >
          {alert.message}
        </Alert>
      </Snackbar>
      <AppBar
        position="sticky"
        color="transparent"
        sx={{
          transform: hideHeader ? 'translateY(-100%)' : 'none',
          transition: theme.transitions.create('transform', { duration: theme.transitions.duration.shorter }),
          '&:focus-within': { transform: 'none' }
        }}
      >
        <Toolbar sx={{ px: { xs: 1, sm: 2 } }}>
          <Box sx={{ maxWidth: 'lg', width: '100%', mx: 'auto', display: 'flex', flexWrap: { xs: 'wrap', sm: 'nowrap' }, alignItems: 'center', columnGap: 1, py: { xs: 1, sm: 0 } }}>
            <Typography component="h1" variant="h5" noWrap sx={{ mr: 1, fontSize: { xs: 20, sm: 24 } }}>
              <Link component={RouterLink} to="/" color="inherit" underline="none">
                Game Library
              </Link>
            </Typography>

            <Box sx={{ flexGrow: 1 }} />

            <Search role="search" sx={{ ml: { xs: 0, sm: 1 }, order: { xs: 1, sm: 0 }, flexBasis: { xs: '100%', sm: 'auto' }, mt: { xs: 1, sm: 0 } }}>
              <SearchIconWrapper>
                <SearchIcon />
              </SearchIconWrapper>
              <StyledInputBase
                placeholder="Search games"
                value={searchFieldProps.text}
                onChange={searchFieldProps.changeText}
                disabled={searchFieldProps.disabled}
                slotProps={{ input: { 'aria-label': 'Search games' } }}
              />
            </Search>

            {isAuthenticated
              ? <>
                <Tooltip title={name || username || ''}>
                  <Avatar variant="square" {...avatar} sx={{ ...avatar.sx, ml: 0.5 }} />
                </Tooltip>
                {!matchesXs &&
                  <Typography variant="subtitle1" sx={{ ml: 0.5 }}>{username}</Typography>
                }
                <DarkThemeIcon />
                <Tooltip title="Account menu">
                  <IconButton aria-label="Account menu" onClick={handleMenuOpen} sx={{ ml: 0.5 }}>
                    <MenuIcon color="inherit" />
                  </IconButton>
                </Tooltip>
                {userMenuLoaded && (
                  <Suspense fallback={null}>
                    <UserMenu
                      anchorEl={menuAnchorEl}
                      onClose={handleMenuClose}
                      vrf_required={vrf_required}
                      onVerifyEmailClick={() => {
                        setVerifyEmailDialogOpen(true)
                        setVerifyEmailDismissed(false)
                      }}
                      onLogout={logout}
                      onDeleteSuccess={handleDeleteSuccess}
                      onDeleteError={handleDeleteError}
                    />
                  </Suspense>
                )}
              </>
              : <>
                <DarkThemeIcon />
                {matchesXs
                  ? <>
                    <Tooltip title="Register">
                      <IconButton color="inherit" onClick={() => setRegisterDialogOpen(true)}>
                        <PersonAddIcon />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Login">
                      <IconButton color="inherit" onClick={() => setLoginDialogOpen(true)}>
                        <LoginIcon />
                      </IconButton>
                    </Tooltip>
                  </>
                  : <Box>
                    <Button color="inherit" onClick={() => setRegisterDialogOpen(true)}>Register</Button>
                    <Button color="inherit" onClick={() => setLoginDialogOpen(true)}>Login</Button>
                  </Box>
                }
              </>
            }
          </Box>
        </Toolbar>
      </AppBar>
      <Suspense fallback={<LoadingBackdrop />}>
        {registerDialogOpen && (
          <SignUpModal
            isOpen
            onClose={() => setRegisterDialogOpen(false)}
            onSuccess={handleSignUpSuccess}
          />
        )}
        {loginDialogOpen && (
          <SignInModal
            isOpen
            onClose={() => setLoginDialogOpen(false)}
            onSuccess={handleSignInSuccess}
          />
        )}
        {verifyEmailDialogOpen && (
          <EmailVerificationModal
            isOpen
            closeDialog={() => {
              setVerifyEmailDialogOpen(false)
              setVerifyEmailDismissed(true)
            }}
            handleSubmit={handleVerifyEmail}
            handleResend={handleResendVerification}
          />
        )}
      </Suspense>
    </Box>
  )
}

export default Header
