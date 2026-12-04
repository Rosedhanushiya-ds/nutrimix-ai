import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { NextFunction, Request, Response } from 'express';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import { db } from './src/server/db';
import { seedDemoDataForUser } from './src/server/seedDemo';
import { calculateAnimalRequirements, generateFeedingSchedule } from './src/shared/nutrition';
import { optimizeFeedMixture } from './src/shared/optimizer';
import {
  AnimalRecord,
  CropRecord,
  FeedFormulationRecord,
  FeedReportRecord,
  InventoryTransaction,
  UserSessionInfo,
} from './src/shared/types';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const DEMO_MODE_ENABLED = process.env.DISABLE_DEMO_MODE !== 'true';
const DEMO_FORMULATOR_ID = 'DEMO-TN-01';

// Password hashing helpers using Node crypto.scryptSync + timingSafeEqual
function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, originalHex] = parts;
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  const originalBuf = Buffer.from(originalHex, 'hex');
  if (derivedBuf.length !== originalBuf.length) return false;
  return crypto.timingSafeEqual(derivedBuf, originalBuf);
}

function createSessionToken(userId: string): string {
  const token = crypto.randomBytes(32).toString('hex');
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();
  db.prepare(
    'INSERT INTO sessions (token, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)'
  ).run(token, userId, expiresAt, now.toISOString());
  return token;
}

interface AuthRequest extends Request {
  user?: UserSessionInfo;
  authToken?: string;
}

function requireAuth(req: AuthRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  const token = authHeader.slice(7).trim();
  if (!token) {
    res.status(401).json({ error: 'Invalid session token' });
    return;
  }

  const row = db
    .prepare(
      `SELECT s.token, s.expires_at, u.id, u.formulator_id, u.display_name, u.farm_name, u.is_demo
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token = ?`
    )
    .get(token) as
    | {
        token: string;
        expires_at: string;
        id: string;
        formulator_id: string;
        display_name: string;
        farm_name: string;
        is_demo: number;
      }
    | undefined;

  if (!row || new Date(row.expires_at).getTime() < Date.now()) {
    if (row) {
      db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
    }
    res.status(401).json({ error: 'Session expired. Please log in again.' });
    return;
  }

  req.user = {
    id: row.id,
    formulatorId: row.formulator_id,
    displayName: row.display_name,
    farmName: row.farm_name,
    isDemo: row.is_demo === 1,
  };
  req.authToken = token;
  next();
}

