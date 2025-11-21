'use client'
import { useEffect, useRef, useState } from 'react'
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { MapPin, Navigation, Trash2 } from 'lucide-react'
import type { Location, WastePoint, RouteOption } from '@/utils/routeOptimization'

// Fix for default marker icons in Next.js (only on client)
if (typeof window !== 'undefined') {
  delete (L.Icon.Default.prototype as any)._getIconUrl
  L.Icon.Default.mergeOptions({
    iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
    iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
  })
}

// Custom icons
const driverIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-blue.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
})

const wasteIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-red.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
})

const currentIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-green.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
})

// Component to fit bounds when route changes
function FitBounds({ waypoints, driverLocation }: { waypoints: WastePoint[], driverLocation: Location | null }) {
  const map = useMap()
  
  useEffect(() => {
    if (waypoints.length > 0 || driverLocation) {
      const bounds = L.latLngBounds([])
      
      if (driverLocation) {
        bounds.extend([driverLocation.lat, driverLocation.lng])
      }
      
      waypoints.forEach(point => {
        bounds.extend([point.location.lat, point.location.lng])
      })
      
      if (bounds.isValid()) {
        map.fitBounds(bounds, { padding: [50, 50] })
      }
    }
  }, [waypoints, driverLocation, map])
  
  return null
}

interface RouteMapProps {
  driverLocation: Location | null
  wastePoints: WastePoint[]
  selectedRoute?: RouteOption | null
  currentTaskId?: number | null
  height?: string
}

export default function RouteMap({ 
  driverLocation, 
  wastePoints, 
  selectedRoute, 
  currentTaskId,
  height = '400px' 
}: RouteMapProps) {
  const [isMounted, setIsMounted] = useState(false)
  const mapRef = useRef<L.Map | null>(null)
  
  useEffect(() => {
    setIsMounted(true)
  }, [])
  
  // Calculate center point
  const getCenter = (): [number, number] => {
    if (driverLocation) {
      return [driverLocation.lat, driverLocation.lng]
    }
    if (wastePoints.length > 0) {
      return [wastePoints[0].location.lat, wastePoints[0].location.lng]
    }
    return [21.1458, 81.6333] // Default coordinates
  }
  
  if (!isMounted) {
    return (
      <div className="w-full rounded-xl overflow-hidden border border-gray-200 shadow-lg flex items-center justify-center" style={{ height }}>
        <p className="text-gray-600">Loading map...</p>
      </div>
    )
  }

  // Generate route polyline coordinates
  const getRoutePolyline = (): [number, number][] => {
    if (!selectedRoute || !driverLocation) return []
    
    const coords: [number, number][] = [[driverLocation.lat, driverLocation.lng]]
    
    selectedRoute.waypoints.forEach(waypoint => {
      coords.push([waypoint.location.lat, waypoint.location.lng])
    })
    
    return coords
  }

  return (
    <div className="w-full rounded-xl overflow-hidden border border-gray-200 shadow-lg" style={{ height }}>
      <MapContainer
        center={getCenter()}
        zoom={13}
        style={{ height: '100%', width: '100%' }}
        ref={mapRef}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        
        {/* Driver location marker */}
        {driverLocation && (
          <Marker position={[driverLocation.lat, driverLocation.lng]} icon={driverIcon}>
            <Popup>
              <div className="text-center">
                <Navigation className="h-4 w-4 inline-block mr-1 text-blue-600" />
                <strong>Your Location</strong>
                <br />
                <span className="text-xs text-gray-600">
                  {driverLocation.lat.toFixed(6)}, {driverLocation.lng.toFixed(6)}
                </span>
              </div>
            </Popup>
          </Marker>
        )}
        
        {/* Waste collection points */}
        {wastePoints.map((point, index) => {
          const isCurrent = currentTaskId === point.id
          const isInRoute = selectedRoute?.waypoints.some(wp => wp.id === point.id)
          const routeIndex = selectedRoute?.waypoints.findIndex(wp => wp.id === point.id)
          
          return (
            <Marker
              key={point.id}
              position={[point.location.lat, point.location.lng]}
              icon={isCurrent ? currentIcon : wasteIcon}
            >
              <Popup>
                <div className="min-w-[200px]">
                  <div className="flex items-center gap-2 mb-2">
                    {routeIndex !== undefined && selectedRoute && (
                      <span className="bg-primary text-white rounded-full w-6 h-6 flex items-center justify-center text-xs font-bold">
                        {routeIndex + 1}
                      </span>
                    )}
                    <Trash2 className="h-4 w-4 text-red-600" />
                    <strong className="text-sm">Task #{point.id}</strong>
                  </div>
                  <p className="text-xs text-gray-600 mb-1">
                    <strong>Type:</strong> {point.wasteType}
                  </p>
                  <p className="text-xs text-gray-600 mb-1">
                    <strong>Amount:</strong> {point.amount}
                  </p>
                  {point.location.address && (
                    <p className="text-xs text-gray-500 mt-1">
                      {point.location.address}
                    </p>
                  )}
                </div>
              </Popup>
            </Marker>
          )
        })}
        
        {/* Route polyline */}
        {selectedRoute && driverLocation && (
          <>
            <Polyline
              positions={getRoutePolyline()}
              pathOptions={{
                color: '#3b82f6',
                weight: 4,
                opacity: 0.7,
                dashArray: '10, 10'
              }}
            />
            <FitBounds waypoints={selectedRoute.waypoints} driverLocation={driverLocation} />
          </>
        )}
        
        {/* Fit bounds if no route selected */}
        {!selectedRoute && wastePoints.length > 0 && (
          <FitBounds waypoints={wastePoints} driverLocation={driverLocation} />
        )}
      </MapContainer>
    </div>
  )
}

