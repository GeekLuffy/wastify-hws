/**
 * Predictive Analysis for Collection Scheduling
 * Uses historical data and ML-like algorithms to predict:
 * - Optimal collection times
 * - Collection frequency needs
 * - Route efficiency predictions
 * - Workload forecasting
 */

import { getWasteCollectionTasks, getRecentReports } from './db/actions';
import { type Location } from './geocoding';
import { calculateDistance } from './routeOptimization';

interface HistoricalData {
  reportId: number;
  location: string;
  wasteType: string;
  amount: string;
  createdAt: Date;
  collectedAt?: Date;
  collectionDuration?: number; // hours between report and collection
}

interface PredictionResult {
  optimalCollectionTime: Date;
  urgencyScore: number; // 0-100
  estimatedCollectionDuration: number; // minutes
  recommendedDriverCount: number;
  confidence: number; // 0-1
}

/**
 * Analyze historical collection patterns
 */
async function analyzeHistoricalPatterns(): Promise<{
  averageCollectionTime: number;
  wasteTypePatterns: Record<string, number>;
  locationPatterns: Record<string, number>;
}> {
  try {
    const recentReports = await getRecentReports(1000);
    const tasks = await getWasteCollectionTasks(1000);

    // Calculate average collection time
    const collectionTimes: number[] = [];
    const wasteTypeCounts: Record<string, number> = {};
    const locationCounts: Record<string, number> = {};

    tasks.forEach(task => {
      if (task.status === 'verified' || task.status === 'completed') {
        // Count waste types
        wasteTypeCounts[task.wasteType] = (wasteTypeCounts[task.wasteType] || 0) + 1;

        // Count locations (normalize by area)
        const locationKey = task.location.split(',')[0].trim(); // Use first part of address
        locationCounts[locationKey] = (locationCounts[locationKey] || 0) + 1;
      }
    });

    const averageCollectionTime = collectionTimes.length > 0
      ? collectionTimes.reduce((a, b) => a + b, 0) / collectionTimes.length
      : 24; // Default: 24 hours

    return {
      averageCollectionTime,
      wasteTypePatterns: wasteTypeCounts,
      locationPatterns: locationCounts
    };
  } catch (error) {
    console.error('Error analyzing historical patterns:', error);
    return {
      averageCollectionTime: 24,
      wasteTypePatterns: {},
      locationPatterns: {}
    };
  }
}

/**
 * Predict optimal collection time for a new report
 */
export async function predictOptimalCollectionTime(
  reportId: number,
  location: string,
  wasteType: string,
  amount: string,
  createdAt: Date,
  fillLevel?: number
): Promise<PredictionResult> {
  const patterns = await analyzeHistoricalPatterns();

  // Base prediction: average collection time
  let optimalHours = patterns.averageCollectionTime;

  // Adjust based on waste type patterns
  const wasteTypeFrequency = patterns.wasteTypePatterns[wasteType] || 0;
  if (wasteTypeFrequency > 50) {
    // Common waste type - faster collection expected
    optimalHours *= 0.8;
  } else if (wasteTypeFrequency < 10) {
    // Rare waste type - may take longer
    optimalHours *= 1.2;
  }

  // Adjust based on location patterns
  const locationKey = location.split(',')[0].trim();
  const locationFrequency = patterns.locationPatterns[locationKey] || 0;
  if (locationFrequency > 20) {
    // High-frequency location - faster collection
    optimalHours *= 0.9;
  }

  // Adjust based on amount
  const amountMatch = amount.match(/(\d+(\.\d+)?)/);
  if (amountMatch) {
    const amountValue = parseFloat(amountMatch[0]);
    if (amountValue > 100) {
      optimalHours *= 0.7; // Large amounts collected faster (priority)
    } else if (amountValue < 10) {
      optimalHours *= 1.1; // Small amounts may wait longer
    }
  }

  // Adjust based on fill level (major factor)
  if (fillLevel !== undefined) {
    if (fillLevel >= 90) {
      optimalHours *= 0.3; // Overflowing - urgent (collect within hours)
    } else if (fillLevel >= 75) {
      optimalHours *= 0.5; // Nearly full - high priority
    } else if (fillLevel >= 50) {
      optimalHours *= 0.7; // Half full - medium priority
    } else if (fillLevel < 25) {
      optimalHours *= 1.3; // Low fill - can wait longer
    }
  }

  // Calculate urgency score (0-100)
  const hoursSinceReport = (Date.now() - createdAt.getTime()) / (1000 * 60 * 60);
  let urgencyScore = Math.min(100, (hoursSinceReport / optimalHours) * 50);
  
  // Boost urgency for hazardous waste
  if (wasteType.toLowerCase().includes('hazardous') || 
      wasteType.toLowerCase().includes('electronic')) {
    urgencyScore = Math.min(100, urgencyScore + 30);
  }

  // Boost urgency based on fill level
  if (fillLevel !== undefined) {
    if (fillLevel >= 90) {
      urgencyScore = Math.min(100, urgencyScore + 40); // Overflowing - very urgent
    } else if (fillLevel >= 75) {
      urgencyScore = Math.min(100, urgencyScore + 25); // Nearly full - urgent
    } else if (fillLevel >= 50) {
      urgencyScore = Math.min(100, urgencyScore + 10); // Half full - moderate urgency
    }
  }

  // Estimate collection duration (based on amount and location)
  let estimatedDuration = 15; // Base: 15 minutes
  if (amountMatch) {
    const amountValue = parseFloat(amountMatch[0]);
    estimatedDuration += Math.floor(amountValue / 10); // +1 min per 10kg
  }

  // Recommend driver count (based on amount and urgency)
  let recommendedDriverCount = 1;
  if (amountMatch) {
    const amountValue = parseFloat(amountMatch[0]);
    if (amountValue > 200) recommendedDriverCount = 2;
    if (amountValue > 500) recommendedDriverCount = 3;
  }
  if (urgencyScore > 80) recommendedDriverCount = Math.max(recommendedDriverCount, 2);

  const optimalCollectionTime = new Date(createdAt.getTime() + optimalHours * 60 * 60 * 1000);
  
  // Confidence based on data availability
  const confidence = Math.min(1, (wasteTypeFrequency + locationFrequency) / 100);

  return {
    optimalCollectionTime,
    urgencyScore: Math.round(urgencyScore),
    estimatedCollectionDuration: Math.round(estimatedDuration),
    recommendedDriverCount,
    confidence: Math.max(0.3, confidence) // Minimum 30% confidence
  };
}

