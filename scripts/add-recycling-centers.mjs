import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { pgTable, serial, varchar, text, timestamp, jsonb, boolean, integer } from "drizzle-orm/pg-core";

const sql = neon(
  "postgresql://neondb_owner:npg_pCRI0WDo2zOV@ep-bold-tree-a4ifxjg9-pooler.us-east-1.aws.neon.tech/neondb?sslmode=require"
);

const RecyclingCenters = pgTable("recycling_centers", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  description: text("description"),
  address: text("address").notNull(),
  latitude: text("latitude"),
  longitude: text("longitude"),
  phone: varchar("phone", { length: 50 }),
  email: varchar("email", { length: 255 }),
  website: text("website"),
  acceptedMaterials: jsonb("accepted_materials"),
  operatingHours: jsonb("operating_hours"),
  ownerId: integer("owner_id"),
  verified: boolean("verified").notNull().default(false),
  averageRating: integer("average_rating").default(0),
  totalRatings: integer("total_ratings").default(0),
  imageUrl: text("image_url"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

const db = drizzle(sql);

const recyclingCenters = [
  {
    name: "Raipur Green Recycling Center",
    address: "Sector 27, Naya Raipur, Chhattisgarh 492001",
    description: "Comprehensive recycling facility accepting plastic, paper, metal, and glass. Operated by Raipur Municipal Corporation.",
    phone: "0771-2445678",
    email: "greenrecycle@raipurmc.gov.in",
    website: "https://raipurmc.gov.in/recycling",
    latitude: "21.2514",
    longitude: "81.6296",
    acceptedMaterials: ["Plastic", "Paper", "Metal", "Glass"],
    operatingHours: {
      monday: "9:00 AM - 6:00 PM",
      tuesday: "9:00 AM - 6:00 PM",
      wednesday: "9:00 AM - 6:00 PM",
      thursday: "9:00 AM - 6:00 PM",
      friday: "9:00 AM - 6:00 PM",
      saturday: "9:00 AM - 4:00 PM",
      sunday: "Closed"
    },
    verified: true
  },
  {
    name: "EcoWaste Solutions Pvt Ltd",
    address: "Industrial Area, Pandri, Raipur, Chhattisgarh 492004",
    description: "Private recycling company specializing in e-waste and plastic recycling. ISO certified facility.",
    phone: "0771-2567890",
    email: "info@ecowaste-raipur.com",
    website: "https://www.ecowaste-raipur.com",
    latitude: "21.2330",
    longitude: "81.6340",
    acceptedMaterials: ["Electronics", "Plastic", "Metal", "Battery"],
    operatingHours: {
      monday: "8:00 AM - 7:00 PM",
      tuesday: "8:00 AM - 7:00 PM",
      wednesday: "8:00 AM - 7:00 PM",
      thursday: "8:00 AM - 7:00 PM",
      friday: "8:00 AM - 7:00 PM",
      saturday: "9:00 AM - 5:00 PM",
      sunday: "10:00 AM - 2:00 PM"
    },
    verified: true
  },
  {
    name: "Chhattisgarh Paper Recycling Unit",
    address: "Bhilai Nagar, Raipur, Chhattisgarh 492001",
    description: "Specialized paper and cardboard recycling facility. Accepts all types of paper waste including newspapers, magazines, and cardboard.",
    phone: "0771-2456789",
    email: "paperrecycle@cgwaste.in",
    latitude: "21.2400",
    longitude: "81.6400",
    acceptedMaterials: ["Paper", "Textiles"],
    operatingHours: {
      monday: "9:00 AM - 6:00 PM",
      tuesday: "9:00 AM - 6:00 PM",
      wednesday: "9:00 AM - 6:00 PM",
      thursday: "9:00 AM - 6:00 PM",
      friday: "9:00 AM - 6:00 PM",
      saturday: "9:00 AM - 4:00 PM",
      sunday: "Closed"
    },
    verified: false
  },
  {
    name: "Metal Scrap Recycling Hub",
    address: "Borsi Industrial Area, Durg-Raipur Road, Raipur, Chhattisgarh 492001",
    description: "Large-scale metal recycling facility. Accepts ferrous and non-ferrous metals including aluminum, copper, steel, and iron.",
    phone: "0771-2678901",
    email: "metalscrap@raipur.com",
    latitude: "21.2200",
    longitude: "81.6200",
    acceptedMaterials: ["Metal"],
    operatingHours: {
      monday: "8:00 AM - 6:00 PM",
      tuesday: "8:00 AM - 6:00 PM",
      wednesday: "8:00 AM - 6:00 PM",
      thursday: "8:00 AM - 6:00 PM",
      friday: "8:00 AM - 6:00 PM",
      saturday: "8:00 AM - 4:00 PM",
      sunday: "Closed"
    },
    verified: true
  },
  {
    name: "Glass Recycling Center Raipur",
    address: "Khamtarai, Raipur, Chhattisgarh 492001",
    description: "Dedicated glass recycling facility. Accepts all types of glass bottles and containers. Environmentally friendly processing.",
    phone: "0771-2789012",
    email: "glassrecycle@cg.gov.in",
    latitude: "21.2500",
    longitude: "81.6300",
    acceptedMaterials: ["Glass"],
    operatingHours: {
      monday: "9:00 AM - 5:00 PM",
      tuesday: "9:00 AM - 5:00 PM",
      wednesday: "9:00 AM - 5:00 PM",
      thursday: "9:00 AM - 5:00 PM",
      friday: "9:00 AM - 5:00 PM",
      saturday: "9:00 AM - 3:00 PM",
      sunday: "Closed"
    },
    verified: false
  },
  {
    name: "E-Waste Management Center",
    address: "VIP Road, Raipur, Chhattisgarh 492001",
    description: "Authorized e-waste recycling facility. Handles computers, mobile phones, electronic appliances, and batteries. Compliant with e-waste management rules.",
    phone: "0771-2890123",
    email: "ewaste@raipurmc.gov.in",
    website: "https://raipurmc.gov.in/ewaste",
    latitude: "21.2600",
    longitude: "81.6350",
    acceptedMaterials: ["Electronics", "Battery"],
    operatingHours: {
      monday: "10:00 AM - 6:00 PM",
      tuesday: "10:00 AM - 6:00 PM",
      wednesday: "10:00 AM - 6:00 PM",
      thursday: "10:00 AM - 6:00 PM",
      friday: "10:00 AM - 6:00 PM",
      saturday: "10:00 AM - 4:00 PM",
      sunday: "Closed"
    },
    verified: true
  },
  {
    name: "Organic Waste Composting Unit",
    address: "Siltara Industrial Area, Raipur, Chhattisgarh 492001",
    description: "Organic waste composting and recycling facility. Converts organic waste into compost and biogas. Accepts food waste, garden waste, and agricultural waste.",
    phone: "0771-2901234",
    email: "organic@cgwaste.in",
    latitude: "21.2700",
    longitude: "81.6250",
    acceptedMaterials: ["Organic"],
    operatingHours: {
      monday: "8:00 AM - 5:00 PM",
      tuesday: "8:00 AM - 5:00 PM",
      wednesday: "8:00 AM - 5:00 PM",
      thursday: "8:00 AM - 5:00 PM",
      friday: "8:00 AM - 5:00 PM",
      saturday: "8:00 AM - 2:00 PM",
      sunday: "Closed"
    },
    verified: true
  },
  {
    name: "Plastic Waste Processing Plant",
    address: "Urla Industrial Area, Raipur, Chhattisgarh 492001",
    description: "Specialized plastic waste recycling and processing plant. Accepts all types of plastic waste and converts them into reusable materials.",
    phone: "0771-3012345",
    email: "plastic@recycle-raipur.com",
    latitude: "21.2300",
    longitude: "81.6280",
    acceptedMaterials: ["Plastic"],
    operatingHours: {
      monday: "9:00 AM - 6:00 PM",
      tuesday: "9:00 AM - 6:00 PM",
      wednesday: "9:00 AM - 6:00 PM",
      thursday: "9:00 AM - 6:00 PM",
      friday: "9:00 AM - 6:00 PM",
      saturday: "9:00 AM - 4:00 PM",
      sunday: "Closed"
    },
    verified: true
  },
  {
    name: "Battery Recycling Facility",
    address: "Dhamtari Road, Raipur, Chhattisgarh 492001",
    description: "Authorized battery recycling facility. Handles lead-acid batteries, lithium batteries, and other types of batteries. Safe and environmentally compliant processing.",
    phone: "0771-3123456",
    email: "battery@raipur-recycle.in",
    latitude: "21.2400",
    longitude: "81.6320",
    acceptedMaterials: ["Battery", "Electronics"],
    operatingHours: {
      monday: "9:00 AM - 5:00 PM",
      tuesday: "9:00 AM - 5:00 PM",
      wednesday: "9:00 AM - 5:00 PM",
      thursday: "9:00 AM - 5:00 PM",
      friday: "9:00 AM - 5:00 PM",
      saturday: "9:00 AM - 3:00 PM",
      sunday: "Closed"
    },
    verified: true
  },
  {
    name: "Universal Recycling Services",
    address: "Ring Road, Raipur, Chhattisgarh 492001",
    description: "Multi-material recycling facility accepting plastic, paper, metal, glass, and electronics. One-stop solution for all recycling needs.",
    phone: "0771-3234567",
    email: "universal@recycle-raipur.com",
    website: "https://www.universal-recycle-raipur.com",
    latitude: "21.2550",
    longitude: "81.6400",
    acceptedMaterials: ["Plastic", "Paper", "Metal", "Glass", "Electronics"],
    operatingHours: {
      monday: "9:00 AM - 6:00 PM",
      tuesday: "9:00 AM - 6:00 PM",
      wednesday: "9:00 AM - 6:00 PM",
      thursday: "9:00 AM - 6:00 PM",
      friday: "9:00 AM - 6:00 PM",
      saturday: "9:00 AM - 4:00 PM",
      sunday: "10:00 AM - 2:00 PM"
    },
    verified: true
  }
];

async function addRecyclingCenters() {
  try {
    console.log('🚀 Starting to add recycling centers...\n');
    
    // Get all existing centers to check for duplicates
    const existingCenters = await db.select().from(RecyclingCenters).execute();
    const existingNames = new Set(existingCenters.map(c => c.name.toLowerCase()));
    
    let addedCount = 0;
    let skippedCount = 0;

    for (const center of recyclingCenters) {
      try {
        // Check if center already exists by name
        if (existingNames.has(center.name.toLowerCase())) {
          console.log(`⏭️  Skipping ${center.name} - already exists`);
          skippedCount++;
          continue;
        }

        const result = await db.insert(RecyclingCenters).values({
          name: center.name,
          address: center.address,
          description: center.description,
          phone: center.phone,
          email: center.email,
          website: center.website,
          acceptedMaterials: center.acceptedMaterials,
          operatingHours: center.operatingHours,
          latitude: center.latitude,
          longitude: center.longitude,
          verified: center.verified,
          averageRating: 0,
          totalRatings: 0,
        }).returning().execute();

        if (result && result.length > 0) {
          console.log(`✅ Added: ${center.name}`);
          addedCount++;
        } else {
          console.log(`❌ Failed to add: ${center.name}`);
        }
      } catch (error) {
        console.error(`❌ Error adding ${center.name}:`, error.message);
      }
    }

    console.log(`\n📊 Summary:`);
    console.log(`   ✅ Successfully added: ${addedCount} recycling centers`);
    console.log(`   ⏭️  Skipped (already exists): ${skippedCount} centers`);
    console.log(`   📦 Total processed: ${recyclingCenters.length} centers`);
    console.log(`\n🎉 Script completed!`);
    
  } catch (error) {
    console.error('❌ Error adding recycling centers:', error);
    process.exit(1);
  }
}

// Run the script
addRecyclingCenters().then(() => {
  process.exit(0);
}).catch((error) => {
  console.error('❌ Script failed:', error);
  process.exit(1);
});

