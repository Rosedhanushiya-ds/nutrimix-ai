import crypto from 'node:crypto';
import { db } from './db';
import { getReferencePreset } from '../shared/referenceIngredients';
import { calculateAnimalRequirements, generateFeedingSchedule } from '../shared/nutrition';
import { optimizeFeedMixture } from '../shared/optimizer';
import { AnimalRecord, CropRecord, FeedReportRecord } from '../shared/types';

export function seedDemoDataForUser(userId: string, resetExisting = false): void {
  const existingCrops = db
    .prepare('SELECT COUNT(*) as cnt FROM crops WHERE user_id = ?')
    .get(userId) as { cnt: number };

  if (existingCrops.cnt > 0 && !resetExisting) {
    return;
  }

  if (resetExisting) {
    db.prepare('DELETE FROM reports WHERE user_id = ?').run(userId);
    db.prepare('DELETE FROM formulations WHERE user_id = ?').run(userId);
    db.prepare('DELETE FROM inventory_transactions WHERE user_id = ?').run(userId);
    db.prepare('DELETE FROM animals WHERE user_id = ?').run(userId);
    db.prepare('DELETE FROM crops WHERE user_id = ?').run(userId);
  }

  const now = new Date().toISOString();

  const cropSpecs: Array<{
    presetKey: string;
    name: string;
    variety: string;
    qty: number;
    lowThreshold: number;
    price: number;
    moisture: number;
    harvestDate: string;
    storage: string;
    quality: string;
    notes: string;
  }> = [
    {
      presetKey: 'bajra_grain',
      name: 'Bajra (Pearl Millet) Grain',
      variety: 'Co (Cu) 9 — Sample Lot',
      qty: 240,
      lowThreshold: 40,
      price: 26,
      moisture: 11.4,
      harvestDate: '2026-10-18',
      storage: 'sealed_bags',
      quality: 'good',
      notes: 'Sample dataset: clean dry pearl millet grain in woven sacks.',
    },
    {
      presetKey: 'moth_bean_grain',
      name: 'Moth Bean Grain / Chuni',
      variety: 'RMO-40 — Sample Lot',
      qty: 110,
      lowThreshold: 25,
      price: 48,
      moisture: 10.6,
      harvestDate: '2026-10-25',
      storage: 'sealed_bags',
      quality: 'good',
      notes: 'Sample dataset: drought-grown arid pulse grain for protein.',
    },
    {
      presetKey: 'bajra_stover',
      name: 'Bajra Stover / Karbi',
      variety: 'Chopped Dry Karbi — Sample Lot',
      qty: 650,
      lowThreshold: 100,
      price: 5.5,
      moisture: 11.0,
      harvestDate: '2026-10-20',
      storage: 'dry_ventilated',
      quality: 'good',
      notes: 'Sample dataset: primary dry cereal stover from harvest.',
    },
    {
      presetKey: 'paddy_straw',
      name: 'Paddy Straw',
      variety: 'Ponni Dry Straw — Sample Lot',
      qty: 500,
      lowThreshold: 100,
      price: 5.0,
      moisture: 11.8,
      harvestDate: '2026-11-02',
      storage: 'open_shed',
      quality: 'good',
      notes: 'Sample dataset: clean stacked dry rice straw.',
    },
    {
      presetKey: 'groundnut_cake',
      name: 'Groundnut Oil Cake',
      variety: 'Expeller Cake — Sample Lot',
      qty: 85,
      lowThreshold: 20,
      price: 46.0,
      moisture: 9.2,
      harvestDate: '2026-11-10',
      storage: 'sealed_bags',
      quality: 'good',
      notes: 'Sample dataset: local oil mill cake for high-yield protein balancing.',
    },
    {
      presetKey: 'green_fodder_co4',
      name: 'CO-4 / Napier Green Fodder',
      variety: 'Fresh 45-Day Cut — Sample Lot',
      qty: 420,
      lowThreshold: 80,
      price: 3.2,
      moisture: 79.0,
      harvestDate: '2026-12-01',
      storage: 'dry_ventilated',
      quality: 'good',
      notes: 'Sample dataset: fresh farm-cut green fodder.',
    },
    {
      presetKey: 'mineral_mixture',
      name: 'Area-Specific Mineral Mixture',
      variety: 'BIS IS:1664 Type II — Sample Lot',
      qty: 28,
      lowThreshold: 5,
      price: 115.0,
      moisture: 3.0,
      harvestDate: '2026-11-15',
      storage: 'sealed_bags',
      quality: 'good',
      notes: 'Sample dataset: essential Ca/P and trace mineral balancer.',
    },
  ];

  const insertCrop = db.prepare(`
    INSERT INTO crops (
      id, user_id, name, category, variety, reference_key, opening_qty_kg, available_qty_kg,
      low_stock_threshold_kg, price_per_kg, moisture_pct, dm_pct, dm_quantity_kg,
      harvest_date, storage_condition, observed_quality, moisture_source, nutrient_source,
      nutrient_confidence_label, source_reference, nutrients_json, quality_notes,
      last_sensor_reading_at, is_sample_data, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertTx = db.prepare(`
    INSERT INTO inventory_transactions (
      id, user_id, crop_id, crop_name, type, quantity_change_kg, balance_after_kg,
      unit_price_inr, reference_note, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const seededCrops: CropRecord[] = [];
  for (const spec of cropSpecs) {
    const preset = getReferencePreset(spec.presetKey);
    const id = crypto.randomUUID();
    const dmPct = Number((100 - spec.moisture).toFixed(2));
    const dmQty = Number(((spec.qty * dmPct) / 100).toFixed(2));
    insertCrop.run(
      id,
      userId,
      spec.name,
      preset.category,
      spec.variety,
      preset.key,
      spec.qty,
      spec.qty,
      spec.lowThreshold,
      spec.price,
      spec.moisture,
      dmPct,
      dmQty,
      spec.harvestDate,
      spec.storage,
      spec.quality,
      'reference_default',
      'ICAR_REFERENCE',
      'Sample Data · ICAR (2013) Reference Estimate',
      preset.sourceReference,
      JSON.stringify(preset.nutrientsDM),
      spec.notes,
      null,
      1,
      now,
      now
    );

    insertTx.run(
      crypto.randomUUID(),
      userId,
      id,
      spec.name,
      'opening',
      spec.qty,
      spec.qty,
      spec.price,
      'Sample Demo Opening Stock',
      now
    );

    seededCrops.push({
      id,
      userId,
      name: spec.name,
      category: preset.category,
      variety: spec.variety,
      referenceKey: preset.key,
      openingQtyKg: spec.qty,
      availableQtyKg: spec.qty,
      lowStockThresholdKg: spec.lowThreshold,
      pricePerKg: spec.price,
      moisturePct: spec.moisture,
      dmPct,
      dmQuantityKg: dmQty,
      harvestDate: spec.harvestDate,
      storageCondition: spec.storage as CropRecord['storageCondition'],
      observedQuality: spec.quality as CropRecord['observedQuality'],
      moistureSource: 'reference_default',
      nutrientSource: 'ICAR_REFERENCE',
      nutrientConfidenceLabel: 'Sample Data · ICAR (2013) Reference Estimate',
      sourceReference: preset.sourceReference,
      nutrientsDM: preset.nutrientsDM,
      qualityNotes: spec.notes,
      lastSensorReadingAt: null,
      isSampleData: true,
      createdAt: now,
      updatedAt: now,
    });
  }

  const animalSpecs = [
    {
      animalCode: 'COW-101',
      name: 'Lakshmi (Sample)',
      species: 'cattle',
      breed: 'Jersey Crossbred',
      ageYears: 4.5,
      sex: 'female',
      bodyWeightKg: 420,
      dailyMilkLitres: 14.0,
      milkFatPct: 4.4,
      lactationStage: 'mid',
      daysInMilk: 115,
      pregnancyStatus: 'non_pregnant',
      bodyConditionScore: 3.2,
      healthStatus: 'healthy',
      currentFeedIntakeKg: 15.5,
      currentDietNotes: 'Currently receiving ~6 kg dry paddy straw + 1.5 kg mixed grain daily.',
      existingDietItems: [
        {
          label: 'Existing Morning Paddy Straw',
          asFedKgPerDay: 2.5,
          dmPct: 88.5,
          cpPctDM: 3.8,
          meMjPerKgDM: 6.5,
          ndfPctDM: 71.0,
          caPctDM: 0.26,
          pPctDM: 0.09,
        },
      ],
    },
    {
      animalCode: 'BUF-204',
      name: 'Kaveri (Sample)',
      species: 'buffalo',
      breed: 'Murrah',
      ageYears: 5.5,
      sex: 'female',
      bodyWeightKg: 520,
      dailyMilkLitres: 11.0,
      milkFatPct: 6.8,
      lactationStage: 'early',
      daysInMilk: 62,
      pregnancyStatus: 'non_pregnant',
      bodyConditionScore: 3.5,
      healthStatus: 'healthy',
      currentFeedIntakeKg: 18.0,
      currentDietNotes: 'High-fat early lactation buffalo needing balanced energy & Ca/P.',
      existingDietItems: [],
    },
    {
      animalCode: 'COW-109',
      name: 'Ponni (Sample)',
      species: 'cattle',
      breed: 'Sahiwal',
      ageYears: 6.0,
      sex: 'female',
      bodyWeightKg: 390,
      dailyMilkLitres: 0,
      milkFatPct: null,
      lactationStage: 'dry',
      daysInMilk: null,
      pregnancyStatus: 'late_trimester',
      bodyConditionScore: 3.4,
      healthStatus: 'healthy',
      currentFeedIntakeKg: 10.0,
      currentDietNotes: 'Dry pregnant cow in 8th month; requires late-pregnancy mineral & protein support.',
      existingDietItems: [],
    },
  ];

  const insertAnimal = db.prepare(`
    INSERT INTO animals (
      id, user_id, animal_code, name, species, breed, age_years, sex, body_weight_kg,
      daily_milk_litres, milk_fat_pct, lactation_stage, days_in_milk, pregnancy_status,
      body_condition_score, health_status, current_feed_intake_kg, current_diet_notes,
      existing_diet_json, is_sample_data, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const seededAnimals: AnimalRecord[] = [];
  for (const a of animalSpecs) {
    const id = crypto.randomUUID();
    insertAnimal.run(
      id,
      userId,
      a.animalCode,
      a.name,
      a.species,
      a.breed,
      a.ageYears,
      a.sex,
      a.bodyWeightKg,
      a.dailyMilkLitres,
      a.milkFatPct,
      a.lactationStage,
      a.daysInMilk,
      a.pregnancyStatus,
      a.bodyConditionScore,
      a.healthStatus,
      a.currentFeedIntakeKg,
      a.currentDietNotes,
      JSON.stringify(a.existingDietItems),
      1,
      now,
      now
    );

    seededAnimals.push({
      id,
      userId,
      animalCode: a.animalCode,
      name: a.name,
      species: a.species as AnimalRecord['species'],
      breed: a.breed,
      ageYears: a.ageYears,
      sex: a.sex as AnimalRecord['sex'],
      bodyWeightKg: a.bodyWeightKg,
      dailyMilkLitres: a.dailyMilkLitres,
      milkFatPct: a.milkFatPct,
      lactationStage: a.lactationStage as AnimalRecord['lactationStage'],
      daysInMilk: a.daysInMilk,
      pregnancyStatus: a.pregnancyStatus as AnimalRecord['pregnancyStatus'],
      bodyConditionScore: a.bodyConditionScore,
      healthStatus: a.healthStatus as AnimalRecord['healthStatus'],
      currentFeedIntakeKg: a.currentFeedIntakeKg,
      currentDietNotes: a.currentDietNotes,
      existingDietItems: a.existingDietItems,
      isSampleData: true,
      createdAt: now,
      updatedAt: now,
    });
  }

  // Create 1 sample saved formulation + report for Lakshmi (COW-101)
  const firstAnimal = seededAnimals[0];
  const reqs = calculateAnimalRequirements(firstAnimal);
  const opt = optimizeFeedMixture({
    animal: firstAnimal,
    requirements: reqs,
    crops: seededCrops,
    selectedCropIds: seededCrops.map((c) => c.id),
    dailyBudgetInr: 250,
    batchDays: 7,
    accountExistingDiet: false,
  });

  if (opt.feasible && opt.achieved) {
    const formId = crypto.randomUUID();
    const costPerLitre =
      firstAnimal.dailyMilkLitres > 0
        ? Number((opt.dailyFeedCostInr / firstAnimal.dailyMilkLitres).toFixed(2))
        : null;

    const formulationObj = {
      id: formId,
      userId,
      version: 1,
      planName: 'Sample Balanced Bajra-Moth Ration v1',
      animalId: firstAnimal.id,
      animalSnapshot: firstAnimal,
      requirementsSnapshot: reqs,
      budgetPerDayInr: 250,
      batchDays: 7,
      prepCostInr: 25,
      transportCostInr: 0,
      accountExistingDiet: false,
      selectedCropIds: seededCrops.map((c) => c.id),
      ration: opt.ration,
      achieved: opt.achieved,
      dailyFeedCostInr: opt.dailyFeedCostInr,
      batchFeedCostInr: opt.batchFeedCostInr,
      costPerLitreMilkInr: costPerLitre,
      status: 'saved' as const,
      preparedAt: null,
      warnings: ['Sample demonstration plan generated from ICAR (2013) reference estimates.'],
      createdAt: now,
    };

    db.prepare(`
      INSERT INTO formulations (
        id, user_id, version, plan_name, animal_id, animal_snapshot_json,
        requirements_snapshot_json, budget_per_day_inr, batch_days, prep_cost_inr,
        transport_cost_inr, account_existing_diet, selected_crop_ids_json,
        ration_json, achieved_json, daily_feed_cost_inr, batch_feed_cost_inr,
        cost_per_litre_milk_inr, status, prepared_at, warnings_json, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      formId,
      userId,
      1,
      formulationObj.planName,
      firstAnimal.id,
      JSON.stringify(firstAnimal),
      JSON.stringify(reqs),
      250,
      7,
      25,
      0,
      0,
      JSON.stringify(formulationObj.selectedCropIds),
      JSON.stringify(opt.ration),
      JSON.stringify(opt.achieved),
      opt.dailyFeedCostInr,
      opt.batchFeedCostInr,
      costPerLitre,
      'saved',
      null,
      JSON.stringify(formulationObj.warnings),
      now
    );

    const schedule = generateFeedingSchedule(firstAnimal, opt.ration, reqs.waterLitresPerDay);
    const reportId = crypto.randomUUID();
    const reportPayload: FeedReportRecord = {
      id: reportId,
      userId,
      formulationId: formId,
      reportTitle: `${firstAnimal.name} (${firstAnimal.animalCode}) — Feed Plan v1`,
      animalId: firstAnimal.id,
      animalName: firstAnimal.name,
      animalCode: firstAnimal.animalCode,
      version: 1,
      createdAt: now,
      formulation: formulationObj,
      cropQualitySnapshots: seededCrops.map((c) => ({
        cropId: c.id,
        name: c.name,
        variety: c.variety,
        moisturePct: c.moisturePct,
        dmPct: c.dmPct,
        moistureSource: c.moistureSource,
        nutrientSource: c.nutrientSource,
        confidenceLabel: c.nutrientConfidenceLabel,
        sourceReference: c.sourceReference,
        pricePerKg: c.pricePerKg,
        observedQuality: c.observedQuality,
      })),
      schedule,
    };

    db.prepare(`
      INSERT INTO reports (
        id, user_id, formulation_id, report_title, animal_id, animal_name,
        animal_code, version, created_at, payload_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      reportId,
      userId,
      formId,
      reportPayload.reportTitle,
      firstAnimal.id,
      firstAnimal.name,
      firstAnimal.animalCode,
      1,
      now,
      JSON.stringify(reportPayload)
    );
  }
}
