import { useEffect, useState } from 'react'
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
  Typography,
} from '@mui/material'
import {
  Inbox as InboxIcon,
  Person as PersonIcon,
  Phone as PhoneIcon,
  Email as EmailIcon,
} from '@mui/icons-material'
import { api } from '../services/api'
import type { Order, OrderStatus } from '../types'
import { orderStatusColor } from '../utils/orderStatus'
import { parseApiError } from '../utils/apiError'

const IncomingOrdersPage = () => {
  const { t } = useTranslation()
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    ;(async () => {
      setLoading(true)
      setError(null)
      try {
        const data = await api.listIncomingOrders()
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

  const changeStatus = async (order: Order, status: OrderStatus) => {
    setBusyId(order.id)
    try {
      const updated = await api.updateOrderStatus(order.id, status)
      setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)))
      setToast(t(`orders.toast.${status}`))
    } catch (err) {
      setToast(parseApiError(err, t('orders.updateError')).message)
    } finally {
      setBusyId(null)
    }
  }

  return (
    <Container maxWidth="md" sx={{ py: 5 }}>
      <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 3 }}>
        <InboxIcon color="primary" sx={{ fontSize: 36 }} />
        <Typography variant="h4" sx={{ fontWeight: 800 }}>
          {t('orders.incomingTitle')}
        </Typography>
      </Stack>

      {loading ? (
        <Box sx={{ display: 'grid', placeItems: 'center', py: 8 }}>
          <CircularProgress />
        </Box>
      ) : error ? (
        <Alert severity="error">{error}</Alert>
      ) : orders.length === 0 ? (
        <Alert severity="info">{t('orders.incomingEmpty')}</Alert>
      ) : (
        <Stack spacing={2}>
          {orders.map((o) => {
            const busy = busyId === o.id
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
                    {o.customerName && (
                      <Stack direction="row" spacing={1} alignItems="center">
                        <PersonIcon fontSize="small" />
                        <Typography variant="body2">{o.customerName}</Typography>
                      </Stack>
                    )}
                    {o.contactPhone && (
                      <Stack direction="row" spacing={1} alignItems="center">
                        <PhoneIcon fontSize="small" />
                        <Typography variant="body2">{o.contactPhone}</Typography>
                      </Stack>
                    )}
                    {o.customerEmail && (
                      <Stack direction="row" spacing={1} alignItems="center">
                        <EmailIcon fontSize="small" />
                        <Typography variant="body2">{o.customerEmail}</Typography>
                      </Stack>
                    )}
                  </Stack>

                  {o.message && (
                    <Typography variant="body2" sx={{ mt: 1, fontStyle: 'italic' }}>
                      “{o.message}”
                    </Typography>
                  )}
                </CardContent>

                {o.status !== 'DECLINED' && o.status !== 'FULFILLED' && (
                  <>
                    <Divider />
                    <Box sx={{ p: 1.5 }}>
                      <Stack direction="row" spacing={1} justifyContent="flex-end">
                        {o.status === 'PENDING' && (
                          <>
                            <Button
                              color="error"
                              disabled={busy}
                              onClick={() => changeStatus(o, 'DECLINED')}
                            >
                              {t('orders.decline')}
                            </Button>
                            <Button
                              variant="contained"
                              disabled={busy}
                              onClick={() => changeStatus(o, 'ACCEPTED')}
                            >
                              {t('orders.accept')}
                            </Button>
                          </>
                        )}
                        {o.status === 'ACCEPTED' && (
                          <Button
                            variant="contained"
                            color="success"
                            disabled={busy}
                            onClick={() => changeStatus(o, 'FULFILLED')}
                          >
                            {t('orders.markFulfilled')}
                          </Button>
                        )}
                      </Stack>
                    </Box>
                  </>
                )}
              </Card>
            )
          })}
        </Stack>
      )}

      <Snackbar
        open={Boolean(toast)}
        autoHideDuration={4000}
        onClose={() => setToast(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert severity="info" onClose={() => setToast(null)} sx={{ width: '100%' }}>
          {toast}
        </Alert>
      </Snackbar>
    </Container>
  )
}

export default IncomingOrdersPage
