import { useEffect, useMemo, useState } from 'react'
import {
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
  Typography,
  InputAdornment,
} from '@mui/material'
import { useTranslation } from 'react-i18next'
import { api } from '../../services/api'
import type { MarketListing } from '../../types'
import { parseApiError } from '../../utils/apiError'
import { computeOrderPrice, formatCurrency, HANDLING_RATE } from '../../utils/orderPricing'

interface OrderFormDialogProps {
  open: boolean
  listing: MarketListing | null
  onClose: () => void
  onPlaced: (message: string) => void
}

type FieldKey = 'quantity'
type Errors = Partial<Record<FieldKey, string>>

const OrderFormDialog = ({ open, listing, onClose, onPlaced }: OrderFormDialogProps) => {
  const { t } = useTranslation()

  const [values, setValues] = useState({ quantity: '', message: '', contactPhone: '' })
  const [errors, setErrors] = useState<Errors>({})
  const [apiError, setApiError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!open) return
    setValues({ quantity: '', message: '', contactPhone: '' })
    setErrors({})
    setApiError(null)
  }, [open])

  const cropLabel = (name: string) => t(`cropName.${name}`, { defaultValue: name })

  const validate = (): Errors => {
    const next: Errors = {}
    if (!values.quantity.trim()) {
      next.quantity = t('forms.required')
    } else {
      const q = Number(values.quantity)
      if (Number.isNaN(q)) next.quantity = t('forms.invalidNumber')
      else if (q <= 0) next.quantity = t('orders.quantityPositive')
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
              helperText={errors.quantity}
              fullWidth
              InputProps={
                listing.unit
                  ? { endAdornment: <InputAdornment position="end">{listing.unit}</InputAdornment> }
                  : undefined
              }
            />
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
