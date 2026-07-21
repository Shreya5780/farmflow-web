import { useEffect, useState } from 'react'
import { MapContainer, TileLayer, Marker, LayerGroup, LayersControl, useMap, useMapEvents } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png'
import markerIcon from 'leaflet/dist/images/marker-icon.png'
import markerShadow from 'leaflet/dist/images/marker-shadow.png'
import { Box, Button, CircularProgress } from '@mui/material'
import { MyLocation as MyLocationIcon } from '@mui/icons-material'
import { useTranslation } from 'react-i18next'

// Vite serves the marker images as URLs; wire them into Leaflet's default icon
// (otherwise the bundled default marker renders as a broken image).
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
})

// Centre of India, used until the user has a coordinate.
const INDIA_CENTER: [number, number] = [22.9, 78.6]
const INDIA_ZOOM = 4
const PIN_ZOOM = 16 // close in so a specific field/plot can be pinned precisely

interface LocationPickerProps {
  lat?: number
  lng?: number
  onPick: (lat: number, lng: number) => void
  height?: number
}

/** Recenters the map when the coordinate changes (e.g. after a text search / GPS). */
const Recenter = ({ lat, lng }: { lat?: number; lng?: number }) => {
  const map = useMap()
  useEffect(() => {
    if (lat != null && lng != null) {
      map.setView([lat, lng], Math.max(map.getZoom(), PIN_ZOOM))
    }
  }, [lat, lng, map])
  return null
}

/** Turns a click anywhere on the map into a pin drop. */
const ClickCapture = ({ onPick }: { onPick: (lat: number, lng: number) => void }) => {
  useMapEvents({
    click(e) {
      onPick(e.latlng.lat, e.latlng.lng)
    },
  })
  return null
}

const LocationPicker = ({ lat, lng, onPick, height = 280 }: LocationPickerProps) => {
  const { t } = useTranslation()
  const hasPin = lat != null && lng != null
  const [locating, setLocating] = useState(false)

  const useMyLocation = () => {
    if (!navigator.geolocation) return
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        onPick(pos.coords.latitude, pos.coords.longitude)
        setLocating(false)
      },
      () => setLocating(false), // permission denied / unavailable — silently stop
      { enableHighAccuracy: true, timeout: 10000 },
    )
  }

  return (
    <Box sx={{ position: 'relative' }}>
      <Button
        size="small"
        variant="contained"
        color="secondary"
        onClick={useMyLocation}
        disabled={locating}
        startIcon={locating ? <CircularProgress size={14} color="inherit" /> : <MyLocationIcon />}
        sx={{ position: 'absolute', top: 8, right: 8, zIndex: 1000, textTransform: 'none' }}
      >
        {t('forms.useMyLocation')}
      </Button>
      <Box
        sx={{
          height,
          borderRadius: 2,
          overflow: 'hidden',
          border: (theme) => `1px solid ${theme.palette.divider}`,
          '& .leaflet-container': { height: '100%', width: '100%' },
        }}
      >
        <MapContainer
          center={hasPin ? [lat!, lng!] : INDIA_CENTER}
          zoom={hasPin ? PIN_ZOOM : INDIA_ZOOM}
          scrollWheelZoom
        >
          <LayersControl position="bottomleft">
            <LayersControl.BaseLayer checked name={t('forms.mapStreet')}>
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                maxZoom={19}
              />
            </LayersControl.BaseLayer>
            <LayersControl.BaseLayer name={t('forms.mapSatellite')}>
              {/* Satellite imagery with place/road labels layered on top (hybrid). */}
              <LayerGroup>
                <TileLayer
                  attribution="Tiles &copy; Esri, Maxar, Earthstar Geographics"
                  url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
                  maxZoom={19}
                />
                <TileLayer url="https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}" maxZoom={19} />
                <TileLayer url="https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}" maxZoom={19} />
              </LayerGroup>
            </LayersControl.BaseLayer>
          </LayersControl>
          <ClickCapture onPick={onPick} />
          <Recenter lat={lat} lng={lng} />
          {hasPin && (
            <Marker
              position={[lat!, lng!]}
              draggable
              eventHandlers={{
                dragend: (e) => {
                  const { lat: dLat, lng: dLng } = e.target.getLatLng()
                  onPick(dLat, dLng)
                },
              }}
            />
          )}
        </MapContainer>
      </Box>
    </Box>
  )
}

export default LocationPicker
