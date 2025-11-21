import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { pgTable, serial, varchar, text, timestamp, jsonb, boolean, integer } from "drizzle-orm/pg-core";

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

const Users = pgTable("users", {
  id: serial("id").primaryKey(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  name: varchar("name", { length: 255 }).notNull(),
});

const db = drizzle(sql);

// Sample marketplace listings with images
const marketplaceListings = [
  // SELLING LISTINGS
  {
    title: "Clean Plastic Bottles - PET Grade",
    description: "Collection of clean, washed PET plastic bottles. All bottles are sorted and cleaned. Ready for recycling. Approximately 500 bottles, total weight around 50 KG. Good quality, no contamination.",
    wasteType: "Plastic",
    quantity: "50 KG",
    price: 250,
    unit: "points",
    location: "Sector 27, Naya Raipur, Chhattisgarh 492001",
    latitude: "21.2514",
    longitude: "81.6296",
    imageUrl: "https://images.unsplash.com/photo-1612817288484-6f916006741a?w=800&h=600&fit=crop&q=80",
    listingType: "sell",
    deliveryOption: "pickup",
    qualityGrade: "A",
    verified: true
  },
  {
    title: "Used Newspapers and Magazines",
    description: "Large collection of newspapers and magazines. Well-preserved, dry condition. Perfect for paper recycling. Includes daily newspapers from last 3 months and various magazines.",
    wasteType: "Paper",
    quantity: "200 KG",
    price: 300,
    unit: "points",
    location: "Pandri, Raipur, Chhattisgarh 492004",
    latitude: "21.2330",
    longitude: "81.6340",
    imageUrl: "https://images.unsplash.com/photo-1504711434969-e33886168f5c?w=800&h=600&fit=crop&q=80",
    listingType: "sell",
    deliveryOption: "both",
    qualityGrade: "B",
    verified: false
  },
  {
    title: "Scrap Metal - Mixed Aluminum and Copper",
    description: "Mixed scrap metal collection including aluminum cans, copper wires, and small metal pieces. Cleaned and sorted. Good for metal recycling facilities.",
    wasteType: "Metal",
    quantity: "75 KG",
    price: 800,
    unit: "points",
    location: "Industrial Area, Borsi, Raipur, Chhattisgarh 492001",
    latitude: "21.2200",
    longitude: "81.6200",
    imageUrl: "https://images.unsplash.com/photo-1621905252507-b35492cc74b4?w=800&h=600&fit=crop&q=80",
    listingType: "sell",
    deliveryOption: "pickup",
    qualityGrade: "A",
    verified: true
  },
  {
    title: "Glass Bottles Collection",
    description: "Clean glass bottles of various sizes. All bottles are washed and sorted by color (clear, green, brown). Suitable for glass recycling. Approximately 300 bottles.",
    wasteType: "Glass",
    quantity: "40 KG",
    price: 200,
    unit: "points",
    location: "Khamtarai, Raipur, Chhattisgarh 492001",
    latitude: "21.2500",
    longitude: "81.6300",
    imageUrl: "https://images.unsplash.com/photo-1605745341112-85968b19335b?w=800&h=600&fit=crop&q=80",
    listingType: "sell",
    deliveryOption: "pickup",
    qualityGrade: "A",
    verified: true
  },
  {
    title: "Old Electronic Devices - Laptops and Phones",
    description: "Collection of old laptops, mobile phones, and tablets. Some are functional, others are for parts. All devices are wiped clean of data. Perfect for e-waste recycling.",
    wasteType: "Electronics",
    quantity: "15 pieces",
    price: 1200,
    unit: "points",
    location: "VIP Road, Raipur, Chhattisgarh 492001",
    latitude: "21.2600",
    longitude: "81.6350",
    imageUrl: "https://images.unsplash.com/photo-1555774698-0b77e0d5fac6?w=800&h=600&fit=crop&q=80",
    listingType: "sell",
    deliveryOption: "both",
    qualityGrade: "B",
    verified: true
  },
  {
    title: "Cardboard Boxes - Clean and Flattened",
    description: "Large collection of clean cardboard boxes. All boxes are flattened and sorted. Dry condition, no contamination. Perfect for paper recycling mills.",
    wasteType: "Paper",
    quantity: "150 KG",
    price: 400,
    unit: "points",
    location: "Ring Road, Raipur, Chhattisgarh 492001",
    latitude: "21.2550",
    longitude: "81.6400",
    imageUrl: "https://images.unsplash.com/photo-1594736797933-d0401ba2fe65?w=800&h=600&fit=crop&q=80",
    listingType: "sell",
    deliveryOption: "delivery",
    qualityGrade: "A",
    verified: false
  },
  {
    title: "Used Batteries - Mixed Types",
    description: "Collection of used batteries including AA, AAA, mobile phone batteries, and small lithium batteries. Properly stored. For authorized battery recycling facilities only.",
    wasteType: "Battery",
    quantity: "10 KG",
    price: 350,
    unit: "points",
    location: "Dhamtari Road, Raipur, Chhattisgarh 492001",
    latitude: "21.2400",
    longitude: "81.6320",
    imageUrl: "https://images.unsplash.com/photo-1605870443993-3e1bb78956b7?w=800&h=600&fit=crop&q=80",
    listingType: "sell",
    deliveryOption: "pickup",
    qualityGrade: "B",
    verified: true
  },
  {
    title: "Plastic Containers and Food Packaging",
    description: "Clean plastic food containers, packaging materials, and disposable containers. All items are washed and sorted. Suitable for plastic recycling.",
    wasteType: "Plastic",
    quantity: "30 KG",
    price: 180,
    unit: "points",
    location: "Urla Industrial Area, Raipur, Chhattisgarh 492001",
    latitude: "21.2300",
    longitude: "81.6280",
    imageUrl: "https://images.unsplash.com/photo-1602143407151-7111542de6e8?w=800&h=600&fit=crop&q=80",
    listingType: "sell",
    deliveryOption: "pickup",
    qualityGrade: "B",
    verified: false
  },
  {
    title: "Old Clothes and Textiles",
    description: "Collection of old clothes, fabric scraps, and textile waste. Clean condition. Suitable for textile recycling or upcycling projects.",
    wasteType: "Textiles",
    quantity: "25 KG",
    price: 150,
    unit: "points",
    location: "Bhilai Nagar, Raipur, Chhattisgarh 492001",
    latitude: "21.2400",
    longitude: "81.6400",
    imageUrl: "https://images.unsplash.com/photo-1586350977773-b3b7ab4d2f9d?w=800&h=600&fit=crop&q=80",
    listingType: "sell",
    deliveryOption: "both",
    qualityGrade: "B",
    verified: false
  },
  {
    title: "Organic Waste - Kitchen Scraps",
    description: "Fresh kitchen organic waste including vegetable peels, fruit scraps, and food waste. Suitable for composting. Collected daily from restaurants.",
    wasteType: "Organic",
    quantity: "100 KG",
    price: 100,
    unit: "points",
    location: "Siltara Industrial Area, Raipur, Chhattisgarh 492001",
    latitude: "21.2700",
    longitude: "81.6250",
    imageUrl: "https://images.unsplash.com/photo-1625246333195-78d9c38ad449?w=800&h=600&fit=crop&q=80",
    listingType: "sell",
    deliveryOption: "pickup",
    qualityGrade: "A",
    verified: false
  },
  
  // BUYING LISTINGS (Looking to Buy)
  {
    title: "Looking to Buy: Clean Plastic Bottles",
    description: "We are looking to purchase clean PET plastic bottles in bulk. Minimum 100 KG. Must be clean, sorted, and free from contamination. Willing to pay competitive rates.",
    wasteType: "Plastic",
    quantity: "100+ KG",
    price: 280,
    unit: "points",
    location: "Industrial Area, Pandri, Raipur, Chhattisgarh 492004",
    latitude: "21.2330",
    longitude: "81.6340",
    imageUrl: "https://images.unsplash.com/photo-1612817288484-6f916006741a?w=800&h=600&fit=crop&q=80",
    listingType: "buy",
    deliveryOption: "both",
    qualityGrade: "A",
    verified: true
  },
  {
    title: "Wanted: Scrap Metal - Copper and Aluminum",
    description: "Looking to purchase scrap copper and aluminum in large quantities. Clean metal preferred. Willing to pay good rates. Minimum 200 KG per order.",
    wasteType: "Metal",
    quantity: "200+ KG",
    price: 850,
    unit: "points",
    location: "Borsi Industrial Area, Raipur, Chhattisgarh 492001",
    latitude: "21.2200",
    longitude: "81.6200",
    imageUrl: "https://images.unsplash.com/photo-1621905252507-b35492cc74b4?w=800&h=600&fit=crop&q=80",
    listingType: "buy",
    deliveryOption: "pickup",
    qualityGrade: "A",
    verified: true
  },
  {
    title: "Need: Old Electronics for Recycling",
    description: "We buy old computers, laptops, mobile phones, and electronic devices for e-waste recycling. All conditions accepted. Data wiping service available. Competitive rates offered.",
    wasteType: "Electronics",
    quantity: "Any quantity",
    price: 1000,
    unit: "points",
    location: "VIP Road, Raipur, Chhattisgarh 492001",
    latitude: "21.2600",
    longitude: "81.6350",
    imageUrl: "https://images.unsplash.com/photo-1555774698-0b77e0d5fac6?w=800&h=600&fit=crop&q=80",
    listingType: "buy",
    deliveryOption: "both",
    qualityGrade: "B",
    verified: true
  },
  {
    title: "Buying: Used Batteries",
    description: "We purchase all types of used batteries including lead-acid, lithium, and button cells. Authorized recycler. Proper handling and disposal guaranteed.",
    wasteType: "Battery",
    quantity: "Any quantity",
    price: 300,
    unit: "points",
    location: "Dhamtari Road, Raipur, Chhattisgarh 492001",
    latitude: "21.2400",
    longitude: "81.6320",
    imageUrl: "https://images.unsplash.com/photo-1605870443993-3e1bb78956b7?w=800&h=600&fit=crop&q=80",
    listingType: "buy",
    deliveryOption: "pickup",
    qualityGrade: "Any",
    verified: true
  },
  {
    title: "Wanted: Glass Bottles - All Colors",
    description: "Looking to purchase glass bottles of all types and colors. Clean bottles preferred. Willing to pay based on quality and quantity. Minimum 50 KG.",
    wasteType: "Glass",
    quantity: "50+ KG",
    price: 220,
    unit: "points",
    location: "Khamtarai, Raipur, Chhattisgarh 492001",
    latitude: "21.2500",
    longitude: "81.6300",
    imageUrl: "https://images.unsplash.com/photo-1605745341112-85968b19335b?w=800&h=600&fit=crop&q=80",
    listingType: "buy",
    deliveryOption: "both",
    qualityGrade: "A",
    verified: false
  },
  {
    title: "Need: Paper Waste - Newspapers and Cardboard",
    description: "We buy newspapers, magazines, cardboard boxes, and other paper waste. Must be dry and clean. Bulk purchases preferred. Competitive rates for large quantities.",
    wasteType: "Paper",
    quantity: "150+ KG",
    price: 350,
    unit: "points",
    location: "Ring Road, Raipur, Chhattisgarh 492001",
    latitude: "21.2550",
    longitude: "81.6400",
    imageUrl: "https://images.unsplash.com/photo-1504711434969-e33886168f5c?w=800&h=600&fit=crop&q=80",
    listingType: "buy",
    deliveryOption: "delivery",
    qualityGrade: "B",
    verified: true
  }
];

async function addMarketplaceListings() {
  try {
    console.log('🚀 Starting to add marketplace listings...\n');
    
    // Get admin user or first user as seller
    const users = await db.select().from(Users).limit(1).execute();
    if (users.length === 0) {
      console.error('❌ No users found in database. Please create a user first.');
      process.exit(1);
    }
    const sellerId = users[0].id;
    console.log(`👤 Using seller ID: ${sellerId} (${users[0].name})\n`);
    
    // Get all existing listings to check for duplicates
    const existingListings = await db.select().from(MarketplaceListings).execute();
    const existingTitles = new Set(existingListings.map(l => l.title.toLowerCase()));
    
    let addedCount = 0;
    let skippedCount = 0;

    for (const listing of marketplaceListings) {
      try {
        // Check if listing already exists by title
        if (existingTitles.has(listing.title.toLowerCase())) {
          console.log(`⏭️  Skipping ${listing.title} - already exists`);
          skippedCount++;
          continue;
        }

        const result = await db.insert(MarketplaceListings).values({
          sellerId: sellerId,
          title: listing.title,
          description: listing.description,
          wasteType: listing.wasteType,
          quantity: listing.quantity,
          price: listing.price,
          unit: listing.unit,
          location: listing.location,
          latitude: listing.latitude,
          longitude: listing.longitude,
          imageUrl: listing.imageUrl,
          listingType: listing.listingType,
          deliveryOption: listing.deliveryOption,
          qualityGrade: listing.qualityGrade,
          verified: listing.verified,
          status: "active",
          views: 0,
        }).returning().execute();

        if (result && result.length > 0) {
          const typeEmoji = listing.listingType === 'buy' ? '🛒' : '💰';
          console.log(`${typeEmoji} Added: ${listing.title} (${listing.listingType})`);
          addedCount++;
        } else {
          console.log(`❌ Failed to add: ${listing.title}`);
        }
      } catch (error) {
        console.error(`❌ Error adding ${listing.title}:`, error.message);
      }
    }

    console.log(`\n📊 Summary:`);
    console.log(`   ✅ Successfully added: ${addedCount} listings`);
    console.log(`   ⏭️  Skipped (already exists): ${skippedCount} listings`);
    console.log(`   📦 Total processed: ${marketplaceListings.length} listings`);
    
    const sellCount = marketplaceListings.filter(l => l.listingType === 'sell').length;
    const buyCount = marketplaceListings.filter(l => l.listingType === 'buy').length;
    console.log(`\n📈 Breakdown:`);
    console.log(`   💰 Selling: ${sellCount} listings`);
    console.log(`   🛒 Looking to Buy: ${buyCount} listings`);
    console.log(`\n🎉 Script completed!`);
    
  } catch (error) {
    console.error('❌ Error adding marketplace listings:', error);
    process.exit(1);
  }
}

// Run the script
addMarketplaceListings().then(() => {
  process.exit(0);
}).catch((error) => {
  console.error('❌ Script failed:', error);
  process.exit(1);
});

``