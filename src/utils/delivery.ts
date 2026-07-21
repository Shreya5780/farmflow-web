// Distance-based delivery pricing. A flat fee makes no sense across India — a
// Gujarat farmer shipping to Tamil Nadu would lose money at ₹50 — so the charge
// scales with the straight-line distance between the farm's state and the delivery
// state. Self-pickup skips all of this (the customer collects it themselves).

/** Approximate centroid (lat, lon) for each Indian state / UT, for distance estimates. */
const STATE_COORDS: Record<string, { lat: number; lon: number }> = {
  'andhra pradesh': { lat: 15.9, lon: 79.7 },
  'arunachal pradesh': { lat: 28.2, lon: 94.7 },
  assam: { lat: 26.2, lon: 92.9 },
  bihar: { lat: 25.1, lon: 85.3 },
  chhattisgarh: { lat: 21.3, lon: 81.9 },
  goa: { lat: 15.3, lon: 74.1 },
  gujarat: { lat: 22.7, lon: 71.6 },
  haryana: { lat: 29.1, lon: 76.1 },
  'himachal pradesh': { lat: 31.9, lon: 77.2 },
  jharkhand: { lat: 23.6, lon: 85.3 },
  karnataka: { lat: 15.3, lon: 75.7 },
  kerala: { lat: 10.5, lon: 76.3 },
  'madhya pradesh': { lat: 23.5, lon: 78.5 },
  maharashtra: { lat: 19.8, lon: 75.7 },
  manipur: { lat: 24.7, lon: 93.9 },
  meghalaya: { lat: 25.5, lon: 91.4 },
  mizoram: { lat: 23.2, lon: 92.9 },
  nagaland: { lat: 26.2, lon: 94.6 },
  odisha: { lat: 20.9, lon: 85.1 },
  punjab: { lat: 31.1, lon: 75.3 },
  rajasthan: { lat: 27.0, lon: 74.2 },
  sikkim: { lat: 27.5, lon: 88.5 },
  'tamil nadu': { lat: 11.1, lon: 78.7 },
  telangana: { lat: 18.1, lon: 79.0 },
  tripura: { lat: 23.9, lon: 91.7 },
  'uttar pradesh': { lat: 26.8, lon: 80.9 },
  uttarakhand: { lat: 30.1, lon: 79.3 },
  'west bengal': { lat: 22.9, lon: 87.9 },
  delhi: { lat: 28.7, lon: 77.1 },
  'jammu and kashmir': { lat: 33.8, lon: 76.6 },
}

/** State/UT names for the delivery dropdown, in display order. */
export const INDIAN_STATES: string[] = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Delhi', 'Goa',
  'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir', 'Jharkhand', 'Karnataka',
  'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland',
  'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura',
  'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
]

// Charge model, in ₹.
const LOCAL_MIN = 50 // minimum, and the flat rate for same-state delivery
const BASE = 40 // fixed handling per delivery
const PER_KM = 1.5 // variable cost per km of distance
const DEFAULT_UNKNOWN = 300 // used when a region isn't in the lookup table

const normalize = (region?: string | null) => (region ?? '').trim().toLowerCase()

/** Great-circle distance between two points, in km. */
const haversineKm = (a: { lat: number; lon: number }, b: { lat: number; lon: number }): number => {
  const R = 6371
  const toRad = (d: number) => (d * Math.PI) / 180
  const dLat = toRad(b.lat - a.lat)
  const dLon = toRad(b.lon - a.lon)
  const lat1 = toRad(a.lat)
  const lat2 = toRad(b.lat)
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

/**
 * Estimates the delivery charge from the farm's region to the delivery region.
 * Same state → flat local rate; otherwise base + per-km of distance between the
 * two state centroids. Falls back to a default when a region is unknown.
 */
export const estimateDeliveryCharge = (fromRegion?: string | null, toRegion?: string | null): number => {
  const from = normalize(fromRegion)
  const to = normalize(toRegion)
  if (!to) return DEFAULT_UNKNOWN
  if (from && from === to) return LOCAL_MIN

  const fromCoords = STATE_COORDS[from]
  const toCoords = STATE_COORDS[to]
  if (!fromCoords || !toCoords) return DEFAULT_UNKNOWN

  const km = haversineKm(fromCoords, toCoords)
  return Math.max(LOCAL_MIN, Math.round(BASE + PER_KM * km))
}
