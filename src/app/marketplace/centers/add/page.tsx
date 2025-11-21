"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { ArrowLeft, MapPin } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card } from "@/components/ui/card"
import { 
  createRecyclingCenter,
  getUserByEmail 
} from "@/utils/db/actions"
import toast from "react-hot-toast"

const WASTE_TYPES = [
  "Plastic",
  "Paper",
  "Metal",
  "Glass",
  "Electronics",
  "Organic",
  "Textiles",
  "Battery",
  "Other"
]

export default function AddRecyclingCenterPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [currentUser, setCurrentUser] = useState<any>(null)
  const [formData, setFormData] = useState({
    name: "",
    address: "",
    description: "",
    phone: "",
    email: "",
    website: "",
    latitude: "",
    longitude: "",
    imageUrl: "",
    acceptedMaterials: [] as string[],
    operatingHours: {
      monday: "9:00 AM - 6:00 PM",
      tuesday: "9:00 AM - 6:00 PM",
      wednesday: "9:00 AM - 6:00 PM",
      thursday: "9:00 AM - 6:00 PM",
      friday: "9:00 AM - 6:00 PM",
      saturday: "9:00 AM - 4:00 PM",
      sunday: "Closed"
    }
  })

  useEffect(() => {
    fetchUser()
  }, [])

  const fetchUser = async () => {
    try {
      const userEmail = localStorage.getItem('userEmail')
      if (userEmail) {
        const user = await getUserByEmail(userEmail)
        setCurrentUser(user)
        if (!user) {
          toast.error('Please login to add a recycling center')
          router.push('/')
        }
      } else {
        toast.error('Please login to add a recycling center')
        router.push('/')
      }
    } catch (error) {
      console.error('Error fetching user:', error)
    }
  }

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target
    setFormData(prev => ({ ...prev, [name]: value }))
  }

  const handleMaterialToggle = (material: string) => {
    setFormData(prev => ({
      ...prev,
      acceptedMaterials: prev.acceptedMaterials.includes(material)
        ? prev.acceptedMaterials.filter(m => m !== material)
        : [...prev.acceptedMaterials, material]
    }))
  }

  const handleGeocodeLocation = async () => {
    if (!formData.address) {
      toast.error('Please enter an address first')
      return
    }

    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(formData.address)}&limit=1`
      )
      const data = await response.json()
      if (data && data.length > 0) {
        setFormData(prev => ({
          ...prev,
          latitude: data[0].lat,
          longitude: data[0].lon
        }))
        toast.success('Location geocoded successfully')
      } else {
        toast.error('Could not geocode location')
      }
    } catch (error) {
      console.error('Error geocoding:', error)
      toast.error('Failed to geocode location')
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!currentUser) {
      toast.error('Please login to add a recycling center')
      return
    }

    // Validation
    if (!formData.name || !formData.address) {
      toast.error('Please fill in all required fields')
      return
    }

    try {
      setLoading(true)
      const center = await createRecyclingCenter(
        formData.name,
        formData.address,
        formData.description || undefined,
        formData.phone || undefined,
        formData.email || undefined,
        formData.website || undefined,
        formData.acceptedMaterials.length > 0 ? formData.acceptedMaterials : undefined,
        formData.operatingHours,
        currentUser.id,
        formData.latitude || undefined,
        formData.longitude || undefined,
        formData.imageUrl || undefined
      )

      if (center) {
        toast.success('Recycling center added successfully! It will be reviewed before being published.')
        router.push('/marketplace/centers')
      } else {
        toast.error('Failed to add recycling center')
      }
    } catch (error) {
      console.error('Error creating recycling center:', error)
      toast.error('Failed to add recycling center')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-3xl">
      <Button
        variant="ghost"
        onClick={() => router.back()}
        className="mb-6"
      >
        <ArrowLeft className="h-4 w-4 mr-2" />
        Back
      </Button>

      <Card className="p-6">
        <h1 className="text-3xl font-bold text-gray-900 mb-6">Add Recycling Center</h1>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Name */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Center Name *
            </label>
            <Input
              name="name"
              value={formData.name}
              onChange={handleInputChange}
              placeholder="e.g., Green Recycling Center"
              required
            />
          </div>

          {/* Address */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Address *
            </label>
            <div className="flex gap-2">
              <Input
                name="address"
                value={formData.address}
                onChange={handleInputChange}
                placeholder="Enter full address"
                required
              />
              <Button
                type="button"
                variant="outline"
                onClick={handleGeocodeLocation}
              >
                <MapPin className="h-4 w-4" />
              </Button>
            </div>
            {(formData.latitude && formData.longitude) && (
              <p className="text-xs text-gray-500 mt-1">
                Coordinates: {formData.latitude}, {formData.longitude}
              </p>
            )}
          </div>

          {/* Description */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Description
            </label>
            <textarea
              name="description"
              value={formData.description}
              onChange={handleInputChange}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-gov-primary"
              rows={4}
              placeholder="Describe the recycling center..."
            />
          </div>

          {/* Contact Info */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Phone
              </label>
              <Input
                name="phone"
                type="tel"
                value={formData.phone}
                onChange={handleInputChange}
                placeholder="Phone number"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Email
              </label>
              <Input
                name="email"
                type="email"
                value={formData.email}
                onChange={handleInputChange}
                placeholder="Email address"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Website
            </label>
            <Input
              name="website"
              type="url"
              value={formData.website}
              onChange={handleInputChange}
              placeholder="https://example.com"
            />
          </div>

          {/* Accepted Materials */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Accepted Materials
            </label>
            <div className="flex flex-wrap gap-2">
              {WASTE_TYPES.map((material) => (
                <button
                  key={material}
                  type="button"
                  onClick={() => handleMaterialToggle(material)}
                  className={`px-3 py-1 rounded-full border ${
                    formData.acceptedMaterials.includes(material)
                      ? 'bg-gov-primary text-white border-gov-primary'
                      : 'bg-white text-gray-700 border-gray-300 hover:border-gov-primary'
                  }`}
                >
                  {material}
                </button>
              ))}
            </div>
          </div>

          {/* Image URL */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Image URL (Optional)
            </label>
            <Input
              name="imageUrl"
              type="url"
              value={formData.imageUrl}
              onChange={handleInputChange}
              placeholder="https://example.com/image.jpg"
            />
          </div>

          {/* Submit Button */}
          <div className="flex gap-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => router.back()}
              className="flex-1"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="flex-1 bg-gov-gradient hover:opacity-90 text-white"
              disabled={loading}
            >
              {loading ? 'Adding...' : 'Add Center'}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  )
}

