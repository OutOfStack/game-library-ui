import type { ReactNode } from 'react'
import { Box, Container, Link } from '@mui/material'

import Header, { ISearchFieldProps, IDarkModeProps } from './Header'
import Footer from './Footer'


interface ILayoutProps {
  children: ReactNode,
  searchFieldProps: ISearchFieldProps,
  darkModeProps: IDarkModeProps
}

const Layout = (props: ILayoutProps) => {
  const { children, searchFieldProps, darkModeProps } = props

  return (
    <Box sx={{ bgcolor: 'background.default', minHeight: '100vh' }}>
      <Link
        href="#games"
        sx={{
          position: 'absolute', zIndex: 'tooltip', left: 8, top: -48, px: 1.5, py: 1,
          bgcolor: 'background.paper', borderRadius: 1,
          '&:focus': { top: 8 }
        }}
      >
        Skip to games
      </Link>
      <Header searchFieldProps={searchFieldProps} darkModeProps={darkModeProps} />
      <Container component="main" maxWidth="lg" sx={{ pt: 2 }}>
        {children}
      </Container>
      <Footer />
    </Box>
  )
}

export default Layout
