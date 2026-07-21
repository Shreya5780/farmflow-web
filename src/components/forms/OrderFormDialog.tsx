import { useEffect, useMemo, useState } from 'react'
import {
  Autocomplete,
  Box,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Button,
  Stack,
  Alert,
  CircularProgress,
  Divider,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
  InputAdornment,
} from '@mui/material'
import {
  LocalShipping as DeliveryIcon,
  Storefront as PickupIcon,
} from '@mui/icons-material'
import { useTranslation } from 'react-i18next'
import { api } from '../../services/api'
import type { FulfillmentMethod, MarketListing } from '../../types'
import { parseApiError } from '../../utils/apiError'
import { computeOrderPrice, formatCurrency, HANDLING_RATE } from '../../utils/orderPricing'
import { INDIAN_STATES, estimateDeliveryCharge } from '../../utils/delivery'

interface OrderFormDialogProps {
  open: boolean
  listing: MarketListing | null
  onClose: () => void
  onPlaced: (message: string) => void
}

type FieldKey = 'quantity' | 'deliveryRegion' | 'deliveryAddress'
type Errors = Partial<Record<FieldKey, string>>

/** One line of the price breakdown. */
const Row = ({ label, value, bold }: { label: string; value: string; bold?: boolean }) => (
  <Stack direction="row" justifyContent="space-between" alignItems="center">
    <Typography variant="body2" sx={{ fontWeight: bold ? 700 : 400 }}>
      {label}
    </Typography>
    <Typography variant="body2" sx={{ fontWeight: bold ? 700 : 500 }}>
      {value}
    </Typography>
  </Stack>
)

