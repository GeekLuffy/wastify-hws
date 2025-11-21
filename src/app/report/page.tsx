'use client'
import { useState, useEffect } from 'react'
import {
  MapPin, Upload, CheckCircle, XCircle, Loader, Navigation, 
  Shield, FileText, Camera, Award, Info, AlertCircle, 
  Clock, Users, Recycle, Flag, Heart, Building2, Phone, Mail,
  CheckCircle2, AlertTriangle, HelpCircle, ChevronRight, Trash2
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { GoogleGenerativeAI } from "@google/generative-ai";
import { createUser, getUserByEmail, createReport, updateRewardPoints, createNotification, getRecentReports, createTransaction, deleteReport } from '@/utils/db/actions';
import { useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast'
import { Input } from '@/components/ui/input'
import { canReport, getUserRole, isAdmin } from '@/utils/roles'
import { useLanguage } from '@/i18n/LanguageContext'
import { VoiceInput } from '@/components/VoiceInput'

const geminiApiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY;

export default function ReportPage() {
  const { t } = useLanguage();
  const [user, setUser] = useState<{ id: number; email: string; name: string; role?: string } | null>(null);
  const router = useRouter();

  const [reports, setReports] = useState<Array<{
    id: number;
    location: string;
    wasteType: string;
    amount: string;
    createdAt: string;
  }>>([]);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const handleDeleteReport = async (reportId: number) => {
    if (!confirm(t.report.reportError)) {
      return;
    }

    setDeletingId(reportId);
    try {
      const success = await deleteReport(reportId);
      if (success) {
        toast.success('Report and related records deleted successfully');
        // Reload reports after deletion
        const recentReports = await getRecentReports();
        const formattedReports = recentReports.map(report => ({
          ...report,
          createdAt: report.createdAt.toISOString().split('T')[0]
        }));
        setReports(formattedReports);
      } else {
        toast.error('Failed to delete report');
      }
    } catch (error: any) {
      console.error('Error deleting report:', error);
      const errorMessage = error?.message || 'Failed to delete report. Please try again.';
      toast.error(errorMessage);
    } finally {
      setDeletingId(null);
    }
  };

  const userIsAdmin = user ? isAdmin(getUserRole(user)) : false;

  const [newReport, setNewReport] = useState({
    location: '',
    type: '',
    amount: '',
  })

  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [verificationStatus, setVerificationStatus] = useState<'idle' | 'verifying' | 'success' | 'failure'>('idle')
  const [verificationResult, setVerificationResult] = useState<{
    wasteType: string;
    quantity: string;
    fillLevel?: number; // Bin fill level percentage (0-100)
    confidence: number;
  } | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const [locationPermission, setLocationPermission] = useState<'idle' | 'requesting' | 'granted' | 'denied'>('idle');
  const [currentLocation, setCurrentLocation] = useState<{ lat: number; lng: number; address: string } | null>(null);
  const [isGettingLocation, setIsGettingLocation] = useState(false);

  // Reverse geocoding function to convert coordinates to address
  const reverseGeocode = async (lat: number, lng: number): Promise<string> => {
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`,
        {
          headers: {
            'User-Agent': 'WastifyApp/1.0 (contact@yourapp.com)'
          }
        }
      );
      if (!response.ok) {
        throw new Error('Network response was not ok');
      }
      const data = await response.json();
      return data.display_name || `${lat}, ${lng}`;
    } catch (error) {
      console.error("Failed to reverse geocode:", error);
      return `${lat}, ${lng}`; // Fallback to coordinates
    }
  };

  // Request location permission and get current location
  const handleGetLocation = async () => {
    // Prevent multiple simultaneous requests
    if (isGettingLocation || locationPermission === 'requesting') {
      return;
    }

    // Check if geolocation is supported
    if (typeof window === 'undefined' || !navigator.geolocation) {
      toast.error('Geolocation is not supported by your browser.');
      setLocationPermission('denied');
      return;
    }

    setLocationPermission('requesting');
    setIsGettingLocation(true);

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;
        
        try {
          const address = await reverseGeocode(lat, lng);
          setCurrentLocation({ lat, lng, address });
          setNewReport(prev => ({
            ...prev,
            location: address
          }));
          setLocationPermission('granted');
          toast.success('Location permission granted!');
        } catch (error) {
          console.error('Error getting address:', error);
          // Still set location with coordinates if reverse geocoding fails
          const coords = `${lat}, ${lng}`;
          setCurrentLocation({ lat, lng, address: coords });
          setNewReport(prev => ({
            ...prev,
            location: coords
          }));
          setLocationPermission('granted');
          toast.success('Location obtained!');
        } finally {
          setIsGettingLocation(false);
        }
      },
      (error: GeolocationPositionError) => {
        setIsGettingLocation(false);
        setLocationPermission('denied');
        
        // Provide specific error messages based on error code
        let errorMessage = 'Failed to get your location.';
        
        switch (error.code) {
          case error.PERMISSION_DENIED:
            errorMessage = 'Location permission denied. Please enable location access in your browser settings.';
            break;
          case error.POSITION_UNAVAILABLE:
            errorMessage = 'Location information is unavailable. Please check your device settings.';
            break;
          case error.TIMEOUT:
            errorMessage = 'Location request timed out. Please try again.';
            break;
          default:
            errorMessage = 'An unknown error occurred while getting your location.';
            break;
        }
        
        toast.error(errorMessage);
      },
      {
        enableHighAccuracy: true,
        timeout: 15000, // Increased timeout
        maximumAge: 60000 // Allow cached position up to 1 minute old
      }
    );
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target
    setNewReport({ ...newReport, [name]: value })
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const selectedFile = e.target.files[0]
      setFile(selectedFile)
      const reader = new FileReader()
      reader.onload = (e) => {
        setPreview(e.target?.result as string)
      }
      reader.readAsDataURL(selectedFile)
    }
  }

  const readFileAsBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  };

  const handleVerify = async () => {
    if (!file) return;

    setVerificationStatus('verifying');

    try {
      const genAI = new GoogleGenerativeAI(geminiApiKey!);
      // Using gemini-2.5-flash - best price-performance model with image support
      const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

      const base64Data = await readFileAsBase64(file);

      const imageParts = [
        {
          inlineData: {
            data: base64Data.split(',')[1],
            mimeType: file.type,
          },
        },
      ];

      const prompt = `You are an expert in waste management and recycling. Analyze this image of a waste bin/container and provide:
      1. The type of waste (e.g., plastic, paper, glass, metal, organic)
      2. An estimate of the quantity or amount (in kg or liters)
      3. The bin fill level as a percentage (0-100). Estimate how full the bin/container appears:
         - 0-25%: Empty to quarter full
         - 26-50%: Quarter to half full
         - 51-75%: Half to three-quarters full
         - 76-100%: Three-quarters to completely full/overflowing
      4. Your confidence level in this assessment (as a percentage)
      
      Respond in JSON format like this:
      {
        "wasteType": "type of waste",
        "quantity": "estimated quantity with unit",
        "fillLevel": fill level percentage as a number between 0 and 100,
        "confidence": confidence level as a number between 0 and 1
      };`;

      const result = await model.generateContent([prompt, ...imageParts]);
      const response = await result.response;

      // Ensure you retrieve the text correctly
      const text = await response.text(); // Use await here to get the text

      console.log("Response Text:", text); // Log the response text for debugging

      try {
        // Clean the response text to remove any backticks or markdown formatting
        const cleanedText = text.replace(/```json|```/g, '').trim(); // Remove backticks and "json" label
        const parsedResult = JSON.parse(cleanedText); // Parse the cleaned text

        if (parsedResult.wasteType && parsedResult.quantity && parsedResult.confidence) {
          // Ensure fillLevel is a number between 0-100
          const fillLevel = parsedResult.fillLevel !== undefined 
            ? Math.max(0, Math.min(100, Number(parsedResult.fillLevel)))
            : undefined;
          
          setVerificationResult({
            ...parsedResult,
            fillLevel
          });
          setVerificationStatus('success');
          setNewReport({
            ...newReport,
            type: parsedResult.wasteType,
            amount: parsedResult.quantity
          });
        } else {
          console.error('Invalid verification result:', parsedResult);
          setVerificationStatus('failure');
        }
      } catch (error) {
        console.error('Failed to parse JSON response:', text, error); // Log the error for debugging
        setVerificationStatus('failure');
      }
    } catch (error) {
      console.error('Error verifying waste:', error);
      setVerificationStatus('failure');
    }
  };
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (verificationStatus !== 'success' || !user) {
      toast.error(t.report.photoRequired);
      return;
    }

    setIsSubmitting(true);
    try {
      // Use GPS location if available, otherwise use manual input
      const finalLocation = currentLocation?.address || newReport.location;
      
      // Determine coordinates: use GPS if available, otherwise try to geocode the address
      let latitude: string | undefined = currentLocation?.lat.toString();
      let longitude: string | undefined = currentLocation?.lng.toString();
      
      // Validate coordinates before saving
      if (latitude && longitude) {
        const latNum = parseFloat(latitude);
        const lngNum = parseFloat(longitude);
        
        // Validate coordinates are in correct ranges (approximately: 20-22°N, 80-82°E)
        if (latNum < 20 || latNum > 22 || lngNum < 80 || lngNum > 82) {
          console.warn('⚠️ GPS coordinates are outside expected range!', { lat: latNum, lng: lngNum });
          console.warn('This might indicate coordinates are swapped or incorrect.');
          // Don't save invalid coordinates, geocode instead
          latitude = undefined;
          longitude = undefined;
        } else {
          console.log('✓ Valid GPS coordinates:', {
            lat: latitude,
            lng: longitude,
            address: finalLocation
          });
        }
      }
      
      // If no GPS coordinates, try to geocode the address for navigation
      if (!latitude || !longitude) {
        try {
          const { geocodeAddress } = await import('@/utils/geocoding');
          const geocoded = await geocodeAddress(finalLocation);
          latitude = geocoded.lat.toString();
          longitude = geocoded.lng.toString();
          console.log('✓ Geocoded address to coordinates:', {
            lat: latitude,
            lng: longitude,
            address: finalLocation
          });
        } catch (geocodeError) {
          console.warn('⚠ Failed to geocode address, report will be saved without coordinates:', geocodeError);
          // Report will still be saved, just without coordinates
        }
      }
      
      // Final validation: Ensure latitude and longitude are in correct order before saving
      if (latitude && longitude) {
        const latNum = parseFloat(latitude);
        const lngNum = parseFloat(longitude);
        
        // Check if coordinates are swapped (lat in longitude range, lng in latitude range)
        if ((latNum >= 80 && latNum <= 82) && (lngNum >= 20 && lngNum <= 22)) {
          console.error('❌ ERROR: Coordinates appear to be swapped! Swapping before saving...');
          console.error(`  Before: lat=${latitude}, lng=${longitude}`);
          // Swap them
          const temp = latitude;
          latitude = longitude;
          longitude = temp;
          console.error(`  After: lat=${latitude}, lng=${longitude}`);
        }
        
        console.log('✓ Saving waste report with validated coordinates:', {
          lat: latitude,
          lng: longitude,
          address: finalLocation
        });
      }
      
      const report = await createReport(
        user.id,
        finalLocation,
        newReport.type,
        newReport.amount,
        preview || undefined,
        undefined, // type parameter (not used, but needed to maintain parameter order)
        verificationResult ? JSON.stringify(verificationResult) : undefined,
        latitude,
        longitude
      ) as any;

      const formattedReport = {
        id: report.id,
        location: report.location,
        wasteType: report.wasteType,
        amount: report.amount,
        createdAt: report.createdAt.toISOString().split('T')[0]
      };

      setReports([formattedReport, ...reports]);
      setNewReport({ location: '', type: '', amount: '' });
      setFile(null);
      setPreview(null);
      setVerificationStatus('idle');
      setVerificationResult(null);

      // The points are now awarded in the createReport function, so we don't need to do it here
      // We'll just display a success message
      toast.success(t.report.reportSubmitted);
    } catch (error) {
      console.error('Error submitting report:', error);
      toast.error(t.report.reportError);
    } finally {
      setIsSubmitting(false);
    }
  };

  useEffect(() => {
    const checkUser = async () => {
      // This is a simple example. In a real app, you'd use a proper authentication system.
      const email = localStorage.getItem('userEmail');
      if (email) {
        let user = await getUserByEmail(email);
        if (!user) {
          user = await createUser(email, 'Anonymous User', 'user');
        }
        
        // Check if user can report
        const userRole = getUserRole(user);
        if (!canReport(userRole)) {
          toast.error('You do not have permission to report waste. Please contact an administrator.');
          router.push('/');
          return;
        }
        
        setUser(user);

        // Fetch recent reports
        const loadReports = async () => {
          const recentReports = await getRecentReports();
          const formattedReports = recentReports.map(report => ({
            ...report,
            createdAt: report.createdAt.toISOString().split('T')[0]
          }));
          setReports(formattedReports);
        };
        await loadReports();
      } else {
        router.push('/login'); // Redirect to a login page if not authenticated
      }
    };
    checkUser();
  }, [router]);

  return (
    <div className="space-y-12 pb-16">
      {/* Quick Stats Banner */}
      <section className="max-w-6xl mx-auto px-4">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="gov-card p-4 text-center">
            <FileText className="h-6 w-6 mx-auto mb-2 text-gov-primary" />
            <p className="text-2xl font-bold text-gray-900">{reports.length}</p>
            <p className="text-xs text-gray-600">Reports Today</p>
          </div>
          <div className="gov-card p-4 text-center">
            <Users className="h-6 w-6 mx-auto mb-2 text-green-600" />
            <p className="text-2xl font-bold text-gray-900">Active</p>
            <p className="text-xs text-gray-600">Citizen Reports</p>
          </div>
          <div className="gov-card p-4 text-center">
            <Award className="h-6 w-6 mx-auto mb-2 text-orange-600" />
            <p className="text-2xl font-bold text-gray-900">Rewards</p>
            <p className="text-xs text-gray-600">Points Available</p>
          </div>
          <div className="gov-card p-4 text-center">
            <Recycle className="h-6 w-6 mx-auto mb-2 text-blue-600" />
            <p className="text-2xl font-bold text-gray-900">24/7</p>
            <p className="text-xs text-gray-600">Service Available</p>
          </div>
        </div>
      </section>

      {/* How to Report Section */}
      <section className="max-w-6xl mx-auto px-4">
        <div className="gov-card p-6 md:p-8">
          <div className="flex items-center gap-3 mb-6">
            <div className="h-12 w-12 rounded-lg bg-gov-primary/10 flex items-center justify-center">
              <Info className="h-6 w-6 text-gov-primary" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-gray-900">How to Report Waste</h2>
              <p className="text-gray-600 text-sm">Follow these simple steps to report waste locations</p>
            </div>
          </div>
          
          <div className="grid md:grid-cols-3 gap-6 mt-8">
            <div className="relative">
              <div className="absolute -top-2 -left-2 h-8 w-8 rounded-full bg-gov-primary flex items-center justify-center text-sm font-bold text-white shadow">
                1
              </div>
              <div className="gov-card p-6 h-full">
                <div className="h-12 w-12 rounded-lg bg-gov-primary/10 flex items-center justify-center mb-4">
                  <Camera className="h-6 w-6 text-gov-primary" />
                </div>
                <h3 className="font-semibold text-gray-900 mb-2">Upload Photo</h3>
                <p className="text-sm text-gray-600">Take a clear photo of the waste location using your device camera</p>
              </div>
            </div>
            
            <div className="relative">
              <div className="absolute -top-2 -left-2 h-8 w-8 rounded-full bg-gov-primary flex items-center justify-center text-sm font-bold text-white shadow">
                2
              </div>
              <div className="gov-card p-6 h-full">
                <div className="h-12 w-12 rounded-lg bg-gov-primary/10 flex items-center justify-center mb-4">
                  <MapPin className="h-6 w-6 text-gov-primary" />
                </div>
                <h3 className="font-semibold text-gray-900 mb-2">Get Location</h3>
                <p className="text-sm text-gray-600">Enable location access to automatically capture GPS coordinates</p>
              </div>
            </div>
            
            <div className="relative">
              <div className="absolute -top-2 -left-2 h-8 w-8 rounded-full bg-gov-primary flex items-center justify-center text-sm font-bold text-white shadow">
                3
              </div>
              <div className="gov-card p-6 h-full">
                <div className="h-12 w-12 rounded-lg bg-gov-primary/10 flex items-center justify-center mb-4">
                  <CheckCircle2 className="h-6 w-6 text-gov-primary" />
                </div>
                <h3 className="font-semibold text-gray-900 mb-2">Verify & Submit</h3>
                <p className="text-sm text-gray-600">AI verification confirms waste type and quantity. Submit your report!</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Report Form */}
      <section className="max-w-6xl mx-auto px-4">
        <div className="gov-card p-6 md:p-8">
          <div className="flex items-center gap-3 mb-6">
            <div className="h-12 w-12 rounded-lg bg-gov-primary/10 flex items-center justify-center">
              <FileText className="h-6 w-6 text-gov-primary" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-gray-900">{t.report.title}</h2>
              <p className="text-gray-600 text-sm">{t.report.description}</p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-8">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {/* Left Column: Image Upload and Verification */}
              <div className="space-y-4">
                <div className="flex items-center gap-2 mb-2">
                  <Camera className="h-5 w-5 text-gov-primary" />
                  <label htmlFor="waste-image" className="block text-base sm:text-lg font-semibold text-gray-900">
                    Upload Waste Image
                  </label>
                </div>
                <p className="text-sm text-gray-600 mb-4">Take a clear photo of the waste location</p>
                
                <div className="flex justify-center px-6 pt-8 pb-8 border-2 border-gray-300 border-dashed rounded-xl hover:border-gov-primary transition-colors duration-300 bg-gray-50">
                  <div className="space-y-4 text-center">
                    {preview ? (
                      <div className="relative">
                        <img src={preview} alt="Waste preview" className="mx-auto h-48 w-auto rounded-lg object-cover shadow-md" />
                        <Button
                          type="button"
                          onClick={() => {
                            setFile(null);
                            setPreview(null);
                            setVerificationStatus('idle');
                            setVerificationResult(null);
                          }}
                          variant="outline"
                          size="sm"
                          className="mt-2 text-xs"
                        >
                          Remove
                        </Button>
                      </div>
                    ) : (
                      <>
                        <Upload className="mx-auto h-16 w-16 text-gray-400" />
                        <div className="flex flex-col text-sm text-gray-600">
                          <label
                            htmlFor="waste-image"
                            className="relative cursor-pointer rounded-md font-medium text-gov-primary hover:text-gov-primary/80 focus-within:outline-none focus-within:ring-2 focus-within:ring-gov-primary/50"
                          >
                            <span className="underline">Click to upload</span>
                            <input id="waste-image" name="waste-image" type="file" className="sr-only" onChange={handleFileChange} accept="image/*" />
                          </label>
                          <p className="mt-1">or drag and drop</p>
                        </div>
                        <p className="text-xs text-gray-500">PNG, JPG, GIF up to 10MB</p>
                      </>
                    )}
                  </div>
                </div>
                
                {file && verificationStatus !== 'success' && (
                  <Button 
                    type="button"
                    onClick={handleVerify} 
                    disabled={verificationStatus === 'verifying'} 
                    className="w-full bg-gov-secondary hover:bg-gov-secondary/90 text-white rounded-lg font-medium shadow-md"
                  >
                    {verificationStatus === 'verifying' ? (
                      <>
                        <Loader className="animate-spin h-5 w-5 mr-2" />
                        Verifying with AI...
                      </>
                    ) : (
                      <>
                        <Shield className="h-5 w-5 mr-2" />
                        Verify Waste with AI
                      </>
                    )}
                  </Button>
                )}
                
                {verificationStatus === 'success' && verificationResult && (
                  <div className="p-4 rounded-lg bg-green-50 border border-green-300">
                    <div className="flex items-start gap-3">
                      <CheckCircle className="h-5 w-5 text-green-600 mt-0.5 flex-shrink-0" />
                      <div className="flex-1">
                        <p className="text-sm font-semibold text-green-800 mb-2">Image Verified Successfully!</p>
                        <div className="space-y-1 text-sm text-green-700">
                          <p><span className="font-medium">Waste Type:</span> {verificationResult.wasteType}</p>
                          <p><span className="font-medium">Quantity:</span> {verificationResult.quantity}</p>
                          {verificationResult.fillLevel !== undefined && (
                            <div className="mt-2">
                              <div className="flex items-center justify-between mb-1">
                                <span className="font-medium">Bin Fill Level:</span>
                                <span className={`font-bold ${
                                  verificationResult.fillLevel >= 75 ? 'text-red-600' :
                                  verificationResult.fillLevel >= 50 ? 'text-orange-600' :
                                  verificationResult.fillLevel >= 25 ? 'text-yellow-600' : 'text-green-600'
                                }`}>
                                  {Math.round(verificationResult.fillLevel)}%
                                </span>
                              </div>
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
                              {verificationResult.fillLevel >= 75 && (
                                <p className="text-xs text-red-600 mt-1 font-medium">⚠️ Bin is nearly full - Urgent collection needed</p>
                              )}
                            </div>
                          )}
                          <p><span className="font-medium">Confidence:</span> {Math.round(verificationResult.confidence * 100)}%</p>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
                
                {verificationStatus === 'failure' && (
                  <div className="flex items-center p-4 rounded-lg bg-red-50 border border-red-300">
                    <XCircle className="h-5 w-5 mr-3 text-red-600 flex-shrink-0" />
                    <div>
                      <p className="text-sm font-medium text-red-800">Verification Failed</p>
                      <p className="text-xs text-red-600 mt-1">Please try uploading a clearer image</p>
                    </div>
                  </div>
                )}
              </div>

              {/* Right Column: Location Permission */}
              <div className="space-y-4">
                <div className="flex items-center gap-2 mb-2">
                  <MapPin className="h-5 w-5 text-gov-primary" />
                  <label htmlFor="location" className="block text-base sm:text-lg font-semibold text-gray-900">
                    Location Information
                  </label>
                </div>
                <p className="text-sm text-gray-600 mb-4">
                  Enable location access to automatically capture GPS coordinates for accurate waste collection
                </p>
                
                {/* Location Permission Button */}
                <Button
                  type="button"
                  onClick={handleGetLocation}
                  disabled={isGettingLocation || locationPermission === 'granted'}
                  className={`w-full ${
                    locationPermission === 'granted' 
                      ? 'bg-green-50 hover:bg-green-100 border-2 border-green-500 text-green-700' 
                      : 'bg-gov-secondary hover:bg-gov-secondary/90 text-white'
                  } rounded-lg font-medium shadow-md disabled:opacity-50 disabled:cursor-not-allowed h-12`}
                >
                  {isGettingLocation ? (
                    <>
                      <Loader className="animate-spin h-5 w-5 mr-2" />
                      Getting location...
                    </>
                  ) : locationPermission === 'granted' ? (
                    <>
                      <CheckCircle className="h-5 w-5 mr-2" />
                      Location Captured
                    </>
                  ) : (
                    <>
                      <Navigation className="h-5 w-5 mr-2" />
                      Get My Location
                    </>
                  )}
                </Button>

                {/* Display obtained location */}
                {currentLocation && (
                  <div className="p-4 bg-green-50 border border-green-300 rounded-lg">
                    <div className="flex items-start gap-3">
                      <MapPin className="h-5 w-5 text-gov-primary mt-0.5 flex-shrink-0" />
                      <div className="flex-1">
                        <p className="text-sm font-semibold text-gray-900 mb-1">Current Location:</p>
                        <p className="text-sm text-gray-700 break-words mb-2">{currentLocation.address}</p>
                        <p className="text-xs text-gray-500">Coordinates: {currentLocation.lat.toFixed(6)}, {currentLocation.lng.toFixed(6)}</p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Manual Location Input with Voice */}
                <div className="space-y-2 mt-4">
                  <label htmlFor="location-manual" className="block text-sm font-semibold text-gray-900">
                    {t.report.location} <span className="text-xs font-normal text-gray-500">({t.report.enterLocation})</span>
                  </label>
                  <div className="flex gap-2">
                    <Input
                      type="text"
                      id="location-manual"
                      name="location"
                      value={newReport.location}
                      onChange={(e) => setNewReport({ ...newReport, location: e.target.value })}
                      placeholder={currentLocation ? currentLocation.address : t.report.enterLocation}
                      defaultValue={currentLocation?.address || ''}
                      className="flex-1 bg-gray-50 border-gray-300 text-gray-900 placeholder-gray-400 focus:ring-gov-primary focus:border-gov-primary"
                      required
                    />
                    <VoiceInput
                      onTranscript={(text) => {
                        setNewReport({ ...newReport, location: text });
                      }}
                      className="flex-shrink-0"
                    />
                  </div>
                </div>
                
                <div className="space-y-2">
                  <label htmlFor="type" className="block text-sm font-semibold text-gray-900">
                    {t.report.wasteType} <span className="text-xs font-normal text-gray-500">(Auto-detected)</span>
                  </label>
                  <Input
                    type="text"
                    name="type"
                    value={newReport.type}
                    placeholder="Waste type will appear after verification" 
                    className="w-full bg-gray-50 border-gray-300 text-gray-900 placeholder-gray-400 focus:ring-gov-primary focus:border-gov-primary"
                    readOnly
                  />
                </div>
                
                <div className="space-y-2">
                  <label htmlFor="amount" className="block text-sm font-semibold text-gray-900">
                    Estimated Quantity <span className="text-xs font-normal text-gray-500">(Auto-detected)</span>
                  </label>
                  <Input
                    type="text"
                    name="amount"
                    value={newReport.amount}
                    placeholder="Quantity will appear after verification"
                    className="w-full bg-gray-50 border-gray-300 text-gray-900 placeholder-gray-400 focus:ring-gov-primary focus:border-gov-primary"
                    readOnly
                  />
                </div>
              </div>
            </div>

            {/* Submit Button */}
            <div className="pt-6 border-t border-gray-200">
              <div className="flex flex-col items-center gap-4">
                <Button 
                  type="submit" 
                  disabled={verificationStatus !== 'success' || isSubmitting || !newReport.location}
                  className="bg-gov-gradient hover:opacity-90 text-white px-12 py-6 rounded-lg font-semibold transition-all duration-300 shadow-lg text-lg disabled:opacity-50 disabled:cursor-not-allowed"
                  size="lg"
                >
                  {isSubmitting ? (
                    <>
                      <Loader className="animate-spin h-5 w-5 mr-2" />
                      Submitting Report...
                    </>
                  ) : (
                    <>
                      <CheckCircle className="h-5 w-5 mr-2" />
                      {t.report.submitReport}
                    </>
                  )}
                </Button>
                
                {verificationStatus !== 'success' && (
                  <div className="flex items-center gap-2 text-sm text-amber-600 bg-amber-50 px-4 py-2 rounded-lg">
                    <AlertTriangle className="h-4 w-4" />
                    <span>Please upload and verify an image first</span>
                  </div>
                )}
                {!newReport.location && verificationStatus === 'success' && (
                  <div className="flex items-center gap-2 text-sm text-amber-600 bg-amber-50 px-4 py-2 rounded-lg">
                    <AlertTriangle className="h-4 w-4" />
                    <span>Please enable location access to submit your report</span>
                  </div>
                )}
              </div>
            </div>
          </form>
        </div>
      </section>

      {/* Recent Reports Table */}
      <section className="max-w-6xl mx-auto px-4">
        <div className="gov-card p-6 md:p-8">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-lg bg-gov-primary/10 flex items-center justify-center">
                <FileText className="h-6 w-6 text-gov-primary" />
              </div>
              <div>
                <h2 className="text-2xl font-bold text-gray-900">Recent Reports</h2>
                <p className="text-gray-600 text-sm">View all waste reports submitted by citizens</p>
              </div>
            </div>
            <div className="flex items-center gap-2 text-sm text-gray-600 bg-blue-50 px-3 py-2 rounded-lg">
              <Clock className="h-4 w-4" />
              <span>Live Updates</span>
            </div>
          </div>
          
          <div className="overflow-x-auto">
            <div className="max-h-96 overflow-y-auto">
              <table className="w-full min-w-[600px]">
                <thead className="bg-gov-gradient text-white sticky top-0">
                  <tr>
                    <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider">Location</th>
                    <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider">Waste Type</th>
                    <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider">Quantity</th>
                    <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider">Date</th>
                    {userIsAdmin && (
                      <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider">Actions</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 bg-white">
                  {reports.length > 0 ? reports.map((report) => (
                    <tr key={report.id} className="hover:bg-blue-50 transition-colors duration-200">
                      <td className="px-6 py-4 text-sm text-gray-900">
                        <div className="flex items-center gap-2">
                          <MapPin className="h-4 w-4 text-gov-secondary flex-shrink-0" />
                          <span className="break-words">
                            {report.location.includes(',') && /^-?\d+\.\d+, -?\d+\.\d+$/.test(report.location)
                             ? `Coordinates: ${report.location}`
                             : (report.location.length > 40 ? report.location.substring(0, 40) + '...' : report.location)}
                          </span>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                          {report.wasteType}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-700">{report.amount}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                        <div className="flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {report.createdAt}
                        </div>
                      </td>
                      {userIsAdmin && (
                        <td className="px-6 py-4 whitespace-nowrap">
                          <Button
                            onClick={() => handleDeleteReport(report.id)}
                            size="sm"
                            variant="outline"
                            disabled={deletingId === report.id}
                            className="border-red-300 text-red-700 hover:bg-red-50 hover:border-red-400"
                          >
                            {deletingId === report.id ? (
                              <>
                                <Loader className="h-3 w-3 mr-1 animate-spin" />
                                Deleting...
                              </>
                            ) : (
                              <>
                                <Trash2 className="h-3 w-3 mr-1" />
                                Delete
                              </>
                            )}
                          </Button>
                        </td>
                      )}
                    </tr>
                  )) : (
                    <tr>
                      <td colSpan={userIsAdmin ? 5 : 4} className="text-center py-12">
                        <FileText className="h-12 w-12 mx-auto text-gray-400 mb-3" />
                        <p className="text-gray-500 font-medium">No reports found</p>
                        <p className="text-sm text-gray-400 mt-1">Be the first to report waste in your area!</p>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      {/* Guidelines Section */}
      <section className="max-w-6xl mx-auto px-4">
        <div className="gov-card p-6 md:p-8">
          <div className="flex items-center gap-3 mb-6">
            <div className="h-12 w-12 rounded-lg bg-orange-50 flex items-center justify-center">
              <AlertCircle className="h-6 w-6 text-orange-600" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-gray-900">Reporting Guidelines</h2>
              <p className="text-gray-600 text-sm">Important information for submitting accurate reports</p>
            </div>
          </div>
          
          <div className="grid md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <div className="flex items-start gap-3 p-4 bg-blue-50 rounded-lg">
                <CheckCircle2 className="h-5 w-5 text-blue-600 mt-0.5 flex-shrink-0" />
                <div>
                  <h3 className="font-semibold text-gray-900 mb-1">Do's</h3>
                  <ul className="text-sm text-gray-700 space-y-1 list-disc list-inside">
                    <li>Take clear, well-lit photos</li>
                    <li>Ensure location accuracy</li>
                    <li>Report only actual waste dumps</li>
                    <li>Include multiple angles if possible</li>
                  </ul>
                </div>
              </div>
            </div>
            
            <div className="space-y-4">
              <div className="flex items-start gap-3 p-4 bg-red-50 rounded-lg">
                <XCircle className="h-5 w-5 text-red-600 mt-0.5 flex-shrink-0" />
                <div>
                  <h3 className="font-semibold text-gray-900 mb-1">Don'ts</h3>
                  <ul className="text-sm text-gray-700 space-y-1 list-disc list-inside">
                    <li>Don't submit fake or duplicate reports</li>
                    <li>Don't report private property without permission</li>
                    <li>Don't use blurry or unclear images</li>
                    <li>Don't report locations already cleaned</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="max-w-6xl mx-auto px-4">
        <div className="gov-card p-6 md:p-8">
          <div className="flex items-center gap-3 mb-6">
            <div className="h-12 w-12 rounded-lg bg-green-50 flex items-center justify-center">
              <HelpCircle className="h-6 w-6 text-green-600" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-gray-900">Frequently Asked Questions</h2>
              <p className="text-gray-600 text-sm">Common questions about waste reporting</p>
            </div>
          </div>
          
          <div className="space-y-4">
            <div className="p-4 border border-gray-200 rounded-lg hover:border-gov-primary transition-colors">
              <h3 className="font-semibold text-gray-900 mb-2 flex items-center gap-2">
                <ChevronRight className="h-4 w-4 text-gov-primary" />
                How do I earn reward points?
              </h3>
              <p className="text-sm text-gray-600 ml-6">
                You earn points automatically when your waste report is verified and collected by waste collectors. 
                Points can be redeemed for various rewards.
              </p>
            </div>
            
            <div className="p-4 border border-gray-200 rounded-lg hover:border-gov-primary transition-colors">
              <h3 className="font-semibold text-gray-900 mb-2 flex items-center gap-2">
                <ChevronRight className="h-4 w-4 text-gov-primary" />
                How long does it take to collect reported waste?
              </h3>
              <p className="text-sm text-gray-600 ml-6">
                Waste collectors typically collect reported waste within 24-48 hours, depending on the location 
                and waste volume. You'll receive notifications about the collection status.
              </p>
            </div>
            
            <div className="p-4 border border-gray-200 rounded-lg hover:border-gov-primary transition-colors">
              <h3 className="font-semibold text-gray-900 mb-2 flex items-center gap-2">
                <ChevronRight className="h-4 w-4 text-gov-primary" />
                Is my location data secure?
              </h3>
              <p className="text-sm text-gray-600 ml-6">
                Yes, all location data is encrypted and used only for waste collection purposes. 
                We follow strict data protection guidelines to ensure your privacy.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Contact Section */}
      <section className="max-w-6xl mx-auto px-4">
        <div className="gov-card p-6 md:p-8 bg-gradient-to-br from-blue-50 to-white">
          <div className="flex items-center gap-3 mb-6">
            <div className="h-12 w-12 rounded-lg bg-gov-primary/10 flex items-center justify-center">
              <Building2 className="h-6 w-6 text-gov-primary" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-gray-900">Need Help?</h2>
              <p className="text-gray-600 text-sm">Contact Wastify Support</p>
            </div>
          </div>
          
          <div className="grid md:grid-cols-3 gap-6">
            <div className="flex items-start gap-3 p-4 bg-white rounded-lg border border-gray-200">
              <Phone className="h-5 w-5 text-gov-primary mt-0.5 flex-shrink-0" />
              <div>
                <p className="font-semibold text-gray-900">Helpline</p>
                <p className="text-sm text-gray-600">0771-XXXXXXX</p>
                <p className="text-xs text-gray-500 mt-1">24/7 Available</p>
              </div>
            </div>
            
            <div className="flex items-start gap-3 p-4 bg-white rounded-lg border border-gray-200">
              <Mail className="h-5 w-5 text-gov-primary mt-0.5 flex-shrink-0" />
              <div>
                <p className="font-semibold text-gray-900">Email</p>
                <p className="text-sm text-gray-600">support@wastify.com</p>
                <p className="text-xs text-gray-500 mt-1">Official Support</p>
              </div>
            </div>
            
            <div className="flex items-start gap-3 p-4 bg-white rounded-lg border border-gray-200">
              <Building2 className="h-5 w-5 text-gov-primary mt-0.5 flex-shrink-0" />
              <div>
                <p className="font-semibold text-gray-900">Office</p>
                <p className="text-sm text-gray-600">Wastify Support</p>
                <p className="text-xs text-gray-500 mt-1">Visit Us</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Community Banner */}
      <section className="max-w-6xl mx-auto px-4">
        <div className="gov-card p-8 md:p-12 text-center relative overflow-hidden bg-gradient-to-br from-orange-50 via-white to-green-50">
          <div className="absolute inset-0 bg-gov-gradient opacity-5"></div>
          
          <div className="relative z-10">
            <div className="mb-4">
              <p className="text-orange-600 font-bold text-xl italic mb-2">
                "Clean Environment, Healthy Future"
              </p>
              <p className="text-sm text-gray-600">Join the Wastify Community</p>
            </div>
            
            <h2 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-3">
              Join the Wastify Community
            </h2>
            <p className="text-gray-700 text-base mb-6 max-w-2xl mx-auto">
              Every report contributes to making our environment cleaner and greener. 
              Join thousands of users in creating a sustainable future.
            </p>
            
            <div className="flex flex-wrap justify-center gap-3 text-xs text-gray-600">
              <span className="bg-blue-50 px-3 py-1 rounded-full">🌱 Sustainable</span>
              <span className="bg-green-50 px-3 py-1 rounded-full">♻️ Recycling</span>
              <span className="bg-purple-50 px-3 py-1 rounded-full">🤝 Community</span>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}