import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

const dataDir = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'farmfeed.db');
export const db = new DatabaseSync(dbPath);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    formulator_id TEXT UNIQUE NOT NULL,
    display_name TEXT NOT NULL,
    farm_name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    is_demo INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS crops (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    variety TEXT NOT NULL,
    reference_key TEXT NOT NULL,
    opening_qty_kg REAL NOT NULL,
    available_qty_kg REAL NOT NULL,
    low_stock_threshold_kg REAL NOT NULL,
    price_per_kg REAL NOT NULL,
    moisture_pct REAL NOT NULL,
    dm_pct REAL NOT NULL,
    dm_quantity_kg REAL NOT NULL,
    harvest_date TEXT NOT NULL,
    storage_condition TEXT NOT NULL,
    observed_quality TEXT NOT NULL,
    moisture_source TEXT NOT NULL,
    nutrient_source TEXT NOT NULL,
    nutrient_confidence_label TEXT NOT NULL,
    source_reference TEXT NOT NULL,
    nutrients_json TEXT NOT NULL,
    quality_notes TEXT NOT NULL,
    last_sensor_reading_at TEXT,
    is_sample_data INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS animals (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    animal_code TEXT NOT NULL,
    name TEXT NOT NULL,
    species TEXT NOT NULL,
    breed TEXT NOT NULL,
    age_years REAL NOT NULL,
    sex TEXT NOT NULL,
    body_weight_kg REAL NOT NULL,
    daily_milk_litres REAL NOT NULL,
    milk_fat_pct REAL,
    lactation_stage TEXT NOT NULL,
    days_in_milk INTEGER,
    pregnancy_status TEXT NOT NULL,
    body_condition_score REAL,
    health_status TEXT NOT NULL,
    current_feed_intake_kg REAL,
    current_diet_notes TEXT NOT NULL,
    existing_diet_json TEXT NOT NULL,
    is_sample_data INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS formulations (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    version INTEGER NOT NULL,
    plan_name TEXT NOT NULL,
    animal_id TEXT NOT NULL,
    animal_snapshot_json TEXT NOT NULL,
    requirements_snapshot_json TEXT NOT NULL,
    budget_per_day_inr REAL NOT NULL,
    batch_days INTEGER NOT NULL,
    prep_cost_inr REAL NOT NULL,
    transport_cost_inr REAL NOT NULL,
    account_existing_diet INTEGER NOT NULL,
    selected_crop_ids_json TEXT NOT NULL,
    ration_json TEXT NOT NULL,
    achieved_json TEXT NOT NULL,
    daily_feed_cost_inr REAL NOT NULL,
    batch_feed_cost_inr REAL NOT NULL,
    cost_per_litre_milk_inr REAL,
    status TEXT NOT NULL,
    prepared_at TEXT,
    warnings_json TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS reports (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    formulation_id TEXT NOT NULL,
    report_title TEXT NOT NULL,
    animal_id TEXT NOT NULL,
    animal_name TEXT NOT NULL,
    animal_code TEXT NOT NULL,
    version INTEGER NOT NULL,
    created_at TEXT NOT NULL,
    payload_json TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS inventory_transactions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    crop_id TEXT NOT NULL,
    crop_name TEXT NOT NULL,
    type TEXT NOT NULL,
    quantity_change_kg REAL NOT NULL,
    balance_after_kg REAL NOT NULL,
    unit_price_inr REAL NOT NULL,
    reference_note TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
`);
