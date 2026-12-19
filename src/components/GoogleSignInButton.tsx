import { Box } from '@mui/material'
import { CredentialResponse, GoogleLogin, GoogleOAuthProvider } from '@react-oauth/google'


interface GoogleSignInButtonProps {
  onSuccess: (idToken: string) => void
  onError: (error: string) => void
  width: number
}

const GoogleSignInButton = (props: GoogleSignInButtonProps) => {
  const { onSuccess, onError, width } = props

  return (
    // the provider loads Google's script, so it lives here, in the lazily loaded sign-in dialogs, not around the app
    <GoogleOAuthProvider clientId={window._env_.GOOGLE_CLIENT_ID}>
      <Box sx={{ display: 'flex', justifyContent: 'center', mt: 2 }}>
        <GoogleLogin
          onSuccess={( credentialResponse: CredentialResponse ) => {
            if (credentialResponse.credential) {
              onSuccess(credentialResponse.credential)
            } else {
              onError('Failed to get credential from Google')
            }
          }}
          onError={() => {
            onError('Google Sign-In failed')
          }}
          width={width}
          size="large"
          theme="outline"
        />
      </Box>
    </GoogleOAuthProvider>
  )
}

export default GoogleSignInButton