import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  PackageCheck,
  Save,
  Scale,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  AnimalRecord,
  CropRecord,
  FeedFormulationRecord,
  Language,
  NutritionRequirements,
  OptimizationResult,
} from '../shared/types';
import { assessCropStorageRisk } from '../shared/referenceIngredients';
import { api } from '../utils/api';
import {
  localizeAnimalName,
  localizeBreed,
  localizeCropCategory,
  localizeCropName,
  localizeExistingDietLabel,
  localizeLactationStage,
  localizeNutrientBasis,
  localizeOptimizationText,
  localizePlanName,
  localizePregnancyStatus,
  localizeSpecies,
  localizeVariety,
  t,
} from '../i18n/translations';
import { InfoTooltip } from './InfoTooltip';

interface CreateFeedMixturePageProps {
  lang: Language;
  animals: AnimalRecord[];
  crops: CropRecord[];
  formulations: FeedFormulationRecord[];
  preselectedAnimalId?: string;
  onRefresh: () => Promise<void>;
  onSavedFormulation: (formulation: FeedFormulationRecord) => void;
  onNavigateSchedule: () => void;
}

export const CreateFeedMixturePage: React.FC<CreateFeedMixturePageProps> = ({
  lang,
  animals,
  crops,
  formulations,
  preselectedAnimalId,
  onRefresh,
  onSavedFormulation,
  onNavigateSchedule,
}) => {
  const [selectedAnimalId, setSelectedAnimalId] = useState<string>(
    preselectedAnimalId || animals[0]?.id || ''
  );
  const [selectedCropIds, setSelectedCropIds] = useState<string[]>(() =>
    crops.map((c) => c.id)
  );
  const [ingredientSearch, setIngredientSearch] = useState('');
  const [planSearch, setPlanSearch] = useState('');
  const [dailyBudgetInr, setDailyBudgetInr] = useState('250');
  const [batchDays, setBatchDays] = useState('7');
  const [prepCostInr, setPrepCostInr] = useState('25');
  const [transportCostInr, setTransportCostInr] = useState('0');
  const [accountExistingDiet, setAccountExistingDiet] = useState(false);
  const [planName, setPlanName] = useState(
    lang === 'ta' ? 'சமச்சீர் கறவைத் தீவனத் திட்டம்' : 'Balanced Dairy Ration'
  );

  const [optimizing, setOptimizing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmingPrepare, setConfirmingPrepare] = useState(false);
  const [deletingPlanId, setDeletingPlanId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [optResponse, setOptResponse] = useState<{
    animal: AnimalRecord;
    requirements: NutritionRequirements;
    result: OptimizationResult;
  } | null>(null);
  const [lastSavedFormulation, setLastSavedFormulation] =
    useState<FeedFormulationRecord | null>(null);

  useEffect(() => {
    setPlanName((prev) => {
      if (lang === 'ta' && prev === 'Balanced Dairy Ration') {
        return 'சமச்சீர் கறவைத் தீவனத் திட்டம்';
      }
      if (lang === 'en' && prev === 'சமச்சீர் கறவைத் தீவனத் திட்டம்') {
        return 'Balanced Dairy Ration';
      }
      return prev;
    });
  }, [lang]);

  useEffect(() => {
    if (preselectedAnimalId && animals.some((a) => a.id === preselectedAnimalId)) {
      setSelectedAnimalId(preselectedAnimalId);
    } else if (animals.length > 0 && !animals.some((a) => a.id === selectedAnimalId)) {
      setSelectedAnimalId(animals[0].id);
    }
  }, [preselectedAnimalId, animals, selectedAnimalId]);

  useEffect(() => {
    setSelectedCropIds((prev) => {
      const validIds = new Set(crops.map((c) => c.id));
      const kept = prev.filter((id) => validIds.has(id));
      if (kept.length === 0) return crops.map((c) => c.id);
      return kept;
    });
  }, [crops]);

  const selectedAnimal = animals.find((a) => a.id === selectedAnimalId);

  const toggleCrop = (cropId: string) => {
    setSelectedCropIds((prev) =>
      prev.includes(cropId) ? prev.filter((id) => id !== cropId) : [...prev, cropId]
    );
  };

  const handleOptimize = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!selectedAnimalId) {
      setError(
        lang === 'en'
          ? 'Please select a registered animal.'
          : 'பதிவு செய்யப்பட்ட கால்நடையைத் தேர்ந்தெடுக்கவும்.'
      );
      return;
    }
    setError(null);
    setSuccessMsg(null);
    setLastSavedFormulation(null);
    setOptimizing(true);

    try {
      const res = await api.optimizeMixture({
        animalId: selectedAnimalId,
        selectedCropIds,
        dailyBudgetInr: Number(dailyBudgetInr),
        batchDays: Number(batchDays) || 1,
        accountExistingDiet,
      });
      setOptResponse(res);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : lang === 'en'
          ? 'Optimization failed.'
          : 'கலவை உருவாக்கம் தோல்வியடைந்தது.'
      );
    } finally {
      setOptimizing(false);
    }
  };

  const handleSavePlan = async () => {
    if (!optResponse || !optResponse.result.feasible || !optResponse.result.withinBudget) return;
    if (!optResponse.result.achieved) return;

    setSaving(true);
    setError(null);
    try {
      const warnings: string[] = [];
      if (optResponse.requirements.missingInputs.length > 0) {
        warnings.push(
          `Assumed defaults for: ${optResponse.requirements.missingInputs.join(', ')}`
        );
      }
      if (optResponse.animal.isSampleData) {
        warnings.push('Generated using sample/demo dataset.');
      }

      const defaultPlanName =
        lang === 'ta'
          ? `${localizeAnimalName(optResponse.animal.name, lang)} தீவனத் திட்டம்`
          : `${optResponse.animal.name} Ration`;

      const res = await api.saveFormulation({
        animalId: optResponse.animal.id,
        planName: planName.trim() || defaultPlanName,
        budgetPerDayInr: Number(dailyBudgetInr),
        batchDays: Number(batchDays) || 1,
        prepCostInr: Number(prepCostInr) || 0,
        transportCostInr: Number(transportCostInr) || 0,
        accountExistingDiet,
        selectedCropIds,
        ration: optResponse.result.ration,
        achieved: optResponse.result.achieved,
        dailyFeedCostInr: optResponse.result.dailyFeedCostInr,
        batchFeedCostInr: optResponse.result.batchFeedCostInr,
        warnings,
      });

      setLastSavedFormulation(res.formulation);
      onSavedFormulation(res.formulation);
      await onRefresh();
      setSuccessMsg(
        lang === 'en'
          ? `Saved "${res.formulation.planName}" and archived Feed Report v${res.formulation.version} with locked ingredient prices.`
          : `"${localizePlanName(res.formulation.planName, lang)}" சேமிக்கப்பட்டது மற்றும் தீவன அறிக்கை v${res.formulation.version} பதிவு செய்யப்பட்டது.`
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : lang === 'en'
          ? 'Failed to save feed plan.'
          : 'தீவனத் திட்டத்தைச் சேமிக்க முடியவில்லை.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmBatchPrepared = async () => {
    if (!lastSavedFormulation) return;
    setConfirmingPrepare(true);
    setError(null);
    try {
      const res = await api.confirmPrepareBatch(lastSavedFormulation.id);
      setLastSavedFormulation(res.formulation);
      await onRefresh();
      setSuccessMsg(
        lang === 'en'
          ? `Batch preparation confirmed! ${res.formulation.batchDays}-day ingredient quantities deducted from inventory.`
          : `தொகுப்பு தயாரிப்பு உறுதிப்படுத்தப்பட்டது! ${res.formulation.batchDays} நாட்களுக்கான மூலப்பொருட்கள் சரக்கிலிருந்து கழிக்கப்பட்டன.`
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : lang === 'en'
          ? 'Unable to confirm batch preparation.'
          : 'தயாரிப்பை உறுதிப்படுத்த முடியவில்லை.'
      );
    } finally {
      setConfirmingPrepare(false);
    }
  };

  const handleDeleteFormulation = async (formulationId: string) => {
    setDeletingPlanId(formulationId);
    setError(null);
    setSuccessMsg(null);
    try {
      await api.deleteFormulation(formulationId);
      if (lastSavedFormulation?.id === formulationId) {
        setLastSavedFormulation(null);
      }
      await onRefresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : lang === 'en'
          ? 'Failed to delete feed plan / mixture.'
          : 'தீவனத் திட்டத்தை நீக்க முடியவில்லை.'
      );
    } finally {
      setDeletingPlanId(null);
    }
  };

  const filteredIngredients = crops.filter((c) => {
    const q = ingredientSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      c.name.toLowerCase().includes(q) ||
      localizeCropName(c.name, 'ta', c.referenceKey).toLowerCase().includes(q) ||
      c.variety.toLowerCase().includes(q) ||
      localizeVariety(c.variety, 'ta').toLowerCase().includes(q) ||
      c.category.toLowerCase().includes(q) ||
      localizeCropCategory(c.category, 'ta').toLowerCase().includes(q)
    );
  });

  const filteredSavedPlans = formulations.filter((f) => {
    const q = planSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      f.planName.toLowerCase().includes(q) ||
      localizePlanName(f.planName, 'ta').toLowerCase().includes(q) ||
      f.animalSnapshot.name.toLowerCase().includes(q) ||
      localizeAnimalName(f.animalSnapshot.name, 'ta').toLowerCase().includes(q) ||
      f.animalSnapshot.animalCode.toLowerCase().includes(q) ||
      f.ration.some(
        (r) =>
          r.cropName.toLowerCase().includes(q) ||
          localizeCropName(r.cropName, 'ta').toLowerCase().includes(q)
      )
    );
  });

  if (animals.length === 0 || crops.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
        <h3 className="font-display font-bold text-slate-900">
          {lang === 'en'
            ? 'Complete Crop & Animal Registration First'
            : 'முதலில் பயிர் மற்றும் கால்நடைகளைப் பதிவு செய்யவும்'}
        </h3>
        <p className="text-sm text-slate-600">
          {animals.length === 0
            ? lang === 'en'
              ? 'You need at least 1 registered animal.'
              : 'குறைந்தது 1 பதிவு செய்யப்பட்ட கால்நடை தேவை.'
            : lang === 'en'
            ? 'You need registered crop ingredients in stock.'
            : 'இருப்பில் பதிவு செய்யப்பட்ட பயிர் மூலப்பொருட்கள் தேவை.'}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Formulation Inputs Panel */}
      <form
        onSubmit={handleOptimize}
        className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-6"
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 flex items-center gap-2">
              <Scale className="w-5 h-5 text-emerald-700" />
              {lang === 'en'
                ? 'Smart Feed Mixture Optimizer (Linear Programming)'
                : 'ஸ்மார்ட் தீவனக் கலவை உருவாக்கி (நேரியல் நிரலாக்கம்)'}
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              {lang === 'en'
                ? 'Automatically retrieves saved animal requirements, crop moisture/DM, prices, and stock to minimize cost.'
                : 'சேமிக்கப்பட்ட கால்நடை தேவை, பயிர் ஈரப்பதம், விலை மற்றும் இருப்பை கொண்டு குறைந்த செலவு கலவையை உருவாக்குகிறது.'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              1. {lang === 'en' ? 'Select Registered Animal' : 'கால்நடையைத் தேர்ந்தெடுக்கவும்'}
            </label>
            <select
              value={selectedAnimalId}
              onChange={(e) => {
                setSelectedAnimalId(e.target.value);
                setOptResponse(null);
                setLastSavedFormulation(null);
              }}
              className="w-full px-3 py-2.5 text-sm font-medium border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
            >
              {animals.map((a) => (
                <option key={a.id} value={a.id}>
                  {localizeAnimalName(a.name, lang)} ({a.animalCode}) — {localizeBreed(a.breed, lang)},{' '}
                  {a.bodyWeightKg} kg, {a.dailyMilkLitres} L/{lang === 'ta' ? 'நாள்' : 'd'}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              2. {lang === 'en' ? 'Max Daily Budget (₹/day)' : 'அதிகபட்ச தினசரி பட்ஜெட் (₹/நாள்)'}
            </label>
            <input
              type="number"
              required
              min="1"
              step="1"
              value={dailyBudgetInr}
              onChange={(e) => setDailyBudgetInr(e.target.value)}
              className="w-full px-3 py-2.5 text-sm font-mono font-semibold tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              3. {lang === 'en' ? 'Batch Period (Days)' : 'தயாரிப்பு நாட்கள்'}
            </label>
            <select
              value={batchDays}
              onChange={(e) => setBatchDays(e.target.value)}
              className="w-full px-3 py-2.5 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
            >
              <option value="1">
                {lang === 'en' ? '1 day (Daily mix)' : '1 நாள் (தினசரி கலவை)'}
              </option>
              <option value="3">
                {lang === 'en' ? '3 days batch' : '3 நாட்கள் தொகுப்பு'}
              </option>
              <option value="7">
                {lang === 'en' ? '7 days (Weekly batch)' : '7 நாட்கள் (வாராந்திர தொகுப்பு)'}
              </option>
              <option value="15">
                {lang === 'en' ? '15 days batch' : '15 நாட்கள் தொகுப்பு'}
              </option>
              <option value="30">
                {lang === 'en' ? '30 days batch' : '30 நாட்கள் தொகுப்பு'}
              </option>
            </select>
          </div>
        </div>

        {/* Auto-retrieved Animal Summary & Existing Diet Toggle */}
        {selectedAnimal && (
          <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="text-slate-700 space-y-0.5">
              <p>
                <span className="font-semibold text-slate-900">
                  {lang === 'en' ? 'Loaded Profile:' : 'கால்நடை விவரம்:'}
                </span>{' '}
                {localizeSpecies(selectedAnimal.species, lang)} ·{' '}
                {localizeBreed(selectedAnimal.breed, lang)} · {selectedAnimal.bodyWeightKg} kg ·{' '}
                {selectedAnimal.dailyMilkLitres} L/{lang === 'ta' ? 'நாள் பால்' : 'day milk'} ·{' '}
                {localizeLactationStage(selectedAnimal.lactationStage, lang)} ·{' '}
                {localizePregnancyStatus(selectedAnimal.pregnancyStatus, lang)}
              </p>
              {selectedAnimal.existingDietItems.length > 0 && (
                <p className="text-emerald-800">
                  {lang === 'en' ? 'Recorded existing feed:' : 'தற்போதைய பதிவு செய்த தீவனம்:'}{' '}
                  {selectedAnimal.existingDietItems
                    .map(
                      (d) =>
                        `${localizeExistingDietLabel(d.label, lang)} (${d.asFedKgPerDay} kg/${
                          lang === 'ta' ? 'நாள்' : 'd'
                        })`
                    )
                    .join(', ')}
                </p>
              )}
            </div>

            {selectedAnimal.existingDietItems.length > 0 && (
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-800 cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={accountExistingDiet}
                  onChange={(e) => setAccountExistingDiet(e.target.checked)}
                  className="rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
                />
                {lang === 'en'
                  ? 'Account for existing roughage intake'
                  : 'தற்போதைய நார்ச்சத்து தீவனத்தைக் கணக்கில் கொள்'}
              </label>
            )}
          </div>
        )}

        {/* Ingredient Confirmation Grid */}
        <div>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2.5">
            <label className="text-xs font-semibold text-slate-700">
              4.{' '}
              {lang === 'en'
                ? `Confirm Available Registered Ingredients (${selectedCropIds.length}/${crops.length} selected)`
                : `இருப்பிலுள்ள பயிர் மூலப்பொருட்களை உறுதிப்படுத்தவும் (${selectedCropIds.length}/${crops.length} தேர்ந்தெடுக்கப்பட்டது)`}
            </label>
            <div className="flex items-center gap-3">
              <div className="relative w-48 sm:w-56">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
                <input
                  type="text"
                  value={ingredientSearch}
                  onChange={(e) => setIngredientSearch(e.target.value)}
                  placeholder={lang === 'en' ? 'Filter ingredients...' : 'பயிர் தேடுக...'}
                  className="w-full pl-8 pr-2.5 py-1 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>
              <button
                type="button"
                onClick={() => setSelectedCropIds(crops.map((c) => c.id))}
                className="text-xs text-emerald-700 hover:underline font-medium whitespace-nowrap"
              >
                {lang === 'en'
                  ? 'Select All Safe Ingredients'
                  : 'அனைத்து பாதுகாப்பானவற்றையும் தேர்வு செய்'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {filteredIngredients.map((crop) => {
              const risk = assessCropStorageRisk(
                crop.category,
                crop.referenceKey,
                crop.moisturePct,
                crop.observedQuality,
                crop.storageCondition
              );
              const checked = selectedCropIds.includes(crop.id);
              const disabled = risk.blockedFromFormulation || crop.availableQtyKg <= 0;

              return (
                <label
                  key={crop.id}
                  className={`p-3 rounded-lg border flex items-start gap-2.5 cursor-pointer transition-colors ${
                    disabled
                      ? 'bg-red-50/50 border-red-200 opacity-75 cursor-not-allowed'
                      : checked
                      ? 'bg-emerald-50/60 border-emerald-300'
                      : 'bg-white border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <input
                    type="checkbox"
                    disabled={disabled}
                    checked={checked && !disabled}
                    onChange={() => toggleCrop(crop.id)}
                    className="mt-0.5 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
                  />
                  <div className="min-w-0 flex-1 text-xs">
                    <p className="font-semibold text-slate-900 truncate">
                      {localizeCropName(crop.name, lang, crop.referenceKey)}
                    </p>
                    <p className="text-slate-600 font-mono tabular-nums mt-0.5">
                      {crop.availableQtyKg.toFixed(1)} kg · ₹{crop.pricePerKg}/kg · {crop.dmPct}%{' '}
                      {lang === 'ta' ? 'உலர்' : 'DM'}
                    </p>
                    {disabled && (
                      <p className="text-red-700 font-medium mt-0.5">
                        {crop.availableQtyKg <= 0
                          ? lang === 'en'
                            ? 'Out of stock'
                            : 'இருப்பு இல்லை'
                          : lang === 'en'
                          ? risk.labelEn
                          : risk.labelTa}
                      </p>
                    )}
                  </div>
                </label>
              );
            })}
          </div>
        </div>

        {/* Submit */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t border-slate-200">
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
            <div>
              <label className="block mb-1">
                {lang === 'en'
                  ? 'Optional Prep Cost (₹/batch)'
                  : 'தயாரிப்பு செலவு (₹/தொகுப்பு)'}
              </label>
              <input
                type="number"
                min="0"
                value={prepCostInr}
                onChange={(e) => setPrepCostInr(e.target.value)}
                className="w-28 px-2.5 py-1.5 font-mono border border-slate-300 rounded"
              />
            </div>
            <div>
              <label className="block mb-1">
                {lang === 'en'
                  ? 'Transport Cost (₹/batch)'
                  : 'போக்குவரத்து செலவு (₹/தொகுப்பு)'}
              </label>
              <input
                type="number"
                min="0"
                value={transportCostInr}
                onChange={(e) => setTransportCostInr(e.target.value)}
                className="w-28 px-2.5 py-1.5 font-mono border border-slate-300 rounded"
              />
            </div>
            <div>
              <label className="block mb-1">
                {lang === 'en' ? 'Plan Label' : 'திட்டத்தின் பெயர்'}
              </label>
              <input
                type="text"
                value={planName}
                onChange={(e) => setPlanName(e.target.value)}
                className="w-52 px-2.5 py-1.5 border border-slate-300 rounded"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={optimizing}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            <Sparkles className="w-4 h-4" />
            {optimizing
              ? lang === 'en'
                ? 'Solving Simplex LP...'
                : 'சிறந்த கலவை கணக்கிடப்படுகிறது...'
              : lang === 'en'
              ? 'Generate Optimal Feed Mixture'
              : 'சரியான தீவனக் கலவையை உருவாக்கு'}
          </button>
        </div>
      </form>

      {error && (
        <div role="alert" className="p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">
          {error}
        </div>
      )}

      {successMsg && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-sm text-emerald-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
            <span>{successMsg}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {lastSavedFormulation && lastSavedFormulation.status === 'saved' && (
              <button
                type="button"
                disabled={confirmingPrepare}
                onClick={handleConfirmBatchPrepared}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg whitespace-nowrap"
              >
                <PackageCheck className="w-3.5 h-3.5" />
                {confirmingPrepare
                  ? lang === 'en'
                    ? 'Updating Stock...'
                    : 'சரக்கு புதுப்பிக்கப்படுகிறது...'
                  : lang === 'en'
                  ? 'Confirm Batch Prepared (Deduct Stock)'
                  : 'தயாரிப்பை உறுதி செய் (சரக்கைக் கழி)'}
              </button>
            )}
            <button
              type="button"
              onClick={onNavigateSchedule}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-emerald-300 text-emerald-800 text-xs font-semibold rounded-lg whitespace-nowrap"
            >
              <CalendarClock className="w-3.5 h-3.5" />
              {lang === 'en' ? 'View Feeding Schedule' : 'தீவன அட்டவணை பார்க்க'}
            </button>
            {lastSavedFormulation && (
              <button
                type="button"
                disabled={deletingPlanId === lastSavedFormulation.id}
                onClick={() => handleDeleteFormulation(lastSavedFormulation.id)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 text-xs font-semibold rounded-lg whitespace-nowrap disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {t(lang, 'delete')}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Optimization Output */}
      {optResponse && (
        <div className="space-y-6">
          {/* Case A: Infeasible OR Over-Budget -> Transparent Diagnostic Panel */}
          {(!optResponse.result.feasible || !optResponse.result.withinBudget) && (
            <div className="bg-white border border-red-300 rounded-xl p-6 space-y-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-6 h-6 text-red-600 shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-display text-base font-bold text-red-900">
                    {optResponse.result.reasonCode === 'OVER_BUDGET'
                      ? lang === 'en'
                        ? 'Budget Insufficient for Nutritionally Valid Ration'
                        : 'ஊட்டச்சத்து நிறைந்த தீவனத்திற்கு பட்ஜெட் போதுமானதாக இல்லை'
                      : lang === 'en'
                      ? 'No Valid Feed Mixture Available Under Current Constraints'
                      : 'தற்போதைய கட்டுப்பாடுகளில் சரியான தீவனக் கலவை இல்லை'}
                  </h3>
                  <p className="text-sm text-red-800 mt-1">
                    {localizeOptimizationText(optResponse.result.summaryMessage, lang)}
                  </p>
                </div>
              </div>

              {optResponse.result.minimumFeasibleDailyCostInr !== null && (
                <div className="p-4 rounded-lg bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-medium text-amber-900">
                      {lang === 'en'
                        ? 'Calculated Minimum Feasible Daily Budget (Linear Programming Optimum):'
                        : 'கணக்கிடப்பட்ட குறைந்தபட்ச சாத்தியமான தினசரி பட்ஜெட்:'}
                    </p>
                    <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums mt-0.5">
                      ₹{optResponse.result.minimumFeasibleDailyCostInr.toFixed(2)} /{' '}
                      {lang === 'ta' ? 'நாள்' : 'day'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const nextBudget = Math.ceil(
                        optResponse.result.minimumFeasibleDailyCostInr!
                      );
                      setDailyBudgetInr(String(nextBudget));
                    }}
                    className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg whitespace-nowrap shrink-0"
                  >
                    {lang === 'en'
                      ? `Set Budget to ₹${Math.ceil(optResponse.result.minimumFeasibleDailyCostInr)}/day`
                      : `பட்ஜெட்டை ₹${Math.ceil(optResponse.result.minimumFeasibleDailyCostInr)}/நாள் என அமை`}
                  </button>
                </div>
              )}

              {optResponse.result.limitingFactors.length > 0 && (
                <div>
                  <h4 className="text-xs font-semibold text-slate-800 mb-1.5">
                    {lang === 'en'
                      ? 'Limiting Nutrients / Constraints:'
                      : 'தடையாக உள்ள சத்துக்கள் / கட்டுப்பாடுகள்:'}
                  </h4>
                  <ul className="list-disc pl-5 text-xs text-slate-700 space-y-1">
                    {optResponse.result.limitingFactors.map((f, idx) => (
                      <li key={idx}>{localizeOptimizationText(f, lang)}</li>
                    ))}
                  </ul>
                </div>
              )}

              {optResponse.result.suggestions.length > 0 && (
                <div>
                  <h4 className="text-xs font-semibold text-slate-800 mb-1.5">
                    {lang === 'en' ? 'Recommended Adjustments:' : 'பரிந்துரைக்கப்படும் மாற்றங்கள்:'}
                  </h4>
                  <ul className="list-disc pl-5 text-xs text-slate-700 space-y-1">
                    {optResponse.result.suggestions.map((s, idx) => (
                      <li key={idx}>{localizeOptimizationText(s, lang)}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* Case B: Optimal & Within Budget */}
          {optResponse.result.feasible &&
            optResponse.result.withinBudget &&
            optResponse.result.achieved && (
              <div className="bg-white border border-emerald-300 rounded-xl p-5 sm:p-6 space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
                  <div>
                    <div className="flex items-center gap-2 text-emerald-700 text-xs font-semibold mb-1">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>
                        {lang === 'en'
                          ? 'OPTIMAL LEAST-COST RATION (TWO-PHASE SIMPLEX LP)'
                          : 'குறைந்த செலவு சமச்சீர் தீவனக் கலவை'}
                      </span>
                    </div>
                    <h3 className="font-display text-lg font-bold text-slate-900">
                      {localizeAnimalName(optResponse.animal.name, lang)} (
                      {optResponse.animal.animalCode}) —{' '}
                      {lang === 'en' ? 'Daily Feed Mix' : 'தினசரி தீவனக் கலவை'}
                    </h3>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {localizeOptimizationText(optResponse.result.summaryMessage, lang)}
                    </p>
                  </div>

                  {!lastSavedFormulation && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={handleSavePlan}
                      className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
                    >
                      <Save className="w-4 h-4" />
                      {saving
                        ? lang === 'en'
                          ? 'Saving...'
                          : 'சேமிக்கப்படுகிறது...'
                        : lang === 'en'
                        ? 'Save Feed Plan & Generate Report'
                        : 'திட்டத்தை சேமித்து அறிக்கை உருவாக்கு'}
                    </button>
                  )}
                </div>

                {/* Top Summary KPIs */}
                <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                  <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
                    <p className="text-xs text-slate-500">
                      {lang === 'en' ? 'Total As-Fed / Day' : 'மொத்த தினசரி தீவனம்'}
                    </p>
                    <p className="font-mono text-xl font-bold text-slate-900 tabular-nums mt-0.5">
                      {optResponse.result.achieved.totalAsFedKg} kg
                    </p>
                  </div>
                  <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
                    <p className="text-xs text-slate-500">
                      {lang === 'en' ? 'Total Dry Matter / Day' : 'மொத்த உலர் பொருள் / நாள்'}
                    </p>
                    <p className="font-mono text-xl font-bold text-slate-900 tabular-nums mt-0.5">
                      {optResponse.result.achieved.totalDmKg} kg{' '}
                      {lang === 'ta' ? 'உலர்' : 'DM'}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200">
                    <p className="text-xs text-emerald-800">
                      {lang === 'en' ? 'Optimized Daily Cost' : 'தினசரி தீவன செலவு'}
                    </p>
                    <p className="font-mono text-xl font-bold text-emerald-800 tabular-nums mt-0.5">
                      ₹{optResponse.result.dailyFeedCostInr.toFixed(2)}
                    </p>
                    <p className="text-[11px] text-emerald-700 tabular-nums">
                      {lang === 'en' ? 'Budget' : 'பட்ஜெட்'} ₹{optResponse.result.budgetPerDayInr}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
                    <p className="text-xs text-slate-500">
                      {lang === 'en'
                        ? `${batchDays}-Day Batch Cost`
                        : `${batchDays}-நாள் தொகுப்பு செலவு`}
                    </p>
                    <p className="font-mono text-xl font-bold text-slate-900 tabular-nums mt-0.5">
                      ₹{optResponse.result.batchFeedCostInr.toFixed(2)}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
                    <p className="text-xs text-slate-500">
                      {lang === 'en' ? 'Feed Cost / L Milk' : 'பால் 1 L-க்கு செலவு'}
                    </p>
                    <p className="font-mono text-xl font-bold text-slate-900 tabular-nums mt-0.5">
                      {optResponse.animal.dailyMilkLitres > 0
                        ? `₹${(
                            optResponse.result.dailyFeedCostInr /
                            optResponse.animal.dailyMilkLitres
                          ).toFixed(2)}`
                        : lang === 'en'
                        ? 'N/A (Dry)'
                        : 'பொருந்தாது (வறண்ட)'}
                    </p>
                  </div>
                </div>

                {/* Ingredient-wise Ration Table */}
                <div className="overflow-x-auto">
                  <table className="w-full text-sm border border-slate-200 rounded-lg overflow-hidden">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                        <th className="text-left px-3 py-2.5 font-semibold">
                          {lang === 'en' ? 'Ingredient' : 'மூலப்பொருள்'}
                        </th>
                        <th className="text-right px-3 py-2.5 font-semibold">
                          {lang === 'en' ? 'As-Fed (kg/d)' : 'தீவன அளவு (kg/நாள்)'}
                        </th>
                        <th className="text-right px-3 py-2.5 font-semibold">
                          {lang === 'en' ? 'DM (kg/d)' : 'உலர் பொருள் (kg/நாள்)'}
                        </th>
                        <th className="text-right px-3 py-2.5 font-semibold">
                          {lang === 'en' ? 'Share % DM' : 'பங்கு %'}
                        </th>
                        <th className="text-right px-3 py-2.5 font-semibold">
                          {lang === 'en'
                            ? `Batch (${batchDays}d kg)`
                            : `தொகுப்பு (${batchDays} நாட்கள் kg)`}
                        </th>
                        <th className="text-right px-3 py-2.5 font-semibold">
                          {lang === 'en' ? 'Stock Used' : 'பயன்படுத்திய இருப்பு'}
                        </th>
                        <th className="text-right px-3 py-2.5 font-semibold">
                          {lang === 'en' ? 'Daily Cost' : 'தினசரி செலவு'}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {optResponse.result.ration.map((line) => (
                        <tr key={line.cropId}>
                          <td className="px-3 py-2.5">
                            <p className="font-semibold text-slate-900">
                              {localizeCropName(line.cropName, lang)}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {localizeVariety(line.variety, lang)} ·{' '}
                              {localizeNutrientBasis(line.nutrientSource, line.confidenceLabel, lang)}
                            </p>
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums font-bold text-emerald-800">
                            {line.asFedKgPerDay.toFixed(2)} kg
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700">
                            {line.dmKgPerDay.toFixed(2)} kg
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700">
                            {line.sharePctDM.toFixed(1)}%
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-900">
                            {line.batchAsFedKg.toFixed(2)} kg
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums text-xs text-slate-600">
                            {line.stockPctUsed.toFixed(1)}%
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums font-semibold text-slate-900">
                            ₹{line.dailyCostInr.toFixed(2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Nutrient Verification Matrix */}
                <div>
                  <h4 className="text-sm font-semibold text-slate-900 mb-2">
                    {lang === 'en'
                      ? 'Nutritional Adequacy Verification (ICAR 2013)'
                      : 'ஊட்டச்சத்து போதுமானதா என சரிபார்ப்பு (ICAR 2013)'}
                  </h4>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
                    <div className="p-3 rounded-lg border border-slate-200">
                      <p className="text-slate-500">
                        {lang === 'en' ? 'Energy (ME)' : 'ஆற்றல் (ME)'}{' '}
                        <InfoTooltip text={t(lang, 'meTooltip')} />
                      </p>
                      <p className="font-mono font-bold text-slate-900 mt-1 tabular-nums">
                        {optResponse.result.achieved.meSuppliedMj} MJ
                      </p>
                      <p className="text-emerald-700">
                        {lang === 'en' ? 'Req' : 'தேவை'} {optResponse.requirements.meReqMj} MJ
                      </p>
                    </div>
                    <div className="p-3 rounded-lg border border-slate-200">
                      <p className="text-slate-500">
                        {lang === 'en' ? 'Crude Protein' : 'கச்சா புரதம்'}{' '}
                        <InfoTooltip text={t(lang, 'cpTooltip')} />
                      </p>
                      <p className="font-mono font-bold text-slate-900 mt-1 tabular-nums">
                        {optResponse.result.achieved.cpSuppliedG} g
                      </p>
                      <p className="text-emerald-700">
                        {lang === 'en' ? 'Req' : 'தேவை'} {optResponse.requirements.cpReqG} g
                      </p>
                    </div>
                    <div className="p-3 rounded-lg border border-slate-200">
                      <p className="text-slate-500">
                        {lang === 'en' ? 'NDF Fibre' : 'நார்ச்சத்து (NDF)'}{' '}
                        <InfoTooltip text={t(lang, 'ndfTooltip')} />
                      </p>
                      <p className="font-mono font-bold text-slate-900 mt-1 tabular-nums">
                        {optResponse.result.achieved.ndfPctDM}% {lang === 'ta' ? 'உலர்' : 'DM'}
                      </p>
                      <p className="text-emerald-700">
                        {lang === 'en' ? 'Target' : 'இலக்கு'}{' '}
                        {optResponse.requirements.ndfMinPctDM}–
                        {optResponse.requirements.ndfMaxPctDM}%
                      </p>
                    </div>
                    <div className="p-3 rounded-lg border border-slate-200">
                      <p className="text-slate-500">
                        {lang === 'en' ? 'Forage Share' : 'பசுந்தீவன பங்கு'}
                      </p>
                      <p className="font-mono font-bold text-slate-900 mt-1 tabular-nums">
                        {optResponse.result.achieved.foragePctDM}% {lang === 'ta' ? 'உலர்' : 'DM'}
                      </p>
                      <p className="text-emerald-700">
                        {lang === 'en' ? 'Min' : 'குறைந்தபட்சம்'}{' '}
                        {optResponse.requirements.minForagePctDM}%
                      </p>
                    </div>
                    <div className="p-3 rounded-lg border border-slate-200">
                      <p className="text-slate-500">
                        {lang === 'en' ? 'Calcium (Ca)' : 'கால்சியம் (Ca)'}
                      </p>
                      <p className="font-mono font-bold text-slate-900 mt-1 tabular-nums">
                        {optResponse.result.achieved.caSuppliedG} g
                      </p>
                      <p className="text-emerald-700">
                        {lang === 'en' ? 'Req' : 'தேவை'} {optResponse.requirements.caReqG} g
                      </p>
                    </div>
                    <div className="p-3 rounded-lg border border-slate-200">
                      <p className="text-slate-500">
                        {lang === 'en' ? 'Phosphorus (P)' : 'பாஸ்பரஸ் (P)'}
                      </p>
                      <p className="font-mono font-bold text-slate-900 mt-1 tabular-nums">
                        {optResponse.result.achieved.pSuppliedG} g
                      </p>
                      <p className="text-emerald-700">
                        {lang === 'en' ? 'Req' : 'தேவை'} {optResponse.requirements.pReqG} g (Ca:P{' '}
                        {optResponse.result.achieved.caToPRatio})
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}
        </div>
      )}

      {/* Saved Feed Mixtures & Plans (Search & Delete) */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-bold text-slate-900">
              {lang === 'en'
                ? 'Saved Feed Mixtures & Ration Plans'
                : 'சேமிக்கப்பட்ட தீவனக் கலவைகள் & திட்டங்கள்'}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {lang === 'en'
                ? 'Search or delete saved feed plans and formulations.'
                : 'சேமிக்கப்பட்ட தீவனக் கலவைகளைத் தேடவும் அல்லது நீக்கவும்.'}
            </p>
          </div>
          <div className="relative sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={planSearch}
              onChange={(e) => setPlanSearch(e.target.value)}
              placeholder={
                lang === 'en' ? 'Search plan, animal, crop...' : 'திட்டம், கால்நடை தேடுக...'
              }
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>
        </div>

        {filteredSavedPlans.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500">
            {lang === 'en'
              ? 'No saved feed mixtures match your search.'
              : 'உங்கள் தேடலுக்குப் பொருந்தும் தீவனக் கலவைகள் இல்லை.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                  <th className="text-left px-4 py-2.5 font-semibold">
                    {lang === 'en' ? 'Plan & Date' : 'திட்டம் & தேதி'}
                  </th>
                  <th className="text-left px-3 py-2.5 font-semibold">
                    {lang === 'en' ? 'Animal' : 'கால்நடை'}
                  </th>
                  <th className="text-left px-3 py-2.5 font-semibold">
                    {lang === 'en' ? 'Mixture Ingredients' : 'கலவை மூலப்பொருட்கள்'}
                  </th>
                  <th className="text-right px-3 py-2.5 font-semibold">
                    {lang === 'en' ? 'Daily Cost' : 'தினசரி செலவு'}
                  </th>
                  <th className="text-right px-4 py-2.5 font-semibold">
                    {t(lang, 'delete')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredSavedPlans.map((f) => (
                  <tr key={f.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-2.5 text-xs">
                      <p className="font-semibold text-slate-900">
                        {localizePlanName(f.planName, lang)}
                      </p>
                      <p className="text-slate-500 tabular-nums">
                        {new Date(f.createdAt).toLocaleDateString()} · {f.batchDays}{' '}
                        {lang === 'ta' ? 'நாள் தொகுப்பு' : 'd batch'}
                      </p>
                    </td>
                    <td className="px-3 py-2.5 text-xs">
                      <p className="font-medium text-slate-900">
                        {localizeAnimalName(f.animalSnapshot.name, lang)}
                      </p>
                      <p className="text-slate-500">{f.animalSnapshot.animalCode}</p>
                    </td>
                    <td className="px-3 py-2.5 text-xs text-slate-700">
                      {f.ration
                        .map(
                          (r) =>
                            `${localizeCropName(r.cropName, lang).split(' ')[0]} ${r.asFedKgPerDay.toFixed(
                              2
                            )} kg`
                        )
                        .join(' · ')}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums font-semibold text-emerald-700 text-xs">
                      ₹{f.dailyFeedCostInr.toFixed(2)}/{lang === 'ta' ? 'நாள்' : 'd'}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        disabled={deletingPlanId === f.id}
                        onClick={() => handleDeleteFormulation(f.id)}
                        title={t(lang, 'delete')}
                        className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded transition-colors disabled:opacity-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
