import { Stack, Box, Typography } from '@mui/material'
import {
  CheckCircleOutline as GoodIcon,
  WarningAmberOutlined as CautionIcon,
  ErrorOutline as WarningIcon,
} from '@mui/icons-material'
import { useTranslation } from 'react-i18next'
import type { Advisory, AdvisoryLevel } from '../utils/advisoryEngine'

const iconFor = (level: AdvisoryLevel) => {
  if (level === 'good') return <GoodIcon color="success" sx={{ fontSize: 16, mt: '1px' }} />
  if (level === 'caution') return <CautionIcon color="warning" sx={{ fontSize: 16, mt: '1px' }} />
  return <WarningIcon color="error" sx={{ fontSize: 16, mt: '1px' }} />
}

interface AdvisoryListProps {
  advisories: Advisory[]
}

/** Renders rule-based crop advisories, formatting day/activity in the active language. */
const AdvisoryList = ({ advisories }: AdvisoryListProps) => {
  const { t, i18n } = useTranslation()
  if (advisories.length === 0) return null

  const fmtDay = (iso?: string) =>
    iso ? new Date(iso).toLocaleDateString(i18n.language, { weekday: 'short', day: '2-digit', month: 'short' }) : ''

  return (
    <Stack spacing={0.5}>
      {advisories.map((a) => (
        <Box key={a.id} sx={{ display: 'flex', gap: 0.75, alignItems: 'flex-start' }}>
          {iconFor(a.level)}
          <Typography variant="caption" color="text.secondary" sx={{ lineHeight: 1.35 }}>
            {t(a.messageKey, {
              day: fmtDay(a.dayIso),
              activity: a.activityType ? t(`activityType.${a.activityType}`) : '',
              temp: a.temp ?? '',
              rain: a.rainPct ?? '',
            })}
          </Typography>
        </Box>
      ))}
    </Stack>
  )
}

export default AdvisoryList
