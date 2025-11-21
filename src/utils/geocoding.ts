// Geocoding utilities for converting addresses to coordinates

export type GeocodeResult = {
  lat: number
  lng: number
  address: string
  formattedAddress?: string
}

/**
 * Convert address string to coordinates using OpenStreetMap Nominatim API
 * Falls back to Google Maps Geocoding API if API key is provided
 * Falls back to coordinate parsing if address is already in coordinate format
 */
export async function geocodeAddress(address: string): Promise<GeocodeResult> {
  // Check if address is already in coordinate format
  const coordMatch = address.match(/^(-?\d+\.?\d*),\s*(-?\d+\.?\d*)$/)
  if (coordMatch) {
    return {
      lat: parseFloat(coordMatch[1]),
      lng: parseFloat(coordMatch[2]),
      address: address,
      formattedAddress: address
    }
  }

  // Try Google Maps Geocoding API first if API key is available
  const googleMapsApiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY
  if (googleMapsApiKey) {
    try {
      const response = await fetch(
        `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(address)}&key=${googleMapsApiKey}`
      )
      const data = await response.json()
      
      if (data.status === 'OK' && data.results && data.results.length > 0) {
        const result = data.results[0]
        const location = result.geometry.location
        return {
          lat: location.lat,
          lng: location.lng,
          address: address,
          formattedAddress: result.formatted_address
        }
      }
    } catch (error) {
      console.warn('Google Maps Geocoding failed, trying OpenStreetMap:', error)
    }
  }

  // Fallback to OpenStreetMap Nominatim API (free, no API key required)
  try {
    const response = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(address)}&limit=1&addressdetails=1`,
      {
        headers: {
          'User-Agent': 'WastifyApp/1.0 (contact@yourapp.com)' // Required by Nominatim
        }
      }
    )
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`)
    }
    
    const data = await response.json()
    
    if (data && data.length > 0) {
      const result = data[0]
      return {
        lat: parseFloat(result.lat),
        lng: parseFloat(result.lon),
        address: address,
        formattedAddress: result.display_name || address
      }
    }
    
    throw new Error('No results found')
  } catch (error) {
    console.error('Geocoding error:', error)
    // As a last resort, throw error instead of using hash-based approximation
    throw new Error(`Failed to geocode address: ${address}. Please ensure the address is valid or use coordinates in "lat, lng" format.`)
  }
}

/**
 * Reverse geocode coordinates to get address
 * Uses OpenStreetMap Nominatim API (free, no API key required)
 */
export async function reverseGeocode(lat: number, lng: number): Promise<string> {
  try {
    const response = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`,
      {
        headers: {
          'User-Agent': 'WastifyApp/1.0 (contact@yourapp.com)' // Required by Nominatim
        }
      }
    )
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`)
    }
    
    const data = await response.json()
    if (data && data.display_name) {
      return data.display_name
    }
    
    // Fallback to coordinates if reverse geocoding fails
    return `${lat}, ${lng}`
  } catch (error) {
    console.error('Reverse geocoding error:', error)
    // Fallback to coordinates if reverse geocoding fails
    return `${lat}, ${lng}`
  }
}

/**
 * Generate Google Maps navigation URL
 * If origin is provided, creates a route from origin to destination
 * If not provided, Google Maps will use the user's current location
 * Google Maps automatically handles coordinates - label is optional for display only
 */
export function getGoogleMapsNavigationUrl(destination: GeocodeResult, label?: string, origin?: GeocodeResult): string {
  // Debug logging
  console.log('getGoogleMapsNavigationUrl called:')
  console.log('  Origin:', origin)
  console.log('  Destination:', destination)
  console.log('  Label:', label)
  
  let url = `https://www.google.com/maps/dir/?api=1`
  
  // Add origin if provided (driver's current location)
  if (origin) {
    url += `&origin=${origin.lat},${origin.lng}`
    console.log(`  Added origin: ${origin.lat},${origin.lng}`)
  }
  
  // Add destination coordinates (Google Maps will use these directly)
  url += `&destination=${destination.lat},${destination.lng}`
  console.log(`  Added destination: ${destination.lat},${destination.lng}`)
  
  // Add label if provided (optional - just for display in Google Maps)
  if (label) {
    url += `&destination_label=${encodeURIComponent(label)}`
  }
  
  console.log('  Final URL:', url)
  return url
}

/**
 * Generate Waze navigation URL
 */
export function getWazeNavigationUrl(destination: GeocodeResult): string {
  return `https://www.waze.com/ul?ll=${destination.lat},${destination.lng}&navigate=yes`
}

/**
 * Generate Google Maps directions URL with multiple waypoints
 * Handles routes with more than 23 waypoints by splitting into multiple URLs
 * Google Maps API supports maximum 23 waypoints per request
 */
export function getGoogleMapsRouteUrl(waypoints: GeocodeResult[], start?: GeocodeResult): string {
  if (waypoints.length === 0) return ''
  
  const MAX_WAYPOINTS = 23 // Google Maps limit
  
  // If waypoints exceed limit, create multiple route URLs
  if (waypoints.length > MAX_WAYPOINTS) {
    // Split into multiple route segments
    const routeSegments: string[] = []
    let currentStart = start
    
    for (let i = 0; i < waypoints.length; i += MAX_WAYPOINTS) {
      const segment = waypoints.slice(i, Math.min(i + MAX_WAYPOINTS, waypoints.length))
      const segmentUrl = generateRouteSegment(segment, currentStart)
      routeSegments.push(segmentUrl)
      
      // Next segment starts where this one ended
      if (segment.length > 0) {
        currentStart = segment[segment.length - 1]
      }
    }
    
    // Return first segment URL and log warning
    console.warn(`Route has ${waypoints.length} waypoints (exceeds ${MAX_WAYPOINTS} limit). Opening first segment.`)
    console.info(`To view full route, navigate through ${routeSegments.length} segments.`)
    
    return routeSegments[0]
  }
  
  // Normal case: waypoints within limit
  return generateRouteSegment(waypoints, start)
}

/**
 * Generate a single route segment URL
 */
function generateRouteSegment(waypoints: GeocodeResult[], start?: GeocodeResult): string {
  if (waypoints.length === 0) return ''
  
  let url = 'https://www.google.com/maps/dir/?api=1'
  
  if (start) {
    url += `&origin=${start.lat},${start.lng}`
  }

  if (waypoints.length === 1) {
    url += `&destination=${waypoints[0].lat},${waypoints[0].lng}`
  } else {
    const destination = waypoints[waypoints.length - 1]
    const intermediate = waypoints.slice(0, -1)
    
    url += `&destination=${destination.lat},${destination.lng}`
    
    if (intermediate.length > 0) {
      const waypointStr = intermediate.map(wp => `${wp.lat},${wp.lng}`).join('|')
      url += `&waypoints=${waypointStr}`
    }
  }
  
  return url
}



