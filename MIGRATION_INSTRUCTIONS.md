# Migration Instructions

This guide explains how to run the database migration scripts to add the role column and settings table to your database.

## Prerequisites

- Node.js installed (version 20 or higher)
- Database connection string configured
- `pg` package installed (already in your dependencies)

## Method 1: Using the Migration Script (Recommended)

### Option A: Using npm script
```bash
npm run migrate
```

### Option B: Running directly
```bash
# For ES modules (if your package.json has "type": "module")
node run-migrations.js

# OR for CommonJS version
node run-migrations.cjs
```

This will:
1. Connect to your Neon database
2. Run `migrate-add-role.sql` (adds role column to users table)
3. Run `migrate-add-settings.sql` (creates settings table)
4. Set kewojpro@gmail.com as admin
5. Insert default settings

## Method 2: Using Neon Console (Web UI)

1. Go to [Neon Console](https://console.neon.tech)
2. Select your project
3. Click on "SQL Editor"
4. Open `migrate-add-role.sql` and copy its contents
5. Paste and execute in the SQL Editor
6. Repeat for `migrate-add-settings.sql`

## Method 3: Using psql Command Line

If you have PostgreSQL client installed:

```bash
# Connect to your database
psql "postgresql://neondb_owner:npg_pCRI0WDo2zOV@ep-bold-tree-a4ifxjg9-pooler.us-east-1.aws.neon.tech/neondb?sslmode=require"

# Then run the SQL files
\i migrate-add-role.sql
\i migrate-add-settings.sql
```

## Method 4: Using a Database GUI Tool

Tools like **pgAdmin**, **DBeaver**, or **TablePlus**:

1. Connect to your Neon database using the connection string
2. Open the SQL query editor
3. Copy and paste the contents of `migrate-add-role.sql`
4. Execute the query
5. Repeat for `migrate-add-settings.sql`

## What the Migrations Do

### migrate-add-role.sql
- Adds `role` column to `users` table (default: 'user')
- Sets kewojpro@gmail.com as admin
- Updates any NULL roles to 'user'

### migrate-add-settings.sql
- Creates `settings` table
- Inserts default settings:
  - Points per report: 10
  - Points per collection: 20
  - Min/Max collection rewards
  - Website name and description
  - Notification settings
  - Maintenance mode: false
  - Max reports per day: 10

## Verification

After running migrations, verify they worked:

1. Check if role column exists:
   ```sql
   SELECT column_name, data_type, column_default 
   FROM information_schema.columns 
   WHERE table_name = 'users' AND column_name = 'role';
   ```

2. Check if settings table exists:
   ```sql
   SELECT * FROM settings;
   ```

3. Verify admin user:
   ```sql
   SELECT email, role FROM users WHERE email = 'kewojpro@gmail.com';
   ```

## Troubleshooting

### Error: "column already exists"
- This means the role column was already added. The migration uses `IF NOT EXISTS`, so it's safe to run again.

### Error: "table already exists"
- The settings table already exists. The migration uses `IF NOT EXISTS`, so it's safe to run again.

### Connection timeout
- Check your internet connection
- Verify the database connection string is correct
- Try running the migration again

### Permission denied
- Make sure you're using the correct database credentials
- Check that your IP is allowed in Neon's connection settings

## Notes

- Migrations are **idempotent** - safe to run multiple times
- The scripts use `IF NOT EXISTS` clauses to prevent errors
- Your existing data will be preserved
- New users will default to 'user' role
- kewojpro@gmail.com will automatically be set to admin

