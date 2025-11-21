"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { ArrowLeft, Upload, MapPin } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card } from "@/components/ui/card"
import { Select } from "@/components/ui/select"
import { 
  createMarketplaceListing,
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

const QUALITY_GRADES = ["A", "B", "C", "Not Specified"]

const DELIVERY_OPTIONS = ["pickup", "delivery", "both"]

export default function CreateListingPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [currentUser, setCurrentUser] = useState<any>(null)
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    wasteType: "Plastic",
    quantity: "",
    price: "",
    unit: "points",
    location: "",
    latitude: "",
    longitude: "",
    listingType: "sell",
    deliveryOption: "pickup",
    qualityGrade: "Not Specified",
    imageUrl: ""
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
          toast.error('Please login to create a listing')
          router.push('/')
        }
      } else {
        toast.error('Please login to create a listing')
        router.push('/')
      }
    } catch (error) {
      console.error('Error fetching user:', error)
    }
  }

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target
    setFormData(prev => ({ ...prev, [name]: value }))
  }

  const handleGeocodeLocation = async () => {
    if (!formData.location) {
      toast.error('Please enter a location first')
      return
    }

    try {
      // Simple geocoding - in production, use a proper geocoding service
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(formData.location)}&limit=1`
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

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    // In production, upload to cloud storage (S3, Cloudinary, etc.)
    // For now, we'll use a base64 data URL
    const reader = new FileReader()
    reader.onloadend = () => {
      setFormData(prev => ({ ...prev, imageUrl: reader.result as string }))
    }
    reader.readAsDataURL(file)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!currentUser) {
      toast.error('Please login to create a listing')
      return
    }

    // Validation
    if (!formData.title || !formData.description || !formData.quantity || !formData.price || !formData.location) {
      toast.error('Please fill in all required fields')
      return
    }

    if (parseFloat(formData.price) <= 0) {
      toast.error('Price must be greater than 0')
      return
    }

    try {
      setLoading(true)
      const listing = await createMarketplaceListing(
        currentUser.id,
        formData.title,
        formData.description,
        formData.wasteType,
        formData.quantity,
        parseFloat(formData.price),
        formData.location,
        formData.listingType as 'buy' | 'sell',
        formData.deliveryOption,
        formData.qualityGrade === 'Not Specified' ? undefined : formData.qualityGrade,
        formData.imageUrl || undefined,
        formData.latitude || undefined,
        formData.longitude || undefined,
        formData.unit
      )

      if (listing) {
        toast.success('Listing created successfully!')
        router.push(`/marketplace/${listing.id}`)
      } else {
        toast.error('Failed to create listing')
      }
    } catch (error) {
      console.error('Error creating listing:', error)
      toast.error('Failed to create listing')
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
        <h1 className="text-3xl font-bold text-gray-900 mb-6">Create New Listing</h1>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Listing Type */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Listing Type *
            </label>
            <select
              name="listingType"
              value={formData.listingType}
              onChange={handleInputChange}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-gov-primary"
              required
            >
              <option value="sell">Selling</option>
              <option value="buy">Looking to Buy</option>
            </select>
          </div>

          {/* Title */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Title *
            </label>
            <Input
              name="title"
              value={formData.title}
              onChange={handleInputChange}
              placeholder="e.g., Clean Plastic Bottles - 100 KG"
              required
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Description *
            </label>
            <textarea
              name="description"
              value={formData.description}
              onChange={handleInputChange}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-gov-primary"
              rows={4}
              placeholder="Describe your waste item in detail..."
              required
            />
          </div>

          {/* Waste Type and Quantity */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Waste Type *
              </label>
              <select
                name="wasteType"
                value={formData.wasteType}
                onChange={handleInputChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-gov-primary"
                required
              >
                {WASTE_TYPES.map(type => (
                  <option key={type} value={type}>{type}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Quantity *
              </label>
              <Input
                name="quantity"
                value={formData.quantity}
                onChange={handleInputChange}
                placeholder="e.g., 100 KG"
                required
              />
            </div>
          </div>

          {/* Quality Grade and Delivery Option */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Quality Grade
              </label>
              <select
                name="qualityGrade"
                value={formData.qualityGrade}
                onChange={handleInputChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-gov-primary"
              >
                {QUALITY_GRADES.map(grade => (
                  <option key={grade} value={grade}>{grade}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Delivery Option *
              </label>
              <select
                name="deliveryOption"
                value={formData.deliveryOption}
                onChange={handleInputChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-gov-primary"
                required
              >
                {DELIVERY_OPTIONS.map(option => (
                  <option key={option} value={option}>{option.charAt(0).toUpperCase() + option.slice(1)}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Price and Unit */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Price *
              </label>
              <Input
                name="price"
                type="number"
                value={formData.price}
                onChange={handleInputChange}
                placeholder="0"
                min="0"
                step="0.01"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Unit *
              </label>
              <select
                name="unit"
                value={formData.unit}
                onChange={handleInputChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-gov-primary"
                required
              >
                <option value="points">Points</option>
                <option value="currency">Currency (₹)</option>
              </select>
            </div>
          </div>

          {/* Location */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Location *
            </label>
            <div className="flex gap-2">
              <Input
                name="location"
                value={formData.location}
                onChange={handleInputChange}
                placeholder="Enter address or location"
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

          {/* Image Upload */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Image (Optional)
            </label>
            <div className="flex items-center gap-4">
              <input
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                className="hidden"
                id="image-upload"
              />
              <label
                htmlFor="image-upload"
                className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-md cursor-pointer hover:bg-gray-50"
              >
                <Upload className="h-4 w-4" />
                Upload Image
              </label>
              {formData.imageUrl && (
                <div className="relative h-20 w-20 rounded-md overflow-hidden">
                  <img src={formData.imageUrl} alt="Preview" className="object-cover w-full h-full" />
                </div>
              )}
            </div>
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
              {loading ? 'Creating...' : 'Create Listing'}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  )
}

