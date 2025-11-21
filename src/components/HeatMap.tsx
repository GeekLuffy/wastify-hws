'use client';

import { useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Circle } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Fix for default marker icons in Leaflet with Next.js
if (typeof window !== 'undefined') {
  delete (L.Icon.Default.prototype as any)._getIconUrl;
  L.Icon.Default.mergeOptions({
    iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
    iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
  });
}

interface MarkerData {
  lat: number;
  lng: number;
  title: string;
  description: string;
  count?: number;
}

interface HeatMapProps {
  markers: MarkerData[];
  center: [number, number];
  zoom?: number;
  height?: string;
}

// Create custom icon based on report count
const getMarkerIcon = (count: number) => {
  let color = '#10b981'; // green
  let size = 25;
  
  if (count >= 10) {
    color = '#ef4444'; // red
    size = 35;
  } else if (count >= 5) {
    color = '#f59e0b'; // orange
    size = 30;
  }

  return L.divIcon({
    className: 'custom-marker',
    html: `<div style="
      background-color: ${color};
      width: ${size}px;
      height: ${size}px;
      border-radius: 50%;
      border: 3px solid white;
      box-shadow: 0 2px 4px rgba(0,0,0,0.3);
      display: flex;
      align-items: center;
      justify-content: center;
      color: white;
      font-weight: bold;
      font-size: ${size > 25 ? '12px' : '10px'};
    ">${count}</div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
};

export default function HeatMap({ markers, center, zoom = 12, height = '400px' }: HeatMapProps) {
  if (typeof window === 'undefined') {
    return <div style={{ height }} className="flex items-center justify-center bg-gray-100">Loading map...</div>;
  }

  // Find max count for intensity
  const maxCount = Math.max(...markers.map(m => m.count || 1));

  return (
    <div style={{ height, width: '100%' }} className="rounded-lg overflow-hidden">
      <MapContainer
        center={center}
        zoom={zoom}
        style={{ height: '100%', width: '100%' }}
        scrollWheelZoom={true}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {markers.map((marker, index) => (
          <div key={index}>
            <Marker
              position={[marker.lat, marker.lng]}
              icon={getMarkerIcon(marker.count || 1)}
            >
              <Popup>
                <div className="p-2">
                  <h3 className="font-bold text-sm mb-1">{marker.title}</h3>
                  <p className="text-xs text-gray-600">{marker.description}</p>
                  {marker.count && (
                    <p className="text-xs text-gray-500 mt-1">
                      {marker.count} {marker.count === 1 ? 'report' : 'reports'}
                    </p>
                  )}
                </div>
              </Popup>
            </Marker>
            {/* Add heat circle based on intensity */}
            <Circle
              center={[marker.lat, marker.lng]}
              radius={500 * (marker.count || 1) / maxCount}
              pathOptions={{
                fillColor: marker.count && marker.count >= 10 ? '#ef4444' : marker.count && marker.count >= 5 ? '#f59e0b' : '#10b981',
                fillOpacity: 0.2,
                color: 'transparent',
              }}
            />
          </div>
        ))}
      </MapContainer>
    </div>
  );
}

