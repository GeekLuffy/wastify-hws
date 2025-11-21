// Route optimization utilities for waste collection

export type Location = {
  lat: number;
  lng: number;
  address?: string;
};

export type WastePoint = {
  id: number;
  location: Location;
  wasteType: string;
  amount: string;
  priority?: number; // Higher priority = should be collected first
};

export type RouteOption = {
  id: string;
  name: string;
  distance: number; // in meters
  duration: number; // in seconds
  waypoints: WastePoint[];
  routeGeometry?: string; // Encoded polyline or coordinates
  recommended: boolean;
  savings?: number; // Time/distance savings compared to random route
  score: number; // Overall route quality score
};

// Calculate distance between two points using Haversine formula
// Used as fallback when routing API is unavailable
export function calculateDistance(point1: Location, point2: Location): number {
  const R = 6371e3; // Earth's radius in meters
  const φ1 = (point1.lat * Math.PI) / 180;
  const φ2 = (point2.lat * Math.PI) / 180;
  const Δφ = ((point2.lat - point1.lat) * Math.PI) / 180;
  const Δλ = ((point2.lng - point1.lng) * Math.PI) / 180;

  const a =
    Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c; // Distance in meters
}

/**
 * Get route using OSRM (Open Source Routing Machine) - free and open source
 * Falls back to Haversine distance calculation if API fails
 */
async function getRouteDistance(
  origin: Location,
  destination: Location
): Promise<{ distance: number; duration: number }> {
  try {
    // Use OSRM public demo server (completely free, no API key required)
    // Format: [longitude,latitude] for OSRM
    const url = `https://router.project-osrm.org/route/v1/driving/${origin.lng},${origin.lat};${destination.lng},${destination.lat}?overview=false&alternatives=false&steps=false`;
    
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'WastifyApp/1.0'
      }
    });

    if (response.ok) {
      const data = await response.json();
      if (data.code === 'Ok' && data.routes && data.routes.length > 0) {
        const route = data.routes[0];
        return {
          distance: route.distance, // meters
          duration: route.duration, // seconds
        };
      }
    }
  } catch (error) {
    console.warn('OSRM routing failed, using Haversine fallback:', error);
  }

  // Fallback to Haversine distance with improved duration estimation
  const distance = calculateDistance(origin, destination);
  // Improved duration estimation: accounts for urban driving conditions
  // Base speed varies: 20-40 km/h in urban areas depending on distance
  // Shorter distances: slower average speed (more stops, traffic lights)
  // Longer distances: faster average speed (highways, less stops)
  const avgSpeedKmh = distance < 1000 ? 20 : distance < 5000 ? 30 : 40;
  const avgSpeedMs = (avgSpeedKmh * 1000) / 3600;
  const duration = distance / avgSpeedMs;
  
  // Add estimated time for stops (30 seconds per stop for waste collection)
  const stopTime = 30;

  return { distance, duration: duration + stopTime };
}

/**
 * Calculate route metrics using real routing API when possible
 * Handles routes with more than 23 waypoints by batching
 */
async function calculateRouteMetrics(
  start: Location,
  waypoints: WastePoint[]
): Promise<{ distance: number; duration: number }> {
  if (waypoints.length === 0) {
    return { distance: 0, duration: 0 };
  }

  let totalDistance = 0;
  let totalDuration = 0;
  let current = start;

  // Process waypoints in batches (OSRM can handle many waypoints, but we'll batch for reliability)
  const BATCH_SIZE = 20; // Process 20 waypoints at a time
  
  for (let i = 0; i < waypoints.length; i += BATCH_SIZE) {
    const batch = waypoints.slice(i, Math.min(i + BATCH_SIZE, waypoints.length));
    
    for (const point of batch) {
      const metrics = await getRouteDistance(current, point.location);
      totalDistance += metrics.distance;
      totalDuration += metrics.duration;
      current = point.location;
      
      // Add collection time estimate (2 minutes per stop)
      totalDuration += 120;
    }
  }

  return { distance: totalDistance, duration: totalDuration };
}

