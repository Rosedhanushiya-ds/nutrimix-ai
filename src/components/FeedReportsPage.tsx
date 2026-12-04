import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ClipboardList,
  Download,
  Printer,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import { FeedReportRecord, Language } from '../shared/types';
import { analyzeCurrentDietGap } from '../shared/nutrition';
import { api } from '../utils/api';
import {
  downloadAnimalReportPdf,
  downloadCombinedFarmReportPdf,
} from '../utils/pdfReport';
import {
  localizeAnimalName,
  localizeBreed,
  localizeCitationText,
  localizeCropName,
  localizeFarmDisplay,
  localizeGapUnit,
  localizeLactationStage,
  localizeNutrientBasis,
  localizeNutrientGapLabel,
  localizePlanName,
  localizePregnancyStatus,
  localizeReportTitle,
  localizeSpecies,
  localizeTimeSlotLabel,
  localizeVariety,
  localizeWarningText,
  t,
} from '../i18n/translations';

interface FeedReportsPageProps {
  lang: Language;
  reports: FeedReportRecord[];
  farmName: string;
  onRefresh: () => Promise<void>;
}

export const FeedReportsPage: React.FC<FeedReportsPageProps> = ({
  lang,
  reports,
  farmName,
  onRefresh,
}) => {
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState<'individual' | 'combined'>('individual');
  const [selectedReportId, setSelectedReportId] = useState<string>(reports[0]?.id || '');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const filteredReports = reports.filter((r) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      r.reportTitle.toLowerCase().includes(q) ||
      localizeReportTitle(r.reportTitle, 'ta').toLowerCase().includes(q) ||
      r.animalName.toLowerCase().includes(q) ||
      localizeAnimalName(r.animalName, 'ta').toLowerCase().includes(q) ||
      r.animalCode.toLowerCase().includes(q) ||
      r.formulation.planName.toLowerCase().includes(q) ||
      localizePlanName(r.formulation.planName, 'ta').toLowerCase().includes(q)
    );
  });

  useEffect(() => {
    if (filteredReports.length > 0 && !filteredReports.some((r) => r.id === selectedReportId)) {
      setSelectedReportId(filteredReports[0].id);
    }
  }, [filteredReports, selectedReportId]);

  const handleDeleteReport = async (id: string) => {
    setDeletingId(id);
    setError(null);
    try {
      await api.deleteReport(id);
      await onRefresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : lang === 'en'
          ? 'Failed to delete report.'
          : 'அறிக்கையை நீக்க முடியவில்லை.'
      );
    } finally {
      setDeletingId(null);
    }
  };

  if (reports.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-600">
        {lang === 'en'
          ? 'No feed reports generated yet. Save an optimized feed mixture to archive a permanent versioned report.'
          : 'இதுவரை தீவன அறிக்கைகள் எதுவும் இல்லை. தீவனக் கலவையைச் சேமித்தவுடன் அறிக்கை உருவாகும்.'}
      </div>
    );
  }

  const selected = filteredReports.find((r) => r.id === selectedReportId) || filteredReports[0] || reports[0];

  // Latest report per animal for Combined Farm Report (respects search)
  const latestByAnimal = new Map<string, FeedReportRecord>();
  for (const r of filteredReports) {
    if (!latestByAnimal.has(r.animalId)) {
      latestByAnimal.set(r.animalId, r);
    }
  }
  const combinedReports = Array.from(latestByAnimal.values());
  const combinedDailyCost = combinedReports.reduce(
    (s, r) => s + r.formulation.dailyFeedCostInr,
    0
  );
  const combinedMonthlyCost = combinedDailyCost * 30;
  const combinedMilk = combinedReports.reduce(
    (s, r) => s + r.formulation.animalSnapshot.dailyMilkLitres,
    0
  );

  const displayFarmName = localizeFarmDisplay(farmName, lang);

  return (
    <div className="space-y-6">
      {error && (
        <div role="alert" className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Top Toolbar */}
      <div className="no-print bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative w-full sm:w-56">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={lang === 'en' ? 'Search reports...' : 'அறிக்கை தேடுக...'}
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setViewMode('individual')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                viewMode === 'individual'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600'
              }`}
            >
              {lang === 'en' ? 'Individual Animal Report' : 'தனிப்பட்ட கால்நடை அறிக்கை'}
            </button>
            <button
              type="button"
              onClick={() => setViewMode('combined')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                viewMode === 'combined'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600'
              }`}
            >
              {lang === 'en' ? 'Combined Herd Report' : 'ஒருங்கிணைந்த பண்ணை அறிக்கை'}
            </button>
          </div>

          {viewMode === 'individual' && (
            <select
              value={selected.id}
              disabled={filteredReports.length === 0}
              onChange={(e) => setSelectedReportId(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg max-w-md"
            >
              {filteredReports.length === 0 ? (
                <option value="">
                  {lang === 'en' ? 'No matching reports' : 'பொருந்தும் அறிக்கைகள் இல்லை'}
                </option>
              ) : (
                filteredReports.map((r) => (
                  <option key={r.id} value={r.id}>
                    {localizeReportTitle(r.reportTitle, lang)} (
                    {new Date(r.createdAt).toLocaleDateString()})
                  </option>
                ))
              )}
            </select>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {viewMode === 'individual' && filteredReports.length > 0 && (
            <button
              type="button"
              disabled={deletingId === selected.id}
              onClick={() => handleDeleteReport(selected.id)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg transition-colors whitespace-nowrap disabled:opacity-50"
            >
              <Trash2 className="w-4 h-4" />
              {t(lang, 'delete')}
            </button>
          )}
          <button
            type="button"
            disabled={filteredReports.length === 0}
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap disabled:opacity-50"
          >
            <Printer className="w-4 h-4" />
            {t(lang, 'print')}
          </button>
          <button
            type="button"
            disabled={filteredReports.length === 0}
            onClick={() =>
              viewMode === 'individual'
                ? downloadAnimalReportPdf(selected, farmName)
                : downloadCombinedFarmReportPdf(filteredReports, farmName)
            }
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap disabled:opacity-50"
          >
            <Download className="w-4 h-4" />
            {t(lang, 'downloadPdf')}
          </button>
        </div>
      </div>

      {filteredReports.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-600">
          {lang === 'en'
            ? 'No feed reports match your search.'
            : 'உங்கள் தேடலுக்குப் பொருந்தும் அறிக்கைகள் இல்லை.'}
        </div>
      ) : viewMode === 'individual' ? (
        <article className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
          {/* Header */}
          <div className="border-b border-slate-200 pb-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-emerald-700 flex items-center gap-1.5">
                <ClipboardList className="w-4 h-4" />
                {lang === 'en'
                  ? `IMMUTABLE ARCHIVED REPORT · VERSION v${selected.version}`
                  : `பாதுகாக்கப்பட்ட நிரந்தர அறிக்கை · பதிப்பு v${selected.version}`}
              </p>
              <h2 className="font-display text-xl font-bold text-slate-900 mt-1">
                {localizeReportTitle(selected.reportTitle, lang)}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {lang === 'en' ? 'Farm:' : 'பண்ணை:'} {displayFarmName} ·{' '}
                {lang === 'en' ? 'Generated:' : 'உருவாக்கப்பட்டது:'}{' '}
                {new Date(selected.createdAt).toLocaleString()}
              </p>
            </div>
            <div className="text-left sm:text-right text-xs text-slate-600">
              <p>
                {lang === 'en' ? 'Daily Budget:' : 'தினசரி பட்ஜெட்:'}{' '}
                <strong className="font-mono text-slate-900">
                  ₹{selected.formulation.budgetPerDayInr.toFixed(2)}
                </strong>
              </p>
              <p>
                {lang === 'en' ? 'Actual Ration Cost:' : 'உண்மையான தீவன செலவு:'}{' '}
                <strong className="font-mono text-emerald-700">
                  ₹{selected.formulation.dailyFeedCostInr.toFixed(2)}/
                  {lang === 'ta' ? 'நாள்' : 'day'}
                </strong>
              </p>
              <p>
                {lang === 'en' ? '30-Day Monthly:' : '30-நாள் மாதாந்திரம்:'}{' '}
                <strong className="font-mono text-slate-900">
                  ₹{(selected.formulation.dailyFeedCostInr * 30).toFixed(2)}
                </strong>
              </p>
            </div>
          </div>

          {/* 1. Animal Profile */}
          <section className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 bg-slate-50 border border-slate-200 rounded-lg text-xs">
            <div>
              <p className="text-slate-500">
                {lang === 'en' ? 'Animal & Code' : 'கால்நடை & குறியீடு'}
              </p>
              <p className="font-semibold text-slate-900 mt-0.5">
                {localizeAnimalName(selected.animalName, lang)} ({selected.animalCode})
              </p>
            </div>
            <div>
              <p className="text-slate-500">
                {lang === 'en' ? 'Species & Breed' : 'இனம் & வகை'}
              </p>
              <p className="font-semibold text-slate-900 mt-0.5">
                {localizeSpecies(selected.formulation.animalSnapshot.species, lang)} ·{' '}
                {localizeBreed(selected.formulation.animalSnapshot.breed, lang)}
              </p>
            </div>
            <div>
              <p className="text-slate-500">
                {lang === 'en' ? 'Body Weight & Milk' : 'உடல் எடை & பால்'}
              </p>
              <p className="font-mono font-semibold text-slate-900 mt-0.5 tabular-nums">
                {selected.formulation.animalSnapshot.bodyWeightKg} kg ·{' '}
                {selected.formulation.animalSnapshot.dailyMilkLitres} L/
                {lang === 'ta' ? 'நாள்' : 'd'}
              </p>
            </div>
            <div>
              <p className="text-slate-500">
                {lang === 'en' ? 'Physiological Stage' : 'கறவை / சினை நிலை'}
              </p>
              <p className="font-semibold text-slate-900 mt-0.5">
                {localizeLactationStage(selected.formulation.animalSnapshot.lactationStage, lang)} ·{' '}
                {localizePregnancyStatus(selected.formulation.animalSnapshot.pregnancyStatus, lang)}
              </p>
            </div>
          </section>

          {/* 2. Crop Quality & Confidence Snapshots */}
          <section className="space-y-2">
            <h3 className="font-display text-sm font-bold text-slate-900">
              {lang === 'en'
                ? '1. Crop Quality Inputs, Moisture & Nutrient Confidence'
                : '1. பயிர் தரம், ஈரப்பதம் & ஊட்டச்சத்து ஆதாரம்'}
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-xs border border-slate-200 rounded-lg overflow-hidden">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <th className="text-left px-3 py-2 font-medium">
                      {lang === 'en' ? 'Ingredient' : 'மூலப்பொருள்'}
                    </th>
                    <th className="text-right px-3 py-2 font-medium">
                      {lang === 'en' ? 'Moisture / DM %' : 'ஈரப்பதம் / உலர் %'}
                    </th>
                    <th className="text-right px-3 py-2 font-medium">
                      {lang === 'en' ? 'Locked Price' : 'சேமித்த விலை'}
                    </th>
                    <th className="text-left px-3 py-2 font-medium">
                      {lang === 'en' ? 'Confidence & Citation' : 'நம்பகத்தன்மை & சான்று'}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {selected.cropQualitySnapshots.map((c) => (
                    <tr key={c.cropId}>
                      <td className="px-3 py-2 font-medium text-slate-900">
                        {localizeCropName(c.name, lang)} ({localizeVariety(c.variety, lang)})
                      </td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">
                        {c.moisturePct}% / {c.dmPct}% {lang === 'ta' ? 'உலர்' : 'DM'}
                      </td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">
                        ₹{c.pricePerKg.toFixed(2)}/kg
                      </td>
                      <td className="px-3 py-2 text-slate-600">
                        {localizeNutrientBasis(c.nutrientSource, c.confidenceLabel, lang)} ·{' '}
                        {localizeCitationText(c.sourceReference, lang)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* 3. Nutritional Requirements & Ration Mixture */}
          <section className="space-y-2">
            <h3 className="font-display text-sm font-bold text-slate-900">
              {lang === 'en'
                ? '2. Optimal Daily Feed Mixture & Nutrient Delivery (ICAR 2013)'
                : '2. தினசரி தீவனக் கலவை & ஊட்டச்சத்து விவரம் (ICAR 2013)'}
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-xs border border-slate-200 rounded-lg overflow-hidden">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <th className="text-left px-3 py-2 font-medium">
                      {lang === 'en' ? 'Ingredient' : 'மூலப்பொருள்'}
                    </th>
                    <th className="text-right px-3 py-2 font-medium">
                      {lang === 'en' ? 'As-Fed (kg/d)' : 'அளவு (kg/நாள்)'}
                    </th>
                    <th className="text-right px-3 py-2 font-medium">
                      {lang === 'en' ? 'DM (kg/d)' : 'உலர் பொருள் (kg/நாள்)'}
                    </th>
                    <th className="text-right px-3 py-2 font-medium">
                      {lang === 'en' ? 'Share % DM' : 'பங்கு %'}
                    </th>
                    <th className="text-right px-3 py-2 font-medium">
                      {lang === 'en'
                        ? `Batch (${selected.formulation.batchDays}d kg)`
                        : `தொகுப்பு (${selected.formulation.batchDays} நாட்கள் kg)`}
                    </th>
                    <th className="text-right px-3 py-2 font-medium">
                      {lang === 'en' ? 'Daily Cost' : 'தினசரி செலவு'}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {selected.formulation.ration.map((line) => (
                    <tr key={line.cropId}>
                      <td className="px-3 py-2 font-medium text-slate-900">
                        {localizeCropName(line.cropName, lang)}
                      </td>
                      <td className="px-3 py-2 text-right font-mono font-bold tabular-nums text-emerald-800">
                        {line.asFedKgPerDay.toFixed(2)} kg
                      </td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">
                        {line.dmKgPerDay.toFixed(2)} kg
                      </td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">
                        {line.sharePctDM.toFixed(1)}%
                      </td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">
                        {line.batchAsFedKg.toFixed(2)} kg
                      </td>
                      <td className="px-3 py-2 text-right font-mono font-semibold tabular-nums">
                        ₹{line.dailyCostInr.toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 text-xs">
              <div className="p-2.5 border border-slate-200 rounded">
                <span className="text-slate-500">
                  {lang === 'en' ? 'CP Supply / Req:' : 'புரதம் அளிப்பு / தேவை:'}
                </span>{' '}
                <strong className="font-mono">
                  {selected.formulation.achieved.cpSuppliedG} /{' '}
                  {selected.formulation.requirementsSnapshot.cpReqG} g
                </strong>
              </div>
              <div className="p-2.5 border border-slate-200 rounded">
                <span className="text-slate-500">
                  {lang === 'en' ? 'ME Supply / Req:' : 'ஆற்றல் அளிப்பு / தேவை:'}
                </span>{' '}
                <strong className="font-mono">
                  {selected.formulation.achieved.meSuppliedMj} /{' '}
                  {selected.formulation.requirementsSnapshot.meReqMj} MJ
                </strong>
              </div>
              <div className="p-2.5 border border-slate-200 rounded">
                <span className="text-slate-500">
                  {lang === 'en' ? 'Ca / P Supply:' : 'கால்சியம் / பாஸ்பரஸ்:'}
                </span>{' '}
                <strong className="font-mono">
                  {selected.formulation.achieved.caSuppliedG} /{' '}
                  {selected.formulation.achieved.pSuppliedG} g
                </strong>
              </div>
              <div className="p-2.5 border border-slate-200 rounded">
                <span className="text-slate-500">
                  {lang === 'en' ? 'NDF / Forage:' : 'நார்ச்சத்து / பசுந்தீவனம்:'}
                </span>{' '}
                <strong className="font-mono">
                  {selected.formulation.achieved.ndfPctDM}% /{' '}
                  {selected.formulation.achieved.foragePctDM}% {lang === 'ta' ? 'உலர்' : 'DM'}
                </strong>
              </div>
            </div>
          </section>

          {/* 4. Gap Analysis & Schedule Summary */}
          <section className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="p-4 border border-slate-200 rounded-lg space-y-2">
              <h4 className="font-bold text-slate-900">
                {lang === 'en'
                  ? '3. Prior Diet Gap Analysis'
                  : '3. முந்தைய தீவன இடைவெளி பகுப்பாய்வு'}
              </h4>
              {analyzeCurrentDietGap(
                selected.formulation.animalSnapshot,
                selected.formulation.requirementsSnapshot
              ).map((g) => (
                <div key={g.nutrient} className="flex justify-between">
                  <span className="text-slate-600">
                    {localizeNutrientGapLabel(g.nutrient, lang)}
                  </span>
                  <span className="font-mono">
                    {g.status === 'no_diet_data'
                      ? `${lang === 'en' ? 'Req' : 'தேவை'} ${g.required} ${localizeGapUnit(
                          g.unit,
                          lang
                        )}`
                      : `${g.suppliedByCurrentDiet} vs ${g.required} ${localizeGapUnit(
                          g.unit,
                          lang
                        )} (${g.adequacyPct}%)`}
                  </span>
                </div>
              ))}
            </div>

            <div className="p-4 border border-slate-200 rounded-lg space-y-2">
              <h4 className="font-bold text-slate-900">
                {lang === 'en'
                  ? '4. Daily Feeding Schedule Summary'
                  : '4. தினசரி தீவன அட்டவணை சுருக்கம்'}
              </h4>
              {selected.schedule.slots.map((s) => (
                <div key={s.slotKey} className="flex justify-between">
                  <span className="text-slate-700">
                    {localizeTimeSlotLabel(s.timeLabel, lang)}
                  </span>
                  <span className="font-mono font-semibold">
                    {s.totalMealKg.toFixed(2)} kg {lang === 'en' ? 'feed' : 'தீவனம்'} ·{' '}
                    {s.waterReminderLitres} L {lang === 'en' ? 'water' : 'தண்ணீர்'}
                  </span>
                </div>
              ))}
            </div>
          </section>

          {/* Warnings */}
          {selected.formulation.warnings.length > 0 && (
            <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">
                  {lang === 'en' ? 'Notes & Assumptions:' : 'குறிப்புகள் & அனுமானங்கள்:'}
                </p>
                <ul className="list-disc pl-4 mt-1 space-y-0.5">
                  {selected.formulation.warnings.map((w, idx) => (
                    <li key={idx}>{localizeWarningText(w, lang)}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          <p className="text-[11px] text-slate-500 border-t border-slate-200 pt-3">
            {t(lang, 'scientificDisclaimer')}
          </p>
        </article>
      ) : (
        /* Combined Herd Report */
        <article className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
          <div className="border-b border-slate-200 pb-4 flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-emerald-700 flex items-center gap-1.5">
                <Users className="w-4 h-4" />
                {lang === 'en'
                  ? 'COMBINED FARM HERD REPORT'
                  : 'ஒருங்கிணைந்த பண்ணை கால்நடை அறிக்கை'}
              </p>
              <h2 className="font-display text-xl font-bold text-slate-900 mt-1">
                {displayFarmName} —{' '}
                {lang === 'en'
                  ? 'All Registered Animals Summary'
                  : 'பதிவு செய்யப்பட்ட அனைத்து கால்நடைகளின் சுருக்கம்'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {lang === 'en'
                  ? `Latest saved formulation per animal · ${combinedReports.length} animals covered`
                  : `ஒவ்வொரு கால்நடைக்குமான சமீபத்திய தீவனத் திட்டம் · ${combinedReports.length} கால்நடைகள்`}
              </p>
            </div>
            <div className="text-right text-xs">
              <p className="text-slate-500">
                {lang === 'en' ? 'Combined Daily Cost' : 'மொத்த தினசரி செலவு'}
              </p>
              <p className="font-mono text-xl font-bold text-emerald-700 tabular-nums">
                ₹{combinedDailyCost.toFixed(2)}/{lang === 'ta' ? 'நாள்' : 'day'}
              </p>
              <p className="font-mono text-slate-700 tabular-nums">
                ₹{combinedMonthlyCost.toFixed(2)} / 30 {lang === 'ta' ? 'நாட்கள்' : 'days'}
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm border border-slate-200 rounded-lg overflow-hidden">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                  <th className="text-left px-3 py-2.5 font-semibold">
                    {lang === 'en' ? 'Animal (ID)' : 'கால்நடை (குறியீடு)'}
                  </th>
                  <th className="text-right px-3 py-2.5 font-semibold">
                    {lang === 'en' ? 'Milk (L/d)' : 'பால் (L/நாள்)'}
                  </th>
                  <th className="text-right px-3 py-2.5 font-semibold">
                    {lang === 'en' ? 'As-Fed (kg/d)' : 'தீவனம் (kg/நாள்)'}
                  </th>
                  <th className="text-right px-3 py-2.5 font-semibold">
                    {lang === 'en' ? 'DM (kg/d)' : 'உலர் (kg/நாள்)'}
                  </th>
                  <th className="text-right px-3 py-2.5 font-semibold">
                    {lang === 'en' ? 'Daily Cost' : 'தினசரி செலவு'}
                  </th>
                  <th className="text-right px-3 py-2.5 font-semibold">
                    {lang === 'en' ? '30-Day Cost' : '30-நாள் செலவு'}
                  </th>
                  <th className="text-right px-3 py-2.5 font-semibold">
                    {lang === 'en' ? 'Cost / L Milk' : '1 L பால் செலவு'}
                  </th>
                  <th className="no-print text-right px-3 py-2.5 font-semibold">
                    {t(lang, 'delete')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {combinedReports.map((r) => (
                  <tr key={r.id}>
                    <td className="px-3 py-2.5">
                      <p className="font-semibold text-slate-900">
                        {localizeAnimalName(r.animalName, lang)} ({r.animalCode})
                      </p>
                      <p className="text-xs text-slate-500">
                        {localizePlanName(r.formulation.planName, lang)} · v{r.version}
                      </p>
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                      {r.formulation.animalSnapshot.dailyMilkLitres} L
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                      {r.formulation.achieved.totalAsFedKg} kg
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                      {r.formulation.achieved.totalDmKg} kg
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono font-semibold text-emerald-700 tabular-nums">
                      ₹{r.formulation.dailyFeedCostInr.toFixed(2)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                      ₹{(r.formulation.dailyFeedCostInr * 30).toFixed(2)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                      {r.formulation.costPerLitreMilkInr !== null
                        ? `₹${r.formulation.costPerLitreMilkInr.toFixed(2)}`
                        : lang === 'en'
                        ? 'Dry'
                        : 'வறண்ட'}
                    </td>
                    <td className="no-print px-3 py-2.5 text-right">
                      <button
                        type="button"
                        disabled={deletingId === r.id}
                        onClick={() => handleDeleteReport(r.id)}
                        title={t(lang, 'delete')}
                        className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded transition-colors disabled:opacity-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-slate-50 border-t border-slate-200 font-semibold">
                  <td className="px-3 py-2.5">
                    {lang === 'en' ? 'Herd Total' : 'பண்ணை மொத்தம்'}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                    {combinedMilk.toFixed(1)} L
                  </td>
                  <td colSpan={2} />
                  <td className="px-3 py-2.5 text-right font-mono text-emerald-800 tabular-nums">
                    ₹{combinedDailyCost.toFixed(2)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                    ₹{combinedMonthlyCost.toFixed(2)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                    {combinedMilk > 0 ? `₹${(combinedDailyCost / combinedMilk).toFixed(2)}` : '—'}
                  </td>
                  <td className="no-print" />
                </tr>
              </tfoot>
            </table>
          </div>
        </article>
      )}
    </div>
  );
};
