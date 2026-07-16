// Free geocoding via OpenStreetMap Nominatim — no API key required.
// Usage policy: <=1 request/second and a valid Referer (the browser sends one
// automatically). Callers should debounce input to stay within that limit.

export interface GeoResult {
  displayName: string
  latitude: number
  longitude: number
  region: string
}

/** Best-effort region label from a Nominatim address object. */
const pickRegion = (address: Record<string, string> | undefined): string => {
  if (!address) return ''
  return (
    address.state ||
    address.region ||
    address.state_district ||
    address.county ||
    address.city ||
    address.town ||
    ''
  )
}

/**
 * Search places by free-text query. Returns up to 6 matches with coordinates
 * and a best-guess region. Pass an AbortSignal to cancel superseded requests.
 */
export async function searchPlaces(query: string, signal?: AbortSignal): Promise<GeoResult[]> {
  const q = query.trim()
  if (!q) return []

  const url = new URL('https://nominatim.openstreetmap.org/search')
  url.searchParams.set('q', q)
  url.searchParams.set('format', 'jsonv2')
  url.searchParams.set('addressdetails', '1')
  url.searchParams.set('limit', '6')

  const res = await fetch(url.toString(), {
    signal,
    headers: { Accept: 'application/json' },
  })
  if (!res.ok) throw new Error(`Geocoding request failed (${res.status})`)

  const data = (await res.json()) as Array<{
    display_name: string
    lat: string
    lon: string
    address?: Record<string, string>
  }>

  return data.map((d) => ({
    displayName: d.display_name,
    latitude: Number(d.lat),
    longitude: Number(d.lon),
    region: pickRegion(d.address),
  }))
}
