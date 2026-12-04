import assert from 'node:assert/strict';
import { calculateAnimalRequirements, generateFeedingSchedule } from '../src/shared/nutrition';
import { optimizeFeedMixture } from '../src/shared/optimizer';
import { getReferencePreset, assessCropStorageRisk } from '../src/shared/referenceIngredients';
import { AnimalRecord, CropRecord } from '../src/shared/types';

function makeCrop(presetKey: string, qtyKg: number, pricePerKg: number, moisturePct?: number): CropRecord {
  const preset = getReferencePreset(presetKey);
  const m = moisturePct ?? preset.defaultMoisturePct;
  const dmPct = Number((100 - m).toFixed(2));
  const dmQty = Number(((qtyKg * dmPct) / 100).toFixed(2));
  return {
    id: `crop-${presetKey}`,
    userId: 'u1',
    name: preset.nameEn,
    category: preset.category,
    variety: preset.defaultVariety,
    referenceKey: preset.key,
    openingQtyKg: qtyKg,
    availableQtyKg: qtyKg,
    lowStockThresholdKg: 20,
    pricePerKg,
    moisturePct: m,
    dmPct,
    dmQuantityKg: dmQty,
    harvestDate: '2026-10-18',
    storageCondition: 'sealed_bags',
    observedQuality: 'good',
    moistureSource: 'user_entered',
    nutrientSource: 'ICAR_REFERENCE',
    nutrientConfidenceLabel: 'ICAR (2013) Reference Estimate',
    sourceReference: preset.sourceReference,
    nutrientsDM: { ...preset.nutrientsDM },
    qualityNotes: '',
    lastSensorReadingAt: null,
    isSampleData: true,
    createdAt: '2026-11-01T00:00:00.000Z',
    updatedAt: '2026-11-01T00:00:00.000Z',
  };
}

const sampleCow: AnimalRecord = {
  id: 'a1',
  userId: 'u1',
  animalCode: 'COW-101',
  name: 'Lakshmi',
  species: 'cattle',
  breed: 'Jersey Crossbred',
  ageYears: 4.5,
  sex: 'female',
  bodyWeightKg: 420,
  dailyMilkLitres: 14,
  milkFatPct: 4.4,
  lactationStage: 'mid',
  daysInMilk: 115,
  pregnancyStatus: 'non_pregnant',
  bodyConditionScore: 3.2,
  healthStatus: 'healthy',
  currentFeedIntakeKg: 15,
  currentDietNotes: '',
  existingDietItems: [],
  isSampleData: true,
  createdAt: '2026-11-01T00:00:00.000Z',
  updatedAt: '2026-11-01T00:00:00.000Z',
};

// 1. Test Moisture to DM math
const bajra = makeCrop('bajra_grain', 200, 26, 12.0);
assert.equal(bajra.dmPct, 88);
assert.equal(bajra.dmQuantityKg, 176);

// 2. Test ICAR Requirements
const req = calculateAnimalRequirements(sampleCow);
assert.ok(req.dmiTargetKg > 12 && req.dmiTargetKg < 16, `Unexpected DMI ${req.dmiTargetKg}`);
assert.ok(req.cpReqG > 1400 && req.cpReqG < 1800, `Unexpected CP ${req.cpReqG}`);
assert.ok(req.meReqMj > 100 && req.meReqMj < 140, `Unexpected ME ${req.meReqMj}`);

// 3. Test Optimal LP Solution
const crops = [
  makeCrop('bajra_grain', 240, 26),
  makeCrop('moth_bean_grain', 110, 48),
  makeCrop('bajra_stover', 650, 5.5),
  makeCrop('paddy_straw', 500, 5.0),
  makeCrop('groundnut_cake', 85, 46),
  makeCrop('green_fodder_co4', 420, 3.2),
  makeCrop('mineral_mixture', 28, 115),
];

const optRes = optimizeFeedMixture({
  animal: sampleCow,
  requirements: req,
  crops,
  selectedCropIds: crops.map((c) => c.id),
  dailyBudgetInr: 250,
  batchDays: 7,
  accountExistingDiet: false,
});

