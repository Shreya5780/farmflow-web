import { Link as RouterLink } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Box, Button, Chip, Container, Paper, Stack, Typography } from '@mui/material'
import { Storefront as StorefrontIcon } from '@mui/icons-material'
import { useAuth } from '../context/AuthContext'

/**
 * Public marketplace landing. Anyone (logged in or not) can view it. The real
 * crop-for-sale listings are built in Phase 2; for now it explains the app and
 * points visitors to register, so nobody hits a blank screen.
 */
const MarketPage = () => {
  const { t } = useTranslation()
  const { isAuthenticated } = useAuth()

  return (
    <Container maxWidth="md" sx={{ py: 6 }}>
      <Paper sx={{ p: { xs: 3, sm: 6 }, borderRadius: 4, textAlign: 'center' }}>
        <Box
          sx={{
            display: 'grid',
            placeItems: 'center',
            width: 72,
            height: 72,
            mx: 'auto',
            mb: 2,
            borderRadius: '50%',
            bgcolor: 'action.hover',
            color: 'primary.main',
          }}
        >
          <StorefrontIcon fontSize="large" />
        </Box>
        <Chip label={t('market.comingSoonTag')} color="secondary" size="small" sx={{ mb: 2 }} />
        <Typography variant="h4" sx={{ fontWeight: 800, mb: 1 }}>
          {t('market.title')}
        </Typography>
        <Typography variant="body1" color="text.secondary" sx={{ maxWidth: 520, mx: 'auto', mb: 3 }}>
          {t('market.intro')}
        </Typography>

        {!isAuthenticated && (
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} justifyContent="center">
            <Button component={RouterLink} to="/signup" variant="contained" size="large">
              {t('auth.signupButton')}
            </Button>
            <Button component={RouterLink} to="/login" variant="outlined" size="large">
              {t('auth.loginButton')}
            </Button>
          </Stack>
        )}
      </Paper>
    </Container>
  )
}

export default MarketPage
