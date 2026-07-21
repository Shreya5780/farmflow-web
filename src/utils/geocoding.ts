// Free, key-less place search via Photon (https://photon.komoot.io), an
// OpenStreetMap-based geocoder with fuzzy, typo-tolerant autocomplete ranking —
// far better than Nominatim at surfacing small/mis-spelled towns and villages.
// Results are biased/limited to India via a bounding box. Debounce input.

export interface GeoResult {
  displayName: string
  latitude: number
  longitude: number
  region: string
}

// Rough bounding box around India: minLon, minLat, maxLon, maxLat.
const INDIA_BBOX = '68.0,6.5,97.5,37.2'

interface PhotonProperties {
  name?: string
  street?: string
  locality?: string
  district?: string
  city?: string
  county?: string
  state?: string
  country?: string
  countrycode?: string
  type?: string
}

interface PhotonFeature {
  geometry: { coordinates: [number, number] } // [lon, lat]
  properties: PhotonProperties
}

/** Best-effort region label from a Photon feature's properties. */
const pickRegion = (p: PhotonProperties): string =>
  p.state || p.county || p.district || p.city || p.locality || ''

/** Human-readable label: the place name plus its city/district and state. */
const buildDisplayName = (p: PhotonProperties): string => {
  const parts = [
    p.name,
    p.city || p.district || p.locality || p.county,
    p.state,
  ].filter((part): part is string => Boolean(part))
  // Drop consecutive duplicates (e.g. name === city).
  return parts.filter((part, i) => part !== parts[i - 1]).join(', ')
}

/**
 * Search places by free-text query. Returns up to 8 India matches with
 * coordinates and a best-guess region. Pass an AbortSignal to cancel superseded
 * requests.
 */
export async function searchPlaces(query: string, signal?: AbortSignal): Promise<GeoResult[]> {
  const q = query.trim()
  if (!q) return []

  const url = new URL('https://photon.komoot.io/api')
  url.searchParams.set('q', q)
  url.searchParams.set('limit', '8')
  url.searchParams.set('lang', 'en')
  // Keep results within India (fuzzy matching still finds small villages).
  url.searchParams.set('bbox', INDIA_BBOX)

  const res = await fetch(url.toString(), {
    signal,
    headers: { Accept: 'application/json' },
  })
  if (!res.ok) throw new Error(`Geocoding request failed (${res.status})`)

  const data = (await res.json()) as { features?: PhotonFeature[] }
  const features = data.features ?? []

  return features
    // Belt-and-braces: even with the bbox, drop anything not in India.
    .filter((f) => !f.properties.countrycode || f.properties.countrycode === 'IN')
    .map((f) => ({
      displayName: buildDisplayName(f.properties) || f.properties.name || q,
      longitude: f.geometry.coordinates[0],
      latitude: f.geometry.coordinates[1],
      region: pickRegion(f.properties),
    }))
}

/**
 * Reverse-geocode a coordinate (used after the user drops a pin on the map) to a
 * best-guess region + label. Returns coordinates echoed back with a blank region
 * if the lookup finds nothing, so the caller can still use the pinned point.
 */
export async function reversePlace(
  latitude: number,
  longitude: number,
  signal?: AbortSignal,
): Promise<GeoResult> {
  const url = new URL('https://photon.komoot.io/reverse')
  url.searchParams.set('lat', String(latitude))
  url.searchParams.set('lon', String(longitude))
  url.searchParams.set('lang', 'en')

  const res = await fetch(url.toString(), { signal, headers: { Accept: 'application/json' } })
  if (!res.ok) throw new Error(`Reverse geocoding failed (${res.status})`)

  const data = (await res.json()) as { features?: PhotonFeature[] }
  const props = data.features?.[0]?.properties
  return {
    latitude,
    longitude,
    displayName: props ? buildDisplayName(props) : '',
    region: props ? pickRegion(props) : '',
  }
}
