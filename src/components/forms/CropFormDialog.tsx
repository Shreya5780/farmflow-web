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
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  CircularProgress,
} from '@mui/material'
import { useTranslation } from 'react-i18next'
import { api } from '../../services/api'
import type { Crop, Farm } from '../../types'
import { parseApiError } from '../../utils/apiError'
import { formatDate } from '../../utils/date'

interface CropFormDialogProps {
  open: boolean
  farms: Farm[]
  /** When provided, the dialog edits this crop; otherwise it creates a new one. */
  crop?: Crop | null
  /** Preselected farm for the create case. */
  defaultFarmId?: string
  onClose: () => void
  onSaved: (message: string) => void
}

type FieldKey = 'farmId' | 'name' | 'variety' | 'sowDate' | 'expectedHarvestDate' | 'estimatedYield'
type Errors = Partial<Record<FieldKey, string>>

const CropFormDialog = ({ open, farms, crop, defaultFarmId, onClose, onSaved }: CropFormDialogProps) => {
  const { t } = useTranslation()
  const isEdit = Boolean(crop)

  const [values, setValues] = useState({
    farmId: '',
    name: '',
    variety: '',
    sowDate: '',
    expectedHarvestDate: '',
    estimatedYield: '',
  })
  const [errors, setErrors] = useState<Errors>({})
  const [apiError, setApiError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!open) return
    setValues(
      crop
        ? {
            farmId: crop.farmId,
            name: crop.name,
            variety: crop.variety ?? '',
            sowDate: formatDate(crop.sowDate),
            expectedHarvestDate: formatDate(crop.expectedHarvestDate),
            estimatedYield: crop.estimatedYield != null ? String(crop.estimatedYield) : '',
          }
        : {
            farmId: defaultFarmId ?? farms[0]?.id ?? '',
            name: '',
            variety: '',
            sowDate: '',
            expectedHarvestDate: '',
            estimatedYield: '',
          },
    )
    setErrors({})
    setApiError(null)
  }, [open, crop, defaultFarmId, farms])

  const set = (key: FieldKey, value: string) => {
    setValues((v) => ({ ...v, [key]: value }))
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }))
  }

  const validate = (): Errors => {
    const next: Errors = {}
    if (!values.farmId) next.farmId = t('forms.required')
    if (!values.name.trim()) next.name = t('forms.required')
    if (!values.variety.trim()) next.variety = t('forms.required')
    if (!values.sowDate) next.sowDate = t('forms.required')
    if (!values.expectedHarvestDate) next.expectedHarvestDate = t('forms.required')
    if (values.sowDate && values.expectedHarvestDate && values.expectedHarvestDate <= values.sowDate) {
      next.expectedHarvestDate = t('forms.harvestAfterSow')
    }
    if (!values.estimatedYield.trim()) {
      next.estimatedYield = t('forms.required')
    } else {
      const y = Number(values.estimatedYield)
      if (Number.isNaN(y)) next.estimatedYield = t('forms.invalidNumber')
      else if (y <= 0) next.estimatedYield = t('forms.yieldPositive')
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
      farmId: values.farmId,
      name: values.name.trim(),
      variety: values.variety.trim(),
      sowDate: new Date(values.sowDate),
      expectedHarvestDate: new Date(values.expectedHarvestDate),
      estimatedYield: Number(values.estimatedYield),
    }
    try {
      if (crop) {
        await api.updateCrop(crop.id, payload)
        onSaved(t('toast.cropUpdated'))
      } else {
        await api.createCrop(payload)
        onSaved(t('toast.cropCreated'))
      }
      onClose()
    } catch (err) {
      const parsed = parseApiError(err, t(isEdit ? 'forms.updateCropError' : 'forms.createCropError'))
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
      <DialogTitle>{isEdit ? t('actions.editCrop') : t('actions.addCrop')}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          <FormControl fullWidth error={Boolean(errors.farmId)} disabled={isEdit}>
            <InputLabel id="crop-farm-select-label">{t('forms.farm')}</InputLabel>
            <Select
              labelId="crop-farm-select-label"
              value={values.farmId}
              label={t('forms.farm')}
              onChange={(e) => set('farmId', e.target.value)}
            >
              {farms.map((farm) => (
                <MenuItem key={farm.id} value={farm.id}>{farm.name}</MenuItem>
              ))}
            </Select>
          </FormControl>
          <TextField
            label={t('forms.cropName')}
            value={values.name}
            onChange={(e) => set('name', e.target.value)}
            error={Boolean(errors.name)}
            helperText={errors.name}
            fullWidth
          />
          <TextField
            label={t('forms.variety')}
            value={values.variety}
            onChange={(e) => set('variety', e.target.value)}
            error={Boolean(errors.variety)}
            helperText={errors.variety}
            fullWidth
          />
          <Stack direction="row" spacing={2}>
            <TextField
              label={t('forms.sowDate')}
              type="date"
              value={values.sowDate}
              onChange={(e) => set('sowDate', e.target.value)}
              error={Boolean(errors.sowDate)}
              helperText={errors.sowDate}
              fullWidth
              InputLabelProps={{ shrink: true }}
            />
            <TextField
              label={t('forms.harvestDate')}
              type="date"
              value={values.expectedHarvestDate}
              onChange={(e) => set('expectedHarvestDate', e.target.value)}
              error={Boolean(errors.expectedHarvestDate)}
              helperText={errors.expectedHarvestDate}
              fullWidth
              InputLabelProps={{ shrink: true }}
            />
          </Stack>
          <TextField
            label={t('forms.estimatedYield')}
            type="number"
            value={values.estimatedYield}
            onChange={(e) => set('estimatedYield', e.target.value)}
            error={Boolean(errors.estimatedYield)}
            helperText={errors.estimatedYield}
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
          {isEdit ? t('actions.save') : t('actions.createCrop')}
        </Button>
      </DialogActions>
    </Dialog>
  )
}

export default CropFormDialog
