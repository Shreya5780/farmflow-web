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
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Autocomplete,
  CircularProgress,
  Switch,
  FormControlLabel,
  Divider,
  Typography,
  InputAdornment,
} from '@mui/material'
import { useTranslation } from 'react-i18next'
import { api } from '../../services/api'
import type { Crop, Farm } from '../../types'
import { parseApiError } from '../../utils/apiError'
import { formatDate, addDays } from '../../utils/date'
import { CROP_NAMES, findCrop } from '../../data/cropCatalog'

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

type FieldKey =
  | 'farmId'
  | 'name'
  | 'variety'
  | 'sowDate'
  | 'expectedHarvestDate'
  | 'estimatedYield'
  | 'pricePerUnit'
  | 'quantityAvailable'
type Errors = Partial<Record<FieldKey, string>>

const CropFormDialog = ({ open, farms, crop, defaultFarmId, onClose, onSaved }: CropFormDialogProps) => {
  const { t, i18n } = useTranslation()
  const isEdit = Boolean(crop)

  // Crop names are stored canonically in English (matching the i18n keys and the
  // catalog), but shown to the user in the active language.
  const cropLabel = (name: string) => t(`cropName.${name}`, { defaultValue: name })

  const [values, setValues] = useState({
    farmId: '',
    name: '',
    variety: '',
    sowDate: '',
    expectedHarvestDate: '',
    estimatedYield: '',
    forSale: false,
    pricePerUnit: '',
    unit: 'kg',
    quantityAvailable: '',
    saleNote: '',
  })
  // Whether the harvest date was auto-suggested (so we can safely re-suggest)
  // vs. explicitly edited by the user (which we must never overwrite).
  const [harvestAuto, setHarvestAuto] = useState(true)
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
            forSale: crop.forSale ?? false,
            pricePerUnit: crop.pricePerUnit != null ? String(crop.pricePerUnit) : '',
            unit: crop.unit ?? 'kg',
            quantityAvailable: crop.quantityAvailable != null ? String(crop.quantityAvailable) : '',
            saleNote: crop.saleNote ?? '',
          }
        : {
            farmId: defaultFarmId ?? farms[0]?.id ?? '',
            name: '',
            variety: '',
            sowDate: '',
            expectedHarvestDate: '',
            estimatedYield: '',
            forSale: false,
            pricePerUnit: '',
            unit: 'kg',
            quantityAvailable: '',
            saleNote: '',
          },
    )
    // In edit mode the existing harvest date is user-owned; in create mode we may auto-suggest.
    setHarvestAuto(!crop)
    setErrors({})
    setApiError(null)
  }, [open, crop, defaultFarmId, farms])

  const set = (key: FieldKey, value: string) => {
    setValues((v) => ({ ...v, [key]: value }))
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }))
  }

  const catalogEntry = useMemo(() => findCrop(values.name), [values.name])
  const varietyOptions = catalogEntry?.varieties ?? []

  // Map a localized crop label back to its canonical English name, so that typing
  // (rather than picking from the list) still resolves to a catalog entry.
  const localizedToCanonical = useMemo(() => {
    const map = new Map<string, string>()
    CROP_NAMES.forEach((name) => map.set(cropLabel(name).toLowerCase(), name))
    return map
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i18n.language])
  const resolveCrop = (input: string) =>
    localizedToCanonical.get(input.trim().toLowerCase()) ?? input

  // What the input field shows: the localized label for catalog crops, or the raw
  // free-text value otherwise.
  const nameInput = catalogEntry ? cropLabel(values.name) : values.name

  // Suggest a harvest date = sow date + the crop's typical growing days, but only
  // while the user hasn't manually set one.
  const suggestHarvest = (name: string, sowDate: string) => {
    const entry = findCrop(name)
    if (!entry || !sowDate) return
    setValues((v) => {
      if (!harvestAuto) return v
      const suggested = formatDate(addDays(new Date(sowDate), entry.daysToHarvest))
      return { ...v, expectedHarvestDate: suggested }
    })
    setErrors((e) => ({ ...e, expectedHarvestDate: undefined }))
  }

  const handleNameChange = (name: string) => {
    setValues((v) => ({ ...v, name }))
    if (errors.name) setErrors((e) => ({ ...e, name: undefined }))
    suggestHarvest(name, values.sowDate)
  }

  const handleSowDateChange = (sowDate: string) => {
    set('sowDate', sowDate)
    suggestHarvest(values.name, sowDate)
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
    // Sale fields are only required (and validated) when the crop is listed for sale.
    if (values.forSale) {
      if (!values.pricePerUnit.trim()) {
        next.pricePerUnit = t('forms.required')
      } else {
        const p = Number(values.pricePerUnit)
        if (Number.isNaN(p)) next.pricePerUnit = t('forms.invalidNumber')
        else if (p <= 0) next.pricePerUnit = t('forms.pricePositive')
      }
      if (values.quantityAvailable.trim()) {
        const qy = Number(values.quantityAvailable)
        if (Number.isNaN(qy)) next.quantityAvailable = t('forms.invalidNumber')
        else if (qy < 0) next.quantityAvailable = t('forms.quantityNonNegative')
      }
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
      forSale: values.forSale,
      pricePerUnit: values.forSale && values.pricePerUnit ? Number(values.pricePerUnit) : undefined,
      unit: values.forSale ? values.unit : undefined,
      quantityAvailable:
        values.forSale && values.quantityAvailable ? Number(values.quantityAvailable) : undefined,
      saleNote: values.forSale ? values.saleNote.trim() || undefined : undefined,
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

          <Autocomplete
            freeSolo
            options={CROP_NAMES}
            value={values.name || null}
            inputValue={nameInput}
            getOptionLabel={(opt) => (typeof opt === 'string' ? cropLabel(opt) : '')}
            isOptionEqualToValue={(opt, val) => opt === val}
            onChange={(_, v) =>
              handleNameChange(typeof v === 'string' ? resolveCrop(v) : v ?? '')
            }
            onInputChange={(_, v, reason) => {
              if (reason === 'input') handleNameChange(resolveCrop(v))
            }}
            filterOptions={(opts, state) => {
              const q = state.inputValue.trim().toLowerCase()
              if (!q) return opts
              return opts.filter(
                (o) => o.toLowerCase().includes(q) || cropLabel(o).toLowerCase().includes(q),
              )
            }}
            renderOption={(props, opt) => (
              <li {...props} key={opt}>
                {cropLabel(opt)}
              </li>
            )}
            renderInput={(params) => (
              <TextField
                {...params}
                label={t('forms.cropName')}
                placeholder={t('forms.cropNamePlaceholder')}
                error={Boolean(errors.name)}
                helperText={errors.name}
                fullWidth
              />
            )}
          />

          <Autocomplete
            freeSolo
            options={varietyOptions}
            value={values.variety}
            inputValue={values.variety}
            onInputChange={(_, v) => set('variety', v)}
            renderInput={(params) => (
              <TextField
                {...params}
                label={t('forms.variety')}
                placeholder={varietyOptions.length ? t('forms.varietyPlaceholder') : undefined}
                error={Boolean(errors.variety)}
                helperText={errors.variety}
                fullWidth
              />
            )}
          />

          <Stack direction="row" spacing={2}>
            <TextField
              label={t('forms.sowDate')}
              type="date"
              value={values.sowDate}
              onChange={(e) => handleSowDateChange(e.target.value)}
              error={Boolean(errors.sowDate)}
              helperText={errors.sowDate}
              fullWidth
              InputLabelProps={{ shrink: true }}
            />
            <TextField
              label={t('forms.harvestDate')}
              type="date"
              value={values.expectedHarvestDate}
              onChange={(e) => {
                setHarvestAuto(false) // user took control of the harvest date
                set('expectedHarvestDate', e.target.value)
              }}
              error={Boolean(errors.expectedHarvestDate)}
              helperText={
                errors.expectedHarvestDate ??
                (harvestAuto && values.expectedHarvestDate && catalogEntry
                  ? t('forms.harvestSuggested')
                  : undefined)
              }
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

          <Divider textAlign="left">
            <Typography variant="caption" color="text.secondary">
              {t('forms.marketplaceSection')}
            </Typography>
          </Divider>
          <FormControlLabel
            control={
              <Switch
                checked={values.forSale}
                onChange={(e) => setValues((v) => ({ ...v, forSale: e.target.checked }))}
              />
            }
            label={t('forms.listForSale')}
          />
          {values.forSale && (
            <>
              <Stack direction="row" spacing={2}>
                <TextField
                  label={t('forms.pricePerUnit')}
                  type="number"
                  value={values.pricePerUnit}
                  onChange={(e) => set('pricePerUnit', e.target.value)}
                  error={Boolean(errors.pricePerUnit)}
                  helperText={errors.pricePerUnit}
                  fullWidth
                  InputProps={{ startAdornment: <InputAdornment position="start">₹</InputAdornment> }}
                />
                <FormControl fullWidth>
                  <InputLabel id="crop-unit-label">{t('forms.unit')}</InputLabel>
                  <Select
                    labelId="crop-unit-label"
                    label={t('forms.unit')}
                    value={values.unit}
                    onChange={(e) => setValues((v) => ({ ...v, unit: e.target.value }))}
                  >
                    <MenuItem value="kg">{t('forms.unitKg')}</MenuItem>
                    <MenuItem value="quintal">{t('forms.unitQuintal')}</MenuItem>
                    <MenuItem value="ton">{t('forms.unitTon')}</MenuItem>
                  </Select>
                </FormControl>
              </Stack>
              <TextField
                label={t('forms.quantityAvailable')}
                type="number"
                value={values.quantityAvailable}
                onChange={(e) => set('quantityAvailable', e.target.value)}
                error={Boolean(errors.quantityAvailable)}
                helperText={errors.quantityAvailable}
                fullWidth
              />
              <TextField
                label={t('forms.saleNote')}
                value={values.saleNote}
                onChange={(e) => setValues((v) => ({ ...v, saleNote: e.target.value }))}
                fullWidth
                multiline
                minRows={2}
              />
            </>
          )}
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
