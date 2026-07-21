import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { Box } from '@mui/material'
import AppShell from './components/AppShell'
import RequireRole from './components/RequireRole'
import HomePage from './pages/HomePage'
import PlannerPage from './pages/PlannerPage'
import WeatherPage from './pages/WeatherPage'
import ComingSoonPage from './pages/ComingSoonPage'
import NotFoundPage from './pages/NotFoundPage'
import LoginPage from './pages/LoginPage'
import SignupPage from './pages/SignupPage'
import MarketPage from './pages/MarketPage'
import MyOrdersPage from './pages/MyOrdersPage'
import IncomingOrdersPage from './pages/IncomingOrdersPage'
import AdminPage from './pages/AdminPage'

// The farm-management workspace is for farmers (and admins, who oversee everything).
const workspace = (element: React.ReactNode) => (
  <RequireRole allow={['FARMER', 'ADMIN']}>{element}</RequireRole>
)

function App() {
  return (
    <BrowserRouter>
      <AppShell />
      <Box
        component="main"
        sx={{ minHeight: 'calc(100vh - 80px)', bgcolor: 'background.default', color: 'text.primary' }}
      >
        <Routes>
          {/* Public */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignupPage />} />
          <Route path="/market" element={<MarketPage />} />

          {/* Farmer / Admin workspace */}
          <Route path="/" element={workspace(<HomePage />)} />
          <Route path="/planner" element={workspace(<PlannerPage />)} />
          <Route path="/crops" element={workspace(<ComingSoonPage titleKey="nav.crops" />)} />
          <Route path="/weather" element={workspace(<WeatherPage />)} />
          <Route path="/reports" element={workspace(<ComingSoonPage titleKey="nav.reports" />)} />

          {/* Orders */}
          <Route
            path="/orders"
            element={<RequireRole allow={['CUSTOMER']}><MyOrdersPage /></RequireRole>}
          />
          <Route
            path="/orders/incoming"
            element={<RequireRole allow={['FARMER']}><IncomingOrdersPage /></RequireRole>}
          />

          {/* Admin console */}
          <Route
            path="/admin"
            element={<RequireRole allow={['ADMIN']}><AdminPage /></RequireRole>}
          />

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Box>
    </BrowserRouter>
  )
}

export default App
