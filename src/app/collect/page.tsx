'use client'
import { useState, useEffect } from 'react'
import { Trash2, MapPin, CheckCircle, Clock, ArrowRight, Camera, Upload, Loader, Calendar, Weight, Search, Navigation, Route, TrendingUp, Zap, Star, Map as MapIcon, List, ExternalLink } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { toast } from 'react-hot-toast'
import { getWasteCollectionTasks, updateTaskStatus, saveReward, saveCollectedWaste, getUserByEmail } from '@/utils/db/actions'
import { connectWallet } from '@/utils/contractInteraction'
import { GoogleGenerativeAI } from "@google/generative-ai"
import { canCollect, getUserRole } from '@/utils/roles'
import { useRouter } from 'next/navigation'
import { generateRouteOptions, getDriverLocation, watchDriverLocation, formatDistance, formatDuration, type WastePoint, type RouteOption, type Location } from '@/utils/routeOptimization'
import dynamic from 'next/dynamic'
import { geocodeAddress, getGoogleMapsNavigationUrl, getWazeNavigationUrl, getGoogleMapsRouteUrl } from '@/utils/geocoding'

// Dynamically import RouteMap to avoid SSR issues with Leaflet
const RouteMap = dynamic(() => import('@/components/RouteMap'), {
  ssr: false,
  loading: () => (
    <div className="w-full rounded-xl overflow-hidden border border-gray-200 shadow-lg flex items-center justify-center" style={{ height: '400px' }}>
      <div className="flex flex-col items-center">
        <Loader className="animate-spin h-8 w-8 text-primary mb-2" />
        <p className="text-gray-600 text-sm">Loading map...</p>
      </div>
    </div>
  )
})

// Make sure to set your Gemini API key in your environment variables
const geminiApiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY

type CollectionTask = {
  id: number
  location: string
  latitude?: string | null
  longitude?: string | null
  wasteType: string
  amount: string
  status: 'pending' | 'in_progress' | 'completed' | 'verified'
  date: string
  collectorId: number | null
}

const ITEMS_PER_PAGE = 5