function mapCropRow(r: Record<string, unknown>): CropRecord {
  return {
    id: String(r.id),
    userId: String(r.user_id),
    name: String(r.name),
    category: String(r.category) as CropRecord['category'],
    variety: String(r.variety),
    referenceKey: String(r.reference_key),
    openingQtyKg: Number(r.opening_qty_kg),
    availableQtyKg: Number(r.available_qty_kg),
    lowStockThresholdKg: Number(r.low_stock_threshold_kg),
    pricePerKg: Number(r.price_per_kg),
    moisturePct: Number(r.moisture_pct),
    dmPct: Number(r.dm_pct),
    dmQuantityKg: Number(r.dm_quantity_kg),
    harvestDate: String(r.harvest_date),
    storageCondition: String(r.storage_condition) as CropRecord['storageCondition'],
    observedQuality: String(r.observed_quality) as CropRecord['observedQuality'],
    moistureSource: String(r.moisture_source) as CropRecord['moistureSource'],
    nutrientSource: String(r.nutrient_source) as CropRecord['nutrientSource'],
    nutrientConfidenceLabel: String(r.nutrient_confidence_label),
    sourceReference: String(r.source_reference),
    nutrientsDM: JSON.parse(String(r.nutrients_json)),
    qualityNotes: String(r.quality_notes),
    lastSensorReadingAt: r.last_sensor_reading_at ? String(r.last_sensor_reading_at) : null,
    isSampleData: Number(r.is_sample_data) === 1,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

function mapAnimalRow(r: Record<string, unknown>): AnimalRecord {
  return {
    id: String(r.id),
    userId: String(r.user_id),
    animalCode: String(r.animal_code),
    name: String(r.name),
    species: String(r.species) as AnimalRecord['species'],
    breed: String(r.breed),
    ageYears: Number(r.age_years),
    sex: String(r.sex) as AnimalRecord['sex'],
    bodyWeightKg: Number(r.body_weight_kg),
    dailyMilkLitres: Number(r.daily_milk_litres),
    milkFatPct: r.milk_fat_pct !== null && r.milk_fat_pct !== undefined ? Number(r.milk_fat_pct) : null,
    lactationStage: String(r.lactation_stage) as AnimalRecord['lactationStage'],
    daysInMilk: r.days_in_milk !== null && r.days_in_milk !== undefined ? Number(r.days_in_milk) : null,
    pregnancyStatus: String(r.pregnancy_status) as AnimalRecord['pregnancyStatus'],
    bodyConditionScore:
      r.body_condition_score !== null && r.body_condition_score !== undefined
        ? Number(r.body_condition_score)
        : null,
    healthStatus: String(r.health_status) as AnimalRecord['healthStatus'],
    currentFeedIntakeKg:
      r.current_feed_intake_kg !== null && r.current_feed_intake_kg !== undefined
        ? Number(r.current_feed_intake_kg)
        : null,
    currentDietNotes: String(r.current_diet_notes),
    existingDietItems: JSON.parse(String(r.existing_diet_json)),
    isSampleData: Number(r.is_sample_data) === 1,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

function mapFormulationRow(r: Record<string, unknown>): FeedFormulationRecord {
  return {
    id: String(r.id),
    userId: String(r.user_id),
    version: Number(r.version),
    planName: String(r.plan_name),
    animalId: String(r.animal_id),
    animalSnapshot: JSON.parse(String(r.animal_snapshot_json)),
    requirementsSnapshot: JSON.parse(String(r.requirements_snapshot_json)),
    budgetPerDayInr: Number(r.budget_per_day_inr),
    batchDays: Number(r.batch_days),
    prepCostInr: Number(r.prep_cost_inr),
    transportCostInr: Number(r.transport_cost_inr),
    accountExistingDiet: Number(r.account_existing_diet) === 1,
    selectedCropIds: JSON.parse(String(r.selected_crop_ids_json)),
    ration: JSON.parse(String(r.ration_json)),
    achieved: JSON.parse(String(r.achieved_json)),
    dailyFeedCostInr: Number(r.daily_feed_cost_inr),
    batchFeedCostInr: Number(r.batch_feed_cost_inr),
    costPerLitreMilkInr:
      r.cost_per_litre_milk_inr !== null && r.cost_per_litre_milk_inr !== undefined
        ? Number(r.cost_per_litre_milk_inr)
        : null,
    status: String(r.status) as FeedFormulationRecord['status'],
    preparedAt: r.prepared_at ? String(r.prepared_at) : null,
    warnings: JSON.parse(String(r.warnings_json)),
    createdAt: String(r.created_at),
  };
}

function mapTransactionRow(r: Record<string, unknown>): InventoryTransaction {
  return {
    id: String(r.id),
    userId: String(r.user_id),
    cropId: String(r.crop_id),
    cropName: String(r.crop_name),
    type: String(r.type) as InventoryTransaction['type'],
    quantityChangeKg: Number(r.quantity_change_kg),
    balanceAfterKg: Number(r.balance_after_kg),
    unitPriceInr: Number(r.unit_price_inr),
    referenceNote: String(r.reference_note),
    createdAt: String(r.created_at),
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // Auth endpoints
  app.get('/api/auth/status', (_req, res) => {
    res.json({
      demoModeEnabled: DEMO_MODE_ENABLED,
      demoFormulatorId: DEMO_MODE_ENABLED ? DEMO_FORMULATOR_ID : null,
    });
  });

  app.post('/api/auth/register', (req, res) => {
    const { formulatorId, displayName, farmName, password } = req.body || {};
    const cleanId = String(formulatorId || '').trim();
    const cleanName = String(displayName || '').trim();
    const cleanFarm = String(farmName || '').trim() || 'Smallholder Dairy Farm';
    const rawPass = String(password || '');

    if (cleanId.length < 3 || cleanId.length > 40) {
      res.status(400).json({ error: 'Formulator ID must be 3–40 characters.' });
      return;
    }
    if (cleanId.toUpperCase() === DEMO_FORMULATOR_ID) {
      res.status(400).json({ error: 'This ID is reserved for Demo Mode.' });
      return;
    }
    if (cleanName.length < 2) {
      res.status(400).json({ error: 'Display name must be at least 2 characters.' });
      return;
    }
    if (rawPass.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters.' });
      return;
    }

    const existing = db
      .prepare('SELECT id FROM users WHERE LOWER(formulator_id) = LOWER(?)')
      .get(cleanId);
    if (existing) {
      res.status(409).json({ error: 'Formulator ID is already registered.' });
      return;
    }

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const passwordHash = hashPassword(rawPass);

    db.prepare(
      'INSERT INTO users (id, formulator_id, display_name, farm_name, password_hash, is_demo, created_at) VALUES (?, ?, ?, ?, ?, 0, ?)'
    ).run(id, cleanId, cleanName, cleanFarm, passwordHash, now);

    const token = createSessionToken(id);
    res.status(201).json({
      token,
      user: {
        id,
        formulatorId: cleanId,
        displayName: cleanName,
        farmName: cleanFarm,
        isDemo: false,
      },
    });
  });

  app.post('/api/auth/login', (req, res) => {
    const { formulatorId, password } = req.body || {};
    const cleanId = String(formulatorId || '').trim();
    const rawPass = String(password || '');

    if (!cleanId || !rawPass) {
      res.status(400).json({ error: 'Formulator ID and password are required.' });
      return;
    }

    const row = db
      .prepare(
        'SELECT id, formulator_id, display_name, farm_name, password_hash, is_demo FROM users WHERE LOWER(formulator_id) = LOWER(?)'
      )
      .get(cleanId) as
      | {
          id: string;
          formulator_id: string;
          display_name: string;
          farm_name: string;
          password_hash: string;
          is_demo: number;
        }
      | undefined;

    if (!row || !verifyPassword(rawPass, row.password_hash)) {
      res.status(401).json({ error: 'Invalid Formulator ID or password.' });
      return;
    }

    const token = createSessionToken(row.id);
    res.json({
      token,
      user: {
        id: row.id,
        formulatorId: row.formulator_id,
        displayName: row.display_name,
        farmName: row.farm_name,
        isDemo: row.is_demo === 1,
      },
    });
  });

  app.post('/api/auth/demo', (_req, res) => {
    if (!DEMO_MODE_ENABLED) {
      res.status(403).json({ error: 'Demo mode is disabled in this environment.' });
      return;
    }

    let demoRow = db
      .prepare('SELECT id, formulator_id, display_name, farm_name, is_demo FROM users WHERE formulator_id = ?')
      .get(DEMO_FORMULATOR_ID) as
      | {
          id: string;
          formulator_id: string;
          display_name: string;
          farm_name: string;
          is_demo: number;
        }
      | undefined;

    if (!demoRow) {
      const id = crypto.randomUUID();
      const now = new Date().toISOString();
      // Non-login random hash; demo user authenticates via dedicated demo endpoint
      const demoHash = hashPassword(crypto.randomBytes(24).toString('hex'));
      db.prepare(
        'INSERT INTO users (id, formulator_id, display_name, farm_name, password_hash, is_demo, created_at) VALUES (?, ?, ?, ?, ?, 1, ?)'
      ).run(id, DEMO_FORMULATOR_ID, 'K. Murugan (Demo Formulator)', 'Cauvery Delta Smallholder Dairy (Sample)', demoHash, now);

      demoRow = {
        id,
        formulator_id: DEMO_FORMULATOR_ID,
        display_name: 'K. Murugan (Demo Formulator)',
        farm_name: 'Cauvery Delta Smallholder Dairy (Sample)',
        is_demo: 1,
      };
    }

    seedDemoDataForUser(demoRow.id, false);
    const token = createSessionToken(demoRow.id);
    res.json({
      token,
      user: {
        id: demoRow.id,
        formulatorId: demoRow.formulator_id,
        displayName: demoRow.display_name,
        farmName: demoRow.farm_name,
        isDemo: true,
      },
    });
  });

  app.post('/api/auth/logout', requireAuth, (req: AuthRequest, res) => {
    if (req.authToken) {
      db.prepare('DELETE FROM sessions WHERE token = ?').run(req.authToken);
    }
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthRequest, res) => {
    res.json({ user: req.user });
  });

  app.post('/api/demo/reset', requireAuth, (req: AuthRequest, res) => {
    if (!req.user) return;
    seedDemoDataForUser(req.user.id, true);
    res.json({ ok: true });
  });

  // CROPS CRUD
  app.get('/api/crops', requireAuth, (req: AuthRequest, res) => {
    const rows = db
      .prepare('SELECT * FROM crops WHERE user_id = ? ORDER BY created_at DESC')
      .all(req.user!.id) as Record<string, unknown>[];
    res.json({ crops: rows.map(mapCropRow) });
  });

  app.post('/api/crops', requireAuth, (req: AuthRequest, res) => {
    const body = req.body || {};
    const name = String(body.name || '').trim();
    const category = String(body.category || '').trim();
    const variety = String(body.variety || '').trim() || 'Local';
    const referenceKey = String(body.referenceKey || 'bajra_grain');
    const availableQtyKg = Number(body.availableQtyKg);
    const lowStockThresholdKg = Math.max(0, Number(body.lowStockThresholdKg ?? 25));
    const pricePerKg = Number(body.pricePerKg);
    const moisturePct = Number(body.moisturePct);
    const harvestDate = String(body.harvestDate || new Date().toISOString().slice(0, 10));
    const storageCondition = String(body.storageCondition || 'dry_ventilated');
    const observedQuality = String(body.observedQuality || 'good');
    const moistureSource = String(body.moistureSource || 'user_entered');
    const nutrientSource = String(body.nutrientSource || 'ICAR_REFERENCE');
    const nutrientConfidenceLabel = String(
      body.nutrientConfidenceLabel || 'ICAR (2013) Reference Estimate'
    );
    const sourceReference = String(body.sourceReference || 'ICAR (2013) Feed Composition Tables');
    const qualityNotes = String(body.qualityNotes || '');
    const nutrientsDM = body.nutrientsDM;

    if (!name || name.length < 2) {
      res.status(400).json({ error: 'Ingredient name is required.' });
      return;
    }
    if (!Number.isFinite(availableQtyKg) || availableQtyKg < 0) {
      res.status(400).json({ error: 'Available quantity (kg) must be 0 or greater.' });
      return;
    }
    if (!Number.isFinite(pricePerKg) || pricePerKg < 0) {
      res.status(400).json({ error: 'Price per kg (INR) must be 0 or greater.' });
      return;
    }
    if (!Number.isFinite(moisturePct) || moisturePct < 0 || moisturePct > 95) {
      res.status(400).json({ error: 'Moisture percentage must be between 0% and 95%.' });
      return;
    }
    if (!nutrientsDM || typeof nutrientsDM !== 'object') {
      res.status(400).json({ error: 'Nutrient composition values on DM basis are required.' });
      return;
    }

    const dmPct = Number((100 - moisturePct).toFixed(2));
    const dmQuantityKg = Number(((availableQtyKg * dmPct) / 100).toFixed(2));
    const id = crypto.randomUUID();
    const now = new Date().toISOString();

    db.prepare(`
      INSERT INTO crops (
        id, user_id, name, category, variety, reference_key, opening_qty_kg, available_qty_kg,
        low_stock_threshold_kg, price_per_kg, moisture_pct, dm_pct, dm_quantity_kg,
        harvest_date, storage_condition, observed_quality, moisture_source, nutrient_source,
        nutrient_confidence_label, source_reference, nutrients_json, quality_notes,
        last_sensor_reading_at, is_sample_data, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
    `).run(
      id,
      req.user!.id,
      name,
      category,
      variety,
      referenceKey,
      availableQtyKg,
      availableQtyKg,
      lowStockThresholdKg,
      pricePerKg,
      moisturePct,
      dmPct,
      dmQuantityKg,
      harvestDate,
      storageCondition,
      observedQuality,
      moistureSource,
      nutrientSource,
      nutrientConfidenceLabel,
      sourceReference,
      JSON.stringify(nutrientsDM),
      qualityNotes,
      moistureSource === 'simulated_sensor' || moistureSource === 'hardware_sensor' ? now : null,
      now,
      now
    );

    if (availableQtyKg > 0) {
      db.prepare(`
        INSERT INTO inventory_transactions (
          id, user_id, crop_id, crop_name, type, quantity_change_kg, balance_after_kg,
          unit_price_inr, reference_note, created_at
        ) VALUES (?, ?, ?, ?, 'opening', ?, ?, ?, ?, ?)
      `).run(
        crypto.randomUUID(),
        req.user!.id,
        id,
        name,
        availableQtyKg,
        availableQtyKg,
        pricePerKg,
        'Initial crop registration stock',
        now
      );
    }

    const created = db.prepare('SELECT * FROM crops WHERE id = ?').get(id) as Record<string, unknown>;
    res.status(201).json({ crop: mapCropRow(created) });
  });

  app.put('/api/crops/:id', requireAuth, (req: AuthRequest, res) => {
    const cropId = String(req.params.id);
    const existing = db
      .prepare('SELECT * FROM crops WHERE id = ? AND user_id = ?')
      .get(cropId, req.user!.id) as Record<string, unknown> | undefined;

    if (!existing) {
      res.status(404).json({ error: 'Crop record not found.' });
      return;
    }

    const body = req.body || {};
    const name = String(body.name ?? existing.name).trim();
    const category = String(body.category ?? existing.category);
    const variety = String(body.variety ?? existing.variety).trim();
    const referenceKey = String(body.referenceKey ?? existing.reference_key);
    const availableQtyKg = Number(body.availableQtyKg ?? existing.available_qty_kg);
    const lowStockThresholdKg = Number(body.lowStockThresholdKg ?? existing.low_stock_threshold_kg);
    const pricePerKg = Number(body.pricePerKg ?? existing.price_per_kg);
    const moisturePct = Number(body.moisturePct ?? existing.moisture_pct);
    const harvestDate = String(body.harvestDate ?? existing.harvest_date);
    const storageCondition = String(body.storageCondition ?? existing.storage_condition);
    const observedQuality = String(body.observedQuality ?? existing.observed_quality);
    const moistureSource = String(body.moistureSource ?? existing.moisture_source);
    const nutrientSource = String(body.nutrientSource ?? existing.nutrient_source);
    const nutrientConfidenceLabel = String(
      body.nutrientConfidenceLabel ?? existing.nutrient_confidence_label
    );
    const sourceReference = String(body.sourceReference ?? existing.source_reference);
    const qualityNotes = String(body.qualityNotes ?? existing.quality_notes);
    const nutrientsDM = body.nutrientsDM ?? JSON.parse(String(existing.nutrients_json));

    if (!name || !Number.isFinite(availableQtyKg) || availableQtyKg < 0) {
      res.status(400).json({ error: 'Invalid crop name or quantity.' });
      return;
    }
    if (!Number.isFinite(pricePerKg) || pricePerKg < 0) {
      res.status(400).json({ error: 'Invalid price per kg.' });
      return;
    }
    if (!Number.isFinite(moisturePct) || moisturePct < 0 || moisturePct > 95) {
      res.status(400).json({ error: 'Moisture percentage must be between 0% and 95%.' });
      return;
    }

    const dmPct = Number((100 - moisturePct).toFixed(2));
    const dmQuantityKg = Number(((availableQtyKg * dmPct) / 100).toFixed(2));
    const now = new Date().toISOString();
    const sensorTimestamp =
      moistureSource === 'simulated_sensor' || moistureSource === 'hardware_sensor'
        ? now
        : existing.last_sensor_reading_at;

    db.prepare(`
      UPDATE crops SET
        name = ?, category = ?, variety = ?, reference_key = ?, available_qty_kg = ?,
        low_stock_threshold_kg = ?, price_per_kg = ?, moisture_pct = ?, dm_pct = ?,
        dm_quantity_kg = ?, harvest_date = ?, storage_condition = ?, observed_quality = ?,
        moisture_source = ?, nutrient_source = ?, nutrient_confidence_label = ?,
        source_reference = ?, nutrients_json = ?, quality_notes = ?,
        last_sensor_reading_at = ?, updated_at = ?
      WHERE id = ? AND user_id = ?
    `).run(
      name,
      category,
      variety,
      referenceKey,
      availableQtyKg,
      lowStockThresholdKg,
      pricePerKg,
      moisturePct,
      dmPct,
      dmQuantityKg,
      harvestDate,
      storageCondition,
      observedQuality,
      moistureSource,
      nutrientSource,
      nutrientConfidenceLabel,
      sourceReference,
      JSON.stringify(nutrientsDM),
      qualityNotes,
      sensorTimestamp ? String(sensorTimestamp) : null,
      now,
      cropId,
      req.user!.id
    );

    const updated = db.prepare('SELECT * FROM crops WHERE id = ?').get(cropId) as Record<string, unknown>;
    res.json({ crop: mapCropRow(updated) });
  });

  app.delete('/api/crops/:id', requireAuth, (req: AuthRequest, res) => {
    const cropId = String(req.params.id);
    const result = db
      .prepare('DELETE FROM crops WHERE id = ? AND user_id = ?')
      .run(cropId, req.user!.id);
    if (result.changes === 0) {
      res.status(404).json({ error: 'Crop record not found.' });
      return;
    }
    res.json({ ok: true });
  });

  // Portable Moisture Sensor Endpoint (accepts hardware payload or generates simulated probe reading)
  app.post('/api/sensor/moisture-reading', requireAuth, (req: AuthRequest, res) => {
    const { cropId, mode, probeReadingPct } = req.body || {};
    const crop = db
      .prepare('SELECT * FROM crops WHERE id = ? AND user_id = ?')
      .get(String(cropId || ''), req.user!.id) as Record<string, unknown> | undefined;

    if (!crop) {
      res.status(404).json({ error: 'Crop ingredient not found.' });
      return;
    }

    const baseMoisture = Number(crop.moisture_pct);
    const isHardware = mode === 'hardware' && Number.isFinite(Number(probeReadingPct));
    let measuredMoisture: number;

    if (isHardware) {
      measuredMoisture = Number(Math.min(95, Math.max(0, Number(probeReadingPct))).toFixed(1));
    } else {
      // Clearly labeled simulated 3-point dielectric probe reading around baseline
      const jitter = (Math.random() - 0.45) * 1.8;
      measuredMoisture = Number(Math.min(94, Math.max(2, baseMoisture + jitter)).toFixed(1));
    }

    const ambientTempC = Number((28 + Math.random() * 6).toFixed(1));
    const readingPoints = [
      Number(Math.max(1, measuredMoisture - 0.3).toFixed(1)),
      measuredMoisture,
      Number(Math.min(95, measuredMoisture + 0.3).toFixed(1)),
    ];

    res.json({
      cropId: String(crop.id),
      cropName: String(crop.name),
      mode: isHardware ? 'hardware_sensor' : 'simulated_sensor',
      isSimulated: !isHardware,
      measuredMoisturePct: measuredMoisture,
      dmPct: Number((100 - measuredMoisture).toFixed(2)),
      ambientTempC,
      readingPoints,
      disclaimer: isHardware
        ? 'Hardware moisture probe measurement recorded. Protein, energy, and fibre remain reference or lab values.'
        : 'SIMULATED SENSOR READING (no physical probe connected). Measures moisture only — does NOT measure protein, fibre, or energy.',
      timestamp: new Date().toISOString(),
    });
  });

  // ANIMALS CRUD
  app.get('/api/animals', requireAuth, (req: AuthRequest, res) => {
    const rows = db
      .prepare('SELECT * FROM animals WHERE user_id = ? ORDER BY created_at DESC')
      .all(req.user!.id) as Record<string, unknown>[];
    res.json({ animals: rows.map(mapAnimalRow) });
  });

  app.post('/api/animals', requireAuth, (req: AuthRequest, res) => {
    const b = req.body || {};
    const animalCode = String(b.animalCode || '').trim();
    const name = String(b.name || '').trim();
    const species = String(b.species || 'cattle');
    const breed = String(b.breed || '').trim() || 'Crossbred';
    const ageYears = Number(b.ageYears);
    const sex = String(b.sex || 'female');
    const bodyWeightKg = Number(b.bodyWeightKg);
    const dailyMilkLitres = Number(b.dailyMilkLitres ?? 0);
    const milkFatPct =
      b.milkFatPct !== null && b.milkFatPct !== undefined && b.milkFatPct !== ''
        ? Number(b.milkFatPct)
        : null;
    const lactationStage = String(b.lactationStage || 'mid');
    const daysInMilk =
      b.daysInMilk !== null && b.daysInMilk !== undefined && b.daysInMilk !== ''
        ? Number(b.daysInMilk)
        : null;
    const pregnancyStatus = String(b.pregnancyStatus || 'non_pregnant');
    const bodyConditionScore =
      b.bodyConditionScore !== null &&
      b.bodyConditionScore !== undefined &&
      b.bodyConditionScore !== ''
        ? Number(b.bodyConditionScore)
        : null;
    const healthStatus = String(b.healthStatus || 'healthy');
    const currentFeedIntakeKg =
      b.currentFeedIntakeKg !== null &&
      b.currentFeedIntakeKg !== undefined &&
      b.currentFeedIntakeKg !== ''
        ? Number(b.currentFeedIntakeKg)
        : null;
    const currentDietNotes = String(b.currentDietNotes || '');
    const existingDietItems = Array.isArray(b.existingDietItems) ? b.existingDietItems : [];

    if (!animalCode || !name) {
      res.status(400).json({ error: 'Animal ID code and name are required.' });
      return;
    }
    if (!Number.isFinite(bodyWeightKg) || bodyWeightKg < 40 || bodyWeightKg > 1200) {
      res.status(400).json({ error: 'Body weight must be between 40 kg and 1200 kg.' });
      return;
    }
    if (!Number.isFinite(dailyMilkLitres) || dailyMilkLitres < 0 || dailyMilkLitres > 65) {
      res.status(400).json({ error: 'Daily milk yield must be between 0 and 65 litres.' });
      return;
    }
    if (!Number.isFinite(ageYears) || ageYears < 0.2 || ageYears > 25) {
      res.status(400).json({ error: 'Age must be between 0.2 and 25 years.' });
      return;
    }

    const dup = db
      .prepare('SELECT id FROM animals WHERE user_id = ? AND LOWER(animal_code) = LOWER(?)')
      .get(req.user!.id, animalCode);
    if (dup) {
      res.status(409).json({ error: `Animal ID "${animalCode}" already exists.` });
      return;
    }

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO animals (
        id, user_id, animal_code, name, species, breed, age_years, sex, body_weight_kg,
        daily_milk_litres, milk_fat_pct, lactation_stage, days_in_milk, pregnancy_status,
        body_condition_score, health_status, current_feed_intake_kg, current_diet_notes,
        existing_diet_json, is_sample_data, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
    `).run(
      id,
      req.user!.id,
      animalCode,
      name,
      species,
      breed,
      ageYears,
      sex,
      bodyWeightKg,
      dailyMilkLitres,
      milkFatPct,
      lactationStage,
      daysInMilk,
      pregnancyStatus,
      bodyConditionScore,
      healthStatus,
      currentFeedIntakeKg,
      currentDietNotes,
      JSON.stringify(existingDietItems),
      now,
      now
    );

    const created = db.prepare('SELECT * FROM animals WHERE id = ?').get(id) as Record<string, unknown>;
    res.status(201).json({ animal: mapAnimalRow(created) });
  });

  app.put('/api/animals/:id', requireAuth, (req: AuthRequest, res) => {
    const animalId = String(req.params.id);
    const existing = db
      .prepare('SELECT * FROM animals WHERE id = ? AND user_id = ?')
      .get(animalId, req.user!.id) as Record<string, unknown> | undefined;

    if (!existing) {
      res.status(404).json({ error: 'Animal profile not found.' });
      return;
    }

    const b = req.body || {};
    const animalCode = String(b.animalCode ?? existing.animal_code).trim();
    const name = String(b.name ?? existing.name).trim();
    const species = String(b.species ?? existing.species);
    const breed = String(b.breed ?? existing.breed).trim();
    const ageYears = Number(b.ageYears ?? existing.age_years);
    const sex = String(b.sex ?? existing.sex);
    const bodyWeightKg = Number(b.bodyWeightKg ?? existing.body_weight_kg);
    const dailyMilkLitres = Number(b.dailyMilkLitres ?? existing.daily_milk_litres);
    const milkFatPct =
      b.milkFatPct === '' || b.milkFatPct === null
        ? null
        : b.milkFatPct !== undefined
        ? Number(b.milkFatPct)
        : existing.milk_fat_pct !== null
        ? Number(existing.milk_fat_pct)
        : null;
    const lactationStage = String(b.lactationStage ?? existing.lactation_stage);
    const daysInMilk =
      b.daysInMilk === '' || b.daysInMilk === null
        ? null
        : b.daysInMilk !== undefined
        ? Number(b.daysInMilk)
        : existing.days_in_milk !== null
        ? Number(existing.days_in_milk)
        : null;
    const pregnancyStatus = String(b.pregnancyStatus ?? existing.pregnancy_status);
    const bodyConditionScore =
      b.bodyConditionScore === '' || b.bodyConditionScore === null
        ? null
        : b.bodyConditionScore !== undefined
        ? Number(b.bodyConditionScore)
        : existing.body_condition_score !== null
        ? Number(existing.body_condition_score)
        : null;
    const healthStatus = String(b.healthStatus ?? existing.health_status);
    const currentFeedIntakeKg =
      b.currentFeedIntakeKg === '' || b.currentFeedIntakeKg === null
        ? null
        : b.currentFeedIntakeKg !== undefined
        ? Number(b.currentFeedIntakeKg)
        : existing.current_feed_intake_kg !== null
        ? Number(existing.current_feed_intake_kg)
        : null;
    const currentDietNotes = String(b.currentDietNotes ?? existing.current_diet_notes);
    const existingDietItems = Array.isArray(b.existingDietItems)
      ? b.existingDietItems
      : JSON.parse(String(existing.existing_diet_json));

    if (!animalCode || !name || !Number.isFinite(bodyWeightKg) || bodyWeightKg < 40) {
      res.status(400).json({ error: 'Invalid animal parameters.' });
      return;
    }

    const now = new Date().toISOString();
    db.prepare(`
      UPDATE animals SET
        animal_code = ?, name = ?, species = ?, breed = ?, age_years = ?, sex = ?,
        body_weight_kg = ?, daily_milk_litres = ?, milk_fat_pct = ?, lactation_stage = ?,
        days_in_milk = ?, pregnancy_status = ?, body_condition_score = ?, health_status = ?,
        current_feed_intake_kg = ?, current_diet_notes = ?, existing_diet_json = ?, updated_at = ?
      WHERE id = ? AND user_id = ?
    `).run(
      animalCode,
      name,
      species,
      breed,
      ageYears,
      sex,
      bodyWeightKg,
      dailyMilkLitres,
      milkFatPct,
      lactationStage,
      daysInMilk,
      pregnancyStatus,
      bodyConditionScore,
      healthStatus,
      currentFeedIntakeKg,
      currentDietNotes,
      JSON.stringify(existingDietItems),
      now,
      animalId,
      req.user!.id
    );

    const updated = db.prepare('SELECT * FROM animals WHERE id = ?').get(animalId) as Record<string, unknown>;
    res.json({ animal: mapAnimalRow(updated) });
  });

  app.delete('/api/animals/:id', requireAuth, (req: AuthRequest, res) => {
    const animalId = String(req.params.id);
    const result = db
      .prepare('DELETE FROM animals WHERE id = ? AND user_id = ?')
      .run(animalId, req.user!.id);
    if (result.changes === 0) {
      res.status(404).json({ error: 'Animal not found.' });
      return;
    }
    res.json({ ok: true });
  });

  // OPTIMIZER & FORMULATIONS
  app.post('/api/formulations/optimize', requireAuth, (req: AuthRequest, res) => {
    const { animalId, selectedCropIds, dailyBudgetInr, batchDays, accountExistingDiet } =
      req.body || {};

    const animalRow = db
      .prepare('SELECT * FROM animals WHERE id = ? AND user_id = ?')
      .get(String(animalId || ''), req.user!.id) as Record<string, unknown> | undefined;
    if (!animalRow) {
      res.status(404).json({ error: 'Selected animal not found.' });
      return;
    }

    const animal = mapAnimalRow(animalRow);
    const cropRows = db
      .prepare('SELECT * FROM crops WHERE user_id = ?')
      .all(req.user!.id) as Record<string, unknown>[];
    const crops = cropRows.map(mapCropRow);

    const budget = Number(dailyBudgetInr);
    const days = Math.max(1, Math.min(90, Math.round(Number(batchDays) || 1)));
    if (!Number.isFinite(budget) || budget <= 0) {
      res.status(400).json({ error: 'Please enter a positive daily feed budget (INR).' });
      return;
    }

    const ids: string[] = Array.isArray(selectedCropIds)
      ? selectedCropIds.map(String)
      : crops.map((c) => c.id);

    const requirements = calculateAnimalRequirements(animal);
    const result = optimizeFeedMixture({
      animal,
      requirements,
      crops,
      selectedCropIds: ids,
      dailyBudgetInr: budget,
      batchDays: days,
      accountExistingDiet: Boolean(accountExistingDiet),
    });

    res.json({ animal, requirements, result });
  });

  app.get('/api/formulations', requireAuth, (req: AuthRequest, res) => {
    const rows = db
      .prepare('SELECT * FROM formulations WHERE user_id = ? ORDER BY created_at DESC')
      .all(req.user!.id) as Record<string, unknown>[];
    res.json({ formulations: rows.map(mapFormulationRow) });
  });

  app.post('/api/formulations', requireAuth, (req: AuthRequest, res) => {
    const b = req.body || {};
    const animalId = String(b.animalId || '');
    const planName = String(b.planName || '').trim() || 'Balanced Dairy Ration';
    const budgetPerDayInr = Number(b.budgetPerDayInr);
    const batchDays = Math.max(1, Math.round(Number(b.batchDays) || 1));
    const prepCostInr = Math.max(0, Number(b.prepCostInr || 0));
    const transportCostInr = Math.max(0, Number(b.transportCostInr || 0));
    const accountExistingDiet = Boolean(b.accountExistingDiet);
    const selectedCropIds: string[] = Array.isArray(b.selectedCropIds) ? b.selectedCropIds : [];
    const ration = b.ration;
    const achieved = b.achieved;
    const warnings: string[] = Array.isArray(b.warnings) ? b.warnings : [];

    if (!animalId || !Array.isArray(ration) || ration.length === 0 || !achieved) {
      res.status(400).json({ error: 'Valid animal and feasible ration are required to save a plan.' });
      return;
    }

    const animalRow = db
      .prepare('SELECT * FROM animals WHERE id = ? AND user_id = ?')
      .get(animalId, req.user!.id) as Record<string, unknown> | undefined;
    if (!animalRow) {
      res.status(404).json({ error: 'Animal not found.' });
      return;
    }

    const animal = mapAnimalRow(animalRow);
    const requirements = calculateAnimalRequirements(animal);

    const verRow = db
      .prepare('SELECT COALESCE(MAX(version), 0) as maxVer FROM formulations WHERE user_id = ? AND animal_id = ?')
      .get(req.user!.id, animalId) as { maxVer: number };
    const nextVersion = (verRow?.maxVer || 0) + 1;

    const dailyFeedCostInr = Number(b.dailyFeedCostInr);
    const batchFeedCostInr = Number(b.batchFeedCostInr);
    const costPerLitreMilkInr =
      animal.dailyMilkLitres > 0
        ? Number((dailyFeedCostInr / animal.dailyMilkLitres).toFixed(2))
        : null;

    const formId = crypto.randomUUID();
    const now = new Date().toISOString();

    db.prepare(`
      INSERT INTO formulations (
        id, user_id, version, plan_name, animal_id, animal_snapshot_json,
        requirements_snapshot_json, budget_per_day_inr, batch_days, prep_cost_inr,
        transport_cost_inr, account_existing_diet, selected_crop_ids_json,
        ration_json, achieved_json, daily_feed_cost_inr, batch_feed_cost_inr,
        cost_per_litre_milk_inr, status, prepared_at, warnings_json, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'saved', NULL, ?, ?)
    `).run(
      formId,
      req.user!.id,
      nextVersion,
      `${planName} v${nextVersion}`,
      animalId,
      JSON.stringify(animal),
      JSON.stringify(requirements),
      budgetPerDayInr,
      batchDays,
      prepCostInr,
      transportCostInr,
      accountExistingDiet ? 1 : 0,
      JSON.stringify(selectedCropIds),
      JSON.stringify(ration),
      JSON.stringify(achieved),
      dailyFeedCostInr,
      batchFeedCostInr,
      costPerLitreMilkInr,
      JSON.stringify(warnings),
      now
    );

    const savedRow = db.prepare('SELECT * FROM formulations WHERE id = ?').get(formId) as Record<string, unknown>;
    const savedFormulation = mapFormulationRow(savedRow);

    // Automatically create immutable historical report snapshot (never overwrites old reports)
    const cropRows = db
      .prepare('SELECT * FROM crops WHERE user_id = ?')
      .all(req.user!.id) as Record<string, unknown>[];
    const cropsMap = new Map(cropRows.map((c) => [String(c.id), mapCropRow(c)]));

    const cropSnapshots = savedFormulation.ration.map((line) => {
      const c = cropsMap.get(line.cropId);
      return {
        cropId: line.cropId,
        name: line.cropName,
        variety: line.variety,
        moisturePct: c ? c.moisturePct : 11,
        dmPct: c ? c.dmPct : 89,
        moistureSource: c ? c.moistureSource : 'reference_default',
        nutrientSource: line.nutrientSource,
        confidenceLabel: line.confidenceLabel,
        sourceReference: c ? c.sourceReference : 'ICAR (2013)',
        pricePerKg: line.pricePerKgLocked,
        observedQuality: c ? c.observedQuality : 'good',
      };
    });

    const schedule = generateFeedingSchedule(
      animal,
      savedFormulation.ration,
      requirements.waterLitresPerDay
    );
    const reportId = crypto.randomUUID();
    const reportPayload: FeedReportRecord = {
      id: reportId,
      userId: req.user!.id,
      formulationId: formId,
      reportTitle: `${animal.name} (${animal.animalCode}) — Formulation v${nextVersion}`,
      animalId: animal.id,
      animalName: animal.name,
      animalCode: animal.animalCode,
      version: nextVersion,
      createdAt: now,
      formulation: savedFormulation,
      cropQualitySnapshots: cropSnapshots,
      schedule,
    };

    db.prepare(`
      INSERT INTO reports (
        id, user_id, formulation_id, report_title, animal_id, animal_name,
        animal_code, version, created_at, payload_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      reportId,
      req.user!.id,
      formId,
      reportPayload.reportTitle,
      animal.id,
      animal.name,
      animal.animalCode,
      nextVersion,
      now,
      JSON.stringify(reportPayload)
    );

    res.status(201).json({ formulation: savedFormulation, report: reportPayload });
  });

  // Confirm Batch Prepared -> Atomically deduct stock (prevents negative stock)
  app.post('/api/formulations/:id/confirm-prepare', requireAuth, (req: AuthRequest, res) => {
    const formId = String(req.params.id);
    const formRow = db
      .prepare('SELECT * FROM formulations WHERE id = ? AND user_id = ?')
      .get(formId, req.user!.id) as Record<string, unknown> | undefined;

    if (!formRow) {
      res.status(404).json({ error: 'Formulation not found.' });
      return;
    }

    const formulation = mapFormulationRow(formRow);
    const cropsRows = db
      .prepare('SELECT * FROM crops WHERE user_id = ?')
      .all(req.user!.id) as Record<string, unknown>[];
    const cropsById = new Map(cropsRows.map((r) => [String(r.id), mapCropRow(r)]));

    // Pre-check all ingredients to guarantee non-negative stock
    const shortages: string[] = [];
    for (const line of formulation.ration) {
      const crop = cropsById.get(line.cropId);
      if (!crop) {
        shortages.push(`${line.cropName} no longer exists in inventory.`);
        continue;
      }
      if (crop.availableQtyKg < line.batchAsFedKg - 0.01) {
        shortages.push(
          `${crop.name}: needs ${line.batchAsFedKg.toFixed(2)} kg, only ${crop.availableQtyKg.toFixed(2)} kg in stock.`
        );
      }
    }

    if (shortages.length > 0) {
      res.status(400).json({
        error: 'Insufficient inventory stock to confirm batch preparation.',
        shortages,
      });
      return;
    }

    const now = new Date().toISOString();
    const updateCropStmt = db.prepare(
      'UPDATE crops SET available_qty_kg = ?, dm_quantity_kg = ?, updated_at = ? WHERE id = ? AND user_id = ?'
    );
    const insertTxStmt = db.prepare(`
      INSERT INTO inventory_transactions (
        id, user_id, crop_id, crop_name, type, quantity_change_kg, balance_after_kg,
        unit_price_inr, reference_note, created_at
      ) VALUES (?, ?, ?, ?, 'batch_preparation', ?, ?, ?, ?, ?)
    `);

    db.exec('BEGIN');
    try {
      for (const line of formulation.ration) {
        const crop = cropsById.get(line.cropId)!;
        const nextQty = Number(Math.max(0, crop.availableQtyKg - line.batchAsFedKg).toFixed(2));
        const nextDmQty = Number(((nextQty * crop.dmPct) / 100).toFixed(2));
        updateCropStmt.run(nextQty, nextDmQty, now, crop.id, req.user!.id);
        insertTxStmt.run(
          crypto.randomUUID(),
          req.user!.id,
          crop.id,
          crop.name,
          Number((-line.batchAsFedKg).toFixed(2)),
          nextQty,
          line.pricePerKgLocked,
          `Prepared ${formulation.batchDays}-day batch for ${formulation.animalSnapshot.name} (${formulation.planName})`,
          now
        );
      }

      db.prepare(
        "UPDATE formulations SET status = 'prepared', prepared_at = ? WHERE id = ? AND user_id = ?"
      ).run(now, formId, req.user!.id);

      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    const updatedForm = db
      .prepare('SELECT * FROM formulations WHERE id = ?')
      .get(formId) as Record<string, unknown>;
    res.json({ formulation: mapFormulationRow(updatedForm) });
  });

  app.delete('/api/formulations/:id', requireAuth, (req: AuthRequest, res) => {
    const formId = String(req.params.id);
    db.exec('BEGIN');
    try {
      const result = db
        .prepare('DELETE FROM formulations WHERE id = ? AND user_id = ?')
        .run(formId, req.user!.id);
      if (result.changes === 0) {
        db.exec('ROLLBACK');
        res.status(404).json({ error: 'Feed plan / mixture not found.' });
        return;
      }
      db.prepare('DELETE FROM reports WHERE formulation_id = ? AND user_id = ?').run(
        formId,
        req.user!.id
      );
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
    res.json({ ok: true });
  });

  // INVENTORY RESTOCK / PURCHASE
  app.get('/api/inventory/transactions', requireAuth, (req: AuthRequest, res) => {
    const rows = db
      .prepare('SELECT * FROM inventory_transactions WHERE user_id = ? ORDER BY created_at DESC LIMIT 100')
      .all(req.user!.id) as Record<string, unknown>[];
    res.json({ transactions: rows.map(mapTransactionRow) });
  });

  app.delete('/api/inventory/transactions/:id', requireAuth, (req: AuthRequest, res) => {
    const txId = String(req.params.id);
    const result = db
      .prepare('DELETE FROM inventory_transactions WHERE id = ? AND user_id = ?')
      .run(txId, req.user!.id);
    if (result.changes === 0) {
      res.status(404).json({ error: 'Inventory transaction not found.' });
      return;
    }
    res.json({ ok: true });
  });

  app.post('/api/inventory/restock', requireAuth, (req: AuthRequest, res) => {
    const { cropId, addQtyKg, newPricePerKg, note } = req.body || {};
    const qty = Number(addQtyKg);
    if (!Number.isFinite(qty) || qty <= 0) {
      res.status(400).json({ error: 'Purchase quantity must be greater than 0 kg.' });
      return;
    }

    const row = db
      .prepare('SELECT * FROM crops WHERE id = ? AND user_id = ?')
      .get(String(cropId || ''), req.user!.id) as Record<string, unknown> | undefined;
    if (!row) {
      res.status(404).json({ error: 'Crop ingredient not found.' });
      return;
    }

    const crop = mapCropRow(row);
    const updatedQty = Number((crop.availableQtyKg + qty).toFixed(2));
    const updatedPrice =
      newPricePerKg !== undefined && newPricePerKg !== '' && Number(newPricePerKg) >= 0
        ? Number(newPricePerKg)
        : crop.pricePerKg;
    const updatedDmQty = Number(((updatedQty * crop.dmPct) / 100).toFixed(2));
    const now = new Date().toISOString();

    db.prepare(
      'UPDATE crops SET available_qty_kg = ?, price_per_kg = ?, dm_quantity_kg = ?, updated_at = ? WHERE id = ? AND user_id = ?'
    ).run(updatedQty, updatedPrice, updatedDmQty, now, crop.id, req.user!.id);

    db.prepare(`
      INSERT INTO inventory_transactions (
        id, user_id, crop_id, crop_name, type, quantity_change_kg, balance_after_kg,
        unit_price_inr, reference_note, created_at
      ) VALUES (?, ?, ?, ?, 'purchase', ?, ?, ?, ?, ?)
    `).run(
      crypto.randomUUID(),
      req.user!.id,
      crop.id,
      crop.name,
      qty,
      updatedQty,
      updatedPrice,
      String(note || 'Stock purchase / replenishment').trim(),
      now
    );

    const updated = db.prepare('SELECT * FROM crops WHERE id = ?').get(crop.id) as Record<string, unknown>;
    res.json({ crop: mapCropRow(updated) });
  });

  // REPORTS
  app.get('/api/reports', requireAuth, (req: AuthRequest, res) => {
    const rows = db
      .prepare('SELECT payload_json FROM reports WHERE user_id = ? ORDER BY created_at DESC')
      .all(req.user!.id) as Array<{ payload_json: string }>;
    const reports: FeedReportRecord[] = rows.map((r) => JSON.parse(r.payload_json));
    res.json({ reports });
  });

  app.delete('/api/reports/:id', requireAuth, (req: AuthRequest, res) => {
    const reportId = String(req.params.id);
    const result = db
      .prepare('DELETE FROM reports WHERE id = ? AND user_id = ?')
      .run(reportId, req.user!.id);
    if (result.changes === 0) {
      res.status(404).json({ error: 'Feed report not found.' });
      return;
    }
    res.json({ ok: true });
  });

  // Vite dev / production static setup
  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found. Run npm run build.');
      }
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NutriMix server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start NutriMix server:', err);
  process.exit(1);
});
