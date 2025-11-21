'use client'

import { useState, useEffect } from 'react'
import { getLatestSensorReadings } from '@/utils/thingspeak/client'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { 
  Activity, Wifi, Clock, Thermometer, Gauge, Scale, Zap, RefreshCw, 
  Trash2, MapPin, AlertTriangle, Flame, Navigation, ExternalLink 
} from 'lucide-react'

interface SensorReading {
  name: string
  value: string
  unit: string
}

interface SensorData {
  timestamp: string
  gpsLocation: { latitude: number; longitude: number } | null
  sensors: SensorReading[]
}

// Function to get fill level color based on percentage
const getFillLevelColor = (percentage: number): string => {
  if (percentage >= 80) return 'bg-red-500'
  if (percentage >= 50) return 'bg-yellow-500'
  return 'bg-green-500'
}

// Function to get fill level status text
const getFillLevelStatus = (percentage: number): string => {
  if (percentage >= 80) return 'High'
  if (percentage >= 50) return 'Medium'
  return 'Low'
}

// Function to calculate fill percentage from distance value
const calculateFillPercentage = (value: string, maxDistance: number = 50, minDistance: number = 5): number => {
  const numValue = parseFloat(value)
  if (isNaN(numValue)) return 0
  
  // If value is already a percentage (0-100), return it
  if (numValue >= 0 && numValue <= 100) {
    return Math.round(numValue)
  }
  
  // Otherwise, calculate from distance (lower distance = higher fill)
  const clampedValue = Math.max(minDistance, Math.min(maxDistance, numValue))
  const percentage = 100 - ((clampedValue - minDistance) / (maxDistance - minDistance)) * 100
  return Math.round(Math.max(0, Math.min(100, percentage)))
}

// Function to check gas hazard level
const getGasHazardLevel = (gasValue: string): { level: 'safe' | 'warning' | 'danger'; color: string; message: string } => {
  const gasPPM = parseFloat(gasValue)
  if (isNaN(gasPPM)) return { level: 'safe', color: 'bg-gray-400', message: 'Unknown' }
  
  // Typical thresholds for gas sensors (adjust based on your sensor specs)
  if (gasPPM >= 1000) return { level: 'danger', color: 'bg-red-600', message: 'HIGH HAZARD - Immediate action required!' }
  if (gasPPM >= 500) return { level: 'warning', color: 'bg-orange-500', message: 'Elevated - Monitor closely' }
  if (gasPPM >= 100) return { level: 'warning', color: 'bg-yellow-500', message: 'Moderate - Check ventilation' }
  return { level: 'safe', color: 'bg-green-500', message: 'Normal levels' }
}

// Function to check fire/hazard status
const getFireHazardStatus = (statusValue: string): { hasHazard: boolean; message: string } => {
  const status = statusValue.toLowerCase().trim()
  if (status === '1' || status === 'true' || status === 'fire' || status === 'hazard' || status === 'alert') {
    return { hasHazard: true, message: 'FIRE/HAZARD DETECTED - IMMEDIATE ACTION REQUIRED!' }
  }
  return { hasHazard: false, message: 'No hazards detected' }
}