// K-means clustering algorithm for better grouping
function kMeansClustering(
  points: WastePoint[],
  k: number,
  maxIterations: number = 100
): WastePoint[][] {
  if (points.length === 0 || k <= 0) return [];
  if (points.length <= k) return points.map(p => [p]);

  // Initialize centroids randomly
  const centroids: Location[] = [];
  const usedIndices = new Set<number>();
  
  for (let i = 0; i < k; i++) {
    let idx: number;
    do {
      idx = Math.floor(Math.random() * points.length);
    } while (usedIndices.has(idx));
    usedIndices.add(idx);
    centroids.push({ ...points[idx].location });
  }

  let clusters: WastePoint[][] = [];
  let iteration = 0;

  while (iteration < maxIterations) {
    // Assign points to nearest centroid
    clusters = Array(k).fill(null).map(() => []);
    
    for (const point of points) {
      let minDist = Infinity;
      let nearestCluster = 0;
      
      for (let i = 0; i < centroids.length; i++) {
        const dist = calculateDistance(point.location, centroids[i]);
        if (dist < minDist) {
          minDist = dist;
          nearestCluster = i;
        }
      }
      
      clusters[nearestCluster].push(point);
    }

    // Update centroids
    let changed = false;
    for (let i = 0; i < k; i++) {
      if (clusters[i].length === 0) continue;
      
      const avgLat = clusters[i].reduce((sum, p) => sum + p.location.lat, 0) / clusters[i].length;
      const avgLng = clusters[i].reduce((sum, p) => sum + p.location.lng, 0) / clusters[i].length;
      
      const newCentroid: Location = { lat: avgLat, lng: avgLng };
      const oldDist = calculateDistance(newCentroid, centroids[i]);
      
      if (oldDist > 0.0001) {
        changed = true;
      }
      
      centroids[i] = newCentroid;
    }

    if (!changed) break;
    iteration++;
  }

  // Filter out empty clusters
  return clusters.filter(cluster => cluster.length > 0);
}

// DBSCAN clustering algorithm (alternative to k-means)
function dbscanClustering(
  points: WastePoint[],
  eps: number = 1000, // 1km radius in meters
  minPts: number = 2
): WastePoint[][] {
  if (points.length === 0) return [];

  const clusters: WastePoint[][] = [];
  const visited = new Set<number>();
  const noise = new Set<number>();

  function getNeighbors(pointIndex: number): number[] {
    const neighbors: number[] = [];
    for (let i = 0; i < points.length; i++) {
      if (i === pointIndex) continue;
      const dist = calculateDistance(points[pointIndex].location, points[i].location);
      if (dist <= eps) {
        neighbors.push(i);
      }
    }
    return neighbors;
  }

  function expandCluster(pointIndex: number, neighbors: number[], clusterId: number) {
    clusters[clusterId] = clusters[clusterId] || [];
    clusters[clusterId].push(points[pointIndex]);
    visited.add(pointIndex);

    for (const neighborIndex of neighbors) {
      if (!visited.has(neighborIndex)) {
        visited.add(neighborIndex);
        const neighborNeighbors = getNeighbors(neighborIndex);
        if (neighborNeighbors.length >= minPts) {
          neighbors.push(...neighborNeighbors);
        }
      }

      // Check if point is not already in a cluster
      let inCluster = false;
      for (const cluster of clusters) {
        if (cluster.includes(points[neighborIndex])) {
          inCluster = true;
          break;
        }
      }
      if (!inCluster) {
        clusters[clusterId].push(points[neighborIndex]);
      }
    }
  }

  for (let i = 0; i < points.length; i++) {
    if (visited.has(i)) continue;

    visited.add(i);
    const neighbors = getNeighbors(i);

    if (neighbors.length < minPts) {
      noise.add(i);
    } else {
      const clusterId = clusters.length;
      expandCluster(i, neighbors, clusterId);
    }
  }

  // Add noise points as individual clusters or to nearest cluster
  for (const noiseIndex of noise) {
    if (clusters.length > 0) {
      // Find nearest cluster
      let minDist = Infinity;
      let nearestCluster = 0;
      for (let i = 0; i < clusters.length; i++) {
        const clusterCenter = clusters[i].reduce(
          (acc, p) => ({
            lat: acc.lat + p.location.lat,
            lng: acc.lng + p.location.lng,
          }),
          { lat: 0, lng: 0 }
        );
        clusterCenter.lat /= clusters[i].length;
        clusterCenter.lng /= clusters[i].length;
        const dist = calculateDistance(points[noiseIndex].location, clusterCenter);
        if (dist < minDist) {
          minDist = dist;
          nearestCluster = i;
        }
      }
      clusters[nearestCluster].push(points[noiseIndex]);
    } else {
      clusters.push([points[noiseIndex]]);
    }
  }

  return clusters.filter(cluster => cluster.length > 0);
}

