import { db } from './dbConfig';
import { Users, Reports, Rewards, CollectedWastes, Notifications, Transactions, Settings, MarketplaceListings, RecyclingCenters, CenterRatings, MarketplaceTransactions, FavoriteListings, MarketplaceMessages } from './schema';
import { eq, sql, and, desc, ne, or, like, gte, lte, inArray } from 'drizzle-orm';

export async function createUser(email: string, name: string, role: 'user' | 'driver' | 'admin' = 'user') {
  try {
    // First check if user already exists
    const existingUser = await getUserByEmail(email);
    if (existingUser) {
      return existingUser; // Return existing user if found
    }
    
    // Auto-assign admin role to kewojpro@gmail.com
    const finalRole = email === 'kewojpro@gmail.com' ? 'admin' : role;
    
    // Create new user if not found
    const [user] = await db.insert(Users).values({ email, name, role: finalRole }).returning().execute();
    return user;
  } catch (error) {
    console.error("Error creating user:", error);
    return null;
  }
}

// Update user role (admin only function)
export async function updateUserRole(userId: number, newRole: 'user' | 'driver' | 'admin') {
  try {
    const [updatedUser] = await db
      .update(Users)
      .set({ role: newRole })
      .where(eq(Users.id, userId))
      .returning()
      .execute();
    return updatedUser;
  } catch (error) {
    console.error("Error updating user role:", error);
    return null;
  }
}

// Get all users (admin only)
export async function getAllUsers() {
  try {
    const users = await db.select().from(Users).execute();
    return users;
  } catch (error) {
    console.error("Error fetching all users:", error);
    return [];
  }
}

export async function getUserByEmail(email: string) {
  try {
    const [user] = await db.select().from(Users).where(eq(Users.email, email)).execute();
    
    // Ensure kewojpro@gmail.com always has admin role
    if (user && email === 'kewojpro@gmail.com' && user.role !== 'admin') {
      const updatedUser = await updateUserRole(user.id, 'admin');
      return updatedUser || user;
    }
    
    return user;
  } catch (error) {
    console.error("Error fetching user by email:", error);
    return null;
  }
}

export async function createReport(
  userId: number,
  location: string,
  wasteType: string,
  amount: string,
  imageUrl?: string,
  type?: string,
  verificationResult?: any,
  latitude?: string,
  longitude?: string
) {
  try {
    const [report] = await db
      .insert(Reports)
      .values({
        userId,
        location,
        latitude,
        longitude,
        wasteType,
        amount,
        imageUrl,
        verificationResult,
        status: "pending",
      })
      .returning()
      .execute();

    // Award 10 points for reporting waste
    const pointsEarned = 10;

    // Auto-schedule collection task (non-blocking)
    // This runs in the background and doesn't block the report creation
    try {
      const { autoScheduleTasks } = await import('../autoScheduler');
      // Schedule in background (don't await to avoid blocking)
      autoScheduleTasks().catch(error => {
        console.error('Auto-scheduling failed (non-critical):', error);
      });
    } catch (error) {
      console.warn('Could not import auto-scheduler:', error);
      // Non-critical - report is still created
    }
    await updateRewardPoints(userId, pointsEarned);

    // Create a transaction for the earned points
    await createTransaction(userId, 'earned_report', pointsEarned, 'Points earned for reporting waste');

    // Create a notification for the user
    await createNotification(
      userId,
      `You've earned ${pointsEarned} points for reporting waste!`,
      'reward'
    );

    return report;
  } catch (error) {
    console.error("Error creating report:", error);
    return null;
  }
}

export async function getReportsByUserId(userId: number) {
  try {
    const reports = await db.select().from(Reports).where(eq(Reports.userId, userId)).execute();
    return reports;
  } catch (error) {
    console.error("Error fetching reports:", error);
    return [];
  }
}

export async function getOrCreateReward(userId: number) {
  try {
    let [reward] = await db.select().from(Rewards).where(eq(Rewards.userId, userId)).execute();
    if (!reward) {
      [reward] = await db.insert(Rewards).values({
        userId,
        name: 'Default Reward',
        collectionInfo: 'Default Collection Info',
        points: 0,
        level: 1,
        isAvailable: true,
      }).returning().execute();
    }
    return reward;
  } catch (error) {
    console.error("Error getting or creating reward:", error);
    return null;
  }
}

