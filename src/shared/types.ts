export type Language = 'en' | 'ta' | 'hi';

export type CropCategory =
  | 'bajra'
  | 'moth_bean'
  | 'crop_residue'
  | 'concentrate'
  | 'green_fodder'
  | 'mineral';

export type StorageCondition = 'dry_ventilated' | 'sealed_bags' | 'open_shed' | 'damp_risk';

export type ObservedQuality = 'good' | 'fair' | 'musty_risk' | 'spoiled';

export type MoistureSource = 'user_entered' | 'simulated_sensor' | 'hardware_sensor' | 'reference_default';

export type NutrientSource = 'ICAR_REFERENCE' | 'MANUAL_LAB' | 'SENSOR_PLUS_REFERENCE';

export interface CropNutrientsDM {
  cpPct: number; // Crude Protein % of DM
  tdnPct: number; // Total Digestible Nutrients % of DM
  meMjPerKg: number; // Metabolizable Energy MJ/kg DM
  ndfPct: number; // Neutral Detergent Fibre % of DM
  cfPct: number; // Crude Fibre % of DM
  caPct: number; // Calcium % of DM
  pPct: number; // Phosphorus % of DM
  maxInclusionPctDM: number; // Safe upper inclusion limit (% of total ration DM)
}

export interface CropRecord {
  id: string;
  userId: string;
  name: string;
  category: CropCategory;
  variety: string;
  referenceKey: string;
  openingQtyKg: number;
  availableQtyKg: number;
  lowStockThresholdKg: number;
  pricePerKg: number;
  moisturePct: number;
  dmPct: number; // 100 - moisturePct
  dmQuantityKg: number; // availableQtyKg * dmPct / 100
  harvestDate: string;
  storageCondition: StorageCondition;
  observedQuality: ObservedQuality;
  moistureSource: MoistureSource;
  nutrientSource: NutrientSource;
  nutrientConfidenceLabel: string;
  sourceReference: string;
  nutrientsDM: CropNutrientsDM;
  qualityNotes: string;
  lastSensorReadingAt: string | null;
  isSampleData: boolean;
  createdAt: string;
  updatedAt: string;
}

export type AnimalSpecies = 'cattle' | 'buffalo';
export type AnimalSex = 'female' | 'male';
export type LactationStage = 'early' | 'mid' | 'late' | 'dry' | 'heifer';
export type PregnancyStatus = 'non_pregnant' | 'early_mid' | 'late_trimester';
export type AnimalHealthStatus = 'healthy' | 'recovering' | 'under_observation';

export interface ExistingFeedEntry {
  label: string;
  asFedKgPerDay: number;
  dmPct: number;
  cpPctDM: number;
  meMjPerKgDM: number;
  ndfPctDM: number;
  caPctDM: number;
  pPctDM: number;
}

