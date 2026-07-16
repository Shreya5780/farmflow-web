import { useState, type FormEvent } from 'react'
import { Link as RouterLink, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Container,
  Link,
  Paper,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material'
import { Agriculture as AgricultureIcon, Storefront as StorefrontIcon } from '@mui/icons-material'
import { useAuth } from '../context/AuthContext'
import { parseApiError } from '../utils/apiError'
import { landingPathForRole } from './authRouting'
import type { Role } from '../types'

const SignupPage = () => {
  const { t } = useTranslation()
  const { signup } = useAuth()
  const navigate = useNavigate()

  const [role, setRole] = useState<Role>('FARMER')
  const [values, setValues] = useState({
    displayName: '',
    email: '',
    password: '',
    phone: '',
    region: '',
  })
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const set = (key: keyof typeof values, value: string) =>
    setValues((v) => ({ ...v, [key]: value }))

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    setError(null)
    try {
      const user = await signup({
        role,
        displayName: values.displayName.trim(),
        email: values.email.trim(),
        password: values.password,
        phone: values.phone.trim() || undefined,
        region: values.region.trim() || undefined,
      })
      navigate(landingPathForRole(user.role), { replace: true })
    } catch (err) {
      setError(parseApiError(err, t('auth.signupError')).message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Container maxWidth="sm" sx={{ py: 6 }}>
      <Paper sx={{ p: { xs: 3, sm: 5 }, borderRadius: 4 }}>
        <Stack spacing={1} alignItems="center" sx={{ mb: 3 }}>
          <Typography variant="h5" sx={{ fontWeight: 800 }}>
            {t('auth.signupTitle')}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {t('auth.signupSubtitle')}
          </Typography>
        </Stack>

        <Box component="form" onSubmit={handleSubmit}>
          <Stack spacing={2}>
            {error && <Alert severity="error">{error}</Alert>}

            <ToggleButtonGroup
              value={role}
              exclusive
              onChange={(_, v) => v && setRole(v)}
              fullWidth
              color="primary"
            >
              <ToggleButton value="FARMER">
                <AgricultureIcon fontSize="small" sx={{ mr: 1 }} />
                {t('auth.roleFarmer')}
              </ToggleButton>
              <ToggleButton value="CUSTOMER">
                <StorefrontIcon fontSize="small" sx={{ mr: 1 }} />
                {t('auth.roleCustomer')}
              </ToggleButton>
            </ToggleButtonGroup>
            <Typography variant="caption" color="text.secondary">
              {role === 'FARMER' ? t('auth.roleFarmerHint') : t('auth.roleCustomerHint')}
            </Typography>

            <TextField
              label={t('auth.displayName')}
              value={values.displayName}
              onChange={(e) => set('displayName', e.target.value)}
              required
              fullWidth
            />
            <TextField
              label={t('auth.email')}
              type="email"
              value={values.email}
              onChange={(e) => set('email', e.target.value)}
              autoComplete="email"
              required
              fullWidth
            />
            <TextField
              label={t('auth.password')}
              type="password"
              value={values.password}
              onChange={(e) => set('password', e.target.value)}
              autoComplete="new-password"
              helperText={t('auth.passwordHint')}
              required
              fullWidth
            />
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <TextField
                label={t('auth.phone')}
                value={values.phone}
                onChange={(e) => set('phone', e.target.value)}
                fullWidth
              />
              <TextField
                label={t('auth.region')}
                value={values.region}
                onChange={(e) => set('region', e.target.value)}
                fullWidth
              />
            </Stack>

            <Button
              type="submit"
              variant="contained"
              size="large"
              disabled={submitting}
              startIcon={submitting ? <CircularProgress size={16} color="inherit" /> : undefined}
            >
              {t('auth.signupButton')}
            </Button>
          </Stack>
        </Box>

        <Typography variant="body2" sx={{ mt: 3, textAlign: 'center' }}>
          {t('auth.haveAccount')}{' '}
          <Link component={RouterLink} to="/login" fontWeight={700}>
            {t('auth.loginLink')}
          </Link>
        </Typography>
      </Paper>
    </Container>
  )
}

export default SignupPage