export async function updateRewardPoints(userId: number, pointsToAdd: number) {
  try {
    const [updatedReward] = await db
      .update(Rewards)
      .set({ 
        points: sql`${Rewards.points} + ${pointsToAdd}`,
        updatedAt: new Date()
      })
      .where(eq(Rewards.userId, userId))
      .returning()
      .execute();
    return updatedReward;
  } catch (error) {
    console.error("Error updating reward points:", error);
    return null;
  }
}

export async function createCollectedWaste(reportId: number, collectorId: number, notes?: string) {
  try {
    const [collectedWaste] = await db
      .insert(CollectedWastes)
      .values({
        reportId,
        collectorId,
        collectionDate: new Date(),
      })
      .returning()
      .execute();
    return collectedWaste;
  } catch (error) {
    console.error("Error creating collected waste:", error);
    return null;
  }
}

export async function getCollectedWastesByCollector(collectorId: number) {
  try {
    return await db.select().from(CollectedWastes).where(eq(CollectedWastes.collectorId, collectorId)).execute();
  } catch (error) {
    console.error("Error fetching collected wastes:", error);
    return [];
  }
}

export async function createNotification(userId: number, message: string, type: string) {
  try {
    const [notification] = await db
      .insert(Notifications)
      .values({ userId, message, type })
      .returning()
      .execute();
    return notification;
  } catch (error) {
    console.error("Error creating notification:", error);
    return null;
  }
}

export async function getUnreadNotifications(userId: number) {
  try {
    return await db.select().from(Notifications).where(
      and(
        eq(Notifications.userId, userId),
        eq(Notifications.isRead, false)
      )
    ).execute();
  } catch (error) {
    console.error("Error fetching unread notifications:", error);
    return [];
  }
}

export async function markNotificationAsRead(notificationId: number) {
  try {
    await db.update(Notifications).set({ isRead: true }).where(eq(Notifications.id, notificationId)).execute();
  } catch (error) {
    console.error("Error marking notification as read:", error);
  }
}

export async function getPendingReports() {
  try {
    return await db.select().from(Reports).where(eq(Reports.status, "pending")).execute();
  } catch (error) {
    console.error("Error fetching pending reports:", error);
    return [];
  }
}

export async function updateReportStatus(reportId: number, status: string) {
  try {
    const [updatedReport] = await db
      .update(Reports)
      .set({ status })
      .where(eq(Reports.id, reportId))
      .returning()
      .execute();
    return updatedReport;
  } catch (error) {
    console.error("Error updating report status:", error);
    return null;
  }
}

export async function deleteReport(reportId: number) {
  try {
    // First, delete all related CollectedWastes records (cascade delete)
    await db
      .delete(CollectedWastes)
      .where(eq(CollectedWastes.reportId, reportId))
      .execute();
    
    // Then delete the report itself
    await db
      .delete(Reports)
      .where(eq(Reports.id, reportId))
      .execute();
    
    return true;
  } catch (error) {
    console.error("Error deleting report:", error);
    throw error; // Re-throw to provide better error messages
  }
}

export async function getRecentReports(limit: number = 10) {
  try {
    const reports = await db
      .select()
      .from(Reports)
      .orderBy(desc(Reports.createdAt))
      .limit(limit)
      .execute();
    return reports;
  } catch (error) {
    console.error("Error fetching recent reports:", error);
    return [];
  }
}

export async function getWasteCollectionTasks(limit: number = 20) {
  try {
    const tasks = await db
      .select({
        id: Reports.id,
        location: Reports.location,
        latitude: Reports.latitude,
        longitude: Reports.longitude,
        wasteType: Reports.wasteType,
        amount: Reports.amount,
        status: Reports.status,
        date: Reports.createdAt,
        collectorId: Reports.collectorId,
        verificationResult: Reports.verificationResult, // Include to extract fillLevel
      })
      .from(Reports)
      .limit(limit)
      .execute();

    return tasks.map(task => {
      // Extract fillLevel from verificationResult if available
      let fillLevel: number | undefined;
      if (task.verificationResult && typeof task.verificationResult === 'object') {
        const result = task.verificationResult as any;
        if (result.fillLevel !== undefined) {
          fillLevel = Number(result.fillLevel);
        }
      }

      return {
        ...task,
        date: task.date.toISOString().split('T')[0], // Format date as YYYY-MM-DD
        fillLevel, // Add fillLevel to task object
      };
    });
  } catch (error) {
    console.error("Error fetching waste collection tasks:", error);
    return [];
  }
}

