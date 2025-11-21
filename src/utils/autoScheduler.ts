/**
 * Automatic Scheduling System for Waste Collection
 * Automatically assigns collection tasks to drivers based on:
 * - Driver location proximity
 * - Driver workload
 * - Task priority
 * - Historical performance
 */

import { getWasteCollectionTasks, updateTaskStatus, getAllUsers } from './db/actions';
import { getUserRole } from './roles';
import { geocodeAddress, type Location } from './geocoding';
import { calculateDistance } from './routeOptimization';

interface Driver {
  id: number;
  email: string;
  name: string;
  currentLocation?: Location;
  activeTasks: number;
  completedTasks: number;
  averageRating: number;
}

interface Task {
  id: number;
  location: string;
  latitude?: string | null;
  longitude?: string | null;
  wasteType: string;
  amount: string;
  status: string;
  createdAt: Date;
  priority: number;
  fillLevel?: number; // Bin fill level percentage (0-100)
}

/**
 * Calculate task priority based on:
 * - Waste type (hazardous = higher priority)
 * - Time since report (older = higher priority)
 * - Amount (larger = higher priority)
 * - Bin fill level (higher fill = higher priority)
 */
function calculateTaskPriority(task: Task): number {
  let priority = 5; // Base priority

  // Hazardous waste gets higher priority
  const wasteType = task.wasteType.toLowerCase();
  if (wasteType.includes('hazardous') || wasteType.includes('electronic') || wasteType.includes('battery')) {
    priority += 5;
  }

  // Bin fill level is a major priority factor
  if (task.fillLevel !== undefined) {
    if (task.fillLevel >= 90) priority += 8; // Overflowing - urgent
    else if (task.fillLevel >= 75) priority += 6; // Nearly full - high priority
    else if (task.fillLevel >= 50) priority += 3; // Half full - medium priority
    else if (task.fillLevel >= 25) priority += 1; // Quarter full - low priority
    // 0-25% gets no bonus (low priority)
  }

  // Older reports get higher priority (urgency increases with time)
  const hoursSinceReport = (Date.now() - new Date(task.createdAt).getTime()) / (1000 * 60 * 60);
  if (hoursSinceReport > 48) priority += 3;
  else if (hoursSinceReport > 24) priority += 2;
  else if (hoursSinceReport > 12) priority += 1;

  // Larger amounts get slightly higher priority
  const amountMatch = task.amount.match(/(\d+(\.\d+)?)/);
  if (amountMatch) {
    const amount = parseFloat(amountMatch[0]);
    if (amount > 100) priority += 2;
    else if (amount > 50) priority += 1;
  }

  return priority;
}

/**
 * Get driver's current location (if available)
 * In a real system, this would come from GPS tracking
 */
async function getDriverLocation(driverId: number): Promise<Location | null> {
  // TODO: Implement GPS tracking integration
  // For now, return null (will use task location as fallback)
  return null;
}

/**
 * Calculate driver score for task assignment
 * Higher score = better match
 */
function calculateDriverScore(
  driver: Driver,
  task: Task,
  taskLocation: Location
): number {
  let score = 100;

  // Distance penalty (closer = better)
  if (driver.currentLocation) {
    const distance = calculateDistance(driver.currentLocation, taskLocation);
    // Penalize by distance (1 point per 100m)
    score -= distance / 100;
  }

  // Workload penalty (fewer active tasks = better)
  score -= driver.activeTasks * 10;

  // Performance bonus (higher completion rate = better)
  if (driver.completedTasks > 0) {
    const completionRate = driver.completedTasks / (driver.completedTasks + driver.activeTasks);
    score += completionRate * 20;
  }

  // Rating bonus
  score += driver.averageRating * 5;

  return Math.max(0, score);
}

/**
 * Automatically assign pending tasks to available drivers
 */
