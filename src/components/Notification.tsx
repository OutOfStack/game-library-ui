import { Alert, Snackbar } from '@mui/material'

interface INotification {
  message?: string | null
  resetMessage: () => void
}

const Notification = ({ message, resetMessage }: INotification) => (
  <Snackbar
    anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
    open={!!message}
    autoHideDuration={5000}
    onClose={(_, reason) => { if (reason !== 'clickaway') resetMessage() }}
  >
    <Alert onClose={resetMessage} severity="error" sx={{ width: '100%' }}>
      {message}
    </Alert>
  </Snackbar>
)

export default Notification