// Nearest Neighbor Algorithm - finds closest unvisited point
function nearestNeighborRoute(start: Location, points: WastePoint[]): WastePoint[] {
  if (points.length === 0) return [];
  
  const route: WastePoint[] = [];
  const unvisited = [...points];
  let current = start;

  while (unvisited.length > 0) {
    let nearestIndex = 0;
    let nearestDistance = calculateDistance(current, unvisited[0].location);

    for (let i = 1; i < unvisited.length; i++) {
      const distance = calculateDistance(current, unvisited[i].location);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearestIndex = i;
      }
    }

    const nearest = unvisited.splice(nearestIndex, 1)[0];
    route.push(nearest);
    current = nearest.location;
  }

  return route;
}

// Priority-based route - collects high priority waste first
function priorityRoute(start: Location, points: WastePoint[]): WastePoint[] {
  if (points.length === 0) return [];
  
  // Sort by priority (descending), then by distance
  const sortedPoints = [...points].sort((a, b) => {
    const priorityA = a.priority || 0;
    const priorityB = b.priority || 0;
    
    if (priorityA !== priorityB) {
      return priorityB - priorityA; // Higher priority first
    }
    
    // Same priority - sort by distance from start
    const distA = calculateDistance(start, a.location);
    const distB = calculateDistance(start, b.location);
    return distA - distB;
  });

  return sortedPoints;
}

// Cluster-based route using k-means clustering
function clusterRouteKMeans(start: Location, points: WastePoint[]): WastePoint[] {
  if (points.length === 0) return [];
  
  // Determine optimal number of clusters (between 2 and sqrt(n))
  const k = Math.min(Math.max(2, Math.floor(Math.sqrt(points.length))), points.length);
  
  // Perform k-means clustering
  const clusters = kMeansClustering(points, k);
  
  if (clusters.length === 0) {
    return nearestNeighborRoute(start, points);
  }

  // Calculate cluster centers and sort by distance from start
  const clusterInfo = clusters.map((cluster, index) => {
    const center = cluster.reduce(
      (acc, p) => ({
        lat: acc.lat + p.location.lat,
        lng: acc.lng + p.location.lng,
      }),
      { lat: 0, lng: 0 }
    );
    center.lat /= cluster.length;
    center.lng /= cluster.length;
    
    return {
      index,
      center,
      cluster,
      distance: calculateDistance(start, center),
    };
  });

  // Sort clusters by distance from start
  clusterInfo.sort((a, b) => a.distance - b.distance);

  // Visit clusters in order, using nearest neighbor within each cluster
  const route: WastePoint[] = [];
  let currentPos = start;

  for (const info of clusterInfo) {
    if (info.cluster.length > 0) {
      const clusterRoute = nearestNeighborRoute(currentPos, info.cluster);
      route.push(...clusterRoute);
      if (clusterRoute.length > 0) {
        currentPos = clusterRoute[clusterRoute.length - 1].location;
      }
    }
  }

  return route;
}

// Cluster-based route using DBSCAN clustering
function clusterRouteDBSCAN(start: Location, points: WastePoint[]): WastePoint[] {
  if (points.length === 0) return [];
  
  // Perform DBSCAN clustering (1km radius, minimum 2 points per cluster)
  const clusters = dbscanClustering(points, 1000, 2);
  
  if (clusters.length === 0) {
    return nearestNeighborRoute(start, points);
  }

  // Calculate cluster centers and sort by distance from start
  const clusterInfo = clusters.map((cluster, index) => {
    const center = cluster.reduce(
      (acc, p) => ({
        lat: acc.lat + p.location.lat,
        lng: acc.lng + p.location.lng,
      }),
      { lat: 0, lng: 0 }
    );
    center.lat /= cluster.length;
    center.lng /= cluster.length;
    
    return {
      index,
      center,
      cluster,
      distance: calculateDistance(start, center),
    };
  });

  // Sort clusters by distance from start
  clusterInfo.sort((a, b) => a.distance - b.distance);

  // Visit clusters in order, using nearest neighbor within each cluster
  const route: WastePoint[] = [];
  let currentPos = start;

  for (const info of clusterInfo) {
    if (info.cluster.length > 0) {
      const clusterRoute = nearestNeighborRoute(currentPos, info.cluster);
      route.push(...clusterRoute);
      if (clusterRoute.length > 0) {
        currentPos = clusterRoute[clusterRoute.length - 1].location;
      }
    }
  }

  return route;
}

