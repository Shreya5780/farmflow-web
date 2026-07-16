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
  Typography,
} from '@mui/material'
import { Agriculture as AgricultureIcon } from '@mui/icons-material'
import { useAuth } from '../context/AuthContext'
import { parseApiError } from '../utils/apiError'
import { landingPathForRole } from './authRouting'

const LoginPage = () => {
  const { t } = useTranslation()
  const { login } = useAuth()
  const navigate = useNavigate()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    setError(null)
    try {
      const user = await login(email.trim(), password)
      navigate(landingPathForRole(user.role), { replace: true })
    } catch (err) {
      setError(parseApiError(err, t('auth.loginError')).message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Container maxWidth="sm" sx={{ py: 8 }}>
      <Paper sx={{ p: { xs: 3, sm: 5 }, borderRadius: 4 }}>
        <Stack spacing={1} alignItems="center" sx={{ mb: 3 }}>
          <AgricultureIcon color="primary" sx={{ fontSize: 44 }} />
          <Typography variant="h5" sx={{ fontWeight: 800 }}>
            {t('auth.loginTitle')}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {t('auth.loginSubtitle')}
          </Typography>
        </Stack>

        <Box component="form" onSubmit={handleSubmit}>
          <Stack spacing={2}>
            {error && <Alert severity="error">{error}</Alert>}
            <TextField
              label={t('auth.email')}
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
              fullWidth
            />
            <TextField
              label={t('auth.password')}
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
              fullWidth
            />
            <Button
              type="submit"
              variant="contained"
              size="large"
              disabled={submitting}
              startIcon={submitting ? <CircularProgress size={16} color="inherit" /> : undefined}
            >
              {t('auth.loginButton')}
            </Button>
          </Stack>
        </Box>

        <Typography variant="body2" sx={{ mt: 3, textAlign: 'center' }}>
          {t('auth.noAccount')}{' '}
          <Link component={RouterLink} to="/signup" fontWeight={700}>
            {t('auth.signupLink')}
          </Link>
        </Typography>

        <Alert severity="info" sx={{ mt: 3 }}>
          {t('auth.demoHint')}
        </Alert>
      </Paper>
    </Container>
  )
}

export default LoginPage
