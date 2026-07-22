import { useEffect, useState } from 'react'
import { Link as RouterLink } from 'react-router-dom'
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
  Stack,
  Typography,
} from '@mui/material'
import {
  ReceiptLong as ReceiptIcon,
  Storefront as StorefrontIcon,
  Place as PlaceIcon,
  Person as PersonIcon,
  LocalShipping as DeliveryIcon,
  ShoppingBasket as PickupIcon,
  Event as EventIcon,
} from '@mui/icons-material'
import { api } from '../services/api'
import type { Order } from '../types'
import { orderStatusColor } from '../utils/orderStatus'
import { computeOrderPrice, formatCurrency } from '../utils/orderPricing'
import { estimateDeliveryCharge } from '../utils/delivery'
import { parseApiError } from '../utils/apiError'

const MyOrdersPage = () => {
  const { t } = useTranslation()
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    ;(async () => {
      setLoading(true)
      setError(null)
      try {
        const data = await api.listMyOrders()
        if (active) setOrders(data)
      } catch (err) {
        if (active) setError(parseApiError(err, t('orders.loadError')).message)
      } finally {
        if (active) setLoading(false)
      }
    })()
    return () => {
      active = false
    }
  }, [t])

  const cropLabel = (name: string) => t(`cropName.${name}`, { defaultValue: name })

  return (
    <Container maxWidth="md" sx={{ py: 5 }}>
      <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 3 }}>
        <ReceiptIcon color="primary" sx={{ fontSize: 36 }} />
        <Typography variant="h4" sx={{ fontWeight: 800 }}>
          {t('orders.myTitle')}
        </Typography>
      </Stack>

      {loading ? (
        <Box sx={{ display: 'grid', placeItems: 'center', py: 8 }}>
          <CircularProgress />
        </Box>
      ) : error ? (
        <Alert severity="error">{error}</Alert>
      ) : orders.length === 0 ? (
        <Alert
          severity="info"
          action={
            <Button component={RouterLink} to="/market" color="inherit" size="small">
              {t('orders.browseMarket')}
            </Button>
          }
        >
          {t('orders.myEmpty')}
        </Alert>
      ) : (
        <Stack spacing={2}>
          {orders.map((o) => {
            const delivery =
              o.fulfillmentMethod === 'PICKUP' ? 0 : estimateDeliveryCharge(o.region, o.deliveryRegion)
            const price = computeOrderPrice(o.quantity, o.pricePerUnit, delivery)
            return (
              <Card key={o.id} variant="outlined" sx={{ borderRadius: 3 }}>
                <CardContent>
                  <Stack direction="row" justifyContent="space-between" alignItems="flex-start" sx={{ mb: 1 }}>
                    <Typography variant="h6" sx={{ fontWeight: 700 }}>
                      {cropLabel(o.cropName)}
                      {o.variety ? ` · ${o.variety}` : ''}
                    </Typography>
                    <Chip label={t(`orders.status.${o.status}`)} color={orderStatusColor(o.status)} size="small" />
                  </Stack>

                  <Typography variant="body1" sx={{ fontWeight: 600, mb: 1 }}>
                    {t('orders.quantityLine', { qty: o.quantity, unit: o.unit ?? '' })}
                    {o.pricePerUnit != null ? ` · ₹${o.pricePerUnit}${o.unit ? ` / ${o.unit}` : ''}` : ''}
                  </Typography>

                  <Stack spacing={0.5} sx={{ color: 'text.secondary' }}>
                    {o.fulfillmentMethod && (
                      <Stack direction="row" spacing={1} alignItems="center">
                        {o.fulfillmentMethod === 'PICKUP' ? (
                          <PickupIcon fontSize="small" />
                        ) : (
                          <DeliveryIcon fontSize="small" />
                        )}
                        <Typography variant="body2">
                          {t(`orders.${o.fulfillmentMethod === 'PICKUP' ? 'pickup' : 'delivery'}`)}
                          {o.fulfillmentMethod !== 'PICKUP' && o.deliveryRegion
                            ? ` · ${o.deliveryRegion}`
                            : ''}
                        </Typography>
                      </Stack>
                    )}
                    {o.deliveryAddress && (
                      <Typography variant="body2" sx={{ pl: 3.5 }}>
                        {o.deliveryAddress}
                      </Typography>
                    )}
                    {o.preferredDate && (
                      <Stack direction="row" spacing={1} alignItems="center">
                        <EventIcon fontSize="small" />
                        <Typography variant="body2">
                          {t('orders.preferredOn', { date: o.preferredDate.toLocaleDateString() })}
                        </Typography>
                      </Stack>
                    )}
                    {o.farmName && (
                      <Stack direction="row" spacing={1} alignItems="center">
                        <StorefrontIcon fontSize="small" />
                        <Typography variant="body2">{o.farmName}</Typography>
                      </Stack>
                    )}
                    {o.farmerName && (
                      <Stack direction="row" spacing={1} alignItems="center">
                        <PersonIcon fontSize="small" />
                        <Typography variant="body2">{o.farmerName}</Typography>
                      </Stack>
                    )}
                    {o.region && (
                      <Stack direction="row" spacing={1} alignItems="center">
                        <PlaceIcon fontSize="small" />
                        <Typography variant="body2">{o.region}</Typography>
                      </Stack>
                    )}
                  </Stack>

                  {price && (
                    <Stack spacing={0.25} sx={{ mt: 1 }}>
                      <Typography variant="body2" color="text.secondary">
                        {t('orders.deliveryCharge')}:{' '}
                        {price.delivery === 0 ? t('orders.free') : formatCurrency(price.delivery)}
                      </Typography>
                      <Typography variant="body2" sx={{ fontWeight: 700 }}>
                        {t('orders.estimatedTotal')}: {formatCurrency(price.total)}
                      </Typography>
                    </Stack>
                  )}

                  {o.message && (
                    <Typography variant="body2" sx={{ mt: 1, fontStyle: 'italic' }}>
                      “{o.message}”
                    </Typography>
                  )}
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
                    {t('orders.placedOn', { date: o.createdAt.toLocaleDateString() })}
                  </Typography>

                  {o.status === 'DECLINED' && (
                    <Alert severity="warning" sx={{ mt: 1.5 }}>
                      {t('orders.declinedApology')}
                    </Alert>
                  )}
                </CardContent>
              </Card>
            )
          })}
        </Stack>
      )}
    </Container>
  )
}

export default MyOrdersPage