export async function saveReward(userId: number, amount: number) {
  try {
    const [reward] = await db
      .insert(Rewards)
      .values({
        userId,
        name: 'Waste Collection Reward',
        collectionInfo: 'Points earned from waste collection',
        points: amount,
        level: 1,
        isAvailable: true,
      })
      .returning()
      .execute();
    
    // Create a transaction for this reward
    await createTransaction(userId, 'earned_collect', amount, 'Points earned for collecting waste');

    return reward;
  } catch (error) {
    console.error("Error saving reward:", error);
    throw error;
  }
}

export async function saveCollectedWaste(reportId: number, collectorId: number, verificationResult: any, collectorWalletAddress?: string) {
  try {
    // First, get the report details for blockchain storage
    const [report] = await db
      .select()
      .from(Reports)
      .where(eq(Reports.id, reportId))
      .execute();

    if (!report) {
      throw new Error(`Report with ID ${reportId} not found`);
    }

    // Save to PostgreSQL database
    const [collectedWaste] = await db
      .insert(CollectedWastes)
      .values({
        reportId,
        collectorId,
        collectionDate: new Date(),
        status: 'verified',
      })
      .returning()
      .execute();

    // Store on Ethereum blockchain for transparency and immutability
    if (collectorWalletAddress) {
      try {
        const { recordCollectionLog } = await import('@/utils/contractInteraction');
        const txHash = await recordCollectionLog(
          reportId,
          collectorWalletAddress,
          report.wasteType,
          report.amount,
          verificationResult
        );
        console.log(`Collection log recorded on blockchain: ${txHash}`);
      } catch (blockchainError) {
        // Log error but don't fail the entire operation
        // PostgreSQL record is still saved
        console.error("Error storing collection log on blockchain:", blockchainError);
        console.warn("Collection saved to database but blockchain storage failed. This is non-critical.");
      }
    } else {
      console.warn("No wallet address provided. Collection saved to database only.");
    }

    return collectedWaste;
  } catch (error) {
    console.error("Error saving collected waste:", error);
    throw error;
  }
}

export async function updateTaskStatus(reportId: number, newStatus: string, collectorId?: number) {
  try {
    const updateData: any = { status: newStatus };
    if (collectorId !== undefined) {
      updateData.collectorId = collectorId;
    }
    const [updatedReport] = await db
      .update(Reports)
      .set(updateData)
      .where(eq(Reports.id, reportId))
      .returning()
      .execute();
    return updatedReport;
  } catch (error) {
    console.error("Error updating task status:", error);
    throw error;
  }
}

export async function getAllRewards() {
  try {
    // Get all users who have transactions
    const usersWithTransactions = await db
      .select({
        userId: Transactions.userId,
        userName: Users.name,
      })
      .from(Transactions)
      .leftJoin(Users, eq(Transactions.userId, Users.id))
      .groupBy(Transactions.userId, Users.name)
      .execute();

    console.log('Users with transactions:', usersWithTransactions);

    if (usersWithTransactions.length === 0) {
      return [];
    }

    // For each user, calculate their points from transactions
    const rewardsWithPoints = await Promise.all(
      usersWithTransactions.map(async (user) => {
        const transactions = await db
          .select()
          .from(Transactions)
          .where(eq(Transactions.userId, user.userId))
          .execute();

        console.log(`Transactions for user ${user.userId}:`, transactions);

        const totalPoints = transactions.reduce((total, transaction) => {
          return transaction.type.startsWith('earned')
            ? total + transaction.amount
            : total - transaction.amount;
        }, 0);

        console.log(`Total points for user ${user.userId}:`, totalPoints);

        // Get user's reward entry if it exists
        const [reward] = await db
          .select()
          .from(Rewards)
          .where(eq(Rewards.userId, user.userId))
          .execute();

        return {
          id: reward?.id || 0,
          userId: user.userId,
          points: totalPoints,
          level: reward?.level || 1,
          createdAt: reward?.createdAt || new Date(),
          userName: user.userName
        };
      })
    );

    console.log('Rewards with calculated points:', rewardsWithPoints);

    // Sort by points in descending order
    const sortedRewards = rewardsWithPoints.sort((a, b) => b.points - a.points);
    console.log('Sorted rewards:', sortedRewards);

    return sortedRewards;
  } catch (error) {
    console.error("Error fetching all rewards:", error);
    return [];
  }
}