assert.equal(optRes.feasible, true, 'Expected feasible optimal ration');
assert.equal(optRes.withinBudget, true, `Expected within budget 250, got ${optRes.dailyFeedCostInr}`);
assert.ok(optRes.achieved !== null);
assert.ok(optRes.achieved.cpSuppliedG >= req.cpReqG - 2, 'CP requirement must be met');
assert.ok(optRes.achieved.meSuppliedMj >= req.meReqMj - 0.5, 'ME requirement must be met');
assert.ok(optRes.achieved.caSuppliedG >= req.caReqG - 0.5, 'Ca requirement must be met');
assert.ok(optRes.achieved.pSuppliedG >= req.pReqG - 0.5, 'P requirement must be met');
assert.ok(optRes.achieved.ndfPctDM >= req.ndfMinPctDM - 0.5, 'NDF min must be met');

// 4. Test Over-Budget Handling & Minimum Feasible Budget Reporting
const lowBudgetRes = optimizeFeedMixture({
  animal: sampleCow,
  requirements: req,
  crops,
  selectedCropIds: crops.map((c) => c.id),
  dailyBudgetInr: 50,
  batchDays: 7,
  accountExistingDiet: false,
});
assert.equal(lowBudgetRes.withinBudget, false);
assert.equal(lowBudgetRes.reasonCode, 'OVER_BUDGET');
assert.ok(
  lowBudgetRes.minimumFeasibleDailyCostInr !== null &&
    Math.abs(lowBudgetRes.minimumFeasibleDailyCostInr - optRes.dailyFeedCostInr) < 0.05
);

// 5. Test Stock Limit Infeasibility (300-day batch exceeds stock)
const hugeBatchRes = optimizeFeedMixture({
  animal: sampleCow,
  requirements: req,
  crops,
  selectedCropIds: crops.map((c) => c.id),
  dailyBudgetInr: 300,
  batchDays: 300,
  accountExistingDiet: false,
});
assert.equal(hugeBatchRes.feasible, false);
assert.equal(hugeBatchRes.reasonCode, 'INSUFFICIENT_STOCK');

// 6. Test Nutritional Infeasibility (only paddy straw selected -> cannot meet protein/mineral/energy)
const strawOnlyRes = optimizeFeedMixture({
  animal: sampleCow,
  requirements: req,
  crops,
  selectedCropIds: ['crop-paddy_straw'],
  dailyBudgetInr: 300,
  batchDays: 1,
  accountExistingDiet: false,
});
assert.equal(strawOnlyRes.feasible, false);
assert.equal(strawOnlyRes.reasonCode, 'NO_VALID_NUTRITION_SOLUTION');
assert.ok(strawOnlyRes.limitingFactors.length > 0);

// 7. Test Spoiled Crop Blocking
const risk = assessCropStorageRisk('bajra', 'bajra_grain', 18.5, 'spoiled', 'damp_risk');
assert.equal(risk.blockedFromFormulation, true);

// 8. Test Feeding Schedule Meal Sums
const schedule = generateFeedingSchedule(sampleCow, optRes.ration, req.waterLitresPerDay);
assert.equal(schedule.slots.length, 3);
const sumMeals = schedule.slots.reduce((s, slot) => s + slot.totalMealKg, 0);
assert.ok(Math.abs(sumMeals - schedule.totalDailyAsFedKg) < 0.2);

console.log('ALL FARMFEED AI MATH & LP OPTIMIZER TESTS PASSED:', {
  optimalDailyCostInr: optRes.dailyFeedCostInr,
  totalAsFedKg: optRes.achieved.totalAsFedKg,
  totalDmKg: optRes.achieved.totalDmKg,
  cpSuppliedG: optRes.achieved.cpSuppliedG,
  meSuppliedMj: optRes.achieved.meSuppliedMj,
  minFeasibleBudgetInr: lowBudgetRes.minimumFeasibleDailyCostInr,
});