export async function autoScheduleTasks(): Promise<{
  assigned: number;
  failed: number;
  details: Array<{ taskId: number; driverId: number; reason: string }>;
}> {
  const results = {
    assigned: 0,
    failed: 0,
    details: [] as Array<{ taskId: number; driverId: number; reason: string }>
  };

  try {
    // Get all pending tasks
    const allTasks = await getWasteCollectionTasks(100);
    const pendingTasks = allTasks.filter(task => task.status === 'pending') as Task[];

    if (pendingTasks.length === 0) {
      return results;
    }

    // Get all drivers
    const allUsers = await getAllUsers();
    const drivers: Driver[] = allUsers
      .filter(user => {
        const role = getUserRole(user);
        return role === 'driver' || role === 'admin';
      })
      .map(user => ({
        id: user.id,
        email: user.email,
        name: user.name,
        activeTasks: 0, // TODO: Count active tasks from database
        completedTasks: 0, // TODO: Count completed tasks from database
        averageRating: 4.5 // TODO: Calculate from ratings
      }));

    if (drivers.length === 0) {
      console.warn('No drivers available for auto-scheduling');
      return results;
    }

    // Calculate priorities for all tasks (including fill level from verificationResult)
    const tasksWithPriority = pendingTasks.map((task: any) => {
      // Extract fillLevel from task if available
      const fillLevel = task.fillLevel !== undefined ? Number(task.fillLevel) : undefined;
      
      return {
        ...task,
        fillLevel,
        priority: calculateTaskPriority({
          ...task,
          fillLevel,
          createdAt: new Date(task.date || task.createdAt)
        } as Task)
      };
    });

    // Sort tasks by priority (highest first)
    tasksWithPriority.sort((a, b) => b.priority - a.priority);

    // Assign tasks to drivers
    for (const task of tasksWithPriority) {
      try {
        // Geocode task location
        let taskLocation: Location;
        if (task.latitude && task.longitude) {
          taskLocation = {
            lat: parseFloat(task.latitude),
            lng: parseFloat(task.longitude),
            address: task.location
          };
        } else {
          const geocoded = await geocodeAddress(task.location);
          if (!geocoded) {
            results.failed++;
            results.details.push({
              taskId: task.id,
              driverId: 0,
              reason: 'Could not geocode task location'
            });
            continue;
          }
          taskLocation = geocoded;
        }

        // Get driver locations (if available)
        for (const driver of drivers) {
          driver.currentLocation = await getDriverLocation(driver.id);
        }

        // Calculate scores for all drivers
        const driverScores = drivers.map(driver => ({
          driver,
          score: calculateDriverScore(driver, task as Task, taskLocation)
        }));

        // Sort by score (highest first)
        driverScores.sort((a, b) => b.score - a.score);

        // Assign to best available driver
        const bestDriver = driverScores[0]?.driver;
        if (bestDriver && driverScores[0].score > 50) {
          await updateTaskStatus(task.id, 'pending', bestDriver.id);
          // Note: Status stays 'pending' but collectorId is set
          // Driver can then start collection when ready

          results.assigned++;
          results.details.push({
            taskId: task.id,
            driverId: bestDriver.id,
            reason: `Assigned to ${bestDriver.name} (score: ${driverScores[0].score.toFixed(1)})`
          });

          // Update driver's active task count
          bestDriver.activeTasks++;
        } else {
          results.failed++;
          results.details.push({
            taskId: task.id,
            driverId: 0,
            reason: 'No suitable driver found (all drivers overloaded or too far)'
          });
        }
      } catch (error) {
        console.error(`Error assigning task ${task.id}:`, error);
        results.failed++;
        results.details.push({
          taskId: task.id,
          driverId: 0,
          reason: `Error: ${error instanceof Error ? error.message : 'Unknown error'}`
        });
      }
    }

    return results;
  } catch (error) {
    console.error('Error in auto-scheduling:', error);
    throw error;
  }
}

/**
 * Get recommended collection time for a task based on predictive analysis
 */
export function getRecommendedCollectionTime(task: Task): Date {
  const now = new Date();
  const reportTime = new Date(task.createdAt);
  const hoursSinceReport = (now.getTime() - reportTime.getTime()) / (1000 * 60 * 60);

  // Base collection window: 24-48 hours
  let recommendedHours = 24;

  // Adjust based on priority
  const priority = calculateTaskPriority(task);
  if (priority >= 10) {
    recommendedHours = 6; // Urgent: collect within 6 hours
  } else if (priority >= 8) {
    recommendedHours = 12; // High priority: collect within 12 hours
  } else if (priority >= 6) {
    recommendedHours = 24; // Normal priority: collect within 24 hours
  } else {
    recommendedHours = 48; // Low priority: collect within 48 hours
  }

  // Adjust based on waste type
  const wasteType = task.wasteType.toLowerCase();
  if (wasteType.includes('organic')) {
    recommendedHours = Math.min(recommendedHours, 12); // Organic waste decays quickly
  }

  const recommendedTime = new Date(reportTime.getTime() + recommendedHours * 60 * 60 * 1000);
  return recommendedTime;
}

