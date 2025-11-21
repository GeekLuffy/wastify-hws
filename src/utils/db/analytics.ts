import { db } from './dbConfig';
import { Reports, Transactions, Users } from './schema';
import { eq, sql, and, gte, lte, desc } from 'drizzle-orm';

// Get user contribution stats
export async function getUserContributionStats(userId: number, startDate?: Date, endDate?: Date) {
  try {
    const conditions = [eq(Reports.userId, userId)];
    
    if (startDate) {
      conditions.push(gte(Reports.createdAt, startDate));
    }
    if (endDate) {
      conditions.push(lte(Reports.createdAt, endDate));
    }

    const reports = await db
      .select({
        id: Reports.id,
        wasteType: Reports.wasteType,
        amount: Reports.amount,
        createdAt: Reports.createdAt,
        status: Reports.status,
        latitude: Reports.latitude,
        longitude: Reports.longitude,
      })
      .from(Reports)
      .where(and(...conditions))
      .execute();

    const transactions = await db
      .select()
      .from(Transactions)
      .where(
        and(
          eq(Transactions.userId, userId),
          startDate ? gte(Transactions.date, startDate) : undefined,
          endDate ? lte(Transactions.date, endDate) : undefined
        )
      )
      .execute();

    // Calculate total waste collected (in kg)
    const totalWaste = reports.reduce((total, report) => {
      const match = report.amount.match(/(\d+(\.\d+)?)/);
      const amount = match ? parseFloat(match[0]) : 0;
      return total + amount;
    }, 0);

    // Calculate points earned
    const pointsEarned = transactions
      .filter(t => t.type.startsWith('earned'))
      .reduce((sum, t) => sum + t.amount, 0);

    // Calculate points redeemed
    const pointsRedeemed = transactions
      .filter(t => t.type === 'redeemed')
      .reduce((sum, t) => sum + t.amount, 0);

    // Group by waste type
    const wasteTypeStats = reports.reduce((acc, report) => {
      const match = report.amount.match(/(\d+(\.\d+)?)/);
      const amount = match ? parseFloat(match[0]) : 0;
      acc[report.wasteType] = (acc[report.wasteType] || 0) + amount;
      return acc;
    }, {} as Record<string, number>);

    // Group by status
    const statusStats = reports.reduce((acc, report) => {
      acc[report.status] = (acc[report.status] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    return {
      totalReports: reports.length,
      totalWaste,
      pointsEarned,
      pointsRedeemed,
      pointsBalance: pointsEarned - pointsRedeemed,
      wasteTypeStats,
      statusStats,
      reports,
    };
  } catch (error) {
    console.error('Error fetching user contribution stats:', error);
    throw error;
  }
}

// Get monthly/yearly reports data
export async function getReportsByTimePeriod(
  userId: number | null,
  startDate: Date,
  endDate: Date
) {
  try {
    const conditions: any[] = [];
    
    if (userId) {
      conditions.push(eq(Reports.userId, userId));
    }
    
    conditions.push(gte(Reports.createdAt, startDate));
    conditions.push(lte(Reports.createdAt, endDate));

    const reports = await db
      .select({
        id: Reports.id,
        wasteType: Reports.wasteType,
        amount: Reports.amount,
        createdAt: Reports.createdAt,
        latitude: Reports.latitude,
        longitude: Reports.longitude,
        status: Reports.status,
      })
      .from(Reports)
      .where(and(...conditions))
      .orderBy(desc(Reports.createdAt))
      .execute();

    // Group by date
    const reportsByDate = reports.reduce((acc, report) => {
      const date = new Date(report.createdAt).toISOString().split('T')[0];
      if (!acc[date]) {
        acc[date] = [];
      }
      acc[date].push(report);
      return acc;
    }, {} as Record<string, typeof reports>);

    // Group by month
    const reportsByMonth = reports.reduce((acc, report) => {
      const date = new Date(report.createdAt);
      const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      if (!acc[monthKey]) {
        acc[monthKey] = {
          reports: [],
          totalWaste: 0,
          count: 0,
        };
      }
      const match = report.amount.match(/(\d+(\.\d+)?)/);
      const amount = match ? parseFloat(match[0]) : 0;
      acc[monthKey].reports.push(report);
      acc[monthKey].totalWaste += amount;
      acc[monthKey].count += 1;
      return acc;
    }, {} as Record<string, { reports: typeof reports; totalWaste: number; count: number }>);

    return {
      reports,
      reportsByDate,
      reportsByMonth,
    };
  } catch (error) {
    console.error('Error fetching reports by time period:', error);
    throw error;
  }
}

// Get waste hotspots (locations with most reports)
export async function getWasteHotspots(limit: number = 20, startDate?: Date, endDate?: Date) {
  try {
    const conditions: any[] = [];
    
    if (startDate) {
      conditions.push(gte(Reports.createdAt, startDate));
    }
    if (endDate) {
      conditions.push(lte(Reports.createdAt, endDate));
    }

    // Get reports with coordinates
    const reports = await db
      .select({
        id: Reports.id,
        location: Reports.location,
        latitude: Reports.latitude,
        longitude: Reports.longitude,
        wasteType: Reports.wasteType,
        amount: Reports.amount,
        createdAt: Reports.createdAt,
      })
      .from(Reports)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .execute();

    // Filter reports with coordinates and group by location
    const hotspots = reports
      .filter(r => r.latitude && r.longitude)
      .reduce((acc, report) => {
        const key = `${report.latitude},${report.longitude}`;
        if (!acc[key]) {
          acc[key] = {
            latitude: parseFloat(report.latitude!),
            longitude: parseFloat(report.longitude!),
            location: report.location,
            count: 0,
            totalWaste: 0,
            wasteTypes: {} as Record<string, number>,
            latestReport: report.createdAt,
          };
        }
        acc[key].count += 1;
        const match = report.amount.match(/(\d+(\.\d+)?)/);
        const amount = match ? parseFloat(match[0]) : 0;
        acc[key].totalWaste += amount;
        acc[key].wasteTypes[report.wasteType] = (acc[key].wasteTypes[report.wasteType] || 0) + amount;
        
        if (new Date(report.createdAt) > new Date(acc[key].latestReport)) {
          acc[key].latestReport = report.createdAt;
        }
        
        return acc;
      }, {} as Record<string, {
        latitude: number;
        longitude: number;
        location: string;
        count: number;
        totalWaste: number;
        wasteTypes: Record<string, number>;
        latestReport: Date;
      }>);

    // Convert to array and sort by count
    const hotspotsArray = Object.values(hotspots)
      .sort((a, b) => b.count - a.count)
      .slice(0, limit);

    return hotspotsArray;
  } catch (error) {
    console.error('Error fetching waste hotspots:', error);
    throw error;
  }
}

// Get trend data (daily/weekly/monthly)
export async function getTrendData(userId: number | null, period: 'daily' | 'weekly' | 'monthly' = 'monthly') {
  try {
    let startDate: Date;
    const endDate = new Date();
    
    switch (period) {
      case 'daily':
        startDate = new Date();
        startDate.setDate(startDate.getDate() - 30); // Last 30 days
        break;
      case 'weekly':
        startDate = new Date();
        startDate.setDate(startDate.getDate() - 90); // Last 90 days
        break;
      case 'monthly':
        startDate = new Date();
        startDate.setFullYear(startDate.getFullYear() - 1); // Last year
        break;
    }

    const conditions: any[] = [gte(Reports.createdAt, startDate)];
    
    if (userId) {
      conditions.push(eq(Reports.userId, userId));
    }

    const reports = await db
      .select({
        id: Reports.id,
        wasteType: Reports.wasteType,
        amount: Reports.amount,
        createdAt: Reports.createdAt,
      })
      .from(Reports)
      .where(and(...conditions))
      .orderBy(Reports.createdAt)
      .execute();

    // Group by period
    const trendData = reports.reduce((acc, report) => {
      const date = new Date(report.createdAt);
      let key: string;
      
      if (period === 'daily') {
        key = date.toISOString().split('T')[0];
      } else if (period === 'weekly') {
        const weekStart = new Date(date);
        weekStart.setDate(date.getDate() - date.getDay());
        key = weekStart.toISOString().split('T')[0];
      } else {
        key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      }

      if (!acc[key]) {
        acc[key] = {
          date: key,
          count: 0,
          totalWaste: 0,
          wasteTypes: {} as Record<string, number>,
        };
      }

      acc[key].count += 1;
      const match = report.amount.match(/(\d+(\.\d+)?)/);
      const amount = match ? parseFloat(match[0]) : 0;
      acc[key].totalWaste += amount;
      acc[key].wasteTypes[report.wasteType] = (acc[key].wasteTypes[report.wasteType] || 0) + amount;

      return acc;
    }, {} as Record<string, {
      date: string;
      count: number;
      totalWaste: number;
      wasteTypes: Record<string, number>;
    }>);

    // Convert to array and sort by date
    return Object.values(trendData).sort((a, b) => a.date.localeCompare(b.date));
  } catch (error) {
    console.error('Error fetching trend data:', error);
    throw error;
  }
}

// Calculate environmental impact
export function calculateEnvironmentalImpact(totalWasteKg: number) {
  // CO2 emissions saved (kg CO2 per kg of waste recycled)
  // Average: 1 kg of waste recycled = ~0.5-2 kg CO2 saved depending on waste type
  // Using conservative estimate of 1 kg CO2 per kg waste
  const co2Saved = totalWasteKg * 1.0;

  // Trees equivalent (1 tree absorbs ~20 kg CO2 per year)
  const treesEquivalent = co2Saved / 20;

  // Energy saved (kWh) - recycling saves energy compared to producing new materials
  // Average: 1 kg waste = ~2-5 kWh saved, using 3 kWh as average
  const energySavedKWh = totalWasteKg * 3;

  // Water saved (liters) - recycling saves water
  // Average: 1 kg waste = ~10-50 liters saved, using 25 liters as average
  const waterSavedLiters = totalWasteKg * 25;

  return {
    co2Saved: Math.round(co2Saved * 10) / 10,
    treesEquivalent: Math.round(treesEquivalent * 10) / 10,
    energySavedKWh: Math.round(energySavedKWh * 10) / 10,
    waterSavedLiters: Math.round(waterSavedLiters),
  };
}