export async function getRewardTransactions(userId: number) {
  try {
    console.log('Fetching transactions for user ID:', userId)
    const transactions = await db
      .select({
        id: Transactions.id,
        type: Transactions.type,
        amount: Transactions.amount,
        description: Transactions.description,
        date: Transactions.date,
      })
      .from(Transactions)
      .where(eq(Transactions.userId, userId))
      .orderBy(desc(Transactions.date))
      .limit(10)
      .execute();

    console.log('Raw transactions from database:', transactions)

    const formattedTransactions = transactions.map(t => ({
      ...t,
      date: t.date.toISOString().split('T')[0], // Format date as YYYY-MM-DD
    }));

    console.log('Formatted transactions:', formattedTransactions)
    return formattedTransactions;
  } catch (error) {
    console.error("Error fetching reward transactions:", error);
    return [];
  }
}

export async function getAvailableRewards(userId: number) {
  try {
    console.log('Fetching available rewards for user:', userId);
    
    // Get user's total points
    const userTransactions = await getRewardTransactions(userId);
    const userPoints = userTransactions.reduce((total, transaction) => {
      return transaction.type.startsWith('earned') ? total + transaction.amount : total - transaction.amount;
    }, 0);

    console.log('User total points:', userPoints);

    // Get available rewards from the database
    const dbRewards = await db
      .select({
        id: Rewards.id,
        name: Rewards.name,
        cost: Rewards.points,
        description: Rewards.description,
        collectionInfo: Rewards.collectionInfo,
      })
      .from(Rewards)
      .where(eq(Rewards.isAvailable, true))
      .execute();

    console.log('Rewards from database:', dbRewards);

    // Combine user points and database rewards
    const allRewards = [
      {
        id: 0, // Use a special ID for user's points
        name: "Your Points",
        cost: userPoints,
        description: "Redeem your earned points",
        collectionInfo: "Points earned from reporting and collecting waste"
      },
      ...dbRewards
    ];

    console.log('All available rewards:', allRewards);
    return allRewards;
  } catch (error) {
    console.error("Error fetching available rewards:", error);
    return [];
  }
}

export async function createTransaction(userId: number, type: 'earned_report' | 'earned_collect' | 'redeemed', amount: number, description: string) {
  try {
    const [transaction] = await db
      .insert(Transactions)
      .values({ userId, type, amount, description })
      .returning()
      .execute();
    return transaction;
  } catch (error) {
    console.error("Error creating transaction:", error);
    throw error;
  }
}

export async function redeemReward(userId: number, rewardId: number) {
  try {
    const userReward = await getOrCreateReward(userId) as any;
    
    if (rewardId === 0) {
      // Redeem all points
      const [updatedReward] = await db.update(Rewards)
        .set({ 
          points: 0,
          updatedAt: new Date(),
        })
        .where(eq(Rewards.userId, userId))
        .returning()
        .execute();

      // Create a transaction for this redemption
      await createTransaction(userId, 'redeemed', userReward.points, `Redeemed all points: ${userReward.points}`);

      return updatedReward;
    } else {
      // Existing logic for redeeming specific rewards
      const availableReward = await db.select().from(Rewards).where(eq(Rewards.id, rewardId)).execute();

      if (!userReward || !availableReward[0] || userReward.points < availableReward[0].points) {
        throw new Error("Insufficient points or invalid reward");
      }

      const [updatedReward] = await db.update(Rewards)
        .set({ 
          points: sql`${Rewards.points} - ${availableReward[0].points}`,
          updatedAt: new Date(),
        })
        .where(eq(Rewards.userId, userId))
        .returning()
        .execute();

      // Create a transaction for this redemption
      await createTransaction(userId, 'redeemed', availableReward[0].points, `Redeemed: ${availableReward[0].name}`);

      return updatedReward;
    }
  } catch (error) {
    console.error("Error redeeming reward:", error);
    throw error;
  }
}

