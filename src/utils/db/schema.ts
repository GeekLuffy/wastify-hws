  import { sql } from "drizzle-orm";
import { integer, varchar, pgTable, serial, text, timestamp, jsonb, boolean } from "drizzle-orm/pg-core";

// Users table
export const Users = pgTable("users", {
  id: serial("id").primaryKey(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  name: varchar("name", { length: 255 }).notNull(),
  role: varchar("role", { length: 20 }).notNull().default("user"), // 'user', 'driver', or 'admin'
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Reports table
export const Reports = pgTable("reports", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => Users.id).notNull(),
  location: text("location").notNull(),
  latitude: text("latitude"), // GPS latitude coordinate
  longitude: text("longitude"), // GPS longitude coordinate
  wasteType: varchar("waste_type", { length: 255 }).notNull(),
  amount: varchar("amount", { length: 255 }).notNull(),
  imageUrl: text("image_url"),
  verificationResult: jsonb("verification_result"),
  status: varchar("status", { length: 255 }).notNull().default("pending"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  collectorId: integer("collector_id").references(() => Users.id),
});

// Rewards table
export const Rewards = pgTable("rewards", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => Users.id).notNull(),
  points: integer("points").notNull().default(0),
  level: integer("level").notNull().default(1),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  isAvailable: boolean("is_available").notNull().default(true),
  description: text("description"),
  name: varchar("name", { length: 255 }).notNull(),
  collectionInfo: text("collection_info").notNull(),
});

// CollectedWastes table
export const CollectedWastes = pgTable("collected_wastes", {
  id: serial("id").primaryKey(),
  reportId: integer("report_id").references(() => Reports.id).notNull(),
  collectorId: integer("collector_id").references(() => Users.id).notNull(),
  collectionDate: timestamp("collection_date").notNull(),
  status: varchar("status", { length: 20 }).notNull().default("collected"),
});

// Notifications table
export const Notifications = pgTable("notifications", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => Users.id).notNull(),
  message: text("message").notNull(),
  type: varchar("type", { length: 50 }).notNull(),
  isRead: boolean("is_read").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// New Transactions table
export const Transactions = pgTable("transactions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => Users.id).notNull(),
  type: varchar("type", { length: 20 }).notNull(), // 'earned' or 'redeemed'
  amount: integer("amount").notNull(),
  description: text("description").notNull(),
  date: timestamp("date").defaultNow().notNull(),
});

// Settings table for website configuration
export const Settings = pgTable("settings", {
  id: serial("id").primaryKey(),
  key: varchar("key", { length: 255 }).notNull().unique(),
  value: text("value").notNull(),
  description: text("description"),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  updatedBy: integer("updated_by").references(() => Users.id),
});

// Marketplace Listings table - for buying/selling recyclable materials
export const MarketplaceListings = pgTable("marketplace_listings", {
  id: serial("id").primaryKey(),
  sellerId: integer("seller_id").references(() => Users.id).notNull(),
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description").notNull(),
  wasteType: varchar("waste_type", { length: 100 }).notNull(), // e.g., "Plastic", "Paper", "Metal"
  quantity: varchar("quantity", { length: 100 }).notNull(), // e.g., "100 KG"
  price: integer("price").notNull(), // Price in points or currency
  unit: varchar("unit", { length: 50 }).default("points"), // "points" or "currency"
  location: text("location").notNull(),
  latitude: text("latitude"),
  longitude: text("longitude"),
  imageUrl: text("image_url"),
  status: varchar("status", { length: 50 }).notNull().default("active"), // "active", "sold", "inactive"
  listingType: varchar("listing_type", { length: 20 }).notNull().default("sell"), // "buy" or "sell"
  deliveryOption: varchar("delivery_option", { length: 50 }).default("pickup"), // "pickup", "delivery", "both"
  qualityGrade: varchar("quality_grade", { length: 50 }), // "A", "B", "C", etc.
  verified: boolean("verified").notNull().default(false), // AI-verified quality
  views: integer("views").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  soldAt: timestamp("sold_at"),
  buyerId: integer("buyer_id").references(() => Users.id),
});

// Recycling Centers table
export const RecyclingCenters = pgTable("recycling_centers", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  description: text("description"),
  address: text("address").notNull(),
  latitude: text("latitude"),
  longitude: text("longitude"),
  phone: varchar("phone", { length: 50 }),
  email: varchar("email", { length: 255 }),
  website: text("website"),
  acceptedMaterials: jsonb("accepted_materials"), // Array of waste types they accept
  operatingHours: jsonb("operating_hours"), // JSON object with hours
  ownerId: integer("owner_id").references(() => Users.id), // Optional: if owned by a user
  verified: boolean("verified").notNull().default(false),
  averageRating: integer("average_rating").default(0), // Calculated from ratings
  totalRatings: integer("total_ratings").default(0),
  imageUrl: text("image_url"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Recycling Center Ratings and Reviews
export const CenterRatings = pgTable("center_ratings", {
  id: serial("id").primaryKey(),
  centerId: integer("center_id").references(() => RecyclingCenters.id).notNull(),
  userId: integer("user_id").references(() => Users.id).notNull(),
  rating: integer("rating").notNull(), // 1-5 stars
  review: text("review"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Marketplace Transactions
export const MarketplaceTransactions = pgTable("marketplace_transactions", {
  id: serial("id").primaryKey(),
  listingId: integer("listing_id").references(() => MarketplaceListings.id).notNull(),
  buyerId: integer("buyer_id").references(() => Users.id).notNull(),
  sellerId: integer("seller_id").references(() => Users.id).notNull(),
  amount: integer("amount").notNull(),
  status: varchar("status", { length: 50 }).notNull().default("pending"), // "pending", "completed", "cancelled"
  transactionType: varchar("transaction_type", { length: 20 }).notNull(), // "points", "currency"
  deliveryMethod: varchar("delivery_method", { length: 50 }),
  deliveryAddress: text("delivery_address"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  completedAt: timestamp("completed_at"),
  cancelledAt: timestamp("cancelled_at"),
});

// Favorite Listings (bookmarks)
export const FavoriteListings = pgTable("favorite_listings", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => Users.id).notNull(),
  listingId: integer("listing_id").references(() => MarketplaceListings.id).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Marketplace Messages (communication between buyers and sellers)
export const MarketplaceMessages = pgTable("marketplace_messages", {
  id: serial("id").primaryKey(),
  listingId: integer("listing_id").references(() => MarketplaceListings.id).notNull(),
  senderId: integer("sender_id").references(() => Users.id).notNull(),
  receiverId: integer("receiver_id").references(() => Users.id).notNull(),
  message: text("message").notNull(),
  isRead: boolean("is_read").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});