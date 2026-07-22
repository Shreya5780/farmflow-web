import axios from 'axios'
import type { FarmPlanService } from '../types'
import type { Activity, AdminUser, Crop, Farm, MarketListing, Order, WeatherData } from '../../types'
import { clearAuth, readToken } from '../authToken'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? 'http://localhost:8099/api',
  headers: {
    'Content-Type': 'application/json',
  },
})

// Attach the Bearer token (if any) to every request.
api.interceptors.request.use((config) => {
  const token = readToken()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// On an expired/invalid session (401 on a non-auth call), drop the stored session
// and bounce to the login page. Login failures are left for the login form to show.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status
    const url: string = error?.config?.url ?? ''
    if (status === 401 && !url.includes('/auth/')) {
      clearAuth()
      if (!window.location.pathname.startsWith('/login')) {
        window.location.assign('/login')
      }
    }
    return Promise.reject(error)
  },
)

const parseDate = (value: string | Date | undefined): Date | undefined => {
  if (!value) return undefined
  return value instanceof Date ? value : new Date(value)
}

const parseFarm = (data: any): Farm => ({
  ...data,
  createdAt: parseDate(data.createdAt) as Date,
})

const parseCrop = (data: any): Crop => ({
  ...data,
  sowDate: parseDate(data.sowDate) as Date,
  expectedHarvestDate: parseDate(data.expectedHarvestDate) as Date,
  createdAt: parseDate(data.createdAt) as Date,
})

const parseActivity = (data: any): Activity => ({
  ...data,
  startDate: parseDate(data.startDate) as Date,
  endDate: parseDate(data.endDate) as Date,
  createdAt: parseDate(data.createdAt) as Date,
})

const parseWeather = (data: any): WeatherData => ({
  ...data,
  date: parseDate(data.date) as Date,
  timestamp: parseDate(data.timestamp) as Date,
})

const parseOrder = (data: any): Order => ({
  ...data,
  preferredDate: parseDate(data.preferredDate),
  createdAt: parseDate(data.createdAt) as Date,
  updatedAt: parseDate(data.updatedAt) as Date,
})

const parseAdminUser = (data: any): AdminUser => ({
  ...data,
  createdAt: parseDate(data.createdAt) as Date,
})

export const httpService: FarmPlanService = {
  login: async (email, password) => {
    const response = await api.post('/auth/login', { email, password })
    return response.data
  },

  signup: async (input) => {
    const response = await api.post('/auth/signup', input)
    return response.data
  },

  getMarketListings: async (filters) => {
    const response = await api.get<MarketListing[]>('/market/listings', {
      params: { q: filters?.q || undefined, region: filters?.region || undefined },
    })
    return response.data
  },

  placeOrder: async (input) => {
    const response = await api.post('/orders', input)
    return parseOrder(response.data)
  },

  listMyOrders: async () => {
    const response = await api.get('/orders/mine')
    return response.data.map(parseOrder)
  },

  listIncomingOrders: async () => {
    const response = await api.get('/orders/incoming')
    return response.data.map(parseOrder)
  },

  updateOrderStatus: async (id, status) => {
    const response = await api.put(`/orders/${id}/status`, { status })
    return parseOrder(response.data)
  },

  listUsers: async () => {
    const response = await api.get('/admin/users')
    return response.data.map(parseAdminUser)
  },

  deleteUser: async (id) => {
    await api.delete(`/admin/users/${id}`)
  },

  listAllListings: async () => {
    const response = await api.get<MarketListing[]>('/admin/listings')
    return response.data
  },

  unlistListing: async (cropId) => {
    await api.delete(`/admin/listings/${cropId}`)
  },

  listFarms: async () => {
    const response = await api.get<Farm[]>('/farms')
    return response.data.map(parseFarm)
  },

  createFarm: async (input) => {
    const response = await api.post<Farm>('/farms', input)
    return parseFarm(response.data)
  },

  updateFarm: async (id, input) => {
    const response = await api.put<Farm>(`/farms/${id}`, input)
    return parseFarm(response.data)
  },

  deleteFarm: async (id) => {
    await api.delete(`/farms/${id}`)
  },

  listCrops: async (farmId) => {
    const response = await api.get<Crop[]>(`/farms/${farmId}/crops`)
    return response.data.map(parseCrop)
  },

  createCrop: async (input) => {
    const response = await api.post<Crop>(`/farms/${input.farmId}/crops`, input)
    return parseCrop(response.data)
  },

  updateCrop: async (id, input) => {
    const response = await api.put<Crop>(`/farms/${input.farmId}/crops/${id}`, input)
    return parseCrop(response.data)
  },

  deleteCrop: async (farmId, id) => {
    await api.delete(`/farms/${farmId}/crops/${id}`)
  },

  listActivities: async (cropId) => {
    const response = await api.get<Activity[]>(`/crops/${cropId}/activities`)
    return response.data.map(parseActivity)
  },

  createActivity: async (input) => {
    const response = await api.post<Activity>(`/crops/${input.cropId}/activities`, input)
    return parseActivity(response.data)
  },

  updateActivity: async (id, patch) => {
    const response = await api.put<Activity>(`/activities/${id}`, patch)
    return parseActivity(response.data)
  },

  deleteActivity: async (id) => {
    await api.delete(`/activities/${id}`)
  },

  reorderActivities: async (cropId, orderedIds) => {
    await api.put(`/crops/${cropId}/activities/reorder`, { orderedIds })
  },

  getWeather: async (lat, lon) => {
    const response = await api.get<WeatherData[]>(`/weather`, { params: { lat, lon } })
    return response.data.map(parseWeather)
  },

  assessRisk: async (cropId) => {
    const response = await api.get<Activity[]>(`/crops/${cropId}/risk`)
    return response.data.map(parseActivity)
  },
}
