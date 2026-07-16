import { useEffect, useState } from 'react'
import { Autocomplete, TextField, CircularProgress } from '@mui/material'
import { PlaceOutlined as PlaceIcon } from '@mui/icons-material'
import { useTranslation } from 'react-i18next'
import { searchPlaces, type GeoResult } from '../../utils/geocoding'

interface LocationSearchProps {
  /** Called when the user picks a place; provides coordinates + region. */
  onSelect: (result: GeoResult) => void
  error?: boolean
  helperText?: string
}

/**
 * Debounced place search (OpenStreetMap Nominatim). The user types a place name,
 * picks a suggestion, and the parent form receives lat/long + region.
 */
const LocationSearch = ({ onSelect, error, helperText }: LocationSearchProps) => {
  const { t } = useTranslation()
  const [input, setInput] = useState('')
  const [options, setOptions] = useState<GeoResult[]>([])
  const [loading, setLoading] = useState(false)

  // Debounce the query (450ms) and cancel superseded requests to respect
  // Nominatim's ~1 req/sec policy.
  useEffect(() => {
    const q = input.trim()
    if (q.length < 3) {
      setOptions([])
      setLoading(false)
      return
    }
    setLoading(true)
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      try {
        setOptions(await searchPlaces(q, controller.signal))
      } catch {
        // ignore aborted/failed lookups; the field just shows no results
      } finally {
        setLoading(false)
      }
    }, 450)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [input])

  return (
    <Autocomplete<GeoResult>
      options={options}
      loading={loading}
      // We search server-side, so don't let MUI re-filter the results.
      filterOptions={(x) => x}
      getOptionLabel={(option) => option.displayName}
      isOptionEqualToValue={(a, b) => a.displayName === b.displayName}
      onInputChange={(_, value) => setInput(value)}
      onChange={(_, value) => {
        if (value) onSelect(value)
      }}
      noOptionsText={input.trim().length < 3 ? t('forms.locationHint') : t('forms.locationNoResults')}
      renderInput={(params) => (
        <TextField
          {...params}
          label={t('forms.location')}
          placeholder={t('forms.locationPlaceholder')}
          error={error}
          helperText={helperText}
          InputProps={{
            ...params.InputProps,
            startAdornment: <PlaceIcon color="action" sx={{ mr: 0.5 }} />,
            endAdornment: (
              <>
                {loading ? <CircularProgress color="inherit" size={18} /> : null}
                {params.InputProps.endAdornment}
              </>
            ),
          }}
        />
      )}
    />
  )
}

export default LocationSearch