export async function getUserBalance(userId: number): Promise<number> {
  try {
    const transactions = await db.select().from(Transactions).where(eq(Transactions.userId, userId)).execute();

    const balance = transactions.reduce((acc, transaction) => {
      return transaction.type.startsWith('earned') 
        ? acc + transaction.amount 
        : acc - transaction.amount;
    }, 0);

    return balance;
  } catch (error) {
    console.error('Error fetching user balance:', error);
    throw error;
  }
}

// Settings management functions
export async function getSetting(key: string): Promise<string | null> {
  try {
    const [setting] = await db.select().from(Settings).where(eq(Settings.key, key)).execute();
    return setting?.value || null;
  } catch (error) {
    console.error('Error fetching setting:', error);
    return null;
  }
}

export async function getAllSettings(): Promise<Array<{ key: string; value: string; description: string | null }>> {
  try {
    const settings = await db.select({
      key: Settings.key,
      value: Settings.value,
      description: Settings.description
    }).from(Settings).execute();
    return settings;
  } catch (error) {
    console.error('Error fetching all settings:', error);
    return [];
  }
}

export async function setSetting(key: string, value: string, description: string | null = null, updatedBy: number | null = null): Promise<boolean> {
  try {
    const existing = await db.select().from(Settings).where(eq(Settings.key, key)).execute();
    
    if (existing.length > 0) {
      await db.update(Settings)
        .set({ 
          value, 
          description,
          updatedAt: new Date(),
          updatedBy: updatedBy || undefined
        })
        .where(eq(Settings.key, key))
        .execute();
    } else {
      await db.insert(Settings).values({
        key,
        value,
        description,
        updatedBy: updatedBy || undefined
      }).execute();
    }
    return true;
  } catch (error) {
    console.error('Error setting setting:', error);
    return false;
  }
}

export async function deleteSetting(key: string): Promise<boolean> {
  try {
    await db.delete(Settings).where(eq(Settings.key, key)).execute();
    return true;
  } catch (error) {
    console.error('Error deleting setting:', error);
    return false;
  }
}

// ==================== MARKETPLACE FUNCTIONS ====================

// Create a new marketplace listing
export async function createMarketplaceListing(
  sellerId: number,
  title: string,
  description: string,
  wasteType: string,
  quantity: string,
  price: number,
  location: string,
  listingType: 'buy' | 'sell' = 'sell',
  deliveryOption: string = 'pickup',
  qualityGrade?: string,
  imageUrl?: string,
  latitude?: string,
  longitude?: string,
  unit: string = 'points'
) {
  try {
    const [listing] = await db
      .insert(MarketplaceListings)
      .values({
        sellerId,
        title,
        description,
        wasteType,
        quantity,
        price,
        location,
        listingType,
        deliveryOption,
        qualityGrade,
        imageUrl,
        latitude,
        longitude,
        unit,
        status: 'active',
      })
      .returning()
      .execute();
    return listing;
  } catch (error) {
    console.error('Error creating marketplace listing:', error);
    return null;
  }
}

// Get all marketplace listings with filters
export async function getMarketplaceListings(
  filters?: {
    wasteType?: string;
    listingType?: 'buy' | 'sell';
    minPrice?: number;
    maxPrice?: number;
    status?: string;
    search?: string;
    sellerId?: number;
  },
  limit: number = 50,
  offset: number = 0
) {
  try {
    const conditions = [eq(MarketplaceListings.status, filters?.status || 'active')];

    if (filters?.wasteType) {
      conditions.push(eq(MarketplaceListings.wasteType, filters.wasteType));
    }
    if (filters?.listingType) {
      conditions.push(eq(MarketplaceListings.listingType, filters.listingType));
    }
    if (filters?.minPrice) {
      conditions.push(gte(MarketplaceListings.price, filters.minPrice));
    }
    if (filters?.maxPrice) {
      conditions.push(lte(MarketplaceListings.price, filters.maxPrice));
    }
    if (filters?.search) {
      conditions.push(
        or(
          like(MarketplaceListings.title, `%${filters.search}%`),
          like(MarketplaceListings.description, `%${filters.search}%`)
        )!
      );
    }
    if (filters?.sellerId) {
      conditions.push(eq(MarketplaceListings.sellerId, filters.sellerId));
    }

    const listings = await db
      .select({
        listing: MarketplaceListings,
        seller: {
          id: Users.id,
          name: Users.name,
          email: Users.email,
        },
      })
      .from(MarketplaceListings)
      .leftJoin(Users, eq(MarketplaceListings.sellerId, Users.id))
      .where(and(...conditions))
      .orderBy(desc(MarketplaceListings.createdAt))
      .limit(limit)
      .offset(offset)
      .execute();

    return listings;
  } catch (error) {
    console.error('Error fetching marketplace listings:', error);
    return [];
  }
}

