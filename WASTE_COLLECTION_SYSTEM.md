# Waste Collection System - Architecture & Workflow Documentation

## 📋 Table of Contents
1. [System Overview](#system-overview)
2. [Data Flow & Architecture](#data-flow--architecture)
3. [Collection Workflow](#collection-workflow)
4. [Route Optimization System](#route-optimization-system)
5. [AI Verification System](#ai-verification-system)
6. [Database Schema](#database-schema)
7. [Key Components](#key-components)

---

## 🎯 System Overview

The Waste Collection System is a comprehensive platform that allows drivers and admins to efficiently collect waste by:
- Viewing available collection tasks
- Optimizing collection routes
- Navigating to collection points
- Verifying collections with AI
- Earning rewards for successful collections

---

## 📊 Data Flow & Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     WASTE COLLECTION FLOW                     │
└─────────────────────────────────────────────────────────────┘

1. USER REPORTS WASTE
   └─> Reports Table (status: 'pending')
   
2. DRIVER VIEWS TASKS
   └─> getWasteCollectionTasks() fetches pending reports
   └─> Geocoding converts addresses to coordinates
   └─> Tasks displayed in List/Map view
   
3. DRIVER OPTIMIZES ROUTE (Optional)
   └─> getDriverLocation() gets current GPS position
   └─> generateRouteOptions() creates 3 route strategies
   └─> Driver selects optimal route
   
4. DRIVER NAVIGATES TO TASK
   └─> handleNavigateToTask() opens Google Maps/Waze
   └─> Driver physically travels to location
   
5. DRIVER STARTS COLLECTION
   └─> updateTaskStatus(taskId, 'in_progress', driverId)
   └─> Task status changes: pending → in_progress
   
6. DRIVER COMPLETES COLLECTION
   └─> Opens verification modal
   └─> Uploads photo of collected waste
   
7. AI VERIFICATION
   └─> Gemini 2.5 Flash analyzes image
   └─> Checks: wasteTypeMatch, quantityMatch, confidence
   └─> If confidence > 70%: Verification successful
   
8. REWARD & SAVE
   └─> saveReward(userId, amount) - Awards points
   └─> saveCollectedWaste() - Records collection
   └─> updateTaskStatus(taskId, 'verified')
   └─> Task status: in_progress → verified
```

---

## 🔄 Collection Workflow

### **Phase 1: Task Discovery & Selection**

**Location**: `src/app/collect/page.tsx` (lines 52-109)

**Process**:
1. **User Authentication Check**
   - Fetches user from localStorage
   - Validates user role (driver/admin only)
   - Redirects if not authorized

2. **Task Loading**
   - Calls `getWasteCollectionTasks()` from database
   - Fetches all reports with status 'pending', 'in_progress', 'completed', 'verified'

3. **Geocoding**
   - Converts all task locations (addresses) to coordinates
   - Uses `geocodeAddress()` utility
   - Falls back to `parseLocation()` if geocoding fails
   - Stores in `geocodedTasks` Map for quick lookup

4. **UI Rendering**
   - Displays tasks in List or Map view
   - Supports search filtering
   - Pagination (5 items per page)

### **Phase 2: Route Optimization (Optional)**

**Location**: `src/app/collect/page.tsx` (lines 275-323)  
**Utility**: `src/utils/routeOptimization.ts`

**Process**:
1. **Get Driver Location**
   ```typescript
   const location = await getDriverLocation()
   // Uses browser Geolocation API
   // Returns: { lat: number, lng: number }
   ```

2. **Convert Tasks to Waste Points**
   ```typescript
   const wastePoints: WastePoint[] = pendingTasks.map(task => ({
     id: task.id,
     location: geocodedTasks.get(task.id) || parseLocation(task.location),
     wasteType: task.wasteType,
     amount: task.amount,
     priority: task.wasteType.toLowerCase().includes('hazardous') ? 10 : 5
   }))
   ```

3. **Generate Route Options**
   - **Nearest Neighbor Algorithm**: Finds closest unvisited point sequentially
   - **Priority-Based Route**: Collects high-priority waste first (hazardous = priority 10)
   - **Cluster-Based Route**: Groups nearby locations into quadrants, visits clusters efficiently
   
   Each route includes:
   - Total distance (meters)
   - Estimated duration (seconds)
   - Waypoints in order
   - Savings percentage vs random route
   - Quality score (85-95)

4. **Route Selection**
   - System auto-selects recommended route (highest score)
   - Driver can manually select different route
   - Visual map preview shows route path

### **Phase 3: Navigation**

**Location**: `src/app/collect/page.tsx` (lines 342-379)

**Features**:
1. **Individual Task Navigation**
   - **Google Maps**: Opens turn-by-turn directions
   - **Waze**: Opens Waze navigation app
   - Uses geocoded coordinates for accuracy

2. **Route Navigation**
   - Opens full optimized route in Google Maps
   - Includes all waypoints in sequence
   - Driver can follow route order

### **Phase 4: Collection Process**

**Location**: `src/app/collect/page.tsx` (lines 153-173, 656-714)

**Status Flow**:
```
pending → in_progress → completed → verified
```

**Step-by-Step**:

1. **Start Collection**
   ```typescript
   handleStatusChange(taskId, 'in_progress')
   // Updates Reports table
   // Sets collectorId to current driver
   // Task becomes "active"
   ```

2. **Complete Collection**
   - Driver clicks "Complete Collection"
   - Opens verification modal
   - Driver uploads photo of collected waste

3. **Image Upload**
   ```typescript
   handleImageUpload() → FileReader → base64 data
   // Image stored as data URL
   // Preview shown in modal
   ```

### **Phase 5: AI Verification**

**Location**: `src/app/collect/page.tsx` (lines 190-273)

**Technology**: Google Gemini 2.5 Flash (Multimodal AI)

**Process**:
1. **Image Preparation**
   ```typescript
   const base64Data = readFileAsBase64(verificationImage)
   // Extracts base64 from data URL
   ```

2. **AI Analysis**
   ```typescript
   const prompt = `
     Analyze this image and provide:
     1. Confirm if waste type matches: ${selectedTask.wasteType}
     2. Estimate if quantity matches: ${selectedTask.amount}
     3. Your confidence level (0-1)
     
     Respond in JSON format:
     {
       "wasteTypeMatch": true/false,
       "quantityMatch": true/false,
       "confidence": 0.0-1.0
     }
   `
   ```

3. **Verification Criteria**
   - ✅ `wasteTypeMatch === true`
   - ✅ `quantityMatch === true`
   - ✅ `confidence > 0.7` (70%)
   
   If all criteria met → **Verification Successful**

4. **Reward Calculation**
   ```typescript
   const earnedReward = Math.floor(Math.random() * 50) + 10
   // Random reward between 10-59 points
   ```

5. **Database Updates**
   - `saveReward(userId, earnedReward)` - Updates user balance
   - `saveCollectedWaste(reportId, collectorId, verificationResult)` - Records collection
   - `updateTaskStatus(taskId, 'verified')` - Marks task as verified

---

## 🗺️ Route Optimization System

### **Algorithm Details**

#### **1. Nearest Neighbor Algorithm**
```typescript
function nearestNeighborRoute(start, points)
```
- **Strategy**: Greedy algorithm - always goes to closest unvisited point
- **Use Case**: Minimizes total distance
- **Time Complexity**: O(n²)
- **Score**: 85

#### **2. Priority-Based Route**
```typescript
function priorityRoute(start, points)
```
- **Strategy**: Sorts by priority (descending), then by distance
- **Use Case**: Collects urgent/hazardous waste first
- **Priority Logic**:
  - Hazardous waste: priority = 10
  - Regular waste: priority = 5
- **Score**: 90

#### **3. Cluster-Based Route**
```typescript
function clusterRoute(start, points)
```
- **Strategy**: 
  1. Divides area into 4 quadrants (NE, NW, SE, SW)
  2. Groups points by quadrant
  3. Visits clusters in order of proximity
  4. Uses nearest neighbor within each cluster
- **Use Case**: Most efficient overall
- **Score**: 95 (Recommended)

### **Distance Calculation**
- **Haversine Formula**: Calculates great-circle distance between two coordinates
- **Accuracy**: Accounts for Earth's curvature
- **Returns**: Distance in meters

### **Duration Estimation**
```typescript
const avgSpeed = 30000 / 3600 // 30 km/h in m/s
const duration = totalDistance / avgSpeed // seconds
```
- Assumes average urban driving speed of 30 km/h
- Includes time for collection stops

---

## 🤖 AI Verification System

### **Model**: Google Gemini 2.5 Flash
- **Type**: Multimodal (text + image)
- **Input**: Base64 encoded image + text prompt
- **Output**: JSON with verification results

### **Verification Logic**
```typescript
if (
  parsedResult.wasteTypeMatch && 
  parsedResult.quantityMatch && 
  parsedResult.confidence > 0.7
) {
  // ✅ SUCCESS
  // - Update status to 'verified'
  // - Award reward points
  // - Save collection record
} else {
  // ❌ FAILURE
  // - Show error message
  // - Allow retry
}
```

### **Confidence Thresholds**
- **High Confidence (>70%)**: Verification passes
- **Medium Confidence (50-70%)**: May require manual review
- **Low Confidence (<50%)**: Verification fails

---

## 💾 Database Schema

### **Reports Table** (Source of Collection Tasks)
```typescript
{
  id: number (Primary Key)
  userId: number (Foreign Key → Users.id)
  location: string (Address or coordinates)
  wasteType: string (e.g., "Plastic", "Organic")
  amount: string (e.g., "10 KG")
  imageUrl: string (Optional)
  status: 'pending' | 'in_progress' | 'completed' | 'verified'
  collectorId: number (Foreign Key → Users.id, nullable)
  createdAt: timestamp
}
```

### **CollectedWastes Table** (Collection Records)
```typescript
{
  id: number (Primary Key)
  reportId: number (Foreign Key → Reports.id)
  collectorId: number (Foreign Key → Users.id)
  collectionDate: timestamp
  status: 'collected' | 'verified'
}
```

### **Rewards Table** (User Points)
```typescript
{
  id: number (Primary Key)
  userId: number (Foreign Key → Users.id)
  amount: number (Points earned)
  type: string (e.g., 'collection', 'report')
  createdAt: timestamp
}
```

---

## 🧩 Key Components

### **1. CollectPage Component** (`src/app/collect/page.tsx`)
- **Main Component**: 928 lines
- **State Management**: 15+ state variables
- **Key Functions**:
  - `fetchUserAndTasks()` - Initial data load
  - `handleStatusChange()` - Update task status
  - `handleOptimizeRoute()` - Route optimization
  - `handleVerify()` - AI verification
  - `handleNavigateToTask()` - Individual navigation
  - `handleRouteNavigation()` - Route navigation

### **2. RouteMap Component** (`src/components/RouteMap.tsx`)
- **Library**: React Leaflet
- **Features**:
  - Interactive map with markers
  - Route polyline visualization
  - Driver location marker
  - Task location markers (color-coded)
  - Auto-fit bounds

### **3. Route Optimization Utility** (`src/utils/routeOptimization.ts`)
- **Algorithms**: 3 different route strategies
- **Functions**:
  - `calculateDistance()` - Haversine formula
  - `generateRouteOptions()` - Main route generator
  - `formatDistance()` - Display formatting
  - `formatDuration()` - Time formatting
  - `getDriverLocation()` - Browser geolocation

### **4. Geocoding Utility** (`src/utils/geocoding.ts`)
- **Functions**:
  - `geocodeAddress()` - Address → Coordinates
  - `getGoogleMapsNavigationUrl()` - Google Maps link
  - `getWazeNavigationUrl()` - Waze link
  - `getGoogleMapsRouteUrl()` - Multi-waypoint route

---

## 📈 Status Lifecycle

```
┌─────────┐
│ pending │  ← Initial state (waste reported by user)
└────┬────┘
     │
     │ Driver clicks "Start Collection"
     ▼
┌──────────────┐
│ in_progress  │  ← Driver assigned, actively collecting
└────┬─────────┘
     │
     │ Driver clicks "Complete Collection"
     │ Uploads verification image
     │
     ▼
┌──────────────┐
│  completed   │  ← Collection done, awaiting verification
└────┬─────────┘
     │
     │ AI Verification (Gemini 2.5 Flash)
     │ Checks: type match, quantity match, confidence > 70%
     │
     ▼
┌──────────────┐
│   verified   │  ← Successfully verified, reward awarded
└──────────────┘
```

---

## 🔑 Key Features

### **1. Dual View Modes**
- **List View**: Card-based task list with pagination
- **Map View**: Interactive map showing all collection points

### **2. Smart Route Optimization**
- 3 different algorithms
- Visual route preview
- Distance, duration, and savings calculations
- One-click navigation to Google Maps

### **3. Individual Task Navigation**
- Google Maps integration
- Waze integration
- Direct navigation to specific tasks

### **4. AI-Powered Verification**
- Gemini 2.5 Flash model
- Image analysis
- Type and quantity matching
- Confidence scoring

### **5. Real-time Status Updates**
- Status badges with color coding
- Dynamic button states
- Real-time task state management

---

## 🛠️ Technical Stack

- **Frontend**: Next.js 14, React 18, TypeScript
- **Maps**: Leaflet, React-Leaflet
- **AI**: Google Gemini 2.5 Flash API
- **Database**: PostgreSQL with Drizzle ORM
- **Styling**: Tailwind CSS
- **Navigation**: Google Maps API, Waze API

---

## 📝 Current Implementation Status

✅ **Completed**:
- Task listing and filtering
- Route optimization algorithms
- Interactive map visualization
- Navigation integration (Google Maps/Waze)
- AI verification with Gemini
- Status management
- Reward system
- Geocoding utilities

⚠️ **Improvements Needed**:
- Real geocoding API integration (currently using fallback)
- Real-time route updates
- Driver location tracking
- Advanced clustering algorithms
- Multi-driver coordination
- Real-time notifications

---

This system provides a complete end-to-end waste collection workflow with intelligent route optimization and AI-powered verification.





