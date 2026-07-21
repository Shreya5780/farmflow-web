// Core domain types for FarmPlan

export type Role = 'FARMER' | 'CUSTOMER' | 'ADMIN';

/** The authenticated user, as surfaced to the UI (never includes the password). */
export interface AuthUser {
  userId: string;
  email: string;
  role: Role;
  displayName: string;
}

/** Result of a login/signup call: the session token plus the user it belongs to. */
export interface AuthResult extends AuthUser {
  token: string;
}

/** Fields collected when a farmer or customer registers. */
export interface SignupInput {
  email: string;
  password: string;
  role: Role;
  displayName: string;
  phone?: string;
  region?: string;
}

export type ActivityType = 'SOW' | 'TRANSPLANT' | 'IRRIGATE' | 'FERTILIZE' | 'SPRAY' | 'HARVEST';
export type RiskLevel = 'LOW' | 'MEDIUM' | 'HIGH';
export type ActivityStatus = 'PLANNED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';

export interface Farm {
  id: string;
  userId: string;
  name: string;
  latitude: number;
  longitude: number;
  region: string;
  createdAt: Date;
}

export interface Crop {
  id: string;
  farmId: string;
  name: string;
  sowDate: Date;
  expectedHarvestDate: Date;
  variety?: string;
  estimatedYield?: number;
  createdAt: Date;
  // Marketplace (Phase 2)
  forSale?: boolean;
  pricePerUnit?: number;
  unit?: string;
  quantityAvailable?: number;
  saleNote?: string;
}

/** A public marketplace listing, as returned by GET /api/market/listings. */
export interface MarketListing {
  cropId: string;
  name: string;
  variety?: string;
  pricePerUnit?: number;
  unit?: string;
  quantityAvailable?: number;
  saleNote?: string;
  farmName?: string;
  farmerName?: string;
  region?: string;
}

export type OrderStatus = 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'FULFILLED';
export type FulfillmentMethod = 'DELIVERY' | 'PICKUP';

/** A customer order placed against a marketplace listing (GET /api/orders/*). */
export interface Order {
  id: string;
  cropId: string;
  cropName: string;
  variety?: string;
  unit?: string;
  pricePerUnit?: number;
  quantity: number;
  /** The listing's current available quantity (may differ from when the order was placed). */
  availableQuantity?: number;
  message?: string;
  contactPhone?: string;
  fulfillmentMethod?: FulfillmentMethod;
  deliveryRegion?: string;
  deliveryAddress?: string;
  preferredDate?: Date;
  status: OrderStatus;
  farmName?: string;
  region?: string;
  farmerName?: string;
  customerName?: string;
  customerEmail?: string;
  createdAt: Date;
  updatedAt: Date;
}

/** What a customer submits to place an order (POST /api/orders). */
export interface CreateOrderInput {
  cropId: string;
  quantity: number;
  message?: string;
  contactPhone?: string;
  fulfillmentMethod?: FulfillmentMethod;
  deliveryRegion?: string;
  deliveryAddress?: string;
  /** ISO date string (yyyy-MM-dd) for the preferred pickup day. */
  preferredDate?: string;
}

/** A user as shown in the admin console (GET /api/admin/users). */
export interface AdminUser {
  id: string;
  email: string;
  role: Role;
  displayName: string;
  phone?: string;
  region?: string;
  farmCount: number;
  createdAt: Date;
}

export interface Activity {
  id: string;
  cropId: string;
  type: ActivityType;
  startDate: Date;
  endDate: Date;
  status: ActivityStatus;
  description?: string;
  riskScore: number; // 0-100
  riskLevel: RiskLevel;
  riskReason?: string;
  createdAt: Date;
}

export interface WeatherData {
  date: Date;
  tempC: number;
  tempRounded: number;
  humidity: number;
  windKph: number;
  precipitationProbability: number; // 0..1 chance of precipitation (OpenWeatherMap "pop")
  condition: string; // OpenWeatherMap main, e.g., "Clear", "Clouds", "Rain"
  conditionDescription: string; // e.g., "light rain", "scattered clouds"
  timestamp: Date;
}

export interface RiskAssessment {
  activityId: string;
  riskLevel: RiskLevel;
  riskScore: number;
  reason: string;
  affectedByFactors: string[];
}

export interface DashboardData {
  totalCrops: number;
  upcomingActivities: Activity[];
  highRiskActivities: Activity[];
  weatherForecast: WeatherData[];
}