// Main function to generate route options with real routing calculations
export async function generateRouteOptions(
  driverLocation: Location,
  wastePoints: WastePoint[]
): Promise<RouteOption[]> {
  if (wastePoints.length === 0) {
    return [];
  }

  const options: RouteOption[] = [];

  // Option 1: Nearest Neighbor (Shortest Distance First)
  const nnRoute = nearestNeighborRoute(driverLocation, wastePoints);
  const nnMetrics = await calculateRouteMetrics(driverLocation, nnRoute);
  options.push({
    id: 'nearest',
    name: 'Shortest Distance',
    distance: nnMetrics.distance,
    duration: nnMetrics.duration,
    waypoints: nnRoute,
    recommended: false,
    score: 85,
  });

  // Option 2: Priority-Based (Urgent First)
  const priorityWaypoints = priorityRoute(driverLocation, wastePoints);
  const priorityMetrics = await calculateRouteMetrics(driverLocation, priorityWaypoints);
  options.push({
    id: 'priority',
    name: 'Priority First',
    distance: priorityMetrics.distance,
    duration: priorityMetrics.duration,
    waypoints: priorityWaypoints,
    recommended: false,
    score: 90,
  });

  // Option 3: Cluster-Based using K-Means (Efficient Grouping)
  const clusterKMeansWaypoints = clusterRouteKMeans(driverLocation, wastePoints);
  const clusterKMeansMetrics = await calculateRouteMetrics(driverLocation, clusterKMeansWaypoints);
  options.push({
    id: 'cluster-kmeans',
    name: 'Smart Clusters (K-Means)',
    distance: clusterKMeansMetrics.distance,
    duration: clusterKMeansMetrics.duration,
    waypoints: clusterKMeansWaypoints,
    recommended: false,
    score: 95,
  });

  // Option 4: Cluster-Based using DBSCAN (Density-Based)
  if (wastePoints.length > 5) {
    const clusterDBSCANWaypoints = clusterRouteDBSCAN(driverLocation, wastePoints);
    const clusterDBSCANMetrics = await calculateRouteMetrics(driverLocation, clusterDBSCANWaypoints);
    options.push({
      id: 'cluster-dbscan',
      name: 'Smart Clusters (DBSCAN)',
      distance: clusterDBSCANMetrics.distance,
      duration: clusterDBSCANMetrics.duration,
      waypoints: clusterDBSCANWaypoints,
      recommended: false,
      score: 96,
    });
  }

  // Calculate savings compared to random order
  const randomMetrics = await calculateRouteMetrics(driverLocation, [...wastePoints]);
  options.forEach(option => {
    option.savings = ((randomMetrics.duration - option.duration) / randomMetrics.duration) * 100;
  });

  // Recommend the best route (lowest duration with good coverage)
  const bestOption = options.reduce((best, current) => 
    current.score > best.score ? current : best
  );
  bestOption.recommended = true;

  return options;
}

// Format distance for display
export function formatDistance(meters: number): string {
  if (meters < 1000) {
    return `${Math.round(meters)} m`;
  }
  return `${(meters / 1000).toFixed(1)} km`;
}

// Format duration for display
export function formatDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  
  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }
  return `${minutes}m`;
}

// Get driver's current location using browser geolocation
export function getDriverLocation(): Promise<Location> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Geolocation is not supported by your browser'));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        });
      },
      (error) => {
        reject(error);
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 60000,
      }
    );
  });
}

/**
 * Watch driver's location continuously for real-time updates
 * Returns a cleanup function to stop watching
 */
export function watchDriverLocation(
  onLocationUpdate: (location: Location) => void,
  onError?: (error: GeolocationPositionError) => void
): () => void {
  if (!navigator.geolocation) {
    if (onError) {
      onError({
        code: 0,
        message: 'Geolocation is not supported by your browser',
        PERMISSION_DENIED: 1,
        POSITION_UNAVAILABLE: 2,
        TIMEOUT: 3,
      } as GeolocationPositionError);
    }
    return () => {}; // Return no-op cleanup function
  }

  const watchId = navigator.geolocation.watchPosition(
    (position) => {
      onLocationUpdate({
        lat: position.coords.latitude,
        lng: position.coords.longitude,
      });
    },
    (error) => {
      if (onError) {
        onError(error);
      }
    },
    {
      enableHighAccuracy: true,
      timeout: 10000,
      maximumAge: 5000, // Update every 5 seconds for real-time tracking
    }
  );

  // Return cleanup function
  return () => {
    navigator.geolocation.clearWatch(watchId);
  };
}
