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
import type { Activity, ActivityStatus, ActivityType, Crop, Farm } from '../../types'
import { parseApiError } from '../../utils/apiError'
import { formatDate } from '../../utils/date'

const ACTIVITY_EMOJI: Record<ActivityType, string> = {
  SOW: '🌱',
  TRANSPLANT: '🌿',
  IRRIGATE: '💧',
  FERTILIZE: '🧪',
  SPRAY: '🌊',
  HARVEST: '🌾',
}

const ACTIVITY_TYPES: ActivityType[] = ['SOW', 'TRANSPLANT', 'IRRIGATE', 'FERTILIZE', 'SPRAY', 'HARVEST']
const ACTIVITY_STATUSES: ActivityStatus[] = ['PLANNED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']

interface ActivityFormDialogProps {
  open: boolean
  crops: Crop[]
  farms: Farm[]
  /** When provided, the dialog edits this activity; otherwise it creates a new one. */
  activity?: Activity | null
  defaultCropId?: string
  onClose: () => void
  onSaved: (message: string) => void
}

type FieldKey = 'cropId' | 'startDate' | 'endDate'
type Errors = Partial<Record<FieldKey, string>>

const ActivityFormDialog = ({
  open,
  crops,
  farms,
  activity,
  defaultCropId,
  onClose,
  onSaved,
}: ActivityFormDialogProps) => {
  const { t } = useTranslation()
  const isEdit = Boolean(activity)

  const [values, setValues] = useState({
    cropId: '',
    type: 'SOW' as ActivityType,
    status: 'PLANNED' as ActivityStatus,
    startDate: '',
    endDate: '',
    description: '',
  })
  const [errors, setErrors] = useState<Errors>({})
  const [apiError, setApiError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!open) return
    setValues(
      activity
        ? {
            cropId: activity.cropId,
            type: activity.type,
            status: activity.status,
            startDate: formatDate(activity.startDate),
            endDate: formatDate(activity.endDate),
            description: activity.description ?? '',
          }
        : {
            cropId: defaultCropId ?? crops[0]?.id ?? '',
            type: 'SOW',
            status: 'PLANNED',
            startDate: '',
            endDate: '',
            description: '',
          },
    )
    setErrors({})
    setApiError(null)
  }, [open, activity, defaultCropId, crops])

  const set = <K extends keyof typeof values>(key: K, value: (typeof values)[K]) => {
    setValues((v) => ({ ...v, [key]: value }))
    if ((errors as Record<string, unknown>)[key as string]) {
      setErrors((e) => ({ ...e, [key]: undefined }))
    }
  }

  const activityLabel = (type: ActivityType) => `${ACTIVITY_EMOJI[type]} ${t(`activityType.${type}`)}`

  const validate = (): Errors => {
    const next: Errors = {}
    if (!values.cropId) next.cropId = t('forms.required')
    if (!values.startDate) next.startDate = t('forms.required')
    if (!values.endDate) next.endDate = t('forms.required')
    if (values.startDate && values.endDate && values.endDate < values.startDate) {
      next.endDate = t('forms.endAfterStart')
    }
    return next
  }

  const handleSubmit = async () => {
    const found = validate()
    setErrors(found)
    if (Object.keys(found).length > 0) return

    setSubmitting(true)
    setApiError(null)
    try {
      if (activity) {
        await api.updateActivity(activity.id, {
          type: values.type,
          status: values.status,
          startDate: new Date(values.startDate),
          endDate: new Date(values.endDate),
          description: values.description || undefined,
        })
        onSaved(t('toast.activityUpdated'))
      } else {
        await api.createActivity({
          cropId: values.cropId,
          type: values.type,
          startDate: new Date(values.startDate),
          endDate: new Date(values.endDate),
          status: 'PLANNED',
          description: values.description || undefined,
          riskScore: 0,
          riskLevel: 'LOW',
          riskReason: undefined,
        })
        onSaved(t('toast.activityCreated'))
      }
      onClose()
    } catch (err) {
      const parsed = parseApiError(err, t(isEdit ? 'forms.updateActivityError' : 'forms.createActivityError'))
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
      <DialogTitle>{isEdit ? t('actions.editActivity') : t('actions.addActivity')}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          <FormControl fullWidth error={Boolean(errors.cropId)} disabled={isEdit}>
            <InputLabel id="activity-crop-select-label">{t('dashboard.crop')}</InputLabel>
            <Select
              labelId="activity-crop-select-label"
              value={values.cropId}
              label={t('dashboard.crop')}
              onChange={(e) => set('cropId', e.target.value)}
            >
              {crops.map((crop) => (
                <MenuItem key={crop.id} value={crop.id}>
                  {t(`cropName.${crop.name}`, { defaultValue: crop.name })} (
                  {farms.find((farm) => farm.id === crop.farmId)?.name || t('forms.unknownFarm')})
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          <FormControl fullWidth>
            <InputLabel id="activity-type-select-label">{t('forms.type')}</InputLabel>
            <Select
              labelId="activity-type-select-label"
              value={values.type}
              label={t('forms.type')}
              onChange={(e) => set('type', e.target.value as ActivityType)}
            >
              {ACTIVITY_TYPES.map((type) => (
                <MenuItem key={type} value={type}>{activityLabel(type)}</MenuItem>
              ))}
            </Select>
          </FormControl>
          {isEdit && (
            <FormControl fullWidth>
              <InputLabel id="activity-status-select-label">{t('forms.status')}</InputLabel>
              <Select
                labelId="activity-status-select-label"
                value={values.status}
                label={t('forms.status')}
                onChange={(e) => set('status', e.target.value as ActivityStatus)}
              >
                {ACTIVITY_STATUSES.map((status) => (
                  <MenuItem key={status} value={status}>{t(`activityStatus.${status}`)}</MenuItem>
                ))}
              </Select>
            </FormControl>
          )}
          <Stack direction="row" spacing={2}>
            <TextField
              label={t('forms.startDate')}
              type="date"
              value={values.startDate}
              onChange={(e) => set('startDate', e.target.value)}
              error={Boolean(errors.startDate)}
              helperText={errors.startDate}
              fullWidth
              InputLabelProps={{ shrink: true }}
            />
            <TextField
              label={t('forms.endDate')}
              type="date"
              value={values.endDate}
              onChange={(e) => set('endDate', e.target.value)}
              error={Boolean(errors.endDate)}
              helperText={errors.endDate}
              fullWidth
              InputLabelProps={{ shrink: true }}
            />
          </Stack>
          <TextField
            label={t('forms.description')}
            value={values.description}
            onChange={(e) => set('description', e.target.value)}
            fullWidth
            multiline
            minRows={2}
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
          {isEdit ? t('actions.save') : t('actions.createActivity')}
        </Button>
      </DialogActions>
    </Dialog>
  )
}

export default ActivityFormDialog
