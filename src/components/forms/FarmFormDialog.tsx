import { useEffect, useState } from 'react'
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Button,
  Stack,
  Alert,
  Typography,
  CircularProgress,
} from '@mui/material'
import { Place as PlaceIcon } from '@mui/icons-material'
import { useTranslation } from 'react-i18next'
import { api } from '../../services/api'
import type { Farm } from '../../types'
import { parseApiError } from '../../utils/apiError'
import LocationSearch from './LocationSearch'
import LocationPicker from './LocationPicker'
import { reversePlace, type GeoResult } from '../../utils/geocoding'

interface FarmFormDialogProps {
  open: boolean
  /** When provided, the dialog is in edit mode; otherwise it creates a new farm. */
  farm?: Farm | null
  onClose: () => void
  onSaved: (message: string) => void
}

type Errors = Partial<Record<'name' | 'region' | 'location', string>>

const EMPTY = { name: '', region: '', latitude: '', longitude: '' }

const FarmFormDialog = ({ open, farm, onClose, onSaved }: FarmFormDialogProps) => {
  const { t } = useTranslation()
  const isEdit = Boolean(farm)

  const [values, setValues] = useState(EMPTY)
  const [errors, setErrors] = useState<Errors>({})
  const [apiError, setApiError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  // Reset the form whenever it opens (or the target farm changes).
  useEffect(() => {
    if (!open) return
    setValues(
      farm
        ? {
            name: farm.name,
            region: farm.region,
            latitude: String(farm.latitude),
            longitude: String(farm.longitude),
          }
        : EMPTY,
    )
    setErrors({})
    setApiError(null)
  }, [open, farm])

  const set = (key: keyof typeof EMPTY, value: string) => {
    setValues((v) => ({ ...v, [key]: value }))
  }

  // When a place is picked from search, fill coordinates (and region, if known).
  const handleLocationSelect = (result: GeoResult) => {
    setValues((v) => ({
      ...v,
      latitude: String(result.latitude),
      longitude: String(result.longitude),
      region: result.region || v.region,
    }))
    setErrors((e) => ({ ...e, location: undefined }))
  }

  // When the user drops/drags a pin on the map, set coordinates immediately and
  // reverse-geocode to auto-fill the region (only if it's still empty).
  const handleMapPick = async (lat: number, lng: number) => {
    setValues((v) => ({ ...v, latitude: String(lat), longitude: String(lng) }))
    setErrors((e) => ({ ...e, location: undefined }))
    try {
      const result = await reversePlace(lat, lng)
      // The pin is authoritative, so refresh the region to match the pinned point.
      if (result.region) {
        setValues((v) => ({ ...v, region: result.region }))
      }
    } catch {
      // Reverse lookup is best-effort; the pinned coordinates are what matter.
    }
  }

  const hasCoords = values.latitude !== '' && values.longitude !== ''

  const validate = (): Errors => {
    const next: Errors = {}
    if (!values.name.trim()) next.name = t('forms.required')
    if (!hasCoords) next.location = t('forms.locationRequired')
    if (!values.region.trim()) next.region = t('forms.required')
    return next
  }

  const handleSubmit = async () => {
    const found = validate()
    setErrors(found)
    if (Object.keys(found).length > 0) return

    setSubmitting(true)
    setApiError(null)
    const payload = {
      name: values.name.trim(),
      region: values.region.trim(),
      latitude: Number(values.latitude),
      longitude: Number(values.longitude),
    }
    try {
      if (farm) {
        await api.updateFarm(farm.id, payload)
        onSaved(t('toast.farmUpdated'))
      } else {
        await api.createFarm(payload)
        onSaved(t('toast.farmCreated'))
      }
      onClose()
    } catch (err) {
      const parsed = parseApiError(err, t(isEdit ? 'forms.updateFarmError' : 'forms.createFarmError'))
      setApiError(parsed.message)
      // Backend reports coordinate problems on latitude/longitude fields.
      const coordMsg = parsed.fieldErrors.latitude || parsed.fieldErrors.longitude
      setErrors((e) => ({
        ...e,
        name: parsed.fieldErrors.name ?? e.name,
        region: parsed.fieldErrors.region ?? e.region,
        location: coordMsg ?? e.location,
      }))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onClose={submitting ? undefined : onClose} fullWidth maxWidth="sm">
      <DialogTitle>{isEdit ? t('actions.editFarm') : t('actions.addFarm')}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          <TextField
            label={t('forms.farmName')}
            value={values.name}
            onChange={(e) => set('name', e.target.value)}
            error={Boolean(errors.name)}
            helperText={errors.name}
            fullWidth
            autoFocus
          />

          <LocationSearch
            onSelect={handleLocationSelect}
            error={Boolean(errors.location)}
            helperText={errors.location ?? t('forms.locationHelp')}
          />

          <Typography variant="caption" color="text.secondary" sx={{ mt: -1 }}>
            {t('forms.pinHint')}
          </Typography>
          <LocationPicker
            lat={hasCoords ? Number(values.latitude) : undefined}
            lng={hasCoords ? Number(values.longitude) : undefined}
            onPick={handleMapPick}
          />

          {hasCoords && (
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mt: -1 }}
            >
              <PlaceIcon sx={{ fontSize: 14 }} />
              {Number(values.latitude).toFixed(4)}, {Number(values.longitude).toFixed(4)}
            </Typography>
          )}

          <TextField
            label={t('forms.region')}
            value={values.region}
            onChange={(e) => set('region', e.target.value)}
            error={Boolean(errors.region)}
            helperText={errors.region}
            fullWidth
          />

          {apiError && <Alert severity="error">{apiError}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={submitting}>{t('actions.cancel')}</Button>
        <Button
          variant="contained"
          onClick={handleSubmit}
          disabled={submitting}
          startIcon={submitting ? <CircularProgress size={16} color="inherit" /> : undefined}
        >
          {isEdit ? t('actions.save') : t('actions.createFarm')}
        </Button>
      </DialogActions>
    </Dialog>
  )
}

export default FarmFormDialog
