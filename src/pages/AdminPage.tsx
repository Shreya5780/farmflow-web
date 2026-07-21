import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Alert,
  Box,
  Chip,
  CircularProgress,
  Container,
  IconButton,
  Paper,
  Snackbar,
  Stack,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Tabs,
  Tooltip,
  Typography,
} from '@mui/material'
import {
  AdminPanelSettings as AdminIcon,
  Delete as DeleteIcon,
  RemoveShoppingCart as UnlistIcon,
} from '@mui/icons-material'
import { api } from '../services/api'
import { useAuth } from '../context/AuthContext'
import ConfirmDialog from '../components/ConfirmDialog'
import type { AdminUser, MarketListing } from '../types'
import { parseApiError } from '../utils/apiError'

type RoleColor = 'primary' | 'secondary' | 'default'
const roleColor = (role: string): RoleColor =>
  role === 'ADMIN' ? 'secondary' : role === 'FARMER' ? 'primary' : 'default'

const AdminPage = () => {
  const { t } = useTranslation()
  const { user } = useAuth()

  const [tab, setTab] = useState(0)
  const [users, setUsers] = useState<AdminUser[]>([])
  const [listings, setListings] = useState<MarketListing[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  // Pending destructive action, if any.
  const [pendingUser, setPendingUser] = useState<AdminUser | null>(null)
  const [pendingListing, setPendingListing] = useState<MarketListing | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [u, l] = await Promise.all([api.listUsers(), api.listAllListings()])
      setUsers(u)
      setListings(l)
    } catch (err) {
      setError(parseApiError(err, t('admin.loadError')).message)
    } finally {
      setLoading(false)
    }
  }, [t])

  useEffect(() => {
    load()
  }, [load])

  const cropLabel = (name: string) => t(`cropName.${name}`, { defaultValue: name })

  const confirmDeleteUser = async () => {
    if (!pendingUser) return
    try {
      await api.deleteUser(pendingUser.id)
      setUsers((prev) => prev.filter((u) => u.id !== pendingUser.id))
      setToast(t('admin.userDeleted'))
    } catch (err) {
      setToast(parseApiError(err, t('admin.actionError')).message)
    } finally {
      setPendingUser(null)
    }
  }

  const confirmUnlist = async () => {
    if (!pendingListing) return
    try {
      await api.unlistListing(pendingListing.cropId)
      setListings((prev) => prev.filter((l) => l.cropId !== pendingListing.cropId))
      setToast(t('admin.listingRemoved'))
    } catch (err) {
      setToast(parseApiError(err, t('admin.actionError')).message)
    } finally {
      setPendingListing(null)
    }
  }

  return (
    <Container maxWidth="lg" sx={{ py: 5 }}>
      <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 3 }}>
        <AdminIcon color="primary" sx={{ fontSize: 36 }} />
        <Typography variant="h4" sx={{ fontWeight: 800 }}>
          {t('admin.title')}
        </Typography>
      </Stack>

      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 3 }}>
        <Tab label={t('admin.usersTab', { count: users.length })} />
        <Tab label={t('admin.listingsTab', { count: listings.length })} />
      </Tabs>

      {loading ? (
        <Box sx={{ display: 'grid', placeItems: 'center', py: 8 }}>
          <CircularProgress />
        </Box>
      ) : error ? (
        <Alert severity="error">{error}</Alert>
      ) : tab === 0 ? (
        <Paper variant="outlined" sx={{ borderRadius: 3, overflowX: 'auto' }}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>{t('admin.col.name')}</TableCell>
                <TableCell>{t('admin.col.email')}</TableCell>
                <TableCell>{t('admin.col.role')}</TableCell>
                <TableCell>{t('admin.col.region')}</TableCell>
                <TableCell align="right">{t('admin.col.farms')}</TableCell>
                <TableCell align="right">{t('admin.col.actions')}</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {users.map((u) => (
                <TableRow key={u.id} hover>
                  <TableCell>{u.displayName}</TableCell>
                  <TableCell>{u.email}</TableCell>
                  <TableCell>
                    <Chip label={t(`auth.role.${u.role}`)} color={roleColor(u.role)} size="small" />
                  </TableCell>
                  <TableCell>{u.region ?? '—'}</TableCell>
                  <TableCell align="right">{u.farmCount}</TableCell>
                  <TableCell align="right">
                    <Tooltip title={u.id === user?.userId ? t('admin.cannotDeleteSelf') : t('admin.deleteUser')}>
                      <span>
                        <IconButton
                          color="error"
                          size="small"
                          disabled={u.id === user?.userId}
                          onClick={() => setPendingUser(u)}
                        >
                          <DeleteIcon fontSize="small" />
                        </IconButton>
                      </span>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Paper>
      ) : listings.length === 0 ? (
        <Alert severity="info">{t('admin.noListings')}</Alert>
      ) : (
        <Paper variant="outlined" sx={{ borderRadius: 3, overflowX: 'auto' }}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>{t('admin.col.crop')}</TableCell>
                <TableCell>{t('admin.col.farmer')}</TableCell>
                <TableCell>{t('admin.col.region')}</TableCell>
                <TableCell align="right">{t('admin.col.price')}</TableCell>
                <TableCell align="right">{t('admin.col.actions')}</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {listings.map((l) => (
                <TableRow key={l.cropId} hover>
                  <TableCell>
                    {cropLabel(l.name)}
                    {l.variety ? ` · ${l.variety}` : ''}
                  </TableCell>
                  <TableCell>{l.farmerName ?? '—'}</TableCell>
                  <TableCell>{l.region ?? '—'}</TableCell>
                  <TableCell align="right">
                    {l.pricePerUnit != null ? `₹${l.pricePerUnit}${l.unit ? ` / ${l.unit}` : ''}` : '—'}
                  </TableCell>
                  <TableCell align="right">
                    <Tooltip title={t('admin.unlist')}>
                      <IconButton color="error" size="small" onClick={() => setPendingListing(l)}>
                        <UnlistIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Paper>
      )}

      <ConfirmDialog
        open={Boolean(pendingUser)}
        title={t('admin.deleteUserTitle')}
        message={t('admin.deleteUserMsg', { name: pendingUser?.displayName ?? '' })}
        confirmLabel={t('actions.delete')}
        onCancel={() => setPendingUser(null)}
        onConfirm={confirmDeleteUser}
      />
      <ConfirmDialog
        open={Boolean(pendingListing)}
        title={t('admin.unlistTitle')}
        message={t('admin.unlistMsg', { name: pendingListing ? cropLabel(pendingListing.name) : '' })}
        confirmLabel={t('admin.unlist')}
        onCancel={() => setPendingListing(null)}
        onConfirm={confirmUnlist}
      />
      <Snackbar
        open={Boolean(toast)}
        autoHideDuration={4000}
        onClose={() => setToast(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert severity="info" onClose={() => setToast(null)} sx={{ width: '100%' }}>
          {toast}
        </Alert>
      </Snackbar>
    </Container>
  )
}

export default AdminPage
