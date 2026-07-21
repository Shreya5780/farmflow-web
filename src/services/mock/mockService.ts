import { assessActivityRisk } from '../../utils/riskEngine'
import type { FarmPlanService } from '../types'
import { mockActivities, mockCrops, mockFarms, mockWeatherData } from './mockData'
import type { Activity, Crop, Farm, Order } from '../../types'

const generateId = (prefix: string) => `${prefix}-${Math.random().toString(36).slice(2, 9)}`

const clone = <T>(value: T): T => structuredClone(value)

// In-memory orders, so the marketplace flow is exercisable against the mock service.
const mockOrders: Order[] = []

export const mockService: FarmPlanService = {
  login: async (email, _password) => {
    return Promise.resolve({ token: 'mock-token', userId: 'user-001', email, role: 'FARMER', displayName: 'Demo Farmer' })
  },

  signup: async (input) => {
    return Promise.resolve({
      token: 'mock-token',
      userId: 'user-001',
      email: input.email,
      role: input.role,
      displayName: input.displayName,
    })
  },

  getMarketListings: async (filters) => {
    const q = filters?.q?.trim().toLowerCase()
    const region = filters?.region?.trim().toLowerCase()
    const listings = mockCrops
      .filter((crop) => crop.forSale)
      .map((crop) => {
        const farm = mockFarms.find((f) => f.id === crop.farmId)
        return {
          cropId: crop.id,
          name: crop.name,
          variety: crop.variety,
          pricePerUnit: crop.pricePerUnit,
          unit: crop.unit,
          quantityAvailable: crop.quantityAvailable,
          saleNote: crop.saleNote,
          farmName: farm?.name,
          farmerName: 'Demo Farmer',
          region: farm?.region,
        }
      })
      .filter((l) => !q || l.name.toLowerCase().includes(q))
      .filter((l) => !region || (l.region ?? '').toLowerCase().includes(region))
    return Promise.resolve(clone(listings))
  },

  placeOrder: async (input) => {
    const crop = mockCrops.find((c) => c.id === input.cropId)
    const farm = crop ? mockFarms.find((f) => f.id === crop.farmId) : undefined
    const now = new Date()
    const order: Order = {
      id: generateId('order'),
      cropId: input.cropId,
      cropName: crop?.name ?? 'Unknown',
      variety: crop?.variety,
      unit: crop?.unit,
      pricePerUnit: crop?.pricePerUnit,
      quantity: input.quantity,
      availableQuantity: crop?.quantityAvailable,
      message: input.message,
      contactPhone: input.contactPhone,
      fulfillmentMethod: input.fulfillmentMethod ?? 'DELIVERY',
      deliveryRegion: input.deliveryRegion,
      deliveryAddress: input.deliveryAddress,
      preferredDate: input.preferredDate ? new Date(input.preferredDate) : undefined,
      status: 'PENDING',
      farmName: farm?.name,
      region: farm?.region,
      farmerName: 'Demo Farmer',
      customerName: 'Demo Customer',
      customerEmail: 'customer@farmflow.app',
      createdAt: now,
      updatedAt: now,
    }
    mockOrders.push(order)
    return Promise.resolve(clone(order))
  },

  listMyOrders: async () => {
    return Promise.resolve(clone([...mockOrders].reverse()))
  },

  listIncomingOrders: async () => {
    return Promise.resolve(clone([...mockOrders].reverse()))
  },

  updateOrderStatus: async (id, status) => {
    const index = mockOrders.findIndex((o) => o.id === id)
    if (index === -1) throw new Error('Order not found')
    const existing = mockOrders[index]
    // Accepting draws down the listing's stock the first time.
    if (status === 'ACCEPTED' && existing.status !== 'ACCEPTED') {
      const crop = mockCrops.find((c) => c.id === existing.cropId)
      if (crop && crop.quantityAvailable != null) {
        crop.quantityAvailable = Math.max(0, crop.quantityAvailable - existing.quantity)
      }
    }
    const crop = mockCrops.find((c) => c.id === existing.cropId)
    mockOrders[index] = {
      ...existing,
      status,
      availableQuantity: crop?.quantityAvailable,
      updatedAt: new Date(),
    }
    return Promise.resolve(clone(mockOrders[index]))
  },

  listUsers: async () => {
    return Promise.resolve([
      { id: 'user-001', email: 'demo@farmflow.app', role: 'FARMER', displayName: 'Demo Farmer', region: 'Gujarat', farmCount: mockFarms.length, createdAt: new Date() },
      { id: 'user-002', email: 'customer@farmflow.app', role: 'CUSTOMER', displayName: 'Demo Customer', region: 'Gujarat', farmCount: 0, createdAt: new Date() },
    ])
  },

  deleteUser: async () => {
    return Promise.resolve()
  },

  listAllListings: async () => {
    const listings = mockCrops
      .filter((crop) => crop.forSale)
      .map((crop) => {
        const farm = mockFarms.find((f) => f.id === crop.farmId)
        return {
          cropId: crop.id,
          name: crop.name,
          variety: crop.variety,
          pricePerUnit: crop.pricePerUnit,
          unit: crop.unit,
          quantityAvailable: crop.quantityAvailable,
          saleNote: crop.saleNote,
          farmName: farm?.name,
          farmerName: 'Demo Farmer',
          region: farm?.region,
        }
      })
    return Promise.resolve(clone(listings))
  },

  unlistListing: async (cropId) => {
    const crop = mockCrops.find((c) => c.id === cropId)
    if (crop) crop.forSale = false
    return Promise.resolve()
  },

  listFarms: async () => {
    return Promise.resolve(clone(mockFarms))
  },

  createFarm: async (input) => {
    const farm: Farm = { id: generateId('farm'), userId: 'user-001', ...input, createdAt: new Date() }
    mockFarms.push(farm)
    return Promise.resolve(clone(farm))
  },

  updateFarm: async (id, input) => {
    const index = mockFarms.findIndex((farm) => farm.id === id)
    if (index === -1) throw new Error('Farm not found')
    mockFarms[index] = { ...mockFarms[index], ...input }
    return Promise.resolve(clone(mockFarms[index]))
  },

  deleteFarm: async (id) => {
    const cropIds = mockCrops.filter((crop) => crop.farmId === id).map((crop) => crop.id)
    for (let i = mockActivities.length - 1; i >= 0; i--) {
      if (cropIds.includes(mockActivities[i].cropId)) mockActivities.splice(i, 1)
    }
    for (let i = mockCrops.length - 1; i >= 0; i--) {
      if (mockCrops[i].farmId === id) mockCrops.splice(i, 1)
    }
    const index = mockFarms.findIndex((farm) => farm.id === id)
    if (index !== -1) mockFarms.splice(index, 1)
    return Promise.resolve()
  },

  listCrops: async (farmId) => {
    return Promise.resolve(clone(mockCrops.filter((crop) => crop.farmId === farmId)))
  },

  createCrop: async (input) => {
    const crop: Crop = { id: generateId('crop'), ...input, createdAt: new Date() }
    mockCrops.push(crop)
    return Promise.resolve(clone(crop))
  },

  updateCrop: async (id, input) => {
    const index = mockCrops.findIndex((crop) => crop.id === id)
    if (index === -1) throw new Error('Crop not found')
    mockCrops[index] = { ...mockCrops[index], ...input }
    return Promise.resolve(clone(mockCrops[index]))
  },

  deleteCrop: async (_farmId, id) => {
    for (let i = mockActivities.length - 1; i >= 0; i--) {
      if (mockActivities[i].cropId === id) mockActivities.splice(i, 1)
    }
    const index = mockCrops.findIndex((crop) => crop.id === id)
    if (index !== -1) mockCrops.splice(index, 1)
    return Promise.resolve()
  },

  listActivities: async (cropId) => {
    return Promise.resolve(clone(mockActivities.filter((activity) => activity.cropId === cropId)))
  },

  createActivity: async (input) => {
    const activity: Activity = {
      id: generateId('act'),
      ...input,
      createdAt: new Date(),
    }
    mockActivities.push(activity)
    return Promise.resolve(clone(activity))
  },

  updateActivity: async (id, patch) => {
    const index = mockActivities.findIndex((activity) => activity.id === id)
    if (index === -1) throw new Error('Activity not found')
    mockActivities[index] = { ...mockActivities[index], ...patch }
    return Promise.resolve(clone(mockActivities[index]))
  },

  deleteActivity: async (id) => {
    const index = mockActivities.findIndex((activity) => activity.id === id)
    if (index !== -1) mockActivities.splice(index, 1)
    return Promise.resolve()
  },

  reorderActivities: async (cropId, orderedIds) => {
    const activities = mockActivities.filter((activity) => activity.cropId === cropId)
    const reordered = orderedIds.map((id) => activities.find((activity) => activity.id === id)).filter(Boolean) as Activity[]
    const otherActivities = mockActivities.filter((activity) => activity.cropId !== cropId)
    mockActivities.length = 0
    mockActivities.push(...otherActivities, ...reordered)
    return Promise.resolve()
  },

  getWeather: async (_lat, _lon) => {
    return Promise.resolve(clone(mockWeatherData))
  },

  assessRisk: async (cropId) => {
    const activities = mockActivities.filter((activity) => activity.cropId === cropId)
    const weather = mockWeatherData[0]
    return Promise.resolve(
      clone(
        activities.map((activity) => {
          const risk = assessActivityRisk(activity.type, weather)
          return {
            ...activity,
            riskLevel: risk.riskLevel,
            riskScore: risk.riskScore,
            riskReason: risk.reason,
          }
        }),
      ),
    )
  },
}