// Get a single marketplace listing by ID
export async function getMarketplaceListingById(listingId: number) {
  try {
    const [result] = await db
      .select({
        listing: MarketplaceListings,
        seller: {
          id: Users.id,
          name: Users.name,
          email: Users.email,
        },
      })
      .from(MarketplaceListings)
      .leftJoin(Users, eq(MarketplaceListings.sellerId, Users.id))
      .where(eq(MarketplaceListings.id, listingId))
      .execute();

    if (result) {
      // Increment view count
      await db
        .update(MarketplaceListings)
        .set({ views: sql`${MarketplaceListings.views} + 1` })
        .where(eq(MarketplaceListings.id, listingId))
        .execute();
    }

    return result || null;
  } catch (error) {
    console.error('Error fetching marketplace listing:', error);
    return null;
  }
}

// Update marketplace listing
export async function updateMarketplaceListing(
  listingId: number,
  updates: Partial<{
    title: string;
    description: string;
    wasteType: string;
    quantity: string;
    price: number;
    location: string;
    status: string;
    deliveryOption: string;
    qualityGrade: string;
    imageUrl: string;
    latitude: string;
    longitude: string;
  }>
) {
  try {
    const [updated] = await db
      .update(MarketplaceListings)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(MarketplaceListings.id, listingId))
      .returning()
      .execute();
    return updated;
  } catch (error) {
    console.error('Error updating marketplace listing:', error);
    return null;
  }
}

// Delete marketplace listing
export async function deleteMarketplaceListing(listingId: number, userId: number, isAdmin: boolean = false) {
  try {
    // Check if listing exists
    const [listing] = await db
      .select()
      .from(MarketplaceListings)
      .where(eq(MarketplaceListings.id, listingId))
      .execute();

    if (!listing) {
      return false;
    }

    // Verify ownership or admin status
    if (!isAdmin && listing.sellerId !== userId) {
      return false;
    }

    await db.delete(MarketplaceListings).where(eq(MarketplaceListings.id, listingId)).execute();
    return true;
  } catch (error) {
    console.error('Error deleting marketplace listing:', error);
    return false;
  }
}

// Create a purchase transaction
export async function createMarketplaceTransaction(
  listingId: number,
  buyerId: number,
  amount: number,
  transactionType: string = 'points',
  deliveryMethod?: string,
  deliveryAddress?: string,
  notes?: string
) {
  try {
    const listing = await getMarketplaceListingById(listingId);
    if (!listing || listing.listing.status !== 'active') {
      return null;
    }

    const [transaction] = await db
      .insert(MarketplaceTransactions)
      .values({
        listingId,
        buyerId,
        sellerId: listing.listing.sellerId,
        amount,
        transactionType,
        deliveryMethod,
        deliveryAddress,
        notes,
        status: 'pending',
      })
      .returning()
      .execute();

    // Mark listing as sold
    await db
      .update(MarketplaceListings)
      .set({
        status: 'sold',
        buyerId,
        soldAt: new Date(),
      })
      .where(eq(MarketplaceListings.id, listingId))
      .execute();

    return transaction;
  } catch (error) {
    console.error('Error creating marketplace transaction:', error);
    return null;
  }
}

