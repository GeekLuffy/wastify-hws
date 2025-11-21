-- Migration script to add settings table
-- Run this script to create the settings table in your database

CREATE TABLE IF NOT EXISTS settings (
  id SERIAL PRIMARY KEY,
  key VARCHAR(255) NOT NULL UNIQUE,
  value TEXT NOT NULL,
  description TEXT,
  updated_at TIMESTAMP DEFAULT NOW() NOT NULL,
  updated_by INTEGER REFERENCES users(id)
);

-- Insert default settings
INSERT INTO settings (key, value, description) VALUES
  ('points_per_report', '10', 'Points awarded for reporting waste'),
  ('points_per_collection', '20', 'Points awarded for collecting waste'),
  ('min_collection_reward', '10', 'Minimum reward for collection'),
  ('max_collection_reward', '60', 'Maximum reward for collection'),
  ('website_name', 'WastiFY', 'Website name'),
  ('website_description', 'Eco-Friendly Waste Management Platform', 'Website description'),
  ('enable_notifications', 'true', 'Enable push notifications'),
  ('enable_email_notifications', 'true', 'Enable email notifications'),
  ('maintenance_mode', 'false', 'Maintenance mode (true/false)'),
  ('max_reports_per_day', '10', 'Maximum reports a user can submit per day')
ON CONFLICT (key) DO NOTHING;

