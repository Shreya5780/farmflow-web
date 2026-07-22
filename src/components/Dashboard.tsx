import { useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  Container,
  Grid,
  Card,
  CardContent,
  Typography,
  Box,
  Chip,
  Alert,
  Paper,
  Button,
  MenuItem,
  Stack,
  Skeleton,
  LinearProgress,
  CircularProgress,
  Divider,
  Fab,
  Menu,
  ListItemIcon,
  ListItemText,
  IconButton,
  Tooltip,
  Snackbar,
  alpha,
  useTheme,
} from '@mui/material'
import {
  Add as AddIcon,
  EventNote as EventNoteIcon,
  Agriculture as AgricultureIcon,
  Grass as GrassIcon,
  Thermostat as ThermostatIcon,
  Air as AirIcon,
  Opacity as OpacityIcon,
  WaterDrop as WaterDropIcon,
  CheckCircle as CheckCircleIcon,
  ArrowForwardIos as ArrowForwardIosIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  Place as PlaceIcon,
} from '@mui/icons-material'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { api } from '../services/api'
import type { Activity, Crop, Farm, ActivityType } from '../types'
import { assessActivityRiskOverWindow, getRiskColor } from '../utils/riskEngine'
import { getCropProgress, getGrowthStage, getCropHealth, healthColor } from '../utils/cropStatus'
import { getCropAdvisories } from '../utils/advisoryEngine'
import AdvisoryList from './AdvisoryList'
import { parseApiError } from '../utils/apiError'
import { useQuickAdd } from '../context/QuickAddContext'
import { useAppData } from '../context/AppDataContext'
import FarmFormDialog from './forms/FarmFormDialog'
import CropFormDialog from './forms/CropFormDialog'
import ActivityFormDialog from './forms/ActivityFormDialog'
import ConfirmDialog from './ConfirmDialog'
import heroImg from '../assets/farm2.png'

const ACTIVITY_EMOJI: Record<ActivityType, string> = {
  SOW: '🌱',
  TRANSPLANT: '🌿',
  IRRIGATE: '💧',
  FERTILIZE: '🧪',
  SPRAY: '🌊',
  HARVEST: '🌾',
}

const weatherEmoji = (condition: string) => {
  switch (condition) {
    case 'Clear':
      return '☀️'
    case 'Clouds':
      return '⛅'
    case 'Rain':
      return '🌧️'
    case 'Drizzle':
      return '🌦️'
    case 'Thunderstorm':
      return '⛈️'
    case 'Snow':
      return '❄️'
    case 'Mist':
    case 'Fog':
    case 'Haze':
      return '🌫️'
    default:
      return '🌤️'
  }
}

const cropEmoji = (name: string) => {
  const n = name.toLowerCase()
  if (n.includes('wheat')) return '🌾'
  if (n.includes('rice') || n.includes('paddy')) return '🌾'
  if (n.includes('tomato')) return '🍅'
  if (n.includes('mustard')) return '🌼'
  if (n.includes('corn') || n.includes('maize')) return '🌽'
  if (n.includes('onion')) return '🧅'
  return '🌱'
}

const CROP_GRADIENTS = [
  'linear-gradient(135deg, #2e7d32 0%, #60ad5e 100%)',
  'linear-gradient(135deg, #00897b 0%, #4db6ac 100%)',
  'linear-gradient(135deg, #f9a825 0%, #ffca28 100%)',
  'linear-gradient(135deg, #6d4c41 0%, #a1887f 100%)',
]

const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()

type DeleteTarget =
  | { kind: 'farm'; farm: Farm }
  | { kind: 'crop'; crop: Crop }
  | { kind: 'activity'; activity: Activity }

