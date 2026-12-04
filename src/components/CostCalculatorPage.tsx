import React, { useEffect, useState } from 'react';
import { Calculator, Search, Trash2 } from 'lucide-react';
import { CropRecord, FeedFormulationRecord, Language } from '../shared/types';
import { api } from '../utils/api';
import {
  localizeAnimalName,
  localizeCropName,
  localizePlanName,
  t,
} from '../i18n/translations';

interface CostCalculatorPageProps {
  lang: Language;
  formulations: FeedFormulationRecord[];
  crops: CropRecord[];
  onRefresh: () => Promise<void>;
}

export const CostCalculatorPage: React.FC<CostCalculatorPageProps> = ({
  lang,
  formulations,
  crops,
  onRefresh,
}) => {
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string>(formulations[0]?.id || '');
  const [compareId, setCompareId] = useState<string>(formulations[1]?.id || '');
  const [customDays, setCustomDays] = useState('45');
  const [extraPrepCost, setExtraPrepCost] = useState('0');
  const [extraTransportCost, setExtraTransportCost] = useState('0');
  const [useLockedPrices, setUseLockedPrices] = useState(true);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filteredFormulations = formulations.filter((f) => {
    const q = search.trim().toLowerCase();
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

  useEffect(() => {
    if (filteredFormulations.length > 0 && !filteredFormulations.some((f) => f.id === selectedId)) {
      setSelectedId(filteredFormulations[0].id);
    }
    if (filteredFormulations.length > 1 && !filteredFormulations.some((f) => f.id === compareId)) {
      setCompareId(filteredFormulations[1].id);
    }
  }, [filteredFormulations, selectedId, compareId]);

  const handleDeleteSelected = async (id: string) => {
    setDeleting(true);
    setError(null);
    try {
      await api.deleteFormulation(id);
      await onRefresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : lang === 'en'
          ? 'Failed to delete feed plan.'
          : 'தீவனத் திட்டத்தை நீக்க முடியவில்லை.'
      );
    } finally {
      setDeleting(false);
    }
  };

  if (formulations.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-600">
        {lang === 'en'
          ? 'Save at least one feed formulation to inspect daily, batch, monthly, and combined farm costs.'
          : 'செலவு கணக்கிட முதலில் ஒரு தீவனத் திட்டத்தை சேமிக்கவும்.'}
      </div>
    );
  }

  const cropsById = new Map(crops.map((c) => [c.id, c]));
  const selected = filteredFormulations.find((f) => f.id === selectedId) || filteredFormulations[0] || formulations[0];
  const compared = filteredFormulations.find((f) => f.id === compareId);

  const computeDailyCost = (f: FeedFormulationRecord) => {
    if (useLockedPrices) return f.dailyFeedCostInr;
    return Number(
      f.ration
        .reduce((sum, line) => {
          const live = cropsById.get(line.cropId);
          const price = live ? live.pricePerKg : line.pricePerKgLocked;
          return sum + line.asFedKgPerDay * price;
        }, 0)
        .toFixed(2)
    );
  };

  const dailyCost = computeDailyCost(selected);
  const daysNum = Math.max(1, Number(customDays) || 1);
  const prepNum = Math.max(0, Number(extraPrepCost) || 0);
  const transNum = Math.max(0, Number(extraTransportCost) || 0);

  const batchCost = dailyCost * selected.batchDays + selected.prepCostInr + selected.transportCostInr;
  const weeklyCost = dailyCost * 7;
  const monthlyCost = dailyCost * 30;
  const customCost = dailyCost * daysNum + prepNum + transNum;
  const milkYield = selected.animalSnapshot.dailyMilkLitres;
  const costPerLitre = milkYield > 0 ? dailyCost / milkYield : null;

  // Combined Farm Cost across latest formulation per animal (respects search filter)
  const latestByAnimal = new Map<string, FeedFormulationRecord>();
  for (const f of filteredFormulations) {
    if (!latestByAnimal.has(f.animalId)) {
      latestByAnimal.set(f.animalId, f);
    }
  }
  const herdFormulations = Array.from(latestByAnimal.values());
  const combinedDailyCost = herdFormulations.reduce((s, f) => s + computeDailyCost(f), 0);
  const combinedMilk = herdFormulations.reduce(
    (s, f) => s + f.animalSnapshot.dailyMilkLitres,
    0
  );

  return (
    <div className="space-y-6">
      {error && (
        <div role="alert" className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Controls */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-4">
          <div className="flex flex-col sm:flex-row sm:items-end gap-3 flex-1">
            <div className="relative sm:w-60">
              <label className="block text-xs font-medium text-slate-600 mb-1">
                {t(lang, 'search')}
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={lang === 'en' ? 'Search plan, animal...' : 'திட்டம், கால்நடை தேடுக...'}
                  className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>
            </div>

            <div className="flex-1 max-w-lg">
              <label className="block text-xs font-medium text-slate-600 mb-1">
                {lang === 'en' ? 'Selected Saved Formulation' : 'தேர்ந்தெடுத்த தீவனத் திட்டம்'}
              </label>
              <select
                value={selected.id}
                disabled={filteredFormulations.length === 0}
                onChange={(e) => setSelectedId(e.target.value)}
                className="w-full px-3 py-2 text-sm font-medium border border-slate-300 rounded-lg"
              >
                {filteredFormulations.length === 0 ? (
                  <option value="">
                    {lang === 'en' ? 'No matching feed plans' : 'பொருந்தும் திட்டங்கள் இல்லை'}
                  </option>
                ) : (
                  filteredFormulations.map((f) => (
                    <option key={f.id} value={f.id}>
                      {localizeAnimalName(f.animalSnapshot.name, lang)} (
                      {f.animalSnapshot.animalCode}) — {localizePlanName(f.planName, lang)}
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setUseLockedPrices(true)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  useLockedPrices ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                {lang === 'en' ? 'Historical Locked Prices' : 'சேமித்த விலை'}
              </button>
              <button
                type="button"
                onClick={() => setUseLockedPrices(false)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  !useLockedPrices ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                {lang === 'en' ? 'Current Market Prices' : 'தற்போதைய சந்தை விலை'}
              </button>
            </div>

            <button
              type="button"
              disabled={deleting || filteredFormulations.length === 0}
              onClick={() => handleDeleteSelected(selected.id)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {t(lang, 'delete')}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-100">
          <div>
            <label className="block text-xs text-slate-600 mb-1">
              {lang === 'en' ? 'Custom Period (Days)' : 'விரும்பிய நாட்கள்'}
            </label>
            <input
              type="number"
              min="1"
              value={customDays}
              onChange={(e) => setCustomDays(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-600 mb-1">
              {lang === 'en'
                ? 'Optional Preparation / Milling Cost (₹)'
                : 'அரைத்தல் / தயாரிப்பு செலவு (₹)'}
            </label>
            <input
              type="number"
              min="0"
              value={extraPrepCost}
              onChange={(e) => setExtraPrepCost(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-600 mb-1">
              {lang === 'en' ? 'Optional Transport Cost (₹)' : 'போக்குவரத்து செலவு (₹)'}
            </label>
            <input
              type="number"
              min="0"
              value={extraTransportCost}
              onChange={(e) => setExtraTransportCost(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
            />
          </div>
        </div>
      </div>

      {/* Cost KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">
            {lang === 'en'
              ? `Batch (${selected.batchDays}d) + Prep`
              : `தொகுப்பு (${selected.batchDays} நாட்கள்) + தயாரிப்பு`}
          </p>
          <p className="font-mono text-xl font-bold text-slate-900 tabular-nums mt-1">
            ₹{batchCost.toFixed(2)}
          </p>
        </div>
        <div className="bg-white border border-emerald-300 rounded-xl p-4">
          <p className="text-xs text-emerald-800 font-medium">
            {lang === 'en' ? 'Daily Feed Cost' : 'தினசரி தீவன செலவு'}
          </p>
          <p className="font-mono text-xl font-bold text-emerald-700 tabular-nums mt-1">
            ₹{dailyCost.toFixed(2)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">
            {lang === 'en' ? 'Weekly (7 days)' : 'வாராந்திர செலவு (7 நாட்கள்)'}
          </p>
          <p className="font-mono text-xl font-bold text-slate-900 tabular-nums mt-1">
            ₹{weeklyCost.toFixed(2)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">
            {lang === 'en' ? 'Monthly (30 days)' : 'மாதாந்திர செலவு (30 நாட்கள்)'}
          </p>
          <p className="font-mono text-xl font-bold text-slate-900 tabular-nums mt-1">
            ₹{monthlyCost.toFixed(2)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">
            {lang === 'en'
              ? `Custom (${daysNum}d + extras)`
              : `தேர்ந்தெடுத்த (${daysNum} நாட்கள் + கூடுதல்)`}
          </p>
          <p className="font-mono text-xl font-bold text-slate-900 tabular-nums mt-1">
            ₹{customCost.toFixed(2)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">
            {lang === 'en' ? 'Cost per Litre Milk' : 'பால் 1 L-க்கு செலவு'}
          </p>
          <p className="font-mono text-xl font-bold text-slate-900 tabular-nums mt-1">
            {costPerLitre !== null
              ? `₹${costPerLitre.toFixed(2)}/L`
              : lang === 'en'
              ? 'N/A (Dry)'
              : 'பொருந்தாது (வறண்ட)'}
          </p>
        </div>
      </div>

      {/* Ingredient-by-Ingredient Price Breakdown */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <h3 className="font-display text-base font-bold text-slate-900 mb-3 flex items-center gap-2">
          <Calculator className="w-4 h-4 text-emerald-700" />
          {lang === 'en'
            ? 'Ingredient Cost Formula Breakdown (Quantity × Price)'
            : 'மூலப்பொருள் வாரியான செலவு விவரம் (அளவு × விலை)'}
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500">
                <th className="text-left py-2 font-medium">
                  {lang === 'en' ? 'Ingredient' : 'மூலப்பொருள்'}
                </th>
                <th className="text-right py-2 font-medium">
                  {lang === 'en' ? 'Qty (kg/day)' : 'அளவு (kg/நாள்)'}
                </th>
                <th className="text-right py-2 font-medium">
                  {lang === 'en' ? 'Locked Price (₹/kg)' : 'சேமித்த விலை (₹/kg)'}
                </th>
                <th className="text-right py-2 font-medium">
                  {lang === 'en' ? 'Current Price (₹/kg)' : 'தற்போதைய விலை (₹/kg)'}
                </th>
                <th className="text-right py-2 font-medium">
                  {lang === 'en' ? 'Daily Subtotal' : 'தினசரி தொகை'}
                </th>
                <th className="text-right py-2 font-medium">
                  {lang === 'en' ? '30-Day Subtotal' : '30-நாள் தொகை'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {selected.ration.map((line) => {
                const live = cropsById.get(line.cropId);
                const activePrice = useLockedPrices
                  ? line.pricePerKgLocked
                  : live
                  ? live.pricePerKg
                  : line.pricePerKgLocked;
                const sub = line.asFedKgPerDay * activePrice;
                return (
                  <tr key={line.cropId}>
                    <td className="py-2.5 font-medium text-slate-900">
                      {localizeCropName(line.cropName, lang)}
                    </td>
                    <td className="py-2.5 text-right font-mono tabular-nums">
                      {line.asFedKgPerDay.toFixed(2)} kg
                    </td>
                    <td className="py-2.5 text-right font-mono tabular-nums text-slate-600">
                      ₹{line.pricePerKgLocked.toFixed(2)}
                    </td>
                    <td className="py-2.5 text-right font-mono tabular-nums text-slate-600">
                      {live ? `₹${live.pricePerKg.toFixed(2)}` : lang === 'en' ? 'Removed' : 'நீக்கப்பட்டது'}
                    </td>
                    <td className="py-2.5 text-right font-mono tabular-nums font-semibold text-slate-900">
                      ₹{sub.toFixed(2)}
                    </td>
                    <td className="py-2.5 text-right font-mono tabular-nums text-slate-700">
                      ₹{(sub * 30).toFixed(2)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Combined Herd Cost & Formulation Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h3 className="font-display text-base font-bold text-slate-900">
            {lang === 'en'
              ? `Combined Herd Expenditure (${herdFormulations.length} Animals)`
              : `பண்ணை மொத்த செலவு (${herdFormulations.length} கால்நடைகள்)`}
          </h3>
          <div className="grid grid-cols-3 gap-3 text-sm">
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
              <p className="text-xs text-slate-500">
                {lang === 'en' ? 'Farm Daily' : 'பண்ணை தினசரி'}
              </p>
              <p className="font-mono font-bold text-emerald-700 tabular-nums mt-0.5">
                ₹{combinedDailyCost.toFixed(2)}
              </p>
            </div>
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
              <p className="text-xs text-slate-500">
                {lang === 'en' ? 'Farm 30-Day' : 'பண்ணை 30-நாள்'}
              </p>
              <p className="font-mono font-bold text-slate-900 tabular-nums mt-0.5">
                ₹{(combinedDailyCost * 30).toFixed(2)}
              </p>
            </div>
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
              <p className="text-xs text-slate-500">
                {lang === 'en' ? 'Avg Cost / L Milk' : 'சராசரி 1 L பால் செலவு'}
              </p>
              <p className="font-mono font-bold text-slate-900 tabular-nums mt-0.5">
                {combinedMilk > 0
                  ? `₹${(combinedDailyCost / combinedMilk).toFixed(2)}`
                  : lang === 'en'
                  ? 'N/A'
                  : 'இல்லை'}
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold text-slate-900">
              {lang === 'en' ? 'Compare Alternative Formulations' : 'மாற்று திட்டங்களை ஒப்பிடு'}
            </h3>
            {formulations.length > 1 && (
              <select
                value={compareId}
                onChange={(e) => setCompareId(e.target.value)}
                className="px-2.5 py-1 text-xs border border-slate-300 rounded-md max-w-[200px]"
              >
                {formulations.map((f) => (
                  <option key={f.id} value={f.id}>
                    {localizeAnimalName(f.animalSnapshot.name, lang)} ·{' '}
                    {localizePlanName(f.planName, lang)}
                  </option>
                ))}
              </select>
            )}
          </div>

          {compared ? (
            <div className="grid grid-cols-3 gap-2 text-xs border border-slate-200 rounded-lg p-3">
              <div>
                <p className="text-slate-500">{lang === 'en' ? 'Metric' : 'அளவீடு'}</p>
                <p className="font-medium mt-1">
                  {lang === 'en' ? 'Daily Cost' : 'தினசரி செலவு'}
                </p>
                <p className="font-medium mt-1">
                  {lang === 'en' ? 'Crude Protein' : 'கச்சா புரதம்'}
                </p>
                <p className="font-medium mt-1">
                  {lang === 'en' ? 'Energy (ME)' : 'ஆற்றல் (ME)'}
                </p>
              </div>
              <div>
                <p className="text-slate-500 truncate">
                  {localizePlanName(selected.planName, lang)}
                </p>
                <p className="font-mono font-bold text-emerald-700 mt-1 tabular-nums">
                  ₹{dailyCost.toFixed(2)}
                </p>
                <p className="font-mono mt-1 tabular-nums">{selected.achieved.cpSuppliedG} g</p>
                <p className="font-mono mt-1 tabular-nums">{selected.achieved.meSuppliedMj} MJ</p>
              </div>
              <div>
                <p className="text-slate-500 truncate">
                  {localizePlanName(compared.planName, lang)}
                </p>
                <p className="font-mono font-bold text-slate-900 mt-1 tabular-nums">
                  ₹{computeDailyCost(compared).toFixed(2)}
                </p>
                <p className="font-mono mt-1 tabular-nums">{compared.achieved.cpSuppliedG} g</p>
                <p className="font-mono mt-1 tabular-nums">{compared.achieved.meSuppliedMj} MJ</p>
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-500">
              {lang === 'en'
                ? 'Save a second formulation to compare cost and nutrient adequacy side-by-side.'
                : 'செலவு மற்றும் சத்துக்களை ஒப்பிட இரண்டாவது தீவனத் திட்டத்தைச் சேமிக்கவும்.'}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
