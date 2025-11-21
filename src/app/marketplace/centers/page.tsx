"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Search, Star, MapPin, Phone, Mail, Globe, Clock, CheckCircle2, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { 
  getRecyclingCenters,
  getRecyclingCenterById,
  getCenterRatings,
  addCenterRating,
  getUserByEmail 
} from "@/utils/db/actions"
import toast from "react-hot-toast"
import Image from "next/image"
import Link from "next/link"

export default function RecyclingCentersPage() {
  const router = useRouter()
  const [centers, setCenters] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState("")
  const [minRating, setMinRating] = useState(0)
  const [showVerifiedOnly, setShowVerifiedOnly] = useState(false)
  const [selectedCenter, setSelectedCenter] = useState<any>(null)
  const [ratings, setRatings] = useState<any[]>([])
  const [showRatingModal, setShowRatingModal] = useState(false)
  const [rating, setRating] = useState(5)
  const [review, setReview] = useState("")
  const [currentUser, setCurrentUser] = useState<any>(null)

  useEffect(() => {
    fetchUser()
    fetchCenters()
  }, [])

  useEffect(() => {
    fetchCenters()
  }, [searchQuery, minRating, showVerifiedOnly])

  const fetchUser = async () => {
    try {
      const userEmail = localStorage.getItem('userEmail')
      if (userEmail) {
        const user = await getUserByEmail(userEmail)
        setCurrentUser(user)
      }
    } catch (error) {
      console.error('Error fetching user:', error)
    }
  }

  const fetchCenters = async () => {
    try {
      setLoading(true)
      const filters: any = {}
      
      if (searchQuery) {
        filters.search = searchQuery
      }
      
      if (minRating > 0) {
        filters.minRating = minRating
      }
      
      if (showVerifiedOnly) {
        filters.verified = true
      }

      const data = await getRecyclingCenters(filters)
      setCenters(data)
    } catch (error) {
      console.error('Error fetching centers:', error)
      toast.error('Failed to load recycling centers')
    } finally {
      setLoading(false)
    }
  }

  const handleViewCenter = async (centerId: number) => {
    try {
      const center = await getRecyclingCenterById(centerId)
      if (center) {
        setSelectedCenter(center)
        const centerRatings = await getCenterRatings(centerId)
        setRatings(centerRatings)
      }
    } catch (error) {
      console.error('Error fetching center details:', error)
      toast.error('Failed to load center details')
    }
  }

  const handleSubmitRating = async () => {
    if (!currentUser) {
      toast.error('Please login to submit a rating')
      return
    }

    if (!selectedCenter) return

    try {
      const success = await addCenterRating(
        selectedCenter.id,
        currentUser.id,
        rating,
        review
      )

      if (success) {
        toast.success('Rating submitted successfully!')
        setShowRatingModal(false)
        setRating(5)
        setReview("")
        // Refresh center data
        await handleViewCenter(selectedCenter.id)
        await fetchCenters()
      } else {
        toast.error('Failed to submit rating')
      }
    } catch (error) {
      console.error('Error submitting rating:', error)
      toast.error('Failed to submit rating')
    }
  }

  const renderStars = (rating: number) => {
    return (
      <div className="flex items-center gap-1">
        {[1, 2, 3, 4, 5].map((star) => (
          <Star
            key={star}
            className={`h-4 w-4 ${
              star <= rating ? 'fill-yellow-400 text-yellow-400' : 'text-gray-300'
            }`}
          />
        ))}
      </div>
    )
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-gov-primary mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading recycling centers...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-7xl">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-4xl font-bold text-gray-900 mb-2">Recycling Centers Directory</h1>
            <p className="text-gray-600">Find and connect with verified recycling centers in your area</p>
          </div>
          {currentUser && (
            <Button 
              onClick={() => router.push('/marketplace/centers/add')}
              className="bg-gov-gradient hover:opacity-90 text-white"
            >
              <Plus className="h-4 w-4 mr-2" />
              Add Center
            </Button>
          )}
        </div>

        {/* Search and Filters */}
        <div className="flex flex-col md:flex-row gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-5 w-5" />
            <Input
              placeholder="Search recycling centers..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 h-12"
            />
          </div>
          <div className="flex gap-2">
            <select
              value={minRating}
              onChange={(e) => setMinRating(parseInt(e.target.value))}
              className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-gov-primary"
            >
              <option value="0">All Ratings</option>
              <option value="4">4+ Stars</option>
              <option value="3">3+ Stars</option>
            </select>
            <label className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-md cursor-pointer hover:bg-gray-50">
              <input
                type="checkbox"
                checked={showVerifiedOnly}
                onChange={(e) => setShowVerifiedOnly(e.target.checked)}
                className="rounded"
              />
              <span className="text-sm">Verified Only</span>
            </label>
          </div>
        </div>
      </div>

      {/* Centers Grid */}
      {centers.length === 0 ? (
        <div className="text-center py-12">
          <MapPin className="h-16 w-16 text-gray-400 mx-auto mb-4" />
          <h3 className="text-xl font-semibold text-gray-900 mb-2">No recycling centers found</h3>
          <p className="text-gray-600 mb-4">Try adjusting your filters or add a new center</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {centers.map((center) => (
            <Card key={center.id} className="overflow-hidden hover:shadow-lg transition-shadow">
              <div className="relative h-48 bg-gray-200">
                {center.imageUrl ? (
                  <Image
                    src={center.imageUrl}
                    alt={center.name}
                    fill
                    className="object-cover"
                  />
                ) : (
                  <div className="flex items-center justify-center h-full">
                    <MapPin className="h-16 w-16 text-gray-400" />
                  </div>
                )}
                {center.verified && (
                  <div className="absolute top-2 right-2">
                    <Badge className="bg-green-500 text-white">
                      <CheckCircle2 className="h-3 w-3 mr-1" />
                      Verified
                    </Badge>
                  </div>
                )}
              </div>

              <div className="p-4">
                <h3 className="font-semibold text-lg text-gray-900 mb-2">{center.name}</h3>
                
                <div className="flex items-center gap-2 mb-3">
                  {renderStars(center.averageRating || 0)}
                  <span className="text-sm text-gray-600">
                    ({center.totalRatings || 0} reviews)
                  </span>
                </div>

                <div className="flex items-center gap-2 text-sm text-gray-500 mb-3">
                  <MapPin className="h-4 w-4" />
                  <span className="truncate">{center.address}</span>
                </div>

                {center.acceptedMaterials && (
                  <div className="mb-3">
                    <p className="text-xs text-gray-600 mb-1">Accepts:</p>
                    <div className="flex flex-wrap gap-1">
                      {(() => {
                        const materials = typeof center.acceptedMaterials === 'string'
                          ? JSON.parse(center.acceptedMaterials)
                          : center.acceptedMaterials;
                        return Array.isArray(materials)
                          ? materials.slice(0, 3).map((material: string) => (
                              <Badge key={material} variant="outline" className="text-xs">
                                {material}
                              </Badge>
                            ))
                          : null;
                      })()}
                    </div>
                  </div>
                )}

                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => handleViewCenter(center.id)}
                >
                  View Details
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Center Detail Modal */}
      {selectedCenter && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 overflow-y-auto">
          <Card className="max-w-2xl w-full p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between mb-4">
              <h2 className="text-2xl font-bold text-gray-900">{selectedCenter.name}</h2>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setSelectedCenter(null)}
              >
                ×
              </Button>
            </div>

            {selectedCenter.imageUrl && (
              <div className="relative h-64 bg-gray-200 rounded-lg mb-4 overflow-hidden">
                <Image
                  src={selectedCenter.imageUrl}
                  alt={selectedCenter.name}
                  fill
                  className="object-cover"
                />
              </div>
            )}

            <div className="space-y-4">
              {/* Rating */}
              <div className="flex items-center gap-2">
                {renderStars(selectedCenter.averageRating || 0)}
                <span className="text-gray-600">
                  {selectedCenter.averageRating || 0}/5 ({selectedCenter.totalRatings || 0} reviews)
                </span>
              </div>

              {/* Description */}
              {selectedCenter.description && (
                <div>
                  <h3 className="font-semibold mb-2">Description</h3>
                  <p className="text-gray-700">{selectedCenter.description}</p>
                </div>
              )}

              {/* Contact Info */}
              <div>
                <h3 className="font-semibold mb-2">Contact Information</h3>
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-gray-600">
                    <MapPin className="h-4 w-4" />
                    <span>{selectedCenter.address}</span>
                  </div>
                  {selectedCenter.phone && (
                    <div className="flex items-center gap-2 text-gray-600">
                      <Phone className="h-4 w-4" />
                      <a href={`tel:${selectedCenter.phone}`} className="hover:text-gov-primary">
                        {selectedCenter.phone}
                      </a>
                    </div>
                  )}
                  {selectedCenter.email && (
                    <div className="flex items-center gap-2 text-gray-600">
                      <Mail className="h-4 w-4" />
                      <a href={`mailto:${selectedCenter.email}`} className="hover:text-gov-primary">
                        {selectedCenter.email}
                      </a>
                    </div>
                  )}
                  {selectedCenter.website && (
                    <div className="flex items-center gap-2 text-gray-600">
                      <Globe className="h-4 w-4" />
                      <a 
                        href={selectedCenter.website} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="hover:text-gov-primary"
                      >
                        Visit Website
                      </a>
                    </div>
                  )}
                </div>
              </div>

              {/* Operating Hours */}
              {selectedCenter.operatingHours && (
                <div>
                  <h3 className="font-semibold mb-2 flex items-center gap-2">
                    <Clock className="h-4 w-4" />
                    Operating Hours
                  </h3>
                  <div className="text-gray-700 space-y-1">
                    {(() => {
                      const hours = typeof selectedCenter.operatingHours === 'string' 
                        ? JSON.parse(selectedCenter.operatingHours)
                        : selectedCenter.operatingHours;
                      return Object.entries(hours).map(([day, time]) => (
                        <div key={day} className="flex justify-between">
                          <span className="capitalize">{day}:</span>
                          <span>{time as string}</span>
                        </div>
                      ));
                    })()}
                  </div>
                </div>
              )}

              {/* Accepted Materials */}
              {selectedCenter.acceptedMaterials && (
                <div>
                  <h3 className="font-semibold mb-2">Accepted Materials</h3>
                  <div className="flex flex-wrap gap-2">
                    {(() => {
                      const materials = typeof selectedCenter.acceptedMaterials === 'string'
                        ? JSON.parse(selectedCenter.acceptedMaterials)
                        : selectedCenter.acceptedMaterials;
                      return Array.isArray(materials)
                        ? materials.map((material: string) => (
                            <Badge key={material} variant="outline">
                              {material}
                            </Badge>
                          ))
                        : null;
                    })()}
                  </div>
                </div>
              )}

              {/* Reviews */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="font-semibold">Reviews</h3>
                  {currentUser && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setShowRatingModal(true)}
                    >
                      Add Review
                    </Button>
                  )}
                </div>
                <div className="space-y-3 max-h-64 overflow-y-auto">
                  {ratings.length === 0 ? (
                    <p className="text-gray-500 text-sm">No reviews yet</p>
                  ) : (
                    ratings.map((ratingItem: any) => (
                      <div key={ratingItem.rating.id} className="p-3 bg-gray-50 rounded-lg">
                        <div className="flex items-center justify-between mb-1">
                          <div className="flex items-center gap-2">
                            <span className="font-medium">{ratingItem.user?.name || 'Anonymous'}</span>
                            {renderStars(ratingItem.rating.rating)}
                          </div>
                          <span className="text-xs text-gray-500">
                            {new Date(ratingItem.rating.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                        {ratingItem.rating.review && (
                          <p className="text-sm text-gray-700 mt-1">{ratingItem.rating.review}</p>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* Rating Modal */}
      {showRatingModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <Card className="max-w-md w-full p-6">
            <h3 className="text-xl font-semibold mb-4">Add Review</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Rating
                </label>
                <div className="flex items-center gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      className="focus:outline-none"
                    >
                      <Star
                        className={`h-8 w-8 ${
                          star <= rating
                            ? 'fill-yellow-400 text-yellow-400'
                            : 'text-gray-300'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Review (Optional)
                </label>
                <textarea
                  value={review}
                  onChange={(e) => setReview(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-gov-primary"
                  rows={4}
                  placeholder="Share your experience..."
                />
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() => setShowRatingModal(false)}
                >
                  Cancel
                </Button>
                <Button
                  className="flex-1 bg-gov-gradient hover:opacity-90 text-white"
                  onClick={handleSubmitRating}
                >
                  Submit Review
                </Button>
              </div>
            </div>
          </Card>
        </div>
      )}
    </div>
  )
}

