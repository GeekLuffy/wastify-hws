"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Search, Filter, Plus, Heart, MapPin, Package, Star, Eye, ShoppingCart, TrendingUp, CheckCircle2, X, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select } from "@/components/ui/select"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { 
  getMarketplaceListings, 
  isListingFavorited, 
  addToFavorites, 
  removeFromFavorites,
  getUserByEmail,
  deleteMarketplaceListing
} from "@/utils/db/actions"
import { isAdmin, getUserRole } from "@/utils/roles"
import toast from "react-hot-toast"
import Image from "next/image"
import Link from "next/link"

const WASTE_TYPES = [
  "All",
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

const LISTING_TYPES = [
  { value: "all", label: "All Listings" },
  { value: "sell", label: "Selling" },
  { value: "buy", label: "Buying" }
]

export default function MarketplacePage() {
  const router = useRouter()
  const [listings, setListings] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedWasteType, setSelectedWasteType] = useState("All")
  const [selectedListingType, setSelectedListingType] = useState("all")
  const [priceRange, setPriceRange] = useState({ min: "", max: "" })
  const [currentUser, setCurrentUser] = useState<any>(null)
  const [favorites, setFavorites] = useState<Set<number>>(new Set())
  const [showFilters, setShowFilters] = useState(false)

  useEffect(() => {
    fetchUser()
    fetchListings()
  }, [])

  useEffect(() => {
    fetchListings()
  }, [selectedWasteType, selectedListingType, searchQuery, priceRange])

  const fetchUser = async () => {
    try {
      const userEmail = localStorage.getItem('userEmail')
      if (userEmail) {
        const user = await getUserByEmail(userEmail)
        setCurrentUser(user)
        if (user) {
          // Fetch favorites for user
          const userFavorites = await Promise.all(
            listings.map(listing => isListingFavorited(user.id, listing.listing.id))
          )
          const favoriteIds = new Set<number>()
          listings.forEach((listing, index) => {
            if (userFavorites[index]) {
              favoriteIds.add(listing.listing.id)
            }
          })
          setFavorites(favoriteIds)
        }
      }
    } catch (error) {
      console.error('Error fetching user:', error)
    }
  }

  const fetchListings = async () => {
    try {
      setLoading(true)
      const filters: any = {
        status: "active",
      }

      if (selectedWasteType !== "All") {
        filters.wasteType = selectedWasteType
      }

      if (selectedListingType !== "all") {
        filters.listingType = selectedListingType as "buy" | "sell"
      }

      if (searchQuery) {
        filters.search = searchQuery
      }

      if (priceRange.min) {
        filters.minPrice = parseInt(priceRange.min)
      }

      if (priceRange.max) {
        filters.maxPrice = parseInt(priceRange.max)
      }

      const data = await getMarketplaceListings(filters, 50, 0)
      setListings(data)

      // Update favorites after fetching listings
      if (currentUser) {
        const favoritePromises = data.map(listing => 
          isListingFavorited(currentUser.id, listing.listing.id)
        )
        const favoriteResults = await Promise.all(favoritePromises)
        const favoriteIds = new Set<number>()
        data.forEach((listing, index) => {
          if (favoriteResults[index]) {
            favoriteIds.add(listing.listing.id)
          }
        })
        setFavorites(favoriteIds)
      }
    } catch (error) {
      console.error('Error fetching listings:', error)
      toast.error('Failed to load marketplace listings')
    } finally {
      setLoading(false)
    }
  }

  const handleToggleFavorite = async (listingId: number) => {
    if (!currentUser) {
      toast.error('Please login to add favorites')
      return
    }

    try {
      const isFavorited = favorites.has(listingId)
      if (isFavorited) {
        await removeFromFavorites(currentUser.id, listingId)
        setFavorites(prev => {
          const newSet = new Set(prev)
          newSet.delete(listingId)
          return newSet
        })
        toast.success('Removed from favorites')
      } else {
        await addToFavorites(currentUser.id, listingId)
        setFavorites(prev => new Set(prev).add(listingId))
        toast.success('Added to favorites')
      }
    } catch (error) {
      console.error('Error toggling favorite:', error)
      toast.error('Failed to update favorite')
    }
  }

  const handleDeleteListing = async (listingId: number, listingTitle: string) => {
    if (!currentUser) {
      toast.error('Please login to delete listings')
      return
    }

    const userRole = getUserRole(currentUser)
    const userIsAdmin = isAdmin(userRole)

    if (!userIsAdmin) {
      toast.error('Only admins can delete listings from this page')
      return
    }

    if (!confirm(`Are you sure you want to delete "${listingTitle}"? (Admin action)`)) {
      return
    }

    try {
      const success = await deleteMarketplaceListing(listingId, currentUser.id, true)
      if (success) {
        toast.success('Listing deleted by admin')
        // Refresh listings
        fetchListings()
      } else {
        toast.error('Failed to delete listing')
      }
    } catch (error) {
      console.error('Error deleting listing:', error)
      toast.error('Failed to delete listing')
    }
  }

  const getWasteTypeColor = (wasteType: string) => {
    const colors: { [key: string]: string } = {
      Plastic: "bg-blue-100 text-blue-800",
      Paper: "bg-amber-100 text-amber-800",
      Metal: "bg-gray-100 text-gray-800",
      Glass: "bg-green-100 text-green-800",
      Electronics: "bg-purple-100 text-purple-800",
      Organic: "bg-green-100 text-green-800",
      Textiles: "bg-pink-100 text-pink-800",
      Battery: "bg-red-100 text-red-800",
      Other: "bg-gray-100 text-gray-800"
    }
    return colors[wasteType] || "bg-gray-100 text-gray-800"
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-gov-primary mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading marketplace...</p>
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
            <h1 className="text-4xl font-bold text-gray-900 mb-2">Waste Marketplace</h1>
            <p className="text-gray-600">Buy and sell recyclable materials. Connect with recycling centers.</p>
          </div>
          {currentUser && (
            <Button 
              onClick={() => router.push('/marketplace/create')}
              className="bg-gov-gradient hover:opacity-90 text-white"
            >
              <Plus className="h-4 w-4 mr-2" />
              Create Listing
            </Button>
          )}
        </div>

        {/* Search and Filters */}
        <div className="flex flex-col md:flex-row gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-5 w-5" />
            <Input
              placeholder="Search listings..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 h-12"
            />
          </div>
          <Button
            variant="outline"
            onClick={() => setShowFilters(!showFilters)}
            className="h-12"
          >
            <Filter className="h-4 w-4 mr-2" />
            Filters
          </Button>
        </div>

        {/* Filter Panel */}
        {showFilters && (
          <div className="mt-4 p-4 bg-gray-50 rounded-lg border border-gray-200">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Waste Type</label>
                <select
                  value={selectedWasteType}
                  onChange={(e) => setSelectedWasteType(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-gov-primary"
                >
                  {WASTE_TYPES.map(type => (
                    <option key={type} value={type}>{type}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Listing Type</label>
                <select
                  value={selectedListingType}
                  onChange={(e) => setSelectedListingType(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-gov-primary"
                >
                  {LISTING_TYPES.map(type => (
                    <option key={type.value} value={type.value}>{type.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Min Price</label>
                <Input
                  type="number"
                  placeholder="Min"
                  value={priceRange.min}
                  onChange={(e) => setPriceRange({ ...priceRange, min: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Max Price</label>
                <Input
                  type="number"
                  placeholder="Max"
                  value={priceRange.max}
                  onChange={(e) => setPriceRange({ ...priceRange, max: e.target.value })}
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Total Listings</p>
              <p className="text-2xl font-bold text-gray-900">{listings.length}</p>
            </div>
            <Package className="h-8 w-8 text-gov-primary" />
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Active Sellers</p>
              <p className="text-2xl font-bold text-gray-900">
                {new Set(listings.map(l => l.listing.sellerId)).size}
              </p>
            </div>
            <TrendingUp className="h-8 w-8 text-gov-secondary" />
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Waste Types</p>
              <p className="text-2xl font-bold text-gray-900">
                {new Set(listings.map(l => l.listing.wasteType)).size}
              </p>
            </div>
            <Star className="h-8 w-8 text-yellow-500" />
          </div>
        </Card>
      </div>

      {/* Listings Grid */}
      {listings.length === 0 ? (
        <div className="text-center py-12">
          <Package className="h-16 w-16 text-gray-400 mx-auto mb-4" />
          <h3 className="text-xl font-semibold text-gray-900 mb-2">No listings found</h3>
          <p className="text-gray-600 mb-4">Try adjusting your filters or create a new listing</p>
          {currentUser && (
            <Button 
              onClick={() => router.push('/marketplace/create')}
              className="bg-gov-gradient hover:opacity-90 text-white"
            >
              <Plus className="h-4 w-4 mr-2" />
              Create First Listing
            </Button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {listings.map((item) => {
            const listing = item.listing
            const seller = item.seller
            const isFavorited = favorites.has(listing.id)
            const isSeller = currentUser && currentUser.id === listing.sellerId
            const userRole = currentUser ? getUserRole(currentUser) : null
            const userIsAdmin = isAdmin(userRole)

            return (
              <Card key={listing.id} className="overflow-hidden hover:shadow-lg transition-shadow">
                <Link href={`/marketplace/${listing.id}`}>
                  <div className="relative h-48 bg-gray-200">
                    {listing.imageUrl ? (
                      <Image
                        src={listing.imageUrl}
                        alt={listing.title}
                        fill
                        className="object-cover"
                      />
                    ) : (
                      <div className="flex items-center justify-center h-full">
                        <Package className="h-16 w-16 text-gray-400" />
                      </div>
                    )}
                    <div className="absolute top-2 left-2 flex gap-2">
                      <Badge className={getWasteTypeColor(listing.wasteType)}>
                        {listing.wasteType}
                      </Badge>
                      {listing.verified && (
                        <Badge className="bg-green-500 text-white">
                          <CheckCircle2 className="h-3 w-3 mr-1" />
                          Verified
                        </Badge>
                      )}
                    </div>
                    <div className="absolute top-2 right-2 flex gap-1">
                      {userIsAdmin && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="bg-white/90 hover:bg-red-50 hover:text-red-600"
                          onClick={(e) => {
                            e.preventDefault()
                            handleDeleteListing(listing.id, listing.title)
                          }}
                          title="Delete as Admin"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="icon"
                        className="bg-white/90 hover:bg-white"
                        onClick={(e) => {
                          e.preventDefault()
                          handleToggleFavorite(listing.id)
                        }}
                      >
                        <Heart 
                          className={`h-5 w-5 ${isFavorited ? 'fill-red-500 text-red-500' : 'text-gray-600'}`} 
                        />
                      </Button>
                    </div>
                    {listing.listingType === 'buy' && (
                      <div className="absolute bottom-2 left-2">
                        <Badge className="bg-blue-500 text-white">
                          Looking to Buy
                        </Badge>
                      </div>
                    )}
                  </div>
                </Link>

                <div className="p-4">
                  <div className="flex items-start justify-between mb-2">
                    <Link href={`/marketplace/${listing.id}`}>
                      <h3 className="font-semibold text-lg text-gray-900 hover:text-gov-primary cursor-pointer line-clamp-1">
                        {listing.title}
                      </h3>
                    </Link>
                  </div>

                  <p className="text-gray-600 text-sm mb-3 line-clamp-2">
                    {listing.description}
                  </p>

                  <div className="flex items-center gap-2 text-sm text-gray-500 mb-3">
                    <MapPin className="h-4 w-4" />
                    <span className="truncate">{listing.location}</span>
                  </div>

                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <p className="text-sm text-gray-600">Quantity</p>
                      <p className="font-semibold text-gray-900">{listing.quantity}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm text-gray-600">Price</p>
                      <p className="font-bold text-gov-primary text-lg">
                        {listing.price} {listing.unit === 'points' ? 'Points' : '₹'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs text-gray-500 mb-3">
                    <div className="flex items-center gap-1">
                      <Eye className="h-3 w-3" />
                      <span>{listing.views} views</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Package className="h-3 w-3" />
                      <span>{listing.deliveryOption}</span>
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <Link href={`/marketplace/${listing.id}`} className="flex-1">
                      <Button variant="outline" className="w-full">
                        View Details
                      </Button>
                    </Link>
                    {!isSeller && listing.status === 'active' && (
                      <Button 
                        className="bg-gov-gradient hover:opacity-90 text-white"
                        onClick={() => router.push(`/marketplace/${listing.id}?action=buy`)}
                      >
                        <ShoppingCart className="h-4 w-4" />
                      </Button>
                    )}
                  </div>

                  {seller && (
                    <div className="mt-3 pt-3 border-t border-gray-200">
                      <p className="text-xs text-gray-500">
                        Seller: <span className="font-medium text-gray-700">{seller.name}</span>
                      </p>
                    </div>
                  )}
                </div>
              </Card>
            )
          })}
        </div>
      )}

      {/* Quick Links */}
      <div className="mt-12 text-center">
        <p className="text-gray-600 mb-4">Looking for recycling centers?</p>
        <Link href="/marketplace/centers">
          <Button variant="outline" className="mr-4">
            Browse Recycling Centers
          </Button>
        </Link>
      </div>
    </div>
  )
}