// Get user's marketplace transactions
export async function getUserMarketplaceTransactions(userId: number) {
  try {
    // This query is complex, so we'll fetch transactions and then enrich with listing and user data
    const transactions = await db
      .select()
      .from(MarketplaceTransactions)
      .where(
        or(
          eq(MarketplaceTransactions.buyerId, userId),
          eq(MarketplaceTransactions.sellerId, userId)
        )!
      )
      .orderBy(desc(MarketplaceTransactions.createdAt))
      .execute();

    // Enrich with listing and user data
    const enrichedTransactions = await Promise.all(
      transactions.map(async (transaction) => {
        const [listing] = await db
          .select()
          .from(MarketplaceListings)
          .where(eq(MarketplaceListings.id, transaction.listingId))
          .execute();

        const [buyer] = await db
          .select({ id: Users.id, name: Users.name })
          .from(Users)
          .where(eq(Users.id, transaction.buyerId))
          .execute();

        const [seller] = await db
          .select({ id: Users.id, name: Users.name })
          .from(Users)
          .where(eq(Users.id, transaction.sellerId))
          .execute();

        return {
          transaction,
          listing,
          buyer,
          seller,
        };
      })
    );

    return enrichedTransactions;
  } catch (error) {
    console.error('Error fetching user transactions:', error);
    return [];
  }
}

// ==================== RECYCLING CENTERS FUNCTIONS ====================

// Create a recycling center
export async function createRecyclingCenter(
  name: string,
  address: string,
  description?: string,
  phone?: string,
  email?: string,
  website?: string,
  acceptedMaterials?: string[],
  operatingHours?: any,
  ownerId?: number,
  latitude?: string,
  longitude?: string,
  imageUrl?: string,
  verified: boolean = false
) {
  try {
    const [center] = await db
      .insert(RecyclingCenters)
      .values({
        name,
        address,
        description,
        phone,
        email,
        website,
        acceptedMaterials: acceptedMaterials || null,
        operatingHours: operatingHours || null,
        ownerId,
        latitude,
        longitude,
        imageUrl,
        verified: verified,
        averageRating: 0,
        totalRatings: 0,
      })
      .returning()
      .execute();
    return center;
  } catch (error) {
    console.error('Error creating recycling center:', error);
    return null;
  }
}

// Get all recycling centers
export async function getRecyclingCenters(filters?: {
  search?: string;
  verified?: boolean;
  minRating?: number;
}) {
  try {
    const conditions = [];
    
    if (filters?.verified !== undefined) {
      conditions.push(eq(RecyclingCenters.verified, filters.verified));
    }
    if (filters?.minRating) {
      conditions.push(gte(RecyclingCenters.averageRating, filters.minRating));
    }
    if (filters?.search) {
      conditions.push(
        or(
          like(RecyclingCenters.name, `%${filters.search}%`),
          like(RecyclingCenters.address, `%${filters.search}%`)
        )!
      );
    }

    const centers = await db
      .select()
      .from(RecyclingCenters)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(RecyclingCenters.averageRating))
      .execute();

    return centers;
  } catch (error) {
    console.error('Error fetching recycling centers:', error);
    return [];
  }
}

// Get a single recycling center by ID
export async function getRecyclingCenterById(centerId: number) {
  try {
    const [center] = await db
      .select()
      .from(RecyclingCenters)
      .where(eq(RecyclingCenters.id, centerId))
      .execute();
    return center || null;
  } catch (error) {
    console.error('Error fetching recycling center:', error);
    return null;
  }
}

// Add a rating to a recycling center
export async function addCenterRating(
  centerId: number,
  userId: number,
  rating: number,
  review?: string
) {
  try {
    // Check if user already rated this center
    const [existing] = await db
      .select()
      .from(CenterRatings)
      .where(and(eq(CenterRatings.centerId, centerId), eq(CenterRatings.userId, userId)))
      .execute();

    if (existing) {
      // Update existing rating
      await db
        .update(CenterRatings)
        .set({ rating, review, updatedAt: new Date() })
        .where(eq(CenterRatings.id, existing.id))
        .execute();
    } else {
      // Create new rating
      await db
        .insert(CenterRatings)
        .values({
          centerId,
          userId,
          rating,
          review,
        })
        .execute();
    }

    // Recalculate average rating
    const ratings = await db
      .select()
      .from(CenterRatings)
      .where(eq(CenterRatings.centerId, centerId))
      .execute();

    const avgRating = ratings.reduce((sum, r) => sum + r.rating, 0) / ratings.length;

    await db
      .update(RecyclingCenters)
      .set({
        averageRating: Math.round(avgRating),
        totalRatings: ratings.length,
      })
      .where(eq(RecyclingCenters.id, centerId))
      .execute();

    return true;
  } catch (error) {
    console.error('Error adding center rating:', error);
    return false;
  }
}