export default function SensorDataPanel() {
  const [data, setData] = useState<SensorData | null>(null)
  const [loading, setLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)
  const [lastFetchTime, setLastFetchTime] = useState<string>('')
  
  // Separate bin level states
  const [wasteBinLevel, setWasteBinLevel] = useState<number>(0)
  const [dryWasteBinLevel, setDryWasteBinLevel] = useState<number>(0)
  const [gasSensorValue, setGasSensorValue] = useState<string>('N/A')
  const [gasHazard, setGasHazard] = useState<{ level: 'safe' | 'warning' | 'danger'; color: string; message: string } | null>(null)
  const [fireHazard, setFireHazard] = useState<{ hasHazard: boolean; message: string } | null>(null)

  const fetchData = async () => {
    try {
      if (!data) setLoading(true)
      console.log('Fetching ThingSpeak data...')

      const readings = await getLatestSensorReadings()
      console.log('ThingSpeak data received:', readings)

      if (readings) {
        setData(readings)
        setLastFetchTime(new Date().toLocaleTimeString())
        setError(null)

        // Extract waste bin level
        const wasteBinSensor = readings.sensors.find(sensor =>
          sensor.name.toLowerCase().includes('waste bin level') && 
          !sensor.name.toLowerCase().includes('dry')
        )
        if (wasteBinSensor) {
          const percentage = calculateFillPercentage(wasteBinSensor.value)
          setWasteBinLevel(percentage)
        }

        // Extract dry waste bin level
        const dryWasteBinSensor = readings.sensors.find(sensor =>
          sensor.name.toLowerCase().includes('dry waste bin level') || 
          (sensor.name.toLowerCase().includes('dry') && sensor.name.toLowerCase().includes('waste'))
        )
        if (dryWasteBinSensor) {
          const percentage = calculateFillPercentage(dryWasteBinSensor.value)
          setDryWasteBinLevel(percentage)
        }

        // Extract gas sensor data
        const gasSensor = readings.sensors.find(sensor =>
          sensor.name.toLowerCase().includes('gas sensor') || 
          sensor.name.toLowerCase().includes('gas')
        )
        if (gasSensor) {
          setGasSensorValue(gasSensor.value)
          setGasHazard(getGasHazardLevel(gasSensor.value))
        }

        // Extract fire/hazard status
        const fireSensor = readings.sensors.find(sensor =>
          sensor.name.toLowerCase().includes('fire') || 
          sensor.name.toLowerCase().includes('hazard')
        )
        if (fireSensor) {
          setFireHazard(getFireHazardStatus(fireSensor.value))
        }
      } else {
        console.warn('No sensor data available from ThingSpeak this cycle')
      }
    } catch (err) {
      console.error('Error fetching sensor data:', err)
      setError('Failed to fetch sensor data. Check connection or API key.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
    const intervalId = setInterval(fetchData, 15000) // Refresh every 15 seconds
    return () => clearInterval(intervalId)
  }, [])

  const getSensorIcon = (sensorName: string) => {
    const name = sensorName.toLowerCase()
    if (name.includes('gas')) return <Zap className="h-4 w-4 text-primary" />
    if (name.includes('waste bin level') || name.includes('ultrasonic') || name.includes('distance')) {
      return <Trash2 className="h-4 w-4 text-primary" />
    }
    if (name.includes('temperature')) return <Thermometer className="h-4 w-4 text-primary" />
    if (name.includes('humidity')) return <Gauge className="h-4 w-4 text-primary" />
    if (name.includes('fire') || name.includes('hazard')) return <Flame className="h-4 w-4 text-primary" />
    if (name.includes('gps')) return <MapPin className="h-4 w-4 text-primary" />
    return <Activity className="h-4 w-4 text-primary" />
  }

  const wasteBinColor = getFillLevelColor(wasteBinLevel)
  const wasteBinStatus = getFillLevelStatus(wasteBinLevel)
  const dryWasteBinColor = getFillLevelColor(dryWasteBinLevel)
  const dryWasteBinStatus = getFillLevelStatus(dryWasteBinLevel)

  // Get Google Maps URL for GPS location
  const getGoogleMapsUrl = (lat: number, lng: number) => {
    return `https://www.google.com/maps?q=${lat},${lng}`
  }

  return (
    <div className="space-y-4">
      {/* Header with Last Updated Time */}
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-lg font-semibold text-gray-900">Live Bin Status</h3>
        <div className={`flex items-center text-xs ${loading && !data ? 'text-yellow-600 animate-pulse' : 'text-gray-600'}`}>
          <Clock className="h-3 w-3 mr-1.5" />
          <span>
            {loading && !data
              ? 'Initializing...'
              : loading
              ? 'Updating...'
              : lastFetchTime
              ? `Last updated: ${lastFetchTime}`
              : 'Awaiting data...'}
          </span>
        </div>
      </div>

      {/* Error Display */}
      {error && (
        <div className="rounded-lg bg-red-50 border border-red-200 p-4 text-center mb-4">
          <p className="text-red-600 text-sm">{error}</p>
          <button
            onClick={fetchData}
            className="mt-2 px-3 py-1 bg-red-500 hover:bg-red-600 rounded text-xs text-white flex items-center justify-center mx-auto"
          >
            <RefreshCw className="h-3 w-3 mr-1" />
            Try again
          </button>
        </div>
      )}

      {/* Fire/Hazard Alert - Show prominently if detected */}
      {fireHazard?.hasHazard && (
        <div className="rounded-lg bg-red-600 border-2 border-red-700 p-4 text-center mb-4 animate-pulse">
          <div className="flex items-center justify-center mb-2">
            <Flame className="h-6 w-6 text-white mr-2" />
            <h4 className="text-lg font-bold text-white">FIRE/HAZARD ALERT</h4>
          </div>
          <p className="text-white font-semibold">{fireHazard.message}</p>
        </div>
      )}

      {/* GPS Location Card */}
      {data?.gpsLocation && (
        <Card className="bg-white border-gray-200 overflow-hidden">
          <CardHeader className="p-4 pb-2 flex flex-row items-center justify-between space-y-0">
            <div className="flex items-center">
              <MapPin className="h-4 w-4 mr-2 text-primary" />
              <CardTitle className="text-sm font-medium text-gray-900">Bin Location</CardTitle>
            </div>
            <a
              href={getGoogleMapsUrl(data.gpsLocation.latitude, data.gpsLocation.longitude)}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-primary hover:text-primary/80 flex items-center"
            >
              <Navigation className="h-3 w-3 mr-1" />
              View on Map
              <ExternalLink className="h-3 w-3 ml-1" />
            </a>
          </CardHeader>
          <CardContent className="p-4 pt-2">
            <div className="space-y-1">
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Latitude:</span>
                <span className="text-gray-900 font-medium">{data.gpsLocation.latitude.toFixed(6)}°</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Longitude:</span>
                <span className="text-gray-900 font-medium">{data.gpsLocation.longitude.toFixed(6)}°</span>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Waste Bin Level Card */}
      <Card className="bg-white border-gray-200 overflow-hidden">
        <CardHeader className="p-4 pb-2 flex flex-row items-center justify-between space-y-0">
          <div className="flex items-center">
            <Trash2 className={`h-4 w-4 mr-2 ${wasteBinColor.replace('bg-', 'text-')}`} />
            <CardTitle className="text-sm font-medium text-gray-900">Wet Waste Bin Level</CardTitle>
          </div>
          <div className={`px-2.5 py-1 rounded-full text-xs font-semibold ${wasteBinColor.replace('bg-', 'text-')} ${wasteBinColor}/20 border ${wasteBinColor.replace('bg-', 'border-')}/30`}>
            {wasteBinStatus}
          </div>
        </CardHeader>
        <CardContent className="p-4 pt-0">
          <div className="relative h-3 w-full bg-gray-200 rounded-full overflow-hidden mt-1">
            <div
              className={`absolute top-0 left-0 h-full ${wasteBinColor} transition-all duration-500 ease-out`}
              style={{ width: `${wasteBinLevel}%` }}
            ></div>
          </div>
          <div className="flex items-center justify-between mt-1.5">
            <span className="text-xs text-gray-600">Empty</span>
            <span className="text-sm font-medium text-gray-900">{`${wasteBinLevel}%`} Full</span>
            <span className="text-xs text-gray-600">Full</span>
          </div>
        </CardContent>
      </Card>

      {/* Dry Waste Bin Level Card */}
      <Card className="bg-white border-gray-200 overflow-hidden">
        <CardHeader className="p-4 pb-2 flex flex-row items-center justify-between space-y-0">
          <div className="flex items-center">
            <Trash2 className={`h-4 w-4 mr-2 ${dryWasteBinColor.replace('bg-', 'text-')}`} />
            <CardTitle className="text-sm font-medium text-gray-900">Dry Waste Bin Level</CardTitle>
          </div>
          <div className={`px-2.5 py-1 rounded-full text-xs font-semibold ${dryWasteBinColor.replace('bg-', 'text-')} ${dryWasteBinColor}/20 border ${dryWasteBinColor.replace('bg-', 'border-')}/30`}>
            {dryWasteBinStatus}
          </div>
        </CardHeader>
        <CardContent className="p-4 pt-0">
          <div className="relative h-3 w-full bg-gray-200 rounded-full overflow-hidden mt-1">
            <div
              className={`absolute top-0 left-0 h-full ${dryWasteBinColor} transition-all duration-500 ease-out`}
              style={{ width: `${dryWasteBinLevel}%` }}
            ></div>
          </div>
          <div className="flex items-center justify-between mt-1.5">
            <span className="text-xs text-gray-600">Empty</span>
            <span className="text-sm font-medium text-gray-900">{`${dryWasteBinLevel}%`} Full</span>
            <span className="text-xs text-gray-600">Full</span>
          </div>
        </CardContent>
      </Card>

      {/* Gas Sensor Card with Hazard Alert */}
      {gasSensorValue !== 'N/A' && gasHazard && (
        <Card className={`bg-white border-2 overflow-hidden ${gasHazard.level === 'danger' ? 'border-red-600' : gasHazard.level === 'warning' ? 'border-orange-500' : 'border-gray-200'}`}>
          <CardHeader className="p-4 pb-2 flex flex-row items-center justify-between space-y-0">
            <div className="flex items-center">
              <Zap className={`h-4 w-4 mr-2 ${gasHazard.color.replace('bg-', 'text-')}`} />
              <CardTitle className="text-sm font-medium text-gray-900">Gas Sensor</CardTitle>
            </div>
            {gasHazard.level === 'danger' && (
              <AlertTriangle className="h-5 w-5 text-red-600 animate-pulse" />
            )}
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <div className="flex items-end justify-between mb-2">
              <div className="text-xl font-bold text-gray-900">{gasSensorValue}</div>
              <div className="text-xs text-gray-600 ml-1 mb-0.5">PPM</div>
            </div>
            <div className={`px-3 py-2 rounded-lg ${gasHazard.level === 'danger' ? 'bg-red-50 border border-red-200' : gasHazard.level === 'warning' ? 'bg-orange-50 border border-orange-200' : 'bg-green-50 border border-green-200'}`}>
              <p className={`text-xs font-medium ${gasHazard.level === 'danger' ? 'text-red-700' : gasHazard.level === 'warning' ? 'text-orange-700' : 'text-green-700'}`}>
                {gasHazard.message}
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Other Sensor Readings */}
      {data?.sensors && data.sensors.length > 0 && (
        <div className="pt-2">
          <h4 className="text-md font-semibold text-gray-900 mb-3">Additional Sensor Data</h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {data.sensors
              .filter(sensor => {
                // Exclude sensors already shown in dedicated cards
                const name = sensor.name.toLowerCase()
                return !name.includes('waste bin level') && 
                       !name.includes('dry waste') && 
                       !name.includes('gas sensor') && 
                       !name.includes('gas') &&
                       !name.includes('gps latitude') &&
                       !name.includes('gps longitude')
              })
              .map((sensor, index) => (
                <Card key={index} className="bg-white border-gray-200 overflow-hidden">
                  <CardHeader className="p-3 pb-1 flex flex-row items-center justify-between space-y-0">
                    <div className="flex items-center">
                      {getSensorIcon(sensor.name)}
                      <CardTitle className="text-xs font-medium ml-2 text-gray-900">{sensor.name}</CardTitle>
                    </div>
                  </CardHeader>
                  <CardContent className="p-3 pt-1">
                    <div className="flex items-end justify-between">
                      <div className="text-xl font-bold text-gray-900">{sensor.value}</div>
                      {sensor.unit && <div className="text-xs text-gray-600 ml-1 mb-0.5">{sensor.unit}</div>}
                    </div>
                  </CardContent>
                </Card>
              ))}
          </div>
        </div>
      )}

      {/* Fallback when no sensors detected */}
      {!loading && data && (!data.sensors || data.sensors.length === 0) && !error && (
        <div className="rounded-lg bg-gray-50 border border-gray-200 p-6 text-center mt-4">
          <Activity className="h-8 w-8 mx-auto mb-2 text-gray-400" />
          <p className="text-gray-600">No detailed sensor data available currently.</p>
        </div>
      )}
    </div>
  )
}
