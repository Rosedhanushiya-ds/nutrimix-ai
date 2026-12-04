import React, { useMemo, useState } from 'react';
import { ArrowLeftRight, History, Search, Trash2 } from 'lucide-react';
import { FeedFormulationRecord, Language } from '../shared/types';
import { api } from '../utils/api';
import {
  localizeAnimalName,
  localizeCropName,
  localizePlanName,
  t,
} from '../i18n/translations';

interface FeedHistoryPageProps {
  lang: Language;
  formulations: FeedFormulationRecord[];
  onRefresh: () => Promise<void>;
}

export const FeedHistoryPage: React.FC<FeedHistoryPageProps> = ({
  lang,
  formulations,
  onRefresh,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'saved' | 'prepared'>('all');
  const [planAId, setPlanAId] = useState<string>(formulations[0]?.id || '');
  const [planBId, setPlanBId] = useState<string>(formulations[1]?.id || '');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    return formulations.filter((f) => {
      const matchStatus = statusFilter === 'all' || f.status === statusFilter;
      const q = search.trim().toLowerCase();
      const matchQ =
        !q ||
        f.planName.toLowerCase().includes(q) ||
        localizePlanName(f.planName, 'ta').toLowerCase().includes(q) ||
        f.animalSnapshot.name.toLowerCase().includes(q) ||
        localizeAnimalName(f.animalSnapshot.name, 'ta').toLowerCase().includes(q) ||
        f.animalSnapshot.animalCode.toLowerCase().includes(q) ||
        f.ration.some(
          (r) =>
            r.cropName.toLowerCase().includes(q) ||
            localizeCropName(r.cropName, 'ta').toLowerCase().includes(q)
        );
      return matchStatus && matchQ;
    });
  }, [formulations, statusFilter, search]);

  const planA = formulations.find((f) => f.id === planAId) || formulations[0];
  const planB = formulations.find((f) => f.id === planBId) || formulations[1];

  const handleDelete = async (id: string) => {
    setDeletingId(id);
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
      setDeletingId(null);
    }
  };

  const statusLabel = (st: 'all' | 'saved' | 'prepared') => {
    if (lang === 'en') return st;
    if (st === 'all') return 'அனைத்தும்';
    if (st === 'saved') return 'சேமித்தது';
    return 'தயாரிக்கப்பட்டது';
  };

  return (
    <div className="space-y-6">
      {/* Search & Filter */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t(lang, 'search')}
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
          {(['all', 'saved', 'prepared'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize transition-colors ${
                statusFilter === st ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              {statusLabel(st)}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div role="alert" className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Historical Formulations Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="font-display text-base font-bold text-slate-900 flex items-center gap-2">
            <History className="w-4 h-4 text-emerald-700" />
            {lang === 'en'
              ? 'Feed Formulation & Historical Pricing Archive'
              : 'சேமிக்கப்பட்ட தீவனத் திட்டங்கள் & விலை வரலாறு'}
          </h2>
        </div>

        {filtered.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            {lang === 'en'
              ? 'No matching historical formulations found.'
              : 'உங்கள் தேடலுக்குப் பொருந்தும் பழைய திட்டங்கள் இல்லை.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                  <th className="text-left px-4 py-2.5 font-semibold">
                    {lang === 'en' ? 'Date & Version' : 'தேதி & திட்டம்'}
                  </th>
                  <th className="text-left px-3 py-2.5 font-semibold">
                    {lang === 'en' ? 'Animal' : 'கால்நடை'}
                  </th>
                  <th className="text-left px-3 py-2.5 font-semibold">
                    {lang === 'en'
                      ? 'Ingredients & Locked Prices'
                      : 'மூலப்பொருட்கள் & சேமித்த விலை'}
                  </th>
                  <th className="text-right px-3 py-2.5 font-semibold">
                    {lang === 'en' ? 'Daily Cost' : 'தினசரி செலவு'}
                  </th>
                  <th className="text-right px-3 py-2.5 font-semibold">
                    {lang === 'en' ? 'Batch' : 'தொகுப்பு'}
                  </th>
                  <th className="text-left px-4 py-2.5 font-semibold">
                    {lang === 'en' ? 'Status' : 'நிலை'}
                  </th>
                  <th className="text-right px-4 py-2.5 font-semibold">{t(lang, 'delete')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((f) => (
                  <tr key={f.id}>
                    <td className="px-4 py-3 text-xs">
                      <p className="font-semibold text-slate-900">
                        {localizePlanName(f.planName, lang)}
                      </p>
                      <p className="text-slate-500 tabular-nums mt-0.5">
                        {new Date(f.createdAt).toLocaleString()}
                      </p>
                    </td>
                    <td className="px-3 py-3 text-xs">
                      <p className="font-semibold text-slate-900">
                        {localizeAnimalName(f.animalSnapshot.name, lang)}
                      </p>
                      <p className="text-slate-500">{f.animalSnapshot.animalCode}</p>
                    </td>
                    <td className="px-3 py-3 text-xs text-slate-700">
                      {f.ration
                        .map(
                          (r) =>
                            `${localizeCropName(r.cropName, lang).split(' ')[0]} ${r.asFedKgPerDay.toFixed(
                              2
                            )} kg (@₹${r.pricePerKgLocked})`
                        )
                        .join(' · ')}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums font-semibold text-emerald-700">
                      ₹{f.dailyFeedCostInr.toFixed(2)}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-xs">
                      {f.batchDays} {lang === 'ta' ? 'நாள்' : 'd'} (₹{f.batchFeedCostInr.toFixed(0)})
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {f.status === 'prepared' ? (
                        <span className="text-emerald-700 font-semibold">
                          {lang === 'en' ? 'Prepared' : 'தயாரிக்கப்பட்டது'}{' '}
                          {f.preparedAt ? `(${new Date(f.preparedAt).toLocaleDateString()})` : ''}
                        </span>
                      ) : (
                        <span className="text-slate-600">
                          {lang === 'en' ? 'Saved Plan' : 'சேமித்த திட்டம்'}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        disabled={deletingId === f.id}
                        onClick={() => handleDelete(f.id)}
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
      </div>

      {/* Side-by-Side Plan Comparison */}
      {formulations.length >= 2 && planA && planB && (
        <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h3 className="font-display text-base font-bold text-slate-900 flex items-center gap-2">
              <ArrowLeftRight className="w-4 h-4 text-emerald-700" />
              {lang === 'en'
                ? 'Compare Old vs New Feed Plan (Historical Prices Preserved)'
                : 'பழைய மற்றும் புதிய தீவனத் திட்டங்களை ஒப்பிடு'}
            </h3>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={planA.id}
                onChange={(e) => setPlanAId(e.target.value)}
                className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
              >
                {formulations.map((f) => (
                  <option key={f.id} value={f.id}>
                    {lang === 'en' ? 'Plan A' : 'திட்டம் A'}: {f.animalSnapshot.animalCode} ·{' '}
                    {localizePlanName(f.planName, lang)}
                  </option>
                ))}
              </select>
              <select
                value={planB.id}
                onChange={(e) => setPlanBId(e.target.value)}
                className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
              >
                {formulations.map((f) => (
                  <option key={f.id} value={f.id}>
                    {lang === 'en' ? 'Plan B' : 'திட்டம் B'}: {f.animalSnapshot.animalCode} ·{' '}
                    {localizePlanName(f.planName, lang)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs border border-slate-200 rounded-lg overflow-hidden">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="text-left px-3 py-2 font-medium">
                    {lang === 'en' ? 'Metric' : 'அளவீடு'}
                  </th>
                  <th className="text-right px-3 py-2 font-medium">
                    {lang === 'en' ? 'Plan A' : 'திட்டம் A'} (
                    {localizePlanName(planA.planName, lang)})
                  </th>
                  <th className="text-right px-3 py-2 font-medium">
                    {lang === 'en' ? 'Plan B' : 'திட்டம் B'} (
                    {localizePlanName(planB.planName, lang)})
                  </th>
                  <th className="text-right px-3 py-2 font-medium">
                    {lang === 'en' ? 'Difference (A − B)' : 'வேறுபாடு (A − B)'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="px-3 py-2 font-medium">
                    {lang === 'en' ? 'Daily Cost (₹)' : 'தினசரி செலவு (₹)'}
                  </td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums">
                    ₹{planA.dailyFeedCostInr.toFixed(2)}
                  </td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums">
                    ₹{planB.dailyFeedCostInr.toFixed(2)}
                  </td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums font-semibold">
                    ₹{(planA.dailyFeedCostInr - planB.dailyFeedCostInr).toFixed(2)}
                  </td>
                </tr>
                <tr>
                  <td className="px-3 py-2 font-medium">
                    {lang === 'en' ? 'Total As-Fed (kg/day)' : 'மொத்த தினசரி தீவனம் (kg/நாள்)'}
                  </td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums">
                    {planA.achieved.totalAsFedKg} kg
                  </td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums">
                    {planB.achieved.totalAsFedKg} kg
                  </td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums">
                    {(planA.achieved.totalAsFedKg - planB.achieved.totalAsFedKg).toFixed(2)} kg
                  </td>
                </tr>
                <tr>
                  <td className="px-3 py-2 font-medium">
                    {lang === 'en' ? 'Crude Protein Supplied' : 'அளிக்கப்படும் கச்சா புரதம்'}
                  </td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums">
                    {planA.achieved.cpSuppliedG} g
                  </td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums">
                    {planB.achieved.cpSuppliedG} g
                  </td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums">
                    {planA.achieved.cpSuppliedG - planB.achieved.cpSuppliedG} g
                  </td>
                </tr>
                <tr>
                  <td className="px-3 py-2 font-medium">
                    {lang === 'en' ? 'Metabolizable Energy (ME)' : 'வளர்சிதை மாற்ற ஆற்றல் (ME)'}
                  </td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums">
                    {planA.achieved.meSuppliedMj} MJ
                  </td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums">
                    {planB.achieved.meSuppliedMj} MJ
                  </td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums">
                    {(planA.achieved.meSuppliedMj - planB.achieved.meSuppliedMj).toFixed(1)} MJ
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};
