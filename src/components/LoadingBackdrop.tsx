import { Backdrop, CircularProgress, alpha } from '@mui/material'

const LoadingBackdrop = ({ open = true }: { open?: boolean }) => (
  <Backdrop
    sx={t => ({
      // above dialogs, so loading the next game shows over the open details dialog
      zIndex: t.zIndex.modal + 1,
      ...(t.palette.mode === 'light'
        ? { color: t.palette.primary.main, bgcolor: alpha(t.palette.background.default, 0.6) }
        : { color: '#fff' }),
    })}
    open={open}
  >
    <CircularProgress color="inherit" aria-label="Loading" />
  </Backdrop>
)

export default LoadingBackdrop
