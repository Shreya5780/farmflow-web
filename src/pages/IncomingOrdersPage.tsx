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
  LocalShipping as DeliveryIcon,
  ShoppingBasket as PickupIcon,
  Event as EventIcon,
} from '@mui/icons-material'
import { api } from '../services/api'
import type { Order, OrderStatus } from '../types'
import { orderStatusColor } from '../utils/orderStatus'
import { computeOrderPrice, formatCurrency } from '../utils/orderPricing'
import { estimateDeliveryCharge } from '../utils/delivery'
import { parseApiError } from '../utils/apiError'
import ConfirmDialog from '../components/ConfirmDialog'

const IncomingOrdersPage = () => {
  const { t } = useTranslation()
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  // An accept that would oversell the listing, held back for confirmation.
  const [pendingAccept, setPendingAccept] = useState<Order | null>(null)
  // An already-accepted order the farmer wants to reject, held back for confirmation.
  const [pendingReject, setPendingReject] = useState<Order | null>(null)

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
      setOrders((prev) =>
        prev.map((o) => {
          if (o.id === updated.id) return updated
          // Accepting draws down stock — reflect the new level on every other order
          // for the same crop immediately, without a manual refresh.
          if (updated.availableQuantity != null && o.cropId === updated.cropId) {
            return { ...o, availableQuantity: updated.availableQuantity }
          }
          return o
        }),
      )
      setToast(t(`orders.toast.${status}`))
    } catch (err) {
      setToast(parseApiError(err, t('orders.updateError')).message)
    } finally {
      setBusyId(null)
    }
  }

  // Accepting decrements stock, so warn first when the order asks for more than is
  // currently available (e.g. several pending orders competing for the same stock).
  const requestAccept = (order: Order) => {
    if (order.availableQuantity != null && order.quantity > order.availableQuantity) {
      setPendingAccept(order)
    } else {
      changeStatus(order, 'ACCEPTED')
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

                  <Typography variant="body1" sx={{ fontWeight: 600, mb: 0.5 }}>
                    {t('orders.quantityLine', { qty: o.quantity, unit: o.unit ?? '' })}
                    {o.pricePerUnit != null ? ` · ₹${o.pricePerUnit}${o.unit ? ` / ${o.unit}` : ''}` : ''}
                  </Typography>

                  {o.availableQuantity != null && (o.status === 'PENDING' || o.status === 'ACCEPTED') && (
                    <Typography
                      variant="body2"
                      sx={{ mb: 1, fontWeight: 600 }}
                      color={o.quantity > o.availableQuantity ? 'error.main' : 'success.main'}
                    >
                      {t('orders.availableNow', { qty: o.availableQuantity, unit: o.unit ?? '' })}
                      {o.quantity > o.availableQuantity ? ` — ${t('orders.exceedsStock')}` : ''}
                    </Typography>
                  )}

                  <Stack spacing={0.5} sx={{ color: 'text.secondary' }}>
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
                              onClick={() => requestAccept(o)}
                            >
                              {t('orders.accept')}
                            </Button>
                          </>
                        )}
                        {o.status === 'ACCEPTED' && (
                          <>
                            <Button
                              color="error"
                              disabled={busy}
                              onClick={() => setPendingReject(o)}
                            >
                              {t('orders.reject')}
                            </Button>
                            <Button
                              variant="contained"
                              color="success"
                              disabled={busy}
                              onClick={() => changeStatus(o, 'FULFILLED')}
                            >
                              {t('orders.markFulfilled')}
                            </Button>
                          </>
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

      <ConfirmDialog
        open={Boolean(pendingAccept)}
        title={t('orders.oversellTitle')}
        message={t('orders.oversellMsg', {
          available: pendingAccept?.availableQuantity ?? 0,
          requested: pendingAccept?.quantity ?? 0,
          unit: pendingAccept?.unit ?? '',
        })}
        confirmLabel={t('orders.acceptAnyway')}
        onCancel={() => setPendingAccept(null)}
        onConfirm={async () => {
          const order = pendingAccept
          setPendingAccept(null)
          if (order) await changeStatus(order, 'ACCEPTED')
        }}
      />

      <ConfirmDialog
        open={Boolean(pendingReject)}
        title={t('orders.rejectTitle')}
        message={t('orders.rejectMsg')}
        confirmLabel={t('orders.reject')}
        onCancel={() => setPendingReject(null)}
        onConfirm={async () => {
          const order = pendingReject
          setPendingReject(null)
          if (order) await changeStatus(order, 'DECLINED')
        }}
      />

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