/**
 * Predict collection frequency needs for a location
 */
export async function predictCollectionFrequency(
  location: string,
  historicalReports: HistoricalData[]
): Promise<{
  recommendedFrequency: 'daily' | 'weekly' | 'biweekly' | 'monthly';
  confidence: number;
  nextCollectionDate: Date;
}> {
  // Filter reports for this location
  const locationReports = historicalReports.filter(r => 
    r.location.toLowerCase().includes(location.toLowerCase()) ||
    location.toLowerCase().includes(r.location.toLowerCase())
  );

  if (locationReports.length < 3) {
    // Not enough data - default recommendation
    return {
      recommendedFrequency: 'weekly',
      confidence: 0.3,
      nextCollectionDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
    };
  }

  // Calculate average time between reports
  const timeDifferences: number[] = [];
  for (let i = 1; i < locationReports.length; i++) {
    const diff = locationReports[i].createdAt.getTime() - locationReports[i - 1].createdAt.getTime();
    timeDifferences.push(diff / (1000 * 60 * 60 * 24)); // Convert to days
  }

  const averageDays = timeDifferences.reduce((a, b) => a + b, 0) / timeDifferences.length;

  let recommendedFrequency: 'daily' | 'weekly' | 'biweekly' | 'monthly';
  if (averageDays <= 2) {
    recommendedFrequency = 'daily';
  } else if (averageDays <= 7) {
    recommendedFrequency = 'weekly';
  } else if (averageDays <= 14) {
    recommendedFrequency = 'biweekly';
  } else {
    recommendedFrequency = 'monthly';
  }

  const confidence = Math.min(1, locationReports.length / 20); // More data = higher confidence

  const nextCollectionDate = new Date(Date.now() + averageDays * 24 * 60 * 60 * 1000);

  return {
    recommendedFrequency,
    confidence: Math.max(0.3, confidence),
    nextCollectionDate
  };
}

/**
 * Forecast workload for drivers
 */
export async function forecastDriverWorkload(
  daysAhead: number = 7
): Promise<{
  date: Date;
  estimatedTasks: number;
  estimatedDuration: number; // minutes
}[]> {
  const patterns = await analyzeHistoricalPatterns();
  const recentReports = await getRecentReports(100);

  // Calculate average tasks per day
  const tasksPerDay = recentReports.length / 30; // Assuming 30 days of data

  const forecast: Array<{
    date: Date;
    estimatedTasks: number;
    estimatedDuration: number;
  }> = [];

  for (let i = 0; i < daysAhead; i++) {
    const date = new Date();
    date.setDate(date.getDate() + i);

    // Adjust for day of week (weekends may have different patterns)
    let dayMultiplier = 1;
    const dayOfWeek = date.getDay();
    if (dayOfWeek === 0 || dayOfWeek === 6) {
      dayMultiplier = 0.7; // Fewer tasks on weekends
    }

    const estimatedTasks = Math.round(tasksPerDay * dayMultiplier);
    const estimatedDuration = estimatedTasks * 30; // 30 minutes per task average

    forecast.push({
      date,
      estimatedTasks,
      estimatedDuration
    });
  }

  return forecast;
}