const OrderFormDialog = ({ open, listing, onClose, onPlaced }: OrderFormDialogProps) => {
  const { t } = useTranslation()

  const [values, setValues] = useState({
    quantity: '',
    message: '',
    contactPhone: '',
    fulfillmentMethod: 'DELIVERY' as FulfillmentMethod,
    deliveryRegion: '',
    deliveryAddress: '',
    preferredDate: '',
  })
  const [errors, setErrors] = useState<Errors>({})
  const [apiError, setApiError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!open) return
    setValues({
      quantity: '',
      message: '',
      contactPhone: '',
      fulfillmentMethod: 'DELIVERY',
      deliveryRegion: '',
      deliveryAddress: '',
      preferredDate: '',
    })
    setErrors({})
    setApiError(null)
  }, [open])

  const cropLabel = (name: string) => t(`cropName.${name}`, { defaultValue: name })

  // Today, so the date picker can't offer a pickup date in the past.
  const today = useMemo(() => new Date().toISOString().slice(0, 10), [])

  const isDelivery = values.fulfillmentMethod === 'DELIVERY'

  // Delivery charge depends on distance from the farm's region to the delivery
  // state. null = a delivery order whose state isn't chosen yet (can't price yet).
  const deliveryCharge = useMemo<number | null>(() => {
    if (!isDelivery) return 0
    if (!values.deliveryRegion) return null
    return estimateDeliveryCharge(listing?.region, values.deliveryRegion)
  }, [isDelivery, values.deliveryRegion, listing])

  // Live charge breakdown; null until we have enough to price it.
  const price = useMemo(
    () =>
      deliveryCharge === null
        ? null
        : computeOrderPrice(Number(values.quantity), listing?.pricePerUnit ?? null, deliveryCharge),
    [values.quantity, deliveryCharge, listing],
  )

  const available = listing?.quantityAvailable

  const validate = (): Errors => {
    const next: Errors = {}
    if (!values.quantity.trim()) {
      next.quantity = t('forms.required')
    } else {
      const q = Number(values.quantity)
      if (Number.isNaN(q)) next.quantity = t('forms.invalidNumber')
      else if (q <= 0) next.quantity = t('orders.quantityPositive')
      // Can't order more than the farmer currently has listed.
      else if (available != null && q > available) {
        next.quantity = t('orders.exceedsAvailable', { qty: available, unit: listing?.unit ?? '' })
      }
    }
    // A delivery order needs somewhere to go: a state (for the charge) and an address.
    if (isDelivery) {
      if (!values.deliveryRegion) next.deliveryRegion = t('orders.deliveryRegionRequired')
      if (!values.deliveryAddress.trim()) next.deliveryAddress = t('orders.deliveryAddressRequired')
    }
    return next
  }

  const handleSubmit = async () => {
    if (!listing) return
    const found = validate()
    setErrors(found)
    if (Object.keys(found).length > 0) return

    setSubmitting(true)
    setApiError(null)
    try {
      await api.placeOrder({
        cropId: listing.cropId,
        quantity: Number(values.quantity),
        message: values.message.trim() || undefined,
        contactPhone: values.contactPhone.trim() || undefined,
        fulfillmentMethod: values.fulfillmentMethod,
        deliveryRegion: isDelivery ? values.deliveryRegion : undefined,
        deliveryAddress: isDelivery ? values.deliveryAddress.trim() : undefined,
        preferredDate: !isDelivery ? values.preferredDate || undefined : undefined,
      })
      onPlaced(t('orders.placed'))
      onClose()
    } catch (err) {
      const parsed = parseApiError(err, t('orders.placeError'))
      setApiError(parsed.message)
      if (parsed.fieldErrors.quantity) {
        setErrors((e) => ({ ...e, quantity: parsed.fieldErrors.quantity }))
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onClose={submitting ? undefined : onClose} fullWidth maxWidth="sm">
      <DialogTitle>{t('orders.dialogTitle')}</DialogTitle>
      <DialogContent>
        {listing && (
          <Stack spacing={2} sx={{ mt: 1 }}>
            <Stack spacing={0.25}>
              <Typography variant="h6" sx={{ fontWeight: 700 }}>
                {cropLabel(listing.name)}
                {listing.variety ? ` · ${listing.variety}` : ''}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {listing.pricePerUnit != null
                  ? `₹${listing.pricePerUnit}${listing.unit ? ` / ${listing.unit}` : ''}`
                  : t('market.priceOnRequest')}
                {listing.farmerName ? ` · ${listing.farmerName}` : ''}
              </Typography>
            </Stack>

            <TextField
              label={t('orders.quantity')}
              type="number"
              value={values.quantity}
              onChange={(e) => {
                setValues((v) => ({ ...v, quantity: e.target.value }))
                if (errors.quantity) setErrors((er) => ({ ...er, quantity: undefined }))
              }}
              error={Boolean(errors.quantity)}
              helperText={
                errors.quantity ??
                (available != null
                  ? t('orders.availableQty', { qty: available, unit: listing.unit ?? '' })
                  : undefined)
              }
              fullWidth
              InputProps={
                listing.unit
                  ? { endAdornment: <InputAdornment position="end">{listing.unit}</InputAdornment> }
                  : undefined
              }
              inputProps={available != null ? { max: available, min: 0 } : undefined}
            />

            <Stack spacing={0.75}>
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                {t('orders.fulfillment')}
              </Typography>
              <ToggleButtonGroup
                exclusive
                fullWidth
                color="primary"
                value={values.fulfillmentMethod}
                onChange={(_, v) => {
                  if (!v) return
                  const method = v as FulfillmentMethod
                  // Keep only the fields relevant to the chosen method.
                  setValues((val) => ({
                    ...val,
                    fulfillmentMethod: method,
                    preferredDate: method === 'PICKUP' ? val.preferredDate : '',
                    deliveryRegion: method === 'DELIVERY' ? val.deliveryRegion : '',
                    deliveryAddress: method === 'DELIVERY' ? val.deliveryAddress : '',
                  }))
                  setErrors((er) => ({ ...er, deliveryRegion: undefined, deliveryAddress: undefined }))
                }}
              >
                <ToggleButton value="DELIVERY">
                  <DeliveryIcon fontSize="small" sx={{ mr: 1 }} />
                  {t('orders.delivery')}
                </ToggleButton>
                <ToggleButton value="PICKUP">
                  <PickupIcon fontSize="small" sx={{ mr: 1 }} />
                  {t('orders.pickup')}
                </ToggleButton>
              </ToggleButtonGroup>
              <Typography variant="caption" color="text.secondary">
                {values.fulfillmentMethod === 'PICKUP'
                  ? t('orders.pickupHint')
                  : t('orders.deliveryHint')}
              </Typography>
            </Stack>

            {isDelivery && (
              <>
                <Autocomplete
                  options={INDIAN_STATES}
                  value={values.deliveryRegion || null}
                  onChange={(_, v) => {
                    setValues((val) => ({ ...val, deliveryRegion: v ?? '' }))
                    if (errors.deliveryRegion) setErrors((er) => ({ ...er, deliveryRegion: undefined }))
                  }}
                  renderInput={(params) => (
                    <TextField
                      {...params}
                      label={t('orders.deliveryState')}
                      error={Boolean(errors.deliveryRegion)}
                      helperText={errors.deliveryRegion}
                      fullWidth
                    />
                  )}
                />
                <TextField
                  label={t('orders.deliveryAddress')}
                  value={values.deliveryAddress}
                  onChange={(e) => {
                    setValues((v) => ({ ...v, deliveryAddress: e.target.value }))
                    if (errors.deliveryAddress) setErrors((er) => ({ ...er, deliveryAddress: undefined }))
                  }}
                  error={Boolean(errors.deliveryAddress)}
                  helperText={errors.deliveryAddress}
                  fullWidth
                  multiline
                  minRows={2}
                  placeholder={t('orders.deliveryAddressPlaceholder')}
                />
              </>
            )}

            {!isDelivery && (
              <TextField
                label={t('orders.pickupDate')}
                type="date"
                value={values.preferredDate}
                onChange={(e) => setValues((v) => ({ ...v, preferredDate: e.target.value }))}
                fullWidth
                InputLabelProps={{ shrink: true }}
                inputProps={{ min: today }}
              />
            )}

            <TextField
              label={t('orders.contactPhone')}
              value={values.contactPhone}
              onChange={(e) => setValues((v) => ({ ...v, contactPhone: e.target.value }))}
              fullWidth
            />
            <TextField
              label={t('orders.message')}
              value={values.message}
              onChange={(e) => setValues((v) => ({ ...v, message: e.target.value }))}
              fullWidth
              multiline
              minRows={2}
              placeholder={t('orders.messagePlaceholder')}
            />

            {/* Estimated charges — indicative only; no payment is taken here. */}
            {price ? (
              <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: 'action.hover' }}>
                <Stack spacing={0.75}>
                  <Row label={t('orders.subtotal')} value={formatCurrency(price.subtotal)} />
                  <Row
                    label={t('orders.deliveryCharge')}
                    value={price.delivery === 0 ? t('orders.free') : formatCurrency(price.delivery)}
                  />
                  {isDelivery && values.deliveryRegion && (
                    <Typography variant="caption" color="text.secondary" sx={{ mt: -0.5 }}>
                      {t('orders.deliveryChargeNote', {
                        from: listing.region ?? '—',
                        to: values.deliveryRegion,
                      })}
                    </Typography>
                  )}
                  <Row
                    label={t('orders.handlingCharge', { pct: Math.round(HANDLING_RATE * 100) })}
                    value={formatCurrency(price.handling)}
                  />
                  <Divider />
                  <Row label={t('orders.estimatedTotal')} value={formatCurrency(price.total)} bold />
                </Stack>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
                  {t('orders.estimateNote')}
                </Typography>
              </Box>
            ) : listing.pricePerUnit == null ? (
              <Alert severity="info">{t('orders.priceOnRequestNote')}</Alert>
            ) : isDelivery && !values.deliveryRegion ? (
              <Alert severity="info">{t('orders.selectStateToPrice')}</Alert>
            ) : null}

            {apiError && <Alert severity="error">{apiError}</Alert>}
          </Stack>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={submitting}>{t('actions.cancel')}</Button>
        <Button
          variant="contained"
          onClick={handleSubmit}
          disabled={submitting}
          startIcon={submitting ? <CircularProgress size={16} color="inherit" /> : undefined}
        >
          {t('orders.placeOrder')}
        </Button>
      </DialogActions>
    </Dialog>
  )
}

export default OrderFormDialog
