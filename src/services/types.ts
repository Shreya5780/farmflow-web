import type { Activity, AuthResult, Crop, Farm, MarketListing, SignupInput, WeatherData } from '../types'

export interface FarmPlanService {
  login(email: string, password: string): Promise<AuthResult>
  signup(input: SignupInput): Promise<AuthResult>

  /** Public marketplace listings; optional case-insensitive name/region filters. */
  getMarketListings(filters?: { q?: string; region?: string }): Promise<MarketListing[]>

  listFarms(): Promise<Farm[]>
  createFarm(input: Omit<Farm, 'id' | 'createdAt' | 'userId'>): Promise<Farm>
  updateFarm(id: string, input: Omit<Farm, 'id' | 'createdAt' | 'userId'>): Promise<Farm>
  deleteFarm(id: string): Promise<void>

  listCrops(farmId: string): Promise<Crop[]>
  createCrop(input: Omit<Crop, 'id' | 'createdAt'>): Promise<Crop>
  updateCrop(id: string, input: Omit<Crop, 'id' | 'createdAt'>): Promise<Crop>
  deleteCrop(farmId: string, id: string): Promise<void>

  listActivities(cropId: string): Promise<Activity[]>
  createActivity(input: Omit<Activity, 'id' | 'createdAt'>): Promise<Activity>
  updateActivity(id: string, patch: Partial<Activity>): Promise<Activity>
  deleteActivity(id: string): Promise<void>
  reorderActivities(cropId: string, orderedIds: string[]): Promise<void>

  getWeather(lat: number, lon: number): Promise<WeatherData[]>
  assessRisk(cropId: string): Promise<Activity[]>
}