const Dashboard = () => {
  const { t, i18n } = useTranslation()
  const theme = useTheme()
  const navigate = useNavigate()
  const { pending, consume } = useQuickAdd()
  const { farms, crops, activities, weather, loading, error: dataError, reload } = useAppData()

  // Form dialogs (null target = create mode).
  const [farmDialog, setFarmDialog] = useState<{ open: boolean; farm: Farm | null }>({ open: false, farm: null })
  const [cropDialog, setCropDialog] = useState<{ open: boolean; crop: Crop | null }>({ open: false, crop: null })
  const [activityDialog, setActivityDialog] = useState<{ open: boolean; activity: Activity | null; cropId?: string }>({
    open: false,
    activity: null,
  })
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null)
  const [snackbar, setSnackbar] = useState<{ open: boolean; message: string; severity: 'success' | 'error' }>({
    open: false,
    message: '',
    severity: 'success',
  })
  const [fabAnchor, setFabAnchor] = useState<null | HTMLElement>(null)

  const openCreateFarm = () => setFarmDialog({ open: true, farm: null })
  const openEditFarm = (farm: Farm) => setFarmDialog({ open: true, farm })
  const openCreateCrop = () => setCropDialog({ open: true, crop: null })
  const openEditCrop = (crop: Crop) => setCropDialog({ open: true, crop })
  const openCreateActivity = () => setActivityDialog({ open: true, activity: null })
  const openEditActivity = (activity: Activity) => setActivityDialog({ open: true, activity })

  const notify = (message: string, severity: 'success' | 'error' = 'success') =>
    setSnackbar({ open: true, message, severity })

  const handleSaved = async (message: string) => {
    notify(message, 'success')
    await reload()
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return
    try {
      if (deleteTarget.kind === 'farm') {
        await api.deleteFarm(deleteTarget.farm.id)
        notify(t('toast.farmDeleted'))
      } else if (deleteTarget.kind === 'crop') {
        await api.deleteCrop(deleteTarget.crop.farmId, deleteTarget.crop.id)
        notify(t('toast.cropDeleted'))
      } else {
        await api.deleteActivity(deleteTarget.activity.id)
        notify(t('toast.activityDeleted'))
      }
      setDeleteTarget(null)
      await reload()
    } catch (err) {
      const parsed = parseApiError(err, t('forms.deleteError'))
      setDeleteTarget(null)
      notify(parsed.message, 'error')
    }
  }

  // "+ New" menu (nav) requests open a create dialog here.
  useEffect(() => {
    if (!pending) return
    if (pending === 'farm') openCreateFarm()
    else if (pending === 'crop') openCreateCrop()
    else if (pending === 'activity') openCreateActivity()
    consume()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending])

  const now = new Date()

  const activitiesWithRisk = useMemo(() => {
    return activities.map((activity) => {
      if (weather.length === 0) return activity
      const risk = assessActivityRiskOverWindow(activity.type as ActivityType, activity.startDate, activity.endDate, weather)
      return { ...activity, riskLevel: risk.riskLevel, riskScore: risk.riskScore, riskReason: risk.reason }
    })
  }, [activities, weather])

  const upcomingActivities = useMemo(() => {
    return [...activitiesWithRisk]
      .filter((a) => a.endDate >= now)
      .sort((a, b) => a.startDate.getTime() - b.startDate.getTime())
      .slice(0, 6)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activitiesWithRisk])

  const tasksDueToday = useMemo(
    () => activities.filter((a) => a.startDate <= now && a.endDate >= new Date(now.getFullYear(), now.getMonth(), now.getDate())).length,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activities],
  )

  const harvestInDays = useMemo(() => {
    const days = crops
      .map((c) => Math.ceil((c.expectedHarvestDate.getTime() - now.getTime()) / 86_400_000))
      .filter((d) => d >= 0)
    return days.length ? Math.min(...days) : null
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [crops])

  const riskSummary = useMemo(() => {
    if (activitiesWithRisk.length === 0) return { score: 0, level: 'LOW' as const }
    const scores = activitiesWithRisk.map((a) => a.riskScore ?? 0)
    const score = Math.round(scores.reduce((s, n) => s + n, 0) / scores.length)
    const level = activitiesWithRisk.some((a) => a.riskLevel === 'HIGH')
      ? ('HIGH' as const)
      : activitiesWithRisk.some((a) => a.riskLevel === 'MEDIUM')
        ? ('MEDIUM' as const)
        : ('LOW' as const)
    return { score, level }
  }, [activitiesWithRisk])

  const cropLabel = (name: string) => t(`cropName.${name}`, { defaultValue: name })
  const activityLabel = (type: ActivityType) => `${ACTIVITY_EMOJI[type] ?? ''} ${t(`activityType.${type}`)}`.trim()
  const cropName = (cropId: string) => {
    const crop = crops.find((c) => c.id === cropId)
    return crop ? cropLabel(crop.name) : t('forms.unknownCrop')
  }
  const dateLabel = (d: Date) =>
    sameDay(d, now) ? t('tasksPanel.today') : d.toLocaleDateString(i18n.language, { day: '2-digit', month: 'short' })

  const w0 = weather[0]
  const heroAlert = w0
    ? w0.tempC >= 35
      ? { title: t('hero.highTempAlert'), advice: t('hero.highTempAdvice'), color: theme.palette.warning.main }
      : w0.precipitationProbability >= 0.5
        ? { title: t('hero.rainAlert'), advice: t('hero.rainAdvice'), color: theme.palette.info.main }
        : { title: t('hero.goodAlert'), advice: t('hero.goodAdvice'), color: theme.palette.success.main }
    : null

  return (
    <Container maxWidth="xl" sx={{ py: 4 }}>
      {dataError && (
        <Alert severity="error" sx={{ mb: 3 }} action={<Button color="inherit" size="small" onClick={reload}>{t('actions.retry')}</Button>}>
          {t('dashboard.loadError')}
        </Alert>
      )}

      {/* Hero weather */}
      <Paper
        sx={{
          mb: 3,
          overflow: 'hidden',
          borderRadius: 4,
          display: 'flex',
          flexDirection: { xs: 'column', md: 'row' },
          minHeight: 240,
        }}
      >
        <Box sx={{ p: { xs: 3, md: 4 }, flex: '1 1 45%', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
          {loading ? (
            <Skeleton variant="text" width={180} height={80} />
          ) : w0 ? (
            <>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <Typography sx={{ fontSize: 56, lineHeight: 1 }}>{weatherEmoji(w0.condition)}</Typography>
                <Typography variant="h2" sx={{ fontWeight: 800 }}>
                  {w0.tempRounded}
                  <Typography component="span" variant="h4" sx={{ fontWeight: 600 }}>°C</Typography>
                </Typography>
              </Box>
              {heroAlert && (
                <>
                  <Typography variant="h6" sx={{ mt: 1.5, fontWeight: 700, color: heroAlert.color }}>
                    {heroAlert.title}
                  </Typography>
                  <Typography variant="body1" color="text.secondary">{heroAlert.advice}</Typography>
                </>
              )}
              <Stack direction="row" spacing={3} sx={{ mt: 1.5, color: 'text.secondary' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                  <OpacityIcon fontSize="small" /> <Typography variant="body2">{t('weather.humidity')}: {w0.humidity}%</Typography>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                  <AirIcon fontSize="small" /> <Typography variant="body2">{t('weather.wind')}: {Math.round(w0.windKph)} km/h</Typography>
                </Box>
              </Stack>
              <Box sx={{ mt: 2 }}>
                <Button variant="contained" onClick={() => navigate('/weather')} sx={{ borderRadius: 5 }}>
                  {t('hero.viewForecast')}
                </Button>
              </Box>
            </>
          ) : (
            <Typography color="text.secondary">{t('planner.noWeather')}</Typography>
          )}
        </Box>
        <Box
          sx={{
            flex: '1 1 55%',
            minHeight: { xs: 160, md: 'auto' },
            backgroundImage: `linear-gradient(90deg, ${theme.palette.background.paper} 0%, ${alpha(theme.palette.background.paper, 0)} 28%), url(${heroImg})`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
          }}
        />
      </Paper>

      <Grid container spacing={3}>
        {/* Left column: tiles + crops */}
        <Grid item xs={12} md={8}>
          <Grid container spacing={2} sx={{ mb: 1 }}>
            <StatTile
              loading={loading}
              icon={<EventNoteIcon />}
              value={tasksDueToday}
              label={t('tiles.tasksDue')}
              sub={t('tiles.tasksDueSub', { count: tasksDueToday })}
              accent={theme.palette.primary.main}
            />
            <StatTile
              loading={loading}
              icon={<AgricultureIcon />}
              value={harvestInDays ?? '—'}
              label={t('tiles.harvestIn')}
              sub={t('tiles.days')}
              accent={theme.palette.secondary.dark}
            />
            <Grid item xs={12} sm={4}>
              <Card sx={{ height: '100%' }}>
                <CardContent sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                  <Box sx={{ position: 'relative', display: 'inline-flex' }}>
                    <CircularProgress
                      variant="determinate"
                      value={loading ? 0 : riskSummary.score}
                      size={56}
                      thickness={5}
                      sx={{ color: getRiskColor(riskSummary.level) }}
                    />
                    <Box sx={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}>
                      <Typography variant="caption" sx={{ fontWeight: 700 }}>{loading ? '' : riskSummary.score}</Typography>
                    </Box>
                  </Box>
                  <Box>
                    <Typography variant="body2" color="text.secondary">{t('tiles.riskLevel')}</Typography>
                    <Typography variant="h6" sx={{ fontWeight: 700, color: getRiskColor(riskSummary.level) }}>
                      {t(`risk.${riskSummary.level}`)}
                    </Typography>
                  </Box>
                </CardContent>
              </Card>
            </Grid>
          </Grid>

          {/* My Crops */}
          <Box sx={{ mt: 3, mb: 1.5, display: 'flex', alignItems: 'center', gap: 1 }}>
            <GrassIcon color="primary" />
            <Typography variant="h6" sx={{ fontWeight: 700 }}>{t('myCrops.title')}</Typography>
            <Box sx={{ flexGrow: 1 }} />
            <Button size="small" startIcon={<AddIcon />} disabled={farms.length === 0} onClick={openCreateCrop}>
              {t('actions.addCrop')}
            </Button>
          </Box>
          {loading ? (
            <Grid container spacing={2}>
              {[0, 1, 2].map((i) => (
                <Grid item xs={12} sm={6} md={4} key={i}><Skeleton variant="rounded" height={200} /></Grid>
              ))}
            </Grid>
          ) : crops.length === 0 ? (
            <Typography color="text.secondary">{t('myCrops.empty')}</Typography>
          ) : (
            <Grid container spacing={2}>
              {crops.map((crop, idx) => {
                const progress = getCropProgress(crop, now)
                const stage = getGrowthStage(crop, now)
                const health = getCropHealth(
                  activitiesWithRisk.filter((a) => a.cropId === crop.id),
                  weather,
                  now,
                )
                const advisories = getCropAdvisories(crop, weather, now)
                return (
                  <Grid item xs={12} sm={6} md={4} key={crop.id}>
                    <Card sx={{ height: '100%', overflow: 'hidden' }}>
                      <Box
                        sx={{
                          p: 2,
                          color: '#fff',
                          backgroundImage: CROP_GRADIENTS[idx % CROP_GRADIENTS.length],
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                        }}
                      >
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <Typography sx={{ fontSize: 28 }}>{cropEmoji(crop.name)}</Typography>
                          <Typography variant="h6" sx={{ fontWeight: 700 }}>{cropLabel(crop.name)}</Typography>
                        </Box>
                        <Typography variant="h5" sx={{ fontWeight: 800 }}>{progress}%</Typography>
                      </Box>
                      <CardContent>
                        <LinearProgress
                          variant="determinate"
                          value={progress}
                          sx={{ height: 8, borderRadius: 4, mb: 1.5 }}
                        />
                        <Typography variant="body2" color="text.secondary">{t(`stage.${stage}`)}</Typography>
                        <Box sx={{ mt: 1, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                          <Typography variant="caption" color="text.secondary">
                            {t('myCrops.harvest')}: {crop.expectedHarvestDate.toLocaleDateString(i18n.language, { day: '2-digit', month: 'short' })}
                          </Typography>
                          <Chip
                            icon={<CheckCircleIcon />}
                            label={t(`health.${health}`)}
                            size="small"
                            color={healthColor(health)}
                            variant="outlined"
                          />
                        </Box>
                        {advisories.length > 0 && (
                          <Box sx={{ mt: 1.5 }}>
                            <AdvisoryList advisories={advisories} />
                          </Box>
                        )}
                        <Divider sx={{ my: 1.5 }} />
                        <Stack direction="row" spacing={0.5} justifyContent="flex-end">
                          <Tooltip title={t('actions.addActivity')}>
                            <IconButton size="small" onClick={() => setActivityDialog({ open: true, activity: null, cropId: crop.id })} aria-label={t('actions.addActivity')}>
                              <EventNoteIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                          <Tooltip title={t('actions.edit')}>
                            <IconButton size="small" onClick={() => openEditCrop(crop)} aria-label={t('actions.edit')}>
                              <EditIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                          <Tooltip title={t('actions.delete')}>
                            <IconButton size="small" color="error" onClick={() => setDeleteTarget({ kind: 'crop', crop })} aria-label={t('actions.delete')}>
                              <DeleteIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        </Stack>
                      </CardContent>
                    </Card>
                  </Grid>
                )
              })}
            </Grid>
          )}
        </Grid>

        {/* Right column: upcoming tasks + farms + forecast */}
        <Grid item xs={12} md={4}>
          <Paper sx={{ p: 2.5, mb: 3 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1.5 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <EventNoteIcon color="primary" fontSize="small" />
                <Typography variant="h6" sx={{ fontWeight: 700 }}>{t('tasksPanel.title')}</Typography>
              </Box>
              <Button size="small" endIcon={<ArrowForwardIosIcon sx={{ fontSize: 12 }} />} onClick={() => navigate('/planner')}>
                {t('common.viewAll')}
              </Button>
            </Box>
            {loading ? (
              <Stack spacing={1}>{[0, 1, 2].map((i) => <Skeleton key={i} variant="rounded" height={40} />)}</Stack>
            ) : upcomingActivities.length === 0 ? (
              <Typography variant="body2" color="text.secondary">{t('tasksPanel.empty')}</Typography>
            ) : (
              <Stack divider={<Divider flexItem />} spacing={1}>
                {upcomingActivities.map((a) => (
                  <Box key={a.id} sx={{ display: 'flex', alignItems: 'center', gap: 1.5, py: 0.5, '&:hover .task-actions': { opacity: 1 } }}>
                    <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: getRiskColor(a.riskLevel), flexShrink: 0 }} />
                    <Box sx={{ minWidth: 64 }}>
                      <Typography variant="caption" sx={{ fontWeight: 700, color: sameDay(a.startDate, now) ? 'primary.main' : 'text.primary' }}>
                        {dateLabel(a.startDate)}
                      </Typography>
                    </Box>
                    <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                      <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>{activityLabel(a.type as ActivityType)}</Typography>
                      <Typography variant="caption" color="text.secondary" noWrap>{cropName(a.cropId)}</Typography>
                    </Box>
                    <Stack direction="row" className="task-actions" sx={{ opacity: { xs: 1, md: 0 }, transition: 'opacity 0.15s' }}>
                      <Tooltip title={t('actions.edit')}>
                        <IconButton size="small" onClick={() => openEditActivity(a as Activity)} aria-label={t('actions.edit')}>
                          <EditIcon sx={{ fontSize: 16 }} />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title={t('actions.delete')}>
                        <IconButton size="small" color="error" onClick={() => setDeleteTarget({ kind: 'activity', activity: a as Activity })} aria-label={t('actions.delete')}>
                          <DeleteIcon sx={{ fontSize: 16 }} />
                        </IconButton>
                      </Tooltip>
                    </Stack>
                  </Box>
                ))}
              </Stack>
            )}
          </Paper>

          {/* Farms management */}
          <Paper sx={{ p: 2.5, mb: 3 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1.5 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <PlaceIcon color="primary" fontSize="small" />
                <Typography variant="h6" sx={{ fontWeight: 700 }}>{t('farmsPanel.title')}</Typography>
              </Box>
              <Button size="small" startIcon={<AddIcon />} onClick={openCreateFarm}>{t('actions.addFarm')}</Button>
            </Box>
            {loading ? (
              <Stack spacing={1}>{[0, 1].map((i) => <Skeleton key={i} variant="rounded" height={40} />)}</Stack>
            ) : farms.length === 0 ? (
              <Typography variant="body2" color="text.secondary">{t('farmsPanel.empty')}</Typography>
            ) : (
              <Stack divider={<Divider flexItem />} spacing={0.5}>
                {farms.map((farm) => (
                  <Box key={farm.id} sx={{ display: 'flex', alignItems: 'center', gap: 1, py: 0.5, '&:hover .farm-actions': { opacity: 1 } }}>
                    <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                      <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>{farm.name}</Typography>
                      <Typography variant="caption" color="text.secondary" noWrap>{farm.region}</Typography>
                    </Box>
                    <Stack direction="row" className="farm-actions" sx={{ opacity: { xs: 1, md: 0 }, transition: 'opacity 0.15s' }}>
                      <Tooltip title={t('actions.edit')}>
                        <IconButton size="small" onClick={() => openEditFarm(farm)} aria-label={t('actions.edit')}>
                          <EditIcon sx={{ fontSize: 16 }} />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title={t('actions.delete')}>
                        <IconButton size="small" color="error" onClick={() => setDeleteTarget({ kind: 'farm', farm })} aria-label={t('actions.delete')}>
                          <DeleteIcon sx={{ fontSize: 16 }} />
                        </IconButton>
                      </Tooltip>
                    </Stack>
                  </Box>
                ))}
              </Stack>
            )}
          </Paper>

          <Paper sx={{ p: 2.5 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5 }}>
              <WaterDropIcon color="primary" fontSize="small" />
              <Typography variant="h6" sx={{ fontWeight: 700 }}>{t('dashboard.forecast')}</Typography>
            </Box>
            {loading ? (
              <Skeleton variant="rounded" height={90} />
            ) : (
              <Box sx={{ display: 'flex', gap: 1, overflowX: 'auto', pb: 1 }}>
                {weather.map((day, idx) => (
                  <Box
                    key={idx}
                    sx={{
                      flex: '1 0 auto',
                      minWidth: 64,
                      textAlign: 'center',
                      p: 1,
                      borderRadius: 2,
                      bgcolor: alpha(theme.palette.text.primary, 0.04),
                    }}
                  >
                    <Typography variant="caption" sx={{ fontWeight: 700 }}>
                      {day.date.toLocaleDateString(i18n.language, { weekday: 'short' })}
                    </Typography>
                    <Typography sx={{ fontSize: 24 }}>{weatherEmoji(day.condition)}</Typography>
                    <Typography variant="body2" sx={{ fontWeight: 700 }}>{day.tempRounded}°</Typography>
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 0.25, color: 'text.secondary' }}>
                      <ThermostatIcon sx={{ fontSize: 12 }} />
                      <Typography variant="caption">{Math.round(day.windKph)}</Typography>
                    </Box>
                  </Box>
                ))}
              </Box>
            )}
          </Paper>
        </Grid>
      </Grid>

      {/* Floating quick-add */}
      <Fab color="primary" onClick={(e) => setFabAnchor(e.currentTarget)} sx={{ position: 'fixed', bottom: 24, right: 24 }}>
        <AddIcon />
      </Fab>
      <Menu anchorEl={fabAnchor} open={Boolean(fabAnchor)} onClose={() => setFabAnchor(null)} anchorOrigin={{ vertical: 'top', horizontal: 'right' }} transformOrigin={{ vertical: 'bottom', horizontal: 'right' }}>
        <MenuItem onClick={() => { setFabAnchor(null); openCreateFarm() }}>
          <ListItemIcon><AgricultureIcon fontSize="small" /></ListItemIcon>
          <ListItemText>{t('actions.addFarm')}</ListItemText>
        </MenuItem>
        <MenuItem disabled={farms.length === 0} onClick={() => { setFabAnchor(null); openCreateCrop() }}>
          <ListItemIcon><GrassIcon fontSize="small" /></ListItemIcon>
          <ListItemText>{t('actions.addCrop')}</ListItemText>
        </MenuItem>
        <MenuItem disabled={crops.length === 0} onClick={() => { setFabAnchor(null); openCreateActivity() }}>
          <ListItemIcon><EventNoteIcon fontSize="small" /></ListItemIcon>
          <ListItemText>{t('actions.addActivity')}</ListItemText>
        </MenuItem>
      </Menu>

      {/* Form dialogs */}
      <FarmFormDialog
        open={farmDialog.open}
        farm={farmDialog.farm}
        onClose={() => setFarmDialog({ open: false, farm: null })}
        onSaved={handleSaved}
      />
      <CropFormDialog
        open={cropDialog.open}
        farms={farms}
        crop={cropDialog.crop}
        defaultFarmId={farms[0]?.id}
        onClose={() => setCropDialog({ open: false, crop: null })}
        onSaved={handleSaved}
      />
      <ActivityFormDialog
        open={activityDialog.open}
        crops={crops}
        farms={farms}
        activity={activityDialog.activity}
        defaultCropId={activityDialog.cropId ?? crops[0]?.id}
        onClose={() => setActivityDialog({ open: false, activity: null })}
        onSaved={handleSaved}
      />

      {/* Delete confirmation */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={
          deleteTarget?.kind === 'farm'
            ? t('confirm.deleteFarmTitle')
            : deleteTarget?.kind === 'crop'
              ? t('confirm.deleteCropTitle')
              : t('confirm.deleteActivityTitle')
        }
        message={
          deleteTarget?.kind === 'farm'
            ? t('confirm.deleteFarmMsg', { name: deleteTarget.farm.name })
            : deleteTarget?.kind === 'crop'
              ? t('confirm.deleteCropMsg', { name: cropLabel(deleteTarget.crop.name) })
              : deleteTarget?.kind === 'activity'
                ? t('confirm.deleteActivityMsg', { name: t(`activityType.${deleteTarget.activity.type}`) })
                : ''
        }
        confirmLabel={t('actions.delete')}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />

      <Snackbar
        open={snackbar.open}
        autoHideDuration={4000}
        onClose={() => setSnackbar((s) => ({ ...s, open: false }))}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert
          onClose={() => setSnackbar((s) => ({ ...s, open: false }))}
          severity={snackbar.severity}
          variant="filled"
          sx={{ width: '100%' }}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Container>
  )
}

const StatTile = ({
  loading,
  icon,
  value,
  label,
  sub,
  accent,
}: {
  loading: boolean
  icon: ReactNode
  value: ReactNode
  label: string
  sub: string
  accent: string
}) => (
  <Grid item xs={12} sm={4}>
    <Card sx={{ height: '100%' }}>
      <CardContent sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
        <Box sx={{ display: 'grid', placeItems: 'center', width: 48, height: 48, borderRadius: 2, bgcolor: alpha(accent, 0.15), color: accent }}>
          {icon}
        </Box>
        <Box>
          {loading ? (
            <Skeleton variant="text" width={40} height={40} />
          ) : (
            <Typography variant="h4" sx={{ fontWeight: 800, lineHeight: 1 }}>{value}</Typography>
          )}
          <Typography variant="body2" sx={{ fontWeight: 600 }}>{label}</Typography>
          <Typography variant="caption" color="text.secondary">{sub}</Typography>
        </Box>
      </CardContent>
    </Card>
  </Grid>
)

export default Dashboard