export default function CollectPage() {
  const router = useRouter()
  const [tasks, setTasks] = useState<CollectionTask[]>([])
  const [loading, setLoading] = useState(true)
  const [hoveredWasteType, setHoveredWasteType] = useState<string | null>(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [currentPage, setCurrentPage] = useState(1)
  const [user, setUser] = useState<{ id: number; email: string; name: string; role?: string } | null>(null)
  
  // Route optimization states - declared early so they can be used in useEffect
  const [showRouteOptimization, setShowRouteOptimization] = useState(false)
  const [driverLocation, setDriverLocation] = useState<Location | null>(null)
  const [routeOptions, setRouteOptions] = useState<RouteOption[]>([])
  const [selectedRoute, setSelectedRoute] = useState<RouteOption | null>(null)
  const [optimizingRoute, setOptimizingRoute] = useState(false)
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list')
  const [geocodedTasks, setGeocodedTasks] = useState<Map<number, Location>>(new Map())
  const [currentTaskId, setCurrentTaskId] = useState<number | null>(null)

  useEffect(() => {
    const fetchUserAndTasks = async () => {
      setLoading(true)
      try {
        // Fetch user
        const userEmail = localStorage.getItem('userEmail')
        if (userEmail) {
          const fetchedUser = await getUserByEmail(userEmail)
          if (fetchedUser) {
            // Check if user can collect
            const userRole = getUserRole(fetchedUser)
            if (!canCollect(userRole)) {
              toast.error('You do not have permission to collect waste. Only drivers and admins can collect waste.')
              router.push('/')
              return
            }
            setUser(fetchedUser)
          } else {
            toast.error('User not found. Please log in again.')
            router.push('/login')
            return
          }
        } else {
          toast.error('User not logged in. Please log in.')
          router.push('/login')
          return
        }

        // Fetch tasks
        const fetchedTasks = await getWasteCollectionTasks()
        setTasks(fetchedTasks as CollectionTask[])
        
        // Geocode all task locations - use stored coordinates if available
        const geocodePromises = fetchedTasks.map(async (task: CollectionTask) => {
          try {
            // If task has stored GPS coordinates, use them directly
            if (task.latitude && task.longitude) {
              const lat = parseFloat(task.latitude)
              const lng = parseFloat(task.longitude)
              if (!isNaN(lat) && !isNaN(lng)) {
                return { 
                  taskId: task.id, 
                  location: { lat, lng, address: task.location } 
                }
              }
            }
            
            // Otherwise, try to geocode the address
            const coords = await geocodeAddress(task.location)
            return { taskId: task.id, location: coords }
          } catch (error) {
            console.error(`Failed to geocode task ${task.id}:`, error)
            // Fallback to parseLocation
            const coords = await parseLocation(task.location)
            return { taskId: task.id, location: coords }
          }
        })
        
        const geocodedResults = await Promise.all(geocodePromises)
        const geocodedMap = new Map(geocodedResults.map(r => [r.taskId, r.location]))
        setGeocodedTasks(geocodedMap)
      } catch (error) {
        console.error('Error fetching user and tasks:', error)
        toast.error('Failed to load user data and tasks. Please try again.')
      } finally {
        setLoading(false)
      }
    }

    fetchUserAndTasks()
  }, [router])

  // Real-time driver location tracking when route optimization is active
  useEffect(() => {
    if (!showRouteOptimization || !driverLocation) {
      return
    }

    // Start watching driver location for real-time updates
    const cleanup = watchDriverLocation(
      (location) => {
        setDriverLocation(location)
        console.log('Driver location updated:', location)
        // Optionally update route options as driver moves
        // This could trigger route recalculation if needed
      },
      (error) => {
        console.error('Error tracking driver location:', error)
        // Don't show error toast for every error to avoid spam
      }
    )

    // Cleanup: stop watching when component unmounts or route optimization is closed
    return cleanup
  }, [showRouteOptimization, driverLocation])

  const [selectedTask, setSelectedTask] = useState<CollectionTask | null>(null)
  const [verificationImage, setVerificationImage] = useState<string | null>(null)
  const [verificationStatus, setVerificationStatus] = useState<'idle' | 'verifying' | 'success' | 'failure'>('idle')
  const [verificationResult, setVerificationResult] = useState<{
    wasteTypeMatch: boolean;
    quantityMatch: boolean;
    fillLevel?: number; // Bin fill level percentage (0-100) after collection
    confidence: number;
  } | null>(null)
  const [reward, setReward] = useState<number | null>(null)

  // Parse location string to coordinates (fallback when geocoding fails)
  const parseLocation = async (location: string): Promise<Location> => {
    // Check if location is already in "lat, lng" format
    const coordMatch = location.match(/^(-?\d+\.?\d*),\s*(-?\d+\.?\d*)$/)
    if (coordMatch) {
      return {
        lat: parseFloat(coordMatch[1]),
        lng: parseFloat(coordMatch[2]),
        address: location,
      }
    }
    
    // Try to geocode the address using the real geocoding API
    try {
      return await geocodeAddress(location)
    } catch (error) {
      console.error('Geocoding failed for location:', location, error)
      // Last resort fallback: return default coordinates
      // This should rarely be needed since geocoding should work for most addresses
    return {
        lat: 21.2514, // Default coordinates
        lng: 81.6296,
      address: location,
      }
    }
  }

  const handleStatusChange = async (taskId: number, newStatus: CollectionTask['status']) => {
    if (!user) {
      toast.error('Please log in to collect waste.')
      return
    }

    try {
      const updatedTask = await updateTaskStatus(taskId, newStatus, user.id)
      if (updatedTask) {
        setTasks(tasks.map(task => 
          task.id === taskId ? { ...task, status: newStatus, collectorId: user.id } : task
        ))
        toast.success('Task status updated successfully')
      } else {
        toast.error('Failed to update task status. Please try again.')
      }
    } catch (error) {
      console.error('Error updating task status:', error)
      toast.error('Failed to update task status. Please try again.')
    }
  }

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      const reader = new FileReader()
      reader.onloadend = () => {
        setVerificationImage(reader.result as string)
      }
      reader.readAsDataURL(file)
    }
  }

  const readFileAsBase64 = (dataUrl: string): string => {
    return dataUrl.split(',')[1]
  }

  const handleVerify = async () => {
    if (!selectedTask || !verificationImage || !user) {
      toast.error('Missing required information for verification.')
      return
    }

    setVerificationStatus('verifying')
    
    try {
      const genAI = new GoogleGenerativeAI(geminiApiKey!)
      // Using gemini-2.5-flash - best price-performance model with image support
      const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" })

      const base64Data = readFileAsBase64(verificationImage)

      const imageParts = [
        {
          inlineData: {
            data: base64Data,
            mimeType: 'image/jpeg', // Adjust this if you know the exact type
          },
        },
      ]

      const prompt = `You are an expert in waste management and recycling. Analyze this image of collected waste and provide:
        1. Confirm if the waste type matches: ${selectedTask.wasteType}
        2. Estimate if the quantity matches: ${selectedTask.amount}
        3. Estimate the remaining bin fill level as a percentage (0-100) after collection:
           - If bin appears empty/cleaned: 0-10%
           - If some waste remains: 11-50%
           - If bin is still mostly full: 51-100%
        4. Your confidence level in this assessment (as a percentage)
        
        Respond in JSON format like this:
        {
          "wasteTypeMatch": true/false,
          "quantityMatch": true/false,
          "fillLevel": remaining fill level percentage as a number between 0 and 100,
          "confidence": confidence level as a number between 0 and 1
        }`

      const result = await model.generateContent([prompt, ...imageParts])
      const response = await result.response

      const text = response.text()

      
      try {
        const cleanedText = text.replace(/```json|```/g, '').trim();
        const parsedResult = JSON.parse(cleanedText)
        // Ensure fillLevel is a number between 0-100
        const fillLevel = parsedResult.fillLevel !== undefined 
          ? Math.max(0, Math.min(100, Number(parsedResult.fillLevel)))
          : undefined;
        
        setVerificationResult({
          wasteTypeMatch: parsedResult.wasteTypeMatch,
          quantityMatch: parsedResult.quantityMatch,
          fillLevel,
          confidence: parsedResult.confidence
        })
        setVerificationStatus('success')
        
        if (parsedResult.wasteTypeMatch && parsedResult.quantityMatch && parsedResult.confidence > 0.7) {
          await handleStatusChange(selectedTask.id, 'verified')
          const earnedReward = Math.floor(Math.random() * 50) + 10 // Random reward between 10 and 59
          
          // Save the reward
          await saveReward(user.id, earnedReward)

          // Get collector's wallet address for blockchain storage
          let collectorWalletAddress: string | undefined;
          try {
            collectorWalletAddress = await connectWallet();
          } catch (walletError) {
            console.warn("Could not get wallet address for blockchain storage:", walletError);
            // Continue without blockchain storage - database record will still be saved
          }

          // Save the collected waste (both PostgreSQL and Ethereum)
          await saveCollectedWaste(selectedTask.id, user.id, parsedResult, collectorWalletAddress)

          setReward(earnedReward)
          toast.success(`Verification successful! You earned ${earnedReward} tokens!`, {
            duration: 5000,
            position: 'top-center',
          })
        } else {
          toast.error('Verification failed. The collected waste does not match the reported waste.', {
            duration: 5000,
            position: 'top-center',
          })
        }
      } catch (error) {
        console.log(error);
        
        console.error('Failed to parse JSON response:', text)
        setVerificationStatus('failure')
      }
    } catch (error) {
      console.error('Error verifying waste:', error)
      setVerificationStatus('failure')
    }
  }

  // Route optimization handler
  const handleOptimizeRoute = async () => {
    setOptimizingRoute(true)
    try {
      // Get driver's current location
      const location = await getDriverLocation()
      setDriverLocation(location)
      toast.success('Location detected successfully!')

      // Convert pending tasks to waste points
      const pendingTasks = tasks.filter(task => task.status === 'pending')
      
      if (pendingTasks.length === 0) {
        toast.error('No pending tasks to optimize')
        setOptimizingRoute(false)
        return
      }

      const wastePoints: WastePoint[] = pendingTasks.map((task) => {
        // Prioritize stored GPS coordinates from the database
        let coords: Location
        
        if (task.latitude && task.longitude) {
          const lat = parseFloat(task.latitude)
          const lng = parseFloat(task.longitude)
          
          if (!isNaN(lat) && !isNaN(lng)) {
            coords = { lat, lng, address: task.location }
            console.log(`✓ Task ${task.id}: Using stored GPS coordinates`)
          } else {
            // Invalid coordinates, use geocoded or fallback
            const geocoded = geocodedTasks.get(task.id)
            coords = geocoded || { lat: 21.2514, lng: 81.6296, address: task.location }
            console.warn(`Task ${task.id}: Invalid stored coordinates, using fallback`)
          }
        } else {
          // No stored coordinates, use geocoded or fallback
          const geocoded = geocodedTasks.get(task.id)
          coords = geocoded || { lat: 21.2514, lng: 81.6296, address: task.location }
          if (!geocoded) {
          console.warn(`Task ${task.id}: No GPS coordinates stored, using fallback`)
          }
        }
        
        return {
          id: task.id,
          location: coords,
          wasteType: task.wasteType,
          amount: task.amount,
          priority: task.wasteType.toLowerCase().includes('hazardous') ? 10 : 5, // Higher priority for hazardous waste
        }
      })

      // Generate route options (now async with real routing API)
      toast.info('Calculating optimized routes... This may take a moment.')
      const options = await generateRouteOptions(location, wastePoints)
      setRouteOptions(options)
      setShowRouteOptimization(true)

      // Auto-select recommended route
      const recommended = options.find(opt => opt.recommended)
      if (recommended) {
        setSelectedRoute(recommended)
      }

      toast.success(`${options.length} route options generated!`)
    } catch (error: any) {
      console.error('Error optimizing route:', error)
      toast.error(error.message || 'Failed to get your location. Please enable location services.')
    } finally {
      setOptimizingRoute(false)
    }
  }

  const filteredTasks = tasks.filter(task =>
    task.location.toLowerCase().includes(searchTerm.toLowerCase())
  )

  // Get waste points for map view
  const getWastePointsForMap = (): WastePoint[] => {
    return filteredTasks
      .filter(task => task.status === 'pending' || task.status === 'in_progress')
      .map(task => {
        // Prioritize stored GPS coordinates, fallback to geocoded tasks
        let coords: Location
        
        if (task.latitude && task.longitude) {
          const lat = parseFloat(task.latitude)
          const lng = parseFloat(task.longitude)
          
          if (!isNaN(lat) && !isNaN(lng)) {
            coords = { lat, lng, address: task.location }
          } else {
            // Invalid coordinates, use geocoded or fallback to default center
            const geocoded = geocodedTasks.get(task.id)
            coords = geocoded || { lat: 21.2514, lng: 81.6296, address: task.location }
          }
        } else {
          // No stored coordinates, use geocoded or fallback to default center
          const geocoded = geocodedTasks.get(task.id)
          coords = geocoded || { lat: 21.2514, lng: 81.6296, address: task.location }
        }
        
        return {
          id: task.id,
          location: coords,
          wasteType: task.wasteType,
          amount: task.amount,
          priority: task.wasteType.toLowerCase().includes('hazardous') ? 10 : 5,
        }
      })
  }

  // Handle navigation to task location
  const handleNavigateToTask = async (task: CollectionTask) => {
    try {
      // Debug: Log task details
      console.log('=== NAVIGATION DEBUG ===')
      console.log('Task ID:', task.id)
      console.log('Task Location:', task.location)
      console.log('Task Latitude (raw):', task.latitude, typeof task.latitude)
      console.log('Task Longitude (raw):', task.longitude, typeof task.longitude)
      
      // Get destination coordinates - prioritize stored GPS coordinates
      let destination: Location
      
      if (task.latitude || task.longitude) {
        // Parse coordinates (handle cases where one might be null or swapped)
        let lat = task.latitude ? parseFloat(task.latitude) : NaN
        let lng = task.longitude ? parseFloat(task.longitude) : NaN
        
        console.log('Parsed Latitude:', lat)
        console.log('Parsed Longitude:', lng)
        
        // Fix common data issues:
        // 1. If latitude field has longitude value (80-82) and longitude is null, it's in wrong field
        // 2. If both exist but are swapped (lat in 80-82 range, lng in 20-22 range)
        // 3. If only one coordinate exists, we need to geocode
        
        if (!isNaN(lat) && isNaN(lng)) {
          // Only latitude exists - check if it's actually a longitude value
          if (lat >= 80 && lat <= 82) {
            // Latitude field contains longitude value (database error - coordinates were swapped/misplaced)
            console.warn('⚠️ CRITICAL: Latitude field contains longitude value!')
            console.warn(`  Stored in latitude field (actually longitude): ${lat}`)
            console.warn(`  This means the longitude value was saved in the latitude field`)
            console.warn(`  Longitude field is: ${task.longitude} (null)`)
            
            // Use the stored value as longitude (it's actually a longitude value)
            lng = lat
            
            // Now we need to get the correct latitude
            // The stored longitude value (81.66898844297516) is very accurate (from GPS)
            // We need to get the matching latitude
            
            // Strategy: Use stored longitude (accurate GPS), get latitude from best available source
            // Priority: 1) Check if already geocoded (from initial load), 2) Get driver location if close, 3) Geocode address
            
            const geocoded = geocodedTasks.get(task.id)
            if (geocoded) {
              // We already have geocoded data - use its latitude but keep the stored longitude (more accurate)
              lat = geocoded.lat
              // Verify the geocoded longitude is close to stored (within 0.1 degrees = ~11km)
              if (Math.abs(geocoded.lng - lng) < 0.1) {
                console.log(`  ✓ Using geocoded latitude: ${lat}`)
                console.log(`  ✓ Using stored longitude (GPS, more accurate): ${lng}`)
                console.log(`  Note: Geocoded longitude was ${geocoded.lng}, but using stored ${lng} for accuracy`)
              } else {
                // Geocoded longitude is very different, might be wrong location
                console.warn(`  ⚠️ Geocoded longitude (${geocoded.lng}) differs significantly from stored (${lng})`)
                console.warn(`  Using stored longitude (GPS): ${lng}`)
                console.warn(`  Using geocoded latitude: ${lat}`)
              }
            } else {
              // Not yet geocoded, geocode now (but geocoding may be inaccurate for generic addresses)
              try {
                const geocodedResult = await geocodeAddress(task.location)
                lat = geocodedResult.lat
                // Use stored longitude (more accurate GPS) instead of geocoded
                console.log(`  ✓ Geocoded latitude: ${lat}`)
                console.log(`  ✓ Using stored longitude (GPS, more accurate): ${lng}`)
                console.log(`  ⚠️ WARNING: Geocoded latitude may be inaccurate for generic addresses like "${task.location}"`)
                console.log(`  Note: Geocoded longitude was ${geocodedResult.lng}, but using stored ${lng}`)
                
                // Check if driver is at the location (driver location will be checked later)
                // If driver location longitude matches stored longitude closely, we might use driver's latitude
              } catch (error) {
                console.error('Failed to geocode:', error)
                // Last resort: Try to use driver location if available and close
                // (This will be checked later when we get driver location)
                lat = 21.2514 // Default center as temporary fallback
                console.warn(`  Using temporary fallback latitude: ${lat}`)
                console.warn(`  Will try to use driver location if close to stored longitude: ${lng}`)
              }
            }
            
            // After getting initial latitude, check if driver location can help
            // (This will be done after we get driver location below)
          } else if (lat >= 20 && lat <= 22) {
            // Valid latitude but no longitude - geocode to get longitude
            console.warn('⚠️ Missing longitude, geocoding to get it...')
            const geocoded = geocodedTasks.get(task.id) || await geocodeAddress(task.location)
            lng = geocoded.lng
            console.log(`  Using stored latitude: ${lat}`)
            console.log(`  Geocoded longitude: ${lng}`)
          } else {
            // Invalid latitude - geocode both
            console.warn('⚠️ Invalid latitude value, geocoding both coordinates...')
            const geocoded = geocodedTasks.get(task.id) || await geocodeAddress(task.location)
            lat = geocoded.lat
            lng = geocoded.lng
            console.log(`  Using geocoded coordinates: ${lat}, ${lng}`)
          }
        } else if (isNaN(lat) && !isNaN(lng)) {
          // Only longitude exists - check if it's actually a latitude value
          if (lng >= 20 && lng <= 22) {
            // Longitude field contains latitude value (common database error)
            console.warn('⚠️ Longitude field contains latitude value! Fixing...')
            console.warn(`  Stored longitude (actually latitude): ${lng}`)
            lat = lng // Use longitude value as latitude
            // Geocode to get correct longitude
            try {
              const geocoded = geocodedTasks.get(task.id) || await geocodeAddress(task.location)
              lng = geocoded.lng
              console.log(`  Geocoded longitude: ${lng}`)
              console.log(`  Using latitude from stored value: ${lat}`)
            } catch (error) {
              console.error('Failed to geocode, using fallback')
              lng = 81.6296 // Default center longitude as fallback
            }
          } else {
            // Valid longitude but no latitude - geocode to get latitude
            console.warn('⚠️ Missing latitude, geocoding to get it...')
            const geocoded = geocodedTasks.get(task.id) || await geocodeAddress(task.location)
            lat = geocoded.lat
            console.log(`  Geocoded latitude: ${lat}`)
            console.log(`  Using stored longitude: ${lng}`)
          }
        } else if (!isNaN(lat) && !isNaN(lng)) {
          // Both exist - check if they're swapped
          if ((lat >= 80 && lat <= 82) && (lng >= 20 && lng <= 22)) {
            console.warn('⚠️ Coordinates appear to be swapped! Swapping them back...')
            console.warn(`  Before swap: lat=${lat}, lng=${lng}`)
            const temp = lat
            lat = lng
            lng = temp
            console.warn(`  After swap: lat=${lat}, lng=${lng}`)
          }
        }
        
        // Validate final coordinates and set destination
        if (!isNaN(lat) && !isNaN(lng)) {
          // Validate coordinates are reasonable (approximately: 20-22 N, 80-82 E)
          if (lat >= 20 && lat <= 22 && lng >= 80 && lng <= 82) {
            destination = { lat, lng, address: task.location }
            console.log('✓ Using corrected GPS coordinates:', destination)
          } else {
            console.error('❌ Invalid coordinates - out of range!', { lat, lng })
            console.warn('Coordinates are outside expected range, using geocoding instead')
            const geocoded = geocodedTasks.get(task.id) || await geocodeAddress(task.location)
            destination = { lat: geocoded.lat, lng: geocoded.lng, address: task.location }
            console.log('✓ Using geocoded coordinates instead:', destination)
          }
        } else {
          // Both coordinates are invalid/missing - use geocoding
          console.warn('Invalid or missing coordinates, falling back to geocoding')
          const geocoded = geocodedTasks.get(task.id) || await geocodeAddress(task.location)
          destination = { lat: geocoded.lat, lng: geocoded.lng, address: task.location }
          console.log('✓ Geocoded address to coordinates:', destination)
        }
      } else {
        // No coordinates stored at all - fall back to geocoding
        console.warn('No GPS coordinates stored for this task, using geocoding')
        const geocoded = geocodedTasks.get(task.id) || await geocodeAddress(task.location)
        destination = { lat: geocoded.lat, lng: geocoded.lng, address: task.location }
        console.log('✓ Geocoded address to coordinates:', destination)
      }
      
      // Get driver's current location for navigation
      let origin: Location | undefined = driverLocation
      
      // Special handling for corrupted coordinates: If we only have longitude (stored in latitude field)
      // Check if latitude field contains a longitude value (80-82 range) and longitude field is null
      const storedLatValue = task.latitude ? parseFloat(task.latitude) : NaN
      const hasCorruptedCoords = task.latitude && !task.longitude && 
                                  !isNaN(storedLatValue) && storedLatValue >= 80 && storedLatValue <= 82
      
      if (!origin) {
        try {
          origin = await getDriverLocation()
          setDriverLocation(origin)
          console.log('✓ Driver location obtained:', origin)
          
          // If we have corrupted coordinates (longitude in latitude field), check if driver is at location
          if (hasCorruptedCoords && origin) {
            const storedLng = parseFloat(task.latitude) // This is actually the longitude value
            const lngDiff = Math.abs(storedLng - origin.lng)
            
            // If driver's longitude matches stored longitude very closely (within 0.001 degrees = ~100m)
            if (lngDiff < 0.001) {
              console.log('✓ Driver is at waste location! Using driver coordinates (accurate GPS) for destination.')
              console.log(`  Stored longitude (from latitude field): ${storedLng}`)
              console.log(`  Driver longitude: ${origin.lng}`)
              console.log(`  Difference: ${lngDiff} (very close, using driver location)`)
              destination = { lat: origin.lat, lng: origin.lng, address: task.location }
              console.log(`  Updated destination: ${destination.lat}, ${destination.lng}`)
            } else {
              console.log(`  Driver longitude (${origin.lng}) doesn't match stored (${storedLng}), difference: ${lngDiff}`)
              console.log(`  Using geocoded coordinates instead (may be less accurate)`)
            }
          }
        } catch (error) {
          console.log('Could not get driver location, Google Maps will use current device location')
        }
      } else {
        // Driver location already available - check if we should use it for destination
        // This handles the case where latitude field had longitude value
        if (hasCorruptedCoords && origin) {
          const storedLng = parseFloat(task.latitude) // This is actually the longitude value
          const lngDiff = Math.abs(storedLng - origin.lng)
          
          // If driver's longitude matches stored longitude very closely (within 0.001 degrees = ~100m)
          if (lngDiff < 0.001) {
            console.log('✓ Driver is at waste location! Using driver coordinates (accurate GPS) for destination.')
            console.log(`  Stored longitude (from latitude field): ${storedLng}`)
            console.log(`  Driver longitude: ${origin.lng}`)
            console.log(`  Difference: ${lngDiff} (very close, using driver location)`)
            destination = { lat: origin.lat, lng: origin.lng, address: task.location }
            console.log(`  Updated destination: ${destination.lat}, ${destination.lng}`)
          } else {
            console.log(`  Driver longitude (${origin.lng}) doesn't match stored (${storedLng}), difference: ${lngDiff}`)
            console.log(`  Will use previously determined coordinates`)
          }
        }
      }
      
      // Additional check: If destination was set using fallback coordinates, try to improve it
      if (destination && destination.lat === 21.2514 && origin) {
        const storedLng = task.latitude && parseFloat(task.latitude) >= 80 && parseFloat(task.latitude) <= 82 
          ? parseFloat(task.latitude) 
          : destination.lng
        const lngDiff = Math.abs(storedLng - origin.lng)
        
        if (lngDiff < 0.001) {
          console.log('✓ Driver is at waste location! Using driver coordinates for destination.')
          destination = { lat: origin.lat, lng: origin.lng, address: task.location }
          console.log(`  Updated destination: ${destination.lat}, ${destination.lng}`)
        }
      }
      
      console.log('Final Navigation Details:')
      console.log('  Origin (driver):', origin)
      console.log('  Destination (waste location):', destination)
      console.log('  Task Location String:', task.location)
      console.log('========================')
      
      // Additional validation: Check if coordinates seem reasonable for the area
      // Default area is approximately: 20-22°N, 80-82°E
      if (destination.lat < 19 || destination.lat > 23 || destination.lng < 79 || destination.lng > 83) {
        console.warn('⚠️ WARNING: Coordinates seem outside expected range!')
        console.warn(`  Got: ${destination.lat}, ${destination.lng}`)
        console.warn('  This might indicate wrong coordinates in database or wrong task selected')
      }
      
      // Google Maps/Waze will automatically use coordinates for navigation
      // We just pass the location string as a label for display
      const googleUrl = getGoogleMapsNavigationUrl(destination, task.location, origin)
      console.log('Google Maps URL:', googleUrl)
      window.open(googleUrl, '_blank')
      toast.success(`Navigating to: ${task.location}`)
    } catch (error) {
      console.error('Navigation error:', error)
      toast.error('Failed to open navigation. Please try again.')
    }
  }

  // Handle Waze navigation
  const handleWazeNavigate = async (task: CollectionTask) => {
    try {
      // Get destination coordinates - prioritize stored GPS coordinates
      let destination: Location
      
      if (task.latitude && task.longitude) {
        // Use stored GPS coordinates from the report (most accurate)
        const lat = parseFloat(task.latitude)
        const lng = parseFloat(task.longitude)
        
        if (!isNaN(lat) && !isNaN(lng)) {
          destination = { lat, lng, address: task.location }
          console.log('✓ Using stored GPS coordinates for Waze:', destination)
        } else {
          const geocoded = geocodedTasks.get(task.id) || await geocodeAddress(task.location)
          destination = { lat: geocoded.lat, lng: geocoded.lng, address: task.location }
        }
      } else {
        console.warn('No GPS coordinates stored for this task, using geocoding')
        const geocoded = geocodedTasks.get(task.id) || await geocodeAddress(task.location)
        destination = { lat: geocoded.lat, lng: geocoded.lng, address: task.location }
      }
      
      // Waze will automatically use coordinates for navigation
      const wazeUrl = getWazeNavigationUrl(destination)
      window.open(wazeUrl, '_blank')
      toast.success(`Opening Waze navigation to: ${task.location}`)
    } catch (error) {
      console.error('Waze navigation error:', error)
      toast.error('Failed to open Waze navigation.')
    }
  }

  // Handle route navigation
  const handleRouteNavigation = async () => {
    if (!selectedRoute || !driverLocation) {
      toast.error('Please optimize route first to get your current location.')
      return
    }
    
    try {
      const waypoints = selectedRoute.waypoints.map(wp => wp.location)
      const routeUrl = getGoogleMapsRouteUrl(waypoints, driverLocation)
      window.open(routeUrl, '_blank')
      toast.success(`Opening optimized route from your location through ${waypoints.length} stops...`)
    } catch (error) {
      console.error('Route navigation error:', error)
      toast.error('Failed to open route navigation.')
    }
  }

  const pageCount = Math.ceil(filteredTasks.length / ITEMS_PER_PAGE)
  const paginatedTasks = filteredTasks.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  )

  return (
    <div className="max-w-5xl mx-auto">
      {/* Responsive Header: Stack title and search on mobile */}
      <div className="mb-10">
        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4 mb-4">
          <h1 className="text-3xl md:text-4xl font-bold text-gray-900">
            <span className="text-gov-primary">Waste</span> Collection Tasks
          </h1>
          
          <div className="flex gap-2">
            {/* View Mode Toggle */}
            <div className="flex items-center gap-1 bg-gray-100 rounded-lg p-1">
              <Button
                onClick={() => setViewMode('list')}
                variant={viewMode === 'list' ? 'default' : 'ghost'}
                size="sm"
                className={`rounded-md ${viewMode === 'list' ? 'bg-white shadow-sm' : ''}`}
              >
                <List className="h-4 w-4 mr-1" />
                List
              </Button>
              <Button
                onClick={() => setViewMode('map')}
                variant={viewMode === 'map' ? 'default' : 'ghost'}
                size="sm"
                className={`rounded-md ${viewMode === 'map' ? 'bg-white shadow-sm' : ''}`}
              >
                <MapIcon className="h-4 w-4 mr-1" />
                Map
              </Button>
            </div>
            
            <Button
              onClick={handleOptimizeRoute}
              disabled={optimizingRoute || tasks.filter(t => t.status === 'pending').length === 0}
              className="bg-gov-gradient hover:opacity-90 text-white rounded-full font-medium"
            >
              {optimizingRoute ? (
                <>
                  <Loader className="animate-spin h-4 w-4 mr-2" />
                  Optimizing...
                </>
              ) : (
                <>
                  <Route className="h-4 w-4 mr-2" />
                  Optimize Route
                </>
              )}
            </Button>
          </div>
        </div>
        
        <div className="relative w-full sm:max-w-md">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <Search className="h-5 w-5 text-primary/60" />
          </div>
          <Input
            type="text"
            placeholder="Search by area..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10 bg-gray-50 border-gray-300 rounded-xl text-gray-900 placeholder-gray-500 focus:border-gov-primary focus:ring-gov-primary"
          />
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center items-center h-64">
          <div className="flex flex-col items-center">
            <Loader className="animate-spin h-10 w-10 text-gov-primary mb-3" />
            <p className="text-gray-600">Loading collection tasks...</p>
          </div>
        </div>
      ) : (
        <>
          {/* Map View */}
          {viewMode === 'map' && (
            <div className="mb-6">
              <RouteMap
                driverLocation={driverLocation}
                wastePoints={getWastePointsForMap()}
                selectedRoute={selectedRoute}
                currentTaskId={currentTaskId}
                height="600px"
              />
            </div>
          )}
          
          {/* List View */}
          {viewMode === 'list' && (
            <>
              <div className="space-y-6">
                {paginatedTasks.length > 0 ? (
                  paginatedTasks.map(task => (
                    <div 
                      key={task.id} 
                      className="gov-card rounded-xl overflow-hidden transition-all duration-300 hover:shadow-xl"
                    >
                      <div className="flex flex-col md:flex-row">
                        {/* Left side with location and badge */}
                        <div className="p-6 md:w-1/3 md:border-r border-gray-200 flex flex-col">
                          <div className="flex items-start justify-between md:flex-col md:items-start mb-3">
                            <div className="flex items-center">
                              <div className="h-8 w-8 rounded-full bg-gov-primary/20 flex items-center justify-center mr-3">
                                <MapPin className="h-4 w-4 text-gov-primary" />
                              </div>
                              <h2 className="text-xl font-semibold text-gray-900">{task.location}</h2>
                            </div>
                            {/* Add margin-top on mobile when status is below location */}
                            <StatusBadge status={task.status} className="mt-3 md:mt-4 shrink-0" /> 
                          </div>
                          <div className="mt-auto pt-4">
                            <div className="flex items-center text-gray-600 text-sm">
                              <Calendar className="h-4 w-4 mr-2 text-gov-primary/70" />
                              <span>Reported: {task.date}</span>
                            </div>
                          </div>
                        </div>
                        
                        {/* Right side with details */}
                        <div className="p-6 md:w-2/3">
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                            <div className="p-3 rounded-lg bg-blue-50 border border-blue-200">
                              <p className="text-xs uppercase tracking-wider text-gray-600 mb-1">Waste Type</p>
                              <div className="flex items-center">
                                <Trash2 className="h-4 w-4 mr-2 text-gov-primary" />
                                <p className="text-gray-900 font-medium">{task.wasteType}</p>
                              </div>
                            </div>
                            
                            <div className="p-3 rounded-lg bg-blue-50 border border-blue-200">
                              <p className="text-xs uppercase tracking-wider text-gray-600 mb-1">Estimated Amount</p>
                              <div className="flex items-center">
                                <Weight className="h-4 w-4 mr-2 text-gov-primary" />
                                <p className="text-gray-900 font-medium">{task.amount}</p>
                              </div>
                            </div>
                          </div>
                          
                          {/* Responsive Button Alignment */}
                          <div className="flex flex-col gap-2 mt-4">
                            <div className="flex flex-col sm:flex-row gap-2">
                              {/* Navigation Buttons */}
                              {(task.status === 'pending' || task.status === 'in_progress') && (
                                <>
                                  <Button 
                                    onClick={() => handleNavigateToTask(task)}
                                    variant="outline"
                                    size="sm"
                                    className="flex-1 sm:flex-initial border-blue-300 text-blue-700 hover:bg-blue-50"
                                  >
                                    <Navigation className="h-4 w-4 mr-2" />
                                    Navigate
                                    <ExternalLink className="h-3 w-3 ml-1" />
                                  </Button>
                                  <Button 
                                    onClick={() => handleWazeNavigate(task)}
                                    variant="outline"
                                    size="sm"
                                    className="flex-1 sm:flex-initial border-purple-300 text-purple-700 hover:bg-purple-50"
                                  >
                                    <MapPin className="h-4 w-4 mr-2" />
                                    Waze
                                    <ExternalLink className="h-3 w-3 ml-1" />
                                  </Button>
                                </>
                              )}
                            </div>
                            
                            <div className="flex flex-col sm:flex-row sm:justify-end gap-2">
                              {task.status === 'pending' && (
                                <Button 
                                  onClick={() => {
                                    setCurrentTaskId(task.id)
                                    handleStatusChange(task.id, 'in_progress')
                                  }}
                                  className="w-full sm:w-auto rounded-full bg-gov-primary hover:bg-gov-primary/90 text-white"
                                >
                                  Start Collection
                                  <ArrowRight className="ml-2 h-4 w-4" />
                                </Button>
                              )}
                              
                              {task.status === 'in_progress' && task.collectorId === user?.id && (
                                <Button 
                                  onClick={() => {
                                    setSelectedTask(task)
                                    setVerificationImage(null)
                                    setVerificationStatus('idle')
                                    setVerificationResult(null)
                                    setReward(null)
                                    setCurrentTaskId(null)
                                  }}
                                  className="w-full sm:w-auto rounded-full bg-gov-primary hover:bg-gov-primary/90 text-white"
                                >
                                  Complete Collection
                                  <CheckCircle className="ml-2 h-4 w-4" />
                                </Button>
                              )}
                              
                              {task.status === 'completed' && (
                                <div className="flex items-center gap-2 text-gray-700">
                                  <Clock className="h-5 w-5 text-amber-500" />
                                  <span className="text-amber-600 font-medium">Awaiting verification</span>
                                </div>
                              )}
                              
                              {task.status === 'verified' && (
                                <div className="flex items-center gap-2 text-gray-700">
                                  <CheckCircle className="h-5 w-5 text-green-500" />
                                  <span className="text-green-600 font-medium">Verified & Collected</span>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="p-10 text-center rounded-2xl gov-card">
                    <Trash2 className="h-12 w-12 mx-auto mb-4 text-gray-300" />
                    <h3 className="text-xl font-medium text-gray-900 mb-2">No collection tasks found</h3>
                    <p className="text-gray-600">Try adjusting your search or check back later for new tasks.</p>
                  </div>
                )}
              </div>
            
              {/* Pagination controls */}
              {pageCount > 1 && (
                <div className="flex justify-center mt-8">
                  <nav className="flex flex-wrap justify-center gap-2" aria-label="Pagination">
                    <Button
                      onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                      disabled={currentPage === 1}
                      variant="outline"
                      size="sm"
                      className="px-2 py-1 disabled:opacity-50"
                    >
                      Previous
                    </Button>
                    {Array.from({ length: pageCount }).map((_, i) => (
                      <Button
                        key={i}
                        onClick={() => setCurrentPage(i + 1)}
                        variant={currentPage === i + 1 ? "default" : "outline"}
                        size="sm"
                        className={`w-8 h-8 ${currentPage === i + 1 ? 'bg-primary text-white' : 'bg-white border-gray-300 hover:bg-gray-50 text-gray-700'}`}
                      >
                        {i + 1}
                      </Button>
                    ))}
                    <Button
                      onClick={() => setCurrentPage(prev => Math.min(prev + 1, pageCount))}
                      disabled={currentPage === pageCount}
                      variant="outline"
                      size="sm"
                      className="px-2 py-1 disabled:opacity-50"
                    >
                      Next
                    </Button>
                  </nav>
                </div>
              )}
            </>
          )}
        </>
      )}

      {selectedTask && (
        // Themed Modal
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="glass-effect rounded-2xl p-6 sm:p-8 max-w-2xl w-full max-h-[90vh] overflow-y-auto border border-gray-200">
            <h3 className="text-xl font-semibold mb-4 text-gray-900">Verify Collection</h3>
            <p className="mb-4 text-sm text-gray-600">Upload a photo of the collected waste to verify and earn your reward.</p>
            <div className="mb-4">
              <label htmlFor="verification-image" className="block text-sm font-medium text-gray-700 mb-2">
                Upload Image
              </label>
              {/* Themed Upload Area */}
              <div className="mt-1 flex justify-center px-6 pt-5 pb-6 border-2 border-gray-300 border-dashed rounded-xl bg-gray-50 hover:border-primary/50 transition-colors duration-300">
                <div className="space-y-1 text-center">
                  <Upload className="mx-auto h-12 w-12 text-gray-400" />
                  <div className="flex text-sm text-gray-600 justify-center">
                    <label
                      htmlFor="verification-image"
                      className="relative cursor-pointer rounded-md font-medium text-primary hover:text-primary/80 focus-within:outline-none focus-within:ring-2 focus-within:ring-primary/50 focus-within:ring-offset-2"
                    >
                      <span>Upload a file</span>
                      <input id="verification-image" name="verification-image" type="file" className="sr-only" onChange={handleImageUpload} accept="image/*" />
                    </label>
                    <p className="pl-1">or drag and drop</p>
                  </div>
                  <p className="text-xs text-gray-500">PNG, JPG, GIF up to 10MB</p>
                </div>
              </div>
            </div>
            {verificationImage && (
              <img src={verificationImage} alt="Verification" className="mb-4 rounded-lg w-full object-contain max-h-60" />
            )}
            <Button
              onClick={handleVerify}
              className="w-full bg-primary hover:bg-primary/90 text-white rounded-full font-medium shadow-md"
              disabled={!verificationImage || verificationStatus === 'verifying'}
            >
              {verificationStatus === 'verifying' ? (
                <>
                  <Loader className="animate-spin mr-2 h-5 w-5" />
                  Verifying...
                </>
              ) : 'Verify Collection'}
            </Button>
            {verificationStatus === 'success' && verificationResult && (
              <div className="mt-4 p-3 bg-primary/10 border border-primary/30 rounded-lg text-sm">
                <p className="text-primary">Waste Type Match: {verificationResult.wasteTypeMatch ? 'Yes' : 'No'}</p>
                <p className="text-primary">Quantity Match: {verificationResult.quantityMatch ? 'Yes' : 'No'}</p>
                {verificationResult.fillLevel !== undefined && (
                  <div className="mt-2">
                    <p className="text-primary mb-1">Remaining Fill Level: {Math.round(verificationResult.fillLevel)}%</p>
                    <div className="w-full bg-gray-200 rounded-full h-2 overflow-hidden">
                      <div 
                        className={`h-full transition-all ${
                          verificationResult.fillLevel >= 75 ? 'bg-red-500' :
                          verificationResult.fillLevel >= 50 ? 'bg-orange-500' :
                          verificationResult.fillLevel >= 25 ? 'bg-yellow-500' : 'bg-green-500'
                        }`}
                        style={{ width: `${verificationResult.fillLevel}%` }}
                      ></div>
                    </div>
                  </div>
                )}
                <p className="text-primary">Confidence: {(verificationResult.confidence * 100).toFixed(2)}%</p>
              </div>
            )}
            {verificationStatus === 'failure' && (
              <p className="mt-2 text-destructive text-center text-sm">Verification failed. Please try again.</p>
            )}
            <Button onClick={() => setSelectedTask(null)} variant="outline" className="w-full mt-3 border-gray-300 text-gray-700 hover:bg-gray-50 rounded-full">
              Close
            </Button>
          </div>
        </div>
      )}

      {/* Route Optimization Modal */}
      {showRouteOptimization && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="glass-effect rounded-2xl p-6 sm:p-8 max-w-4xl w-full max-h-[90vh] overflow-y-auto border border-gray-200">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-2xl font-semibold text-gray-900 flex items-center">
                <Route className="h-6 w-6 mr-2 text-primary" />
                Route Optimization
              </h3>
              <Button
                onClick={() => setShowRouteOptimization(false)}
                variant="outline"
                size="sm"
                className="border-gray-300 text-gray-700 hover:bg-gray-50"
              >
                Close
              </Button>
            </div>

            {driverLocation && (
              <div className="mb-6 p-4 bg-gray-50 border border-gray-200 rounded-lg">
                <div className="flex items-center text-gray-700">
                  <Navigation className="h-5 w-5 mr-2 text-primary" />
                  <div>
                    <p className="font-medium">Your Location:</p>
                    <p className="text-sm text-gray-600">
                      {driverLocation.lat.toFixed(6)}, {driverLocation.lng.toFixed(6)}
                    </p>
                  </div>
                </div>
              </div>
            )}

            <p className="text-gray-600 mb-6">
              We've generated {routeOptions.length} optimized routes for you. Select the best one for your collection run.
            </p>

            {/* Route Map Preview */}
            {driverLocation && selectedRoute && (
              <div className="mb-6">
                <RouteMap
                  driverLocation={driverLocation}
                  wastePoints={selectedRoute.waypoints}
                  selectedRoute={selectedRoute}
                  height="400px"
                />
              </div>
            )}

            <div className="space-y-4">
              {routeOptions.map((option) => (
                <div
                  key={option.id}
                  onClick={() => setSelectedRoute(option)}
                  className={`p-6 rounded-xl cursor-pointer transition-all duration-300 border-2 ${
                    selectedRoute?.id === option.id
                      ? 'border-primary bg-primary/10'
                      : 'border-gray-200 bg-gray-50 hover:border-gray-300'
                  }`}
                >
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <h4 className="text-lg font-semibold text-gray-900">{option.name}</h4>
                        {option.recommended && (
                          <span className="px-2 py-1 bg-eco-gradient text-white text-xs font-medium rounded-full flex items-center">
                            <Star className="h-3 w-3 mr-1" />
                            Recommended
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-gray-600">
                        {option.id === 'nearest' && 'Shortest total distance - minimizes fuel consumption'}
                        {option.id === 'priority' && 'Collects urgent/hazardous waste first - better for safety'}
                        {option.id === 'cluster' && 'Groups nearby locations - most efficient overall'}
                      </p>
                    </div>
                    {selectedRoute?.id === option.id && (
                      <CheckCircle className="h-6 w-6 text-primary flex-shrink-0" />
                    )}
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="flex items-center">
                      <Navigation className="h-4 w-4 mr-2 text-primary/70" />
                      <div>
                        <p className="text-xs text-gray-500">Distance</p>
                        <p className="font-medium text-gray-900">{formatDistance(option.distance)}</p>
                      </div>
                    </div>
                    <div className="flex items-center">
                      <Clock className="h-4 w-4 mr-2 text-primary/70" />
                      <div>
                        <p className="text-xs text-gray-500">Duration</p>
                        <p className="font-medium text-gray-900">{formatDuration(option.duration)}</p>
                      </div>
                    </div>
                    <div className="flex items-center">
                      <Trash2 className="h-4 w-4 mr-2 text-primary/70" />
                      <div>
                        <p className="text-xs text-gray-500">Stops</p>
                        <p className="font-medium text-gray-900">{option.waypoints.length}</p>
                      </div>
                    </div>
                    {option.savings !== undefined && option.savings > 0 && (
                      <div className="flex items-center">
                        <TrendingUp className="h-4 w-4 mr-2 text-green-600" />
                        <div>
                          <p className="text-xs text-gray-500">Savings</p>
                          <p className="font-medium text-green-600">{option.savings.toFixed(0)}%</p>
                        </div>
                      </div>
                    )}
                  </div>

                  {selectedRoute?.id === option.id && option.waypoints.length > 0 && (
                    <div className="mt-4 pt-4 border-t border-gray-200">
                      <p className="text-sm font-medium text-gray-700 mb-2">Collection Order:</p>
                      <div className="space-y-2 max-h-40 overflow-y-auto">
                        {option.waypoints.map((waypoint, index) => (
                          <div key={waypoint.id} className="flex items-center text-sm">
                            <span className="w-6 h-6 rounded-full bg-primary/20 text-primary flex items-center justify-center text-xs font-bold mr-3">
                              {index + 1}
                            </span>
                            <div className="flex-1">
                              <p className="text-gray-700">{waypoint.wasteType}</p>
                              <p className="text-xs text-gray-500">{waypoint.amount}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="mt-6 flex gap-3">
              {selectedRoute && (
                <Button
                  onClick={handleRouteNavigation}
                  variant="outline"
                  className="border-blue-300 text-blue-700 hover:bg-blue-50 rounded-full"
                >
                  <Navigation className="h-4 w-4 mr-2" />
                  Open in Maps
                  <ExternalLink className="h-3 w-3 ml-1" />
                </Button>
              )}
              <Button
                onClick={() => {
                  if (selectedRoute) {
                    toast.success(`Route "${selectedRoute.name}" selected! Start collecting in order.`)
                    setShowRouteOptimization(false)
                  }
                }}
                disabled={!selectedRoute}
                className="flex-1 bg-primary hover:bg-primary/90 text-white rounded-full font-medium"
              >
                <Zap className="h-4 w-4 mr-2" />
                Start This Route
              </Button>
              <Button
                onClick={() => setShowRouteOptimization(false)}
                variant="outline"
                className="border-gray-300 text-gray-700 hover:bg-gray-50 rounded-full"
              >
                Cancel
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Add a conditional render to show user info or login prompt */}
      {/* {user ? (
        <p className="text-sm text-gray-600 mb-4">Logged in as: {user.name}</p>
      ) : (
        <p className="text-sm text-red-600 mb-4">Please log in to collect waste and earn rewards.</p>
      )} */}
    </div>
  )
}

function StatusBadge({ status, className = "" }: { status: CollectionTask['status'], className?: string }) {
  let bgColor = "bg-gray-500 text-white"
  let icon = null
  
  switch (status) {
    case 'pending':
      bgColor = "bg-amber-500/20 text-amber-500"
      icon = <Clock className="h-3 w-3 mr-1" />
      break
    case 'in_progress':
      bgColor = "bg-blue-500/20 text-blue-500"
      icon = <ArrowRight className="h-3 w-3 mr-1" />
      break
    case 'completed':
      bgColor = "bg-orange-500/20 text-orange-500"
      icon = <CheckCircle className="h-3 w-3 mr-1" />
      break
    case 'verified':
      bgColor = "bg-green-500/20 text-green-500"
      icon = <CheckCircle className="h-3 w-3 mr-1" />
      break
  }
  
  return (
    <div className={`flex items-center px-2 py-1 rounded-full text-xs font-medium ${bgColor} ${className}`}>
      {icon}
      <span>{status === 'in_progress' ? 'In Progress' : status.charAt(0).toUpperCase() + status.slice(1)}</span>
    </div>
  )
}