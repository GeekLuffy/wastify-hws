"use client"

import { useState, useEffect } from "react"
import { useRouter, useParams, useSearchParams } from "next/navigation"
import { 
  MapPin, 
  Package, 
  Heart, 
  ShoppingCart, 
  Star, 
  Eye, 
  Calendar,
  User,
  CheckCircle2,
  MessageSquare,
  ArrowLeft,
  Edit,
  Trash2
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { 
  getMarketplaceListingById,
  isListingFavorited,
  addToFavorites,
  removeFromFavorites,
  createMarketplaceTransaction,
  getUserByEmail,
  getUserBalance,
  deleteMarketplaceListing,
  sendMarketplaceMessage
} from "@/utils/db/actions"
import { isAdmin, getUserRole } from "@/utils/roles"
import toast from "react-hot-toast"
import Image from "next/image"

export default function ListingDetailPage() {
  const router = useRouter()
  const params = useParams()
  const searchParams = useSearchParams()
  const listingId = parseInt(params.id as string)
  const action = searchParams.get('action')

  const [listing, setListing] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [currentUser, setCurrentUser] = useState<any>(null)
  const [isFavorited, setIsFavorited] = useState(false)
  const [userBalance, setUserBalance] = useState(0)
  const [showPurchaseModal, setShowPurchaseModal] = useState(action === 'buy')
  const [purchaseNotes, setPurchaseNotes] = useState("")
  const [deliveryAddress, setDeliveryAddress] = useState("")
  const [messageText, setMessageText] = useState("")
  const [showMessageModal, setShowMessageModal] = useState(false)

  useEffect(() => {
    fetchListing()
    fetchUser()
  }, [listingId])

  useEffect(() => {
    if (action === 'buy') {
      setShowPurchaseModal(true)
    }
  }, [action])

  const fetchListing = async () => {
    try {
      setLoading(true)
      const data = await getMarketplaceListingById(listingId)
      if (data) {
        setListing(data)
      } else {
        toast.error('Listing not found')
        router.push('/marketplace')
      }
    } catch (error) {
      console.error('Error fetching listing:', error)
      toast.error('Failed to load listing')
    } finally {
      setLoading(false)
    }
  }

  const fetchUser = async () => {
    try {
      const userEmail = localStorage.getItem('userEmail')
      if (userEmail) {
        const user = await getUserByEmail(userEmail)
        setCurrentUser(user)
        if (user) {
          const balance = await getUserBalance(user.id)
          setUserBalance(balance)
          const favorited = await isListingFavorited(user.id, listingId)
          setIsFavorited(favorited)
        }
      }
    } catch (error) {
      console.error('Error fetching user:', error)
    }
  }

  const handleToggleFavorite = async () => {
    if (!currentUser) {
      toast.error('Please login to add favorites')
      return
    }

    try {
      if (isFavorited) {
        await removeFromFavorites(currentUser.id, listingId)
        setIsFavorited(false)
        toast.success('Removed from favorites')
      } else {
        await addToFavorites(currentUser.id, listingId)
        setIsFavorited(true)
        toast.success('Added to favorites')
      }
    } catch (error) {
      console.error('Error toggling favorite:', error)
      toast.error('Failed to update favorite')
    }
  }

  const handlePurchase = async () => {
    if (!currentUser) {
      toast.error('Please login to purchase')
      return
    }

    if (!listing) return

    if (listing.listing.sellerId === currentUser.id) {
      toast.error('You cannot purchase your own listing')
      return
    }

    if (userBalance < listing.listing.price && listing.listing.unit === 'points') {
      toast.error('Insufficient balance')
      return
    }

    try {
      const transaction = await createMarketplaceTransaction(
        listingId,
        currentUser.id,
        listing.listing.price,
        listing.listing.unit,
        listing.listing.deliveryOption,
        deliveryAddress || listing.listing.location,
        purchaseNotes
      )

      if (transaction) {
        toast.success('Purchase successful!')
        setShowPurchaseModal(false)
        router.push('/marketplace/transactions')
      } else {
        toast.error('Failed to complete purchase')
      }
    } catch (error) {
      console.error('Error creating transaction:', error)
      toast.error('Failed to complete purchase')
    }
  }

  const handleSendMessage = async () => {
    if (!currentUser || !listing) return

    if (messageText.trim() === "") {
      toast.error('Please enter a message')
      return
    }

    try {
      const receiverId = listing.listing.sellerId
      await sendMarketplaceMessage(listingId, currentUser.id, receiverId, messageText)
      toast.success('Message sent!')
      setMessageText("")
      setShowMessageModal(false)
    } catch (error) {
      console.error('Error sending message:', error)
      toast.error('Failed to send message')
    }
  }

  const handleDelete = async () => {
    if (!currentUser || !listing) return

    const userRole = getUserRole(currentUser)
    const userIsAdmin = isAdmin(userRole)
    const isOwner = listing.listing.sellerId === currentUser.id

    // Allow deletion if user is owner or admin
    if (!isOwner && !userIsAdmin) {
      toast.error('You can only delete your own listings')
      return
    }

    const confirmMessage = userIsAdmin && !isOwner
      ? 'Are you sure you want to delete this listing? (Admin action)'
      : 'Are you sure you want to delete this listing?'

    if (!confirm(confirmMessage)) {
      return
    }

    try {
      const success = await deleteMarketplaceListing(listingId, currentUser.id, userIsAdmin)
      if (success) {
        toast.success(userIsAdmin && !isOwner ? 'Listing deleted by admin' : 'Listing deleted')
        router.push('/marketplace')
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
          <p className="mt-4 text-gray-600">Loading listing...</p>
        </div>
      </div>
    )
  }

  if (!listing) {
    return null
  }

  const listingData = listing.listing
  const seller = listing.seller
  const isSeller = currentUser && currentUser.id === listingData.sellerId
  const canPurchase = currentUser && !isSeller && listingData.status === 'active'
  const userRole = currentUser ? getUserRole(currentUser) : null
  const userIsAdmin = isAdmin(userRole)
  const canDelete = currentUser && (isSeller || userIsAdmin)

  return (
    <div className="container mx-auto px-4 py-8 max-w-6xl">
      <Button
        variant="ghost"
        onClick={() => router.back()}
        className="mb-6"
      >
        <ArrowLeft className="h-4 w-4 mr-2" />
        Back to Marketplace
      </Button>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Main Content */}
        <div className="lg:col-span-2">
          {/* Image */}
          <Card className="overflow-hidden mb-6">
            <div className="relative h-96 bg-gray-200">
              {listingData.imageUrl ? (
                <Image
                  src={listingData.imageUrl}
                  alt={listingData.title}
                  fill
                  className="object-cover"
                />
              ) : (
                <div className="flex items-center justify-center h-full">
                  <Package className="h-24 w-24 text-gray-400" />
                </div>
              )}
              <div className="absolute top-4 left-4 flex gap-2">
                <Badge className={getWasteTypeColor(listingData.wasteType)}>
                  {listingData.wasteType}
                </Badge>
                {listingData.verified && (
                  <Badge className="bg-green-500 text-white">
                    <CheckCircle2 className="h-3 w-3 mr-1" />
                    Verified
                  </Badge>
                )}
                {listingData.listingType === 'buy' && (
                  <Badge className="bg-blue-500 text-white">
                    Looking to Buy
                  </Badge>
                )}
              </div>
            </div>
          </Card>

          {/* Details */}
          <Card className="p-6 mb-6">
            <div className="flex items-start justify-between mb-4">
              <div>
                <h1 className="text-3xl font-bold text-gray-900 mb-2">{listingData.title}</h1>
                <div className="flex items-center gap-4 text-gray-600">
                  <div className="flex items-center gap-1">
                    <Eye className="h-4 w-4" />
                    <span>{listingData.views} views</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Calendar className="h-4 w-4" />
                    <span>{new Date(listingData.createdAt).toLocaleDateString()}</span>
                  </div>
                </div>
              </div>
              {currentUser && (
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={handleToggleFavorite}
                  >
                    <Heart className={`h-5 w-5 ${isFavorited ? 'fill-red-500 text-red-500' : ''}`} />
                  </Button>
                  {canDelete && (
                    <>
                      {isSeller && (
                        <Button
                          variant="outline"
                          size="icon"
                          onClick={() => router.push(`/marketplace/${listingId}/edit`)}
                        >
                          <Edit className="h-5 w-5" />
                        </Button>
                      )}
                      <Button
                        variant="outline"
                        size="icon"
                        onClick={handleDelete}
                        className="text-red-600 hover:text-red-700"
                        title={userIsAdmin && !isSeller ? "Delete as Admin" : "Delete Listing"}
                      >
                        <Trash2 className="h-5 w-5" />
                      </Button>
                    </>
                  )}
                </div>
              )}
            </div>

            <div className="prose max-w-none">
              <h3 className="text-xl font-semibold mb-3">Description</h3>
              <p className="text-gray-700 whitespace-pre-wrap">{listingData.description}</p>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-gray-600 mb-1">Quantity</p>
                <p className="font-semibold text-gray-900">{listingData.quantity}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600 mb-1">Quality Grade</p>
                <p className="font-semibold text-gray-900">{listingData.qualityGrade || 'Not specified'}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600 mb-1">Delivery Option</p>
                <p className="font-semibold text-gray-900 capitalize">{listingData.deliveryOption}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600 mb-1">Status</p>
                <Badge className={listingData.status === 'active' ? 'bg-green-500' : 'bg-gray-500'}>
                  {listingData.status}
                </Badge>
              </div>
            </div>

            <div className="mt-6 pt-6 border-t border-gray-200">
              <div className="flex items-center gap-2 text-gray-600">
                <MapPin className="h-5 w-5" />
                <span>{listingData.location}</span>
              </div>
            </div>
          </Card>

          {/* Seller Info */}
          {seller && (
            <Card className="p-6">
              <h3 className="text-xl font-semibold mb-4">Seller Information</h3>
              <div className="flex items-center gap-4">
                <div className="h-12 w-12 rounded-full bg-gov-primary/10 flex items-center justify-center">
                  <User className="h-6 w-6 text-gov-primary" />
                </div>
                <div>
                  <p className="font-semibold text-gray-900">{seller.name}</p>
                  <p className="text-sm text-gray-600">{seller.email}</p>
                </div>
              </div>
              {!isSeller && (
                <Button
                  variant="outline"
                  className="mt-4 w-full"
                  onClick={() => setShowMessageModal(true)}
                >
                  <MessageSquare className="h-4 w-4 mr-2" />
                  Contact Seller
                </Button>
              )}
            </Card>
          )}
        </div>

        {/* Sidebar */}
        <div className="lg:col-span-1">
          <Card className="p-6 sticky top-24">
            <div className="mb-6">
              <p className="text-sm text-gray-600 mb-2">Price</p>
              <p className="text-4xl font-bold text-gov-primary">
                {listingData.price} {listingData.unit === 'points' ? 'Points' : '₹'}
              </p>
            </div>

            {listingData.status === 'sold' && (
              <div className="mb-6 p-4 bg-gray-100 rounded-lg">
                <p className="text-sm text-gray-600">This item has been sold</p>
              </div>
            )}

            {canPurchase && (
              <div className="space-y-4">
                {listingData.unit === 'points' && (
                  <div className="p-4 bg-blue-50 rounded-lg">
                    <p className="text-sm text-gray-600">Your Balance</p>
                    <p className="text-2xl font-bold text-blue-600">{userBalance} Points</p>
                  </div>
                )}
                <Button
                  className="w-full bg-gov-gradient hover:opacity-90 text-white"
                  onClick={() => setShowPurchaseModal(true)}
                  disabled={listingData.unit === 'points' && userBalance < listingData.price}
                >
                  <ShoppingCart className="h-4 w-4 mr-2" />
                  {listingData.listingType === 'buy' ? 'Respond to Request' : 'Purchase'}
                </Button>
              </div>
            )}

            {isSeller && (
              <div className="p-4 bg-yellow-50 rounded-lg">
                <p className="text-sm text-yellow-800">This is your listing</p>
              </div>
            )}

            {!currentUser && (
              <div className="p-4 bg-gray-100 rounded-lg">
                <p className="text-sm text-gray-600 mb-2">Please login to purchase</p>
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => router.push('/')}
                >
                  Login
                </Button>
              </div>
            )}
          </Card>
        </div>
      </div>

      {/* Purchase Modal */}
      {showPurchaseModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <Card className="max-w-md w-full p-6">
            <h3 className="text-xl font-semibold mb-4">Complete Purchase</h3>
            <div className="space-y-4">
              <div>
                <p className="text-sm text-gray-600 mb-2">Item</p>
                <p className="font-semibold">{listingData.title}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600 mb-2">Price</p>
                <p className="font-semibold text-gov-primary">
                  {listingData.price} {listingData.unit === 'points' ? 'Points' : '₹'}
                </p>
              </div>
              {listingData.deliveryOption !== 'pickup' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Delivery Address
                  </label>
                  <Input
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    placeholder="Enter delivery address"
                  />
                </div>
              )}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Additional Notes
                </label>
                <textarea
                  value={purchaseNotes}
                  onChange={(e) => setPurchaseNotes(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-gov-primary"
                  rows={3}
                  placeholder="Any additional information..."
                />
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() => setShowPurchaseModal(false)}
                >
                  Cancel
                </Button>
                <Button
                  className="flex-1 bg-gov-gradient hover:opacity-90 text-white"
                  onClick={handlePurchase}
                >
                  Confirm Purchase
                </Button>
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* Message Modal */}
      {showMessageModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <Card className="max-w-md w-full p-6">
            <h3 className="text-xl font-semibold mb-4">Contact Seller</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Message
                </label>
                <textarea
                  value={messageText}
                  onChange={(e) => setMessageText(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-gov-primary"
                  rows={4}
                  placeholder="Type your message..."
                />
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() => setShowMessageModal(false)}
                >
                  Cancel
                </Button>
                <Button
                  className="flex-1 bg-gov-gradient hover:opacity-90 text-white"
                  onClick={handleSendMessage}
                >
                  Send Message
                </Button>
              </div>
            </div>
          </Card>
        </div>
      )}
    </div>
  )
}

