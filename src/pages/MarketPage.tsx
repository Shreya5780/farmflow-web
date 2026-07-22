import { useEffect, useMemo, useState } from 'react'
import { Link as RouterLink, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Container,
  Divider,
  Snackbar,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import {
  Storefront as StorefrontIcon,
  Person as PersonIcon,
  Place as PlaceIcon,
  Inventory2 as InventoryIcon,
} from '@mui/icons-material'
import { api } from '../services/api'
import { useAuth } from '../context/AuthContext'
import OrderFormDialog from '../components/forms/OrderFormDialog'
import type { MarketListing } from '../types'

const MarketPage = () => {
  const { t } = useTranslation()
  const { isAuthenticated, user } = useAuth()
  const navigate = useNavigate()

  const [q, setQ] = useState('')
  const [region, setRegion] = useState('')
  const [listings, setListings] = useState<MarketListing[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [orderListing, setOrderListing] = useState<MarketListing | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  // Only customers can place orders; farmers/admins browse but don't buy here.
  const canOrder = user?.role === 'CUSTOMER'

  const handleOrderClick = (listing: MarketListing) => {
    if (!isAuthenticated) {
      navigate('/login', { state: { from: '/market' } })
      return
    }
    setOrderListing(listing)
  }

  // Debounce filter changes so we don't fire a request per keystroke.
  useEffect(() => {
    let active = true
    const handle = setTimeout(async () => {
      setLoading(true)
      setError(false)
      try {
        const data = await api.getMarketListings({ q, region })
        if (active) setListings(data)
      } catch {
        if (active) setError(true)
      } finally {
        if (active) setLoading(false)
      }
    }, 300)
    return () => {
      active = false
      clearTimeout(handle)
    }
  }, [q, region])

  const cropLabel = (name: string) => t(`cropName.${name}`, { defaultValue: name })
  const priceLabel = (l: MarketListing) =>
    l.pricePerUnit != null ? `₹${l.pricePerUnit}${l.unit ? ` / ${l.unit}` : ''}` : t('market.priceOnRequest')

  const hasFilters = useMemo(() => Boolean(q.trim() || region.trim()), [q, region])

  return (
    <Container maxWidth="lg" sx={{ py: 5 }}>
      {/* Header */}
      <Stack spacing={1} alignItems="center" sx={{ textAlign: 'center', mb: 4 }}>
        <StorefrontIcon color="primary" sx={{ fontSize: 44 }} />
        <Typography variant="h4" sx={{ fontWeight: 800 }}>
          {t('market.title')}
        </Typography>
        <Typography variant="body1" color="text.secondary" sx={{ maxWidth: 560 }}>
          {t('market.intro')}
        </Typography>
        {!isAuthenticated && (
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ mt: 1 }}>
            <Button component={RouterLink} to="/signup" variant="contained">
              {t('auth.signupButton')}
            </Button>
            <Button component={RouterLink} to="/login" variant="outlined">
              {t('auth.loginButton')}
            </Button>
          </Stack>
        )}
      </Stack>

      {/* Filters */}
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mb: 3 }}>
        <TextField
          label={t('market.searchCrop')}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          fullWidth
        />
        <TextField
          label={t('market.filterRegion')}
          value={region}
          onChange={(e) => setRegion(e.target.value)}
          fullWidth
        />
      </Stack>

      {/* Content */}
      {loading ? (
        <Box sx={{ display: 'grid', placeItems: 'center', py: 8 }}>
          <CircularProgress />
        </Box>
      ) : error ? (
        <Alert severity="error">{t('market.loadError')}</Alert>
      ) : listings.length === 0 ? (
        <Alert severity="info">{hasFilters ? t('market.noResults') : t('market.empty')}</Alert>
      ) : (
        <Box
          sx={{
            display: 'grid',
            gap: 2,
            gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
          }}
        >
          {listings.map((l) => (
            <Card key={l.cropId} variant="outlined" sx={{ borderRadius: 3, display: 'flex', flexDirection: 'column' }}>
              <CardContent sx={{ flexGrow: 1 }}>
                <Stack direction="row" justifyContent="space-between" alignItems="flex-start" sx={{ mb: 1 }}>
                  <Typography variant="h6" sx={{ fontWeight: 700 }}>
                    {cropLabel(l.name)}
                  </Typography>
                  {l.variety && <Chip label={l.variety} size="small" />}
                </Stack>

                <Typography variant="h5" color="primary" sx={{ fontWeight: 800, mb: 1 }}>
                  {priceLabel(l)}
                </Typography>

                <Stack spacing={0.5} sx={{ color: 'text.secondary' }}>
                  {l.quantityAvailable != null && (
                    <Stack direction="row" spacing={1} alignItems="center">
                      <InventoryIcon fontSize="small" />
                      <Typography variant="body2">
                        {t('market.available', { qty: l.quantityAvailable, unit: l.unit ?? '' })}
                      </Typography>
                    </Stack>
                  )}
                  {l.farmerName && (
                    <Stack direction="row" spacing={1} alignItems="center">
                      <PersonIcon fontSize="small" />
                      <Typography variant="body2">{l.farmerName}</Typography>
                    </Stack>
                  )}
                  {l.region && (
                    <Stack direction="row" spacing={1} alignItems="center">
                      <PlaceIcon fontSize="small" />
                      <Typography variant="body2">{l.region}</Typography>
                    </Stack>
                  )}
                </Stack>

                {l.saleNote && (
                  <Typography variant="body2" sx={{ mt: 1, fontStyle: 'italic' }}>
                    “{l.saleNote}”
                  </Typography>
                )}
              </CardContent>
              <Divider />
              <Box sx={{ p: 1.5 }}>
                {l.quantityAvailable === 0 ? (
                  <Button fullWidth variant="outlined" color="error" disabled>
                    {t('orders.soldOut')}
                  </Button>
                ) : isAuthenticated && !canOrder ? (
                  // Farmers/admins can see listings but ordering is a customer action.
                  <Button fullWidth variant="outlined" disabled>
                    {t('orders.customersOnly')}
                  </Button>
                ) : (
                  <Button fullWidth variant="contained" onClick={() => handleOrderClick(l)}>
                    {isAuthenticated ? t('orders.placeOrder') : t('orders.signInToOrder')}
                  </Button>
                )}
              </Box>
            </Card>
          ))}
        </Box>
      )}

      <OrderFormDialog
        open={Boolean(orderListing)}
        listing={orderListing}
        onClose={() => setOrderListing(null)}
        onPlaced={(msg) => setToast(msg)}
      />
      <Snackbar
        open={Boolean(toast)}
        autoHideDuration={4000}
        onClose={() => setToast(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert severity="success" onClose={() => setToast(null)} sx={{ width: '100%' }}>
          {toast}
        </Alert>
      </Snackbar>
    </Container>
  )
}

export default MarketPage
