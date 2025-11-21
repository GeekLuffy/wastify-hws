import pkg from 'pg';
const { Client } = pkg;
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const client = new Client({
    connectionString: 'postgresql://neondb_owner:npg_pCRI0WDo2zOV@ep-bold-tree-a4ifxjg9-pooler.us-east-1.aws.neon.tech/neondb?sslmode=require&connect_timeout=30',
});

async function runMigration(filename) {
    try {
        const filePath = path.join(__dirname, filename);
        const sql = fs.readFileSync(filePath, 'utf8');
        
        console.log(`\n📝 Running migration: ${filename}`);
        await client.query(sql);
        console.log(`✅ Migration ${filename} completed successfully!`);
    } catch (error) {
        console.error(`❌ Error running migration ${filename}:`, error.message);
        throw error;
    }
}

async function runAllMigrations() {
    try {
        await client.connect();
        console.log("🔌 Connected to the database successfully!\n");

        // Run migrations in order
        await runMigration('migrate-add-role.sql');
        await runMigration('migrate-add-settings.sql');

        console.log("\n🎉 All migrations completed successfully!");
    } catch (error) {
        console.error("❌ Migration failed:", error);
        process.exit(1);
    } finally {
        await client.end();
        console.log("\n🔌 Database connection closed.");
    }
}

// Run migrations
runAllMigrations();

