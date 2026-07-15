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
  CircularProgress,
} from '@mui/material'
import { useTranslation } from 'react-i18next'
import { api } from '../../services/api'
import type { Farm } from '../../types'
import { parseApiError } from '../../utils/apiError'

interface FarmFormDialogProps {
  open: boolean
  /** When provided, the dialog is in edit mode; otherwise it creates a new farm. */
  farm?: Farm | null
  onClose: () => void
  onSaved: (message: string) => void
}

type Errors = Partial<Record<'name' | 'region' | 'latitude' | 'longitude', string>>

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
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }))
  }

  const validate = (): Errors => {
    const next: Errors = {}
    if (!values.name.trim()) next.name = t('forms.required')
    if (!values.region.trim()) next.region = t('forms.required')

    if (!values.latitude.trim()) next.latitude = t('forms.required')
    else {
      const lat = Number(values.latitude)
      if (Number.isNaN(lat)) next.latitude = t('forms.invalidNumber')
      else if (lat < -90 || lat > 90) next.latitude = t('forms.latRange')
    }

    if (!values.longitude.trim()) next.longitude = t('forms.required')
    else {
      const lon = Number(values.longitude)
      if (Number.isNaN(lon)) next.longitude = t('forms.invalidNumber')
      else if (lon < -180 || lon > 180) next.longitude = t('forms.lonRange')
    }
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
        await api.createFarm({ userId: 'user-001', ...payload })
        onSaved(t('toast.farmCreated'))
      }
      onClose()
    } catch (err) {
      const parsed = parseApiError(err, t(isEdit ? 'forms.updateFarmError' : 'forms.createFarmError'))
      setApiError(parsed.message)
      if (Object.keys(parsed.fieldErrors).length > 0) {
        setErrors((e) => ({ ...e, ...parsed.fieldErrors }))
      }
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
          <TextField
            label={t('forms.region')}
            value={values.region}
            onChange={(e) => set('region', e.target.value)}
            error={Boolean(errors.region)}
            helperText={errors.region}
            fullWidth
          />
          <TextField
            label={t('forms.latitude')}
            value={values.latitude}
            onChange={(e) => set('latitude', e.target.value)}
            error={Boolean(errors.latitude)}
            helperText={errors.latitude}
            fullWidth
            type="number"
          />
          <TextField
            label={t('forms.longitude')}
            value={values.longitude}
            onChange={(e) => set('longitude', e.target.value)}
            error={Boolean(errors.longitude)}
            helperText={errors.longitude}
            fullWidth
            type="number"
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
