-- Migration script to add role column to users table
-- Run this script if you have an existing database without the role column

-- Add role column with default value 'user'
ALTER TABLE users 
ADD COLUMN IF NOT EXISTS role VARCHAR(20) NOT NULL DEFAULT 'user';

-- Update any existing NULL values (shouldn't be any, but just in case)
UPDATE users 
SET role = 'user' 
WHERE role IS NULL;

-- Set kewojpro@gmail.com as admin
UPDATE users 
SET role = 'admin' 
WHERE email = 'kewojpro@gmail.com';

-- Optional: Set a specific user as driver (replace 'driver@example.com' with actual driver email)
-- UPDATE users SET role = 'driver' WHERE email = 'driver@example.com';