export interface AnimalRecord {
  id: string;
  userId: string;
  animalCode: string;
  name: string;
  species: AnimalSpecies;
  breed: string;
  ageYears: number;
  sex: AnimalSex;
  bodyWeightKg: number;
  dailyMilkLitres: number;
  milkFatPct: number | null;
  lactationStage: LactationStage;
  daysInMilk: number | null;
  pregnancyStatus: PregnancyStatus;
  bodyConditionScore: number | null; // 1.0 - 5.0
  healthStatus: AnimalHealthStatus;
  currentFeedIntakeKg: number | null;
  currentDietNotes: string;
  existingDietItems: ExistingFeedEntry[];
  isSampleData: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface NutritionRequirements {
  standardName: string;
  assumptions: string[];
  missingInputs: string[];
  dmiTargetKg: number;
  dmiMinKg: number;
  dmiMaxKg: number;
  meReqMj: number;
  tdnReqKg: number;
  cpReqG: number;
  ndfMinPctDM: number;
  ndfMaxPctDM: number;
  minForagePctDM: number;
  caReqG: number;
  pReqG: number;
  waterLitresPerDay: number;
}

export interface NutrientGapRow {
  nutrient: string;
  unit: string;
  required: number;
  suppliedByCurrentDiet: number;
  gap: number;
  adequacyPct: number;
  status: 'adequate' | 'marginal' | 'deficit' | 'excess' | 'no_diet_data';
}

export interface RationIngredientLine {
  cropId: string;
  cropName: string;
  variety: string;
  category: CropCategory;
  asFedKgPerDay: number;
  dmKgPerDay: number;
  sharePctDM: number;
  batchAsFedKg: number;
  pricePerKgLocked: number;
  dailyCostInr: number;
  batchCostInr: number;
  stockPctUsed: number;
  nutrientSource: NutrientSource;
  confidenceLabel: string;
  cpContribG: number;
  meContribMj: number;
  tdnContribKg: number;
  ndfContribKg: number;
  caContribG: number;
  pContribG: number;
}

export interface NutrientAchievedSummary {
  totalAsFedKg: number;
  totalDmKg: number;
  meSuppliedMj: number;
  tdnSuppliedKg: number;
  cpSuppliedG: number;
  ndfPctDM: number;
  foragePctDM: number;
  caSuppliedG: number;
  pSuppliedG: number;
  caToPRatio: number;
}

export interface OptimizationResult {
  feasible: boolean;
  withinBudget: boolean;
  reasonCode:
    | 'OPTIMAL'
    | 'OVER_BUDGET'
    | 'NO_VALID_NUTRITION_SOLUTION'
    | 'INSUFFICIENT_STOCK'
    | 'NO_SAFE_INGREDIENTS';
  summaryMessage: string;
  limitingFactors: string[];
  suggestions: string[];
  minimumFeasibleDailyCostInr: number | null;
  minimumFeasibleRation: RationIngredientLine[] | null;
  minimumFeasibleNutrients: NutrientAchievedSummary | null;
  ration: RationIngredientLine[];
  achieved: NutrientAchievedSummary | null;
  dailyFeedCostInr: number;
  batchFeedCostInr: number;
  budgetPerDayInr: number;
  budgetDifferenceInr: number;
  accountedExistingDiet: boolean;
  existingDietSummary: {
    totalDmKg: number;
    cpG: number;
    meMj: number;
    caG: number;
    pG: number;
  } | null;
}

export interface MealScheduleSlot {
  slotKey: 'morning' | 'afternoon' | 'evening';
  timeLabel: string;
  titleEn: string;
  titleTa: string;
  titleHi: string;
  rationShareNoteEn: string;
  rationShareNoteTa: string;
  rationShareNoteHi: string;
  items: Array<{
    cropName: string;
    referenceKey?: string;
    category: CropCategory;
    asFedKg: number;
  }>;
  totalMealKg: number;
  waterReminderLitres: number;
}

export interface FeedingSchedulePlan {
  animalId: string;
  animalName: string;
  totalDailyAsFedKg: number;
  totalWaterLitres: number;
  slots: MealScheduleSlot[];
  managementNotesEn: string[];
  managementNotesTa: string[];
  managementNotesHi: string[];
}

export interface FeedFormulationRecord {
  id: string;
  userId: string;
  version: number;
  planName: string;
  animalId: string;
  animalSnapshot: AnimalRecord;
  requirementsSnapshot: NutritionRequirements;
  budgetPerDayInr: number;
  batchDays: number;
  prepCostInr: number;
  transportCostInr: number;
  accountExistingDiet: boolean;
  selectedCropIds: string[];
  ration: RationIngredientLine[];
  achieved: NutrientAchievedSummary;
  dailyFeedCostInr: number;
  batchFeedCostInr: number;
  costPerLitreMilkInr: number | null;
  status: 'saved' | 'prepared';
  preparedAt: string | null;
  warnings: string[];
  createdAt: string;
}

export interface FeedReportRecord {
  id: string;
  userId: string;
  formulationId: string;
  reportTitle: string;
  animalId: string;
  animalName: string;
  animalCode: string;
  version: number;
  createdAt: string;
  formulation: FeedFormulationRecord;
  cropQualitySnapshots: Array<{
    cropId: string;
    name: string;
    variety: string;
    moisturePct: number;
    dmPct: number;
    moistureSource: MoistureSource;
    nutrientSource: NutrientSource;
    confidenceLabel: string;
    sourceReference: string;
    pricePerKg: number;
    observedQuality: ObservedQuality;
  }>;
  schedule: FeedingSchedulePlan;
}

export interface InventoryTransaction {
  id: string;
  userId: string;
  cropId: string;
  cropName: string;
  type: 'opening' | 'purchase' | 'batch_preparation' | 'adjustment';
  quantityChangeKg: number;
  balanceAfterKg: number;
  unitPriceInr: number;
  referenceNote: string;
  createdAt: string;
}

export interface UserSessionInfo {
  id: string;
  formulatorId: string;
  displayName: string;
  farmName: string;
  isDemo: boolean;
}
