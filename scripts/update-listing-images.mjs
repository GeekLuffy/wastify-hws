import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { pgTable, serial, varchar, text, timestamp, jsonb, boolean, integer } from "drizzle-orm/pg-core";
import { eq } from "drizzle-orm";

const sql = neon(
  "postgresql://neondb_owner:npg_pCRI0WDo2zOV@ep-bold-tree-a4ifxjg9-pooler.us-east-1.aws.neon.tech/neondb?sslmode=require"
);

const MarketplaceListings = pgTable("marketplace_listings", {
  id: serial("id").primaryKey(),
  sellerId: integer("seller_id").notNull(),
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description").notNull(),
  wasteType: varchar("waste_type", { length: 100 }).notNull(),
  quantity: varchar("quantity", { length: 100 }).notNull(),
  price: integer("price").notNull(),
  unit: varchar("unit", { length: 50 }).default("points"),
  location: text("location").notNull(),
  latitude: text("latitude"),
  longitude: text("longitude"),
  imageUrl: text("image_url"),
  status: varchar("status", { length: 50 }).notNull().default("active"),
  listingType: varchar("listing_type", { length: 20 }).notNull().default("sell"),
  deliveryOption: varchar("delivery_option", { length: 50 }).default("pickup"),
  qualityGrade: varchar("quality_grade", { length: 50 }),
  verified: boolean("verified").notNull().default(false),
  views: integer("views").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  soldAt: timestamp("sold_at"),
  buyerId: integer("buyer_id"),
});

const db = drizzle(sql);

// Image mapping for each listing type
const imageMapping = {
  // Plastic
  "Clean Plastic Bottles - PET Grade": "https://images.unsplash.com/photo-1612817288484-6f916006741a?w=800&h=600&fit=crop&q=80",
  "Looking to Buy: Clean Plastic Bottles": "https://images.unsplash.com/photo-1612817288484-6f916006741a?w=800&h=600&fit=crop&q=80",
  "Plastic Containers and Food Packaging": "https://images.unsplash.com/photo-1602143407151-7111542de6e8?w=800&h=600&fit=crop&q=80",
  
  // Paper
  "Used Newspapers and Magazines": "https://images.unsplash.com/photo-1504711434969-e33886168f5c?w=800&h=600&fit=crop&q=80",
  "Cardboard Boxes - Clean and Flattened": "https://images.unsplash.com/photo-1594736797933-d0401ba2fe65?w=800&h=600&fit=crop&q=80",
  "Need: Paper Waste - Newspapers and Cardboard": "https://images.unsplash.com/photo-1504711434969-e33886168f5c?w=800&h=600&fit=crop&q=80",
  
  // Metal
  "Scrap Metal - Mixed Aluminum and Copper": "https://images.unsplash.com/photo-1621905252507-b35492cc74b4?w=800&h=600&fit=crop&q=80",
  "Wanted: Scrap Metal - Copper and Aluminum": "https://images.unsplash.com/photo-1621905252507-b35492cc74b4?w=800&h=600&fit=crop&q=80",
  
  // Glass
  "Glass Bottles Collection": "https://images.unsplash.com/photo-1605745341112-85968b19335b?w=800&h=600&fit=crop&q=80",
  "Wanted: Glass Bottles - All Colors": "https://images.unsplash.com/photo-1605745341112-85968b19335b?w=800&h=600&fit=crop&q=80",
  
  // Electronics
  "Old Electronic Devices - Laptops and Phones": "https://images.unsplash.com/photo-1555774698-0b77e0d5fac6?w=800&h=600&fit=crop&q=80",
  "Need: Old Electronics for Recycling": "https://images.unsplash.com/photo-1555774698-0b77e0d5fac6?w=800&h=600&fit=crop&q=80",
  
  // Battery
  "Used Batteries - Mixed Types": "https://images.unsplash.com/photo-1605870443993-3e1bb78956b7?w=800&h=600&fit=crop&q=80",
  "Buying: Used Batteries": "https://images.unsplash.com/photo-1605870443993-3e1bb78956b7?w=800&h=600&fit=crop&q=80",
  
  // Textiles
  "Old Clothes and Textiles": "https://images.unsplash.com/photo-1586350977773-b3b7ab4d2f9d?w=800&h=600&fit=crop&q=80",
  
  // Organic
  "Organic Waste - Kitchen Scraps": "https://images.unsplash.com/photo-1625246333195-78d9c38ad449?w=800&h=600&fit=crop&q=80",
};

async function updateListingImages() {
  try {
    console.log('🖼️  Starting to update marketplace listing images...\n');
    
    // Get all active listings
    const listings = await db.select().from(MarketplaceListings).where(eq(MarketplaceListings.status, "active")).execute();
    
    let updatedCount = 0;
    let skippedCount = 0;

    for (const listing of listings) {
      const newImageUrl = imageMapping[listing.title];
      
      if (newImageUrl && listing.imageUrl !== newImageUrl) {
        try {
          await db
            .update(MarketplaceListings)
            .set({ 
              imageUrl: newImageUrl,
              updatedAt: new Date()
            })
            .where(eq(MarketplaceListings.id, listing.id))
            .execute();
          
          console.log(`✅ Updated: ${listing.title}`);
          updatedCount++;
        } catch (error) {
          console.error(`❌ Error updating ${listing.title}:`, error.message);
        }
      } else {
        if (!newImageUrl) {
          console.log(`⏭️  Skipping ${listing.title} - no image mapping found`);
        } else {
          console.log(`⏭️  Skipping ${listing.title} - image already up to date`);
        }
        skippedCount++;
      }
    }

    console.log(`\n📊 Summary:`);
    console.log(`   ✅ Successfully updated: ${updatedCount} listings`);
    console.log(`   ⏭️  Skipped: ${skippedCount} listings`);
    console.log(`   📦 Total processed: ${listings.length} listings`);
    console.log(`\n🎉 Script completed!`);
    
  } catch (error) {
    console.error('❌ Error updating listing images:', error);
    process.exit(1);
  }
}

// Run the script
updateListingImages().then(() => {
  process.exit(0);
}).catch((error) => {
  console.error('❌ Script failed:', error);
  process.exit(1);
});