// Get ratings for a recycling center
export async function getCenterRatings(centerId: number) {
  try {
    const ratings = await db
      .select({
        rating: CenterRatings,
        user: {
          id: Users.id,
          name: Users.name,
        },
      })
      .from(CenterRatings)
      .leftJoin(Users, eq(CenterRatings.userId, Users.id))
      .where(eq(CenterRatings.centerId, centerId))
      .orderBy(desc(CenterRatings.createdAt))
      .execute();

    return ratings;
  } catch (error) {
    console.error('Error fetching center ratings:', error);
    return [];
  }
}

// ==================== FAVORITES FUNCTIONS ====================

// Add listing to favorites
export async function addToFavorites(userId: number, listingId: number) {
  try {
    // Check if already favorited
    const [existing] = await db
      .select()
      .from(FavoriteListings)
      .where(and(eq(FavoriteListings.userId, userId), eq(FavoriteListings.listingId, listingId)))
      .execute();

    if (existing) {
      return existing;
    }

    const [favorite] = await db
      .insert(FavoriteListings)
      .values({ userId, listingId })
      .returning()
      .execute();

    return favorite;
  } catch (error) {
    console.error('Error adding to favorites:', error);
    return null;
  }
}

// Remove listing from favorites
export async function removeFromFavorites(userId: number, listingId: number) {
  try {
    await db
      .delete(FavoriteListings)
      .where(and(eq(FavoriteListings.userId, userId), eq(FavoriteListings.listingId, listingId)))
      .execute();
    return true;
  } catch (error) {
    console.error('Error removing from favorites:', error);
    return false;
  }
}

// Get user's favorite listings
export async function getUserFavorites(userId: number) {
  try {
    const favorites = await db
      .select({
        favorite: FavoriteListings,
        listing: MarketplaceListings,
        seller: {
          id: Users.id,
          name: Users.name,
        },
      })
      .from(FavoriteListings)
      .leftJoin(MarketplaceListings, eq(FavoriteListings.listingId, MarketplaceListings.id))
      .leftJoin(Users, eq(MarketplaceListings.sellerId, Users.id))
      .where(eq(FavoriteListings.userId, userId))
      .orderBy(desc(FavoriteListings.createdAt))
      .execute();

    return favorites;
  } catch (error) {
    console.error('Error fetching user favorites:', error);
    return [];
  }
}

// Check if listing is favorited by user
export async function isListingFavorited(userId: number, listingId: number) {
  try {
    const [favorite] = await db
      .select()
      .from(FavoriteListings)
      .where(and(eq(FavoriteListings.userId, userId), eq(FavoriteListings.listingId, listingId)))
      .execute();

    return !!favorite;
  } catch (error) {
    console.error('Error checking favorite status:', error);
    return false;
  }
}

// ==================== MESSAGES FUNCTIONS ====================

// Send a message about a listing
export async function sendMarketplaceMessage(
  listingId: number,
  senderId: number,
  receiverId: number,
  message: string
) {
  try {
    const [msg] = await db
      .insert(MarketplaceMessages)
      .values({
        listingId,
        senderId,
        receiverId,
        message,
      })
      .returning()
      .execute();

    return msg;
  } catch (error) {
    console.error('Error sending message:', error);
    return null;
  }
}

// Get messages for a listing
export async function getListingMessages(listingId: number, userId: number) {
  try {
    const messages = await db
      .select({
        message: MarketplaceMessages,
        sender: {
          id: Users.id,
          name: Users.name,
        },
        receiver: {
          id: Users.id,
          name: Users.name,
        },
      })
      .from(MarketplaceMessages)
      .leftJoin(Users, eq(MarketplaceMessages.senderId, Users.id))
      .where(
        and(
          eq(MarketplaceMessages.listingId, listingId),
          or(
            eq(MarketplaceMessages.senderId, userId),
            eq(MarketplaceMessages.receiverId, userId)
          )!
        )
      )
      .orderBy(MarketplaceMessages.createdAt)
      .execute();

    return messages;
  } catch (error) {
    console.error('Error fetching messages:', error);
    return [];
  }
}

