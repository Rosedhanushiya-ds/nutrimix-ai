import React, { useEffect, useState } from 'react';
import { CalendarClock, Droplets, Printer, Search, Trash2 } from 'lucide-react';
import { FeedFormulationRecord, Language } from '../shared/types';
import { generateFeedingSchedule } from '../shared/nutrition';
import { api } from '../utils/api';
import {
  localizeAnimalName,
  localizeBreed,
  localizeCropName,
  localizePlanName,
  localizeTimeSlotLabel,
  t,
} from '../i18n/translations';

interface FeedingSchedulePageProps {
  lang: Language;
  formulations: FeedFormulationRecord[];
  activeFormulationId?: string;
  onRefresh: () => Promise<void>;
}

export const FeedingSchedulePage: React.FC<FeedingSchedulePageProps> = ({
  lang,
  formulations,
  activeFormulationId,
  onRefresh,
}) => {
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string>(
    activeFormulationId || formulations[0]?.id || ''
  );
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filtered = formulations.filter((f) => {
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
    if (activeFormulationId && filtered.some((f) => f.id === activeFormulationId)) {
      setSelectedId(activeFormulationId);
    } else if (filtered.length > 0 && !filtered.some((f) => f.id === selectedId)) {
      setSelectedId(filtered[0].id);
    }
  }, [activeFormulationId, filtered, selectedId]);

  const selected = filtered.find((f) => f.id === selectedId) || filtered[0];

  const handleDelete = async () => {
    if (!selected) return;
    setDeleting(true);
    setError(null);
    try {
      await api.deleteFormulation(selected.id);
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
          ? 'No saved feed plans yet. Generate and save a feed mixture to build its daily feeding schedule.'
          : 'சேமிக்கப்பட்ட தீவனத் திட்டம் இல்லை. முதலில் தீவனக் கலவையை உருவாக்கி சேமிக்கவும்.'}
      </div>
    );
  }

  const schedule = selected
    ? generateFeedingSchedule(
        selected.animalSnapshot,
        selected.ration,
        selected.requirementsSnapshot.waterLitresPerDay
      )
    : null;

  return (
    <div className="space-y-6">
      {/* Search, Selector, Delete & Print Actions */}
      <div className="no-print bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="flex flex-col sm:flex-row sm:items-end gap-3 flex-1">
          <div className="relative sm:w-64">
            <label className="block text-xs font-medium text-slate-600 mb-1">
              {t(lang, 'search')}
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={lang === 'en' ? 'Search animal or plan...' : 'திட்டம், கால்நடை தேடுக...'}
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
          </div>

          <div className="flex-1 max-w-lg">
            <label className="block text-xs font-medium text-slate-600 mb-1">
              {lang === 'en' ? 'Select Saved Feed Formulation' : 'சேமித்த தீவனத் திட்டம்'}
            </label>
            <select
              value={selected?.id || ''}
              disabled={filtered.length === 0}
              onChange={(e) => setSelectedId(e.target.value)}
              className="w-full px-3 py-2 text-sm font-medium border border-slate-300 rounded-lg"
            >
              {filtered.length === 0 ? (
                <option value="">
                  {lang === 'en' ? 'No matching plans' : 'பொருந்தும் திட்டம் இல்லை'}
                </option>
              ) : (
                filtered.map((f) => (
                  <option key={f.id} value={f.id}>
                    {localizeAnimalName(f.animalSnapshot.name, lang)} (
                    {f.animalSnapshot.animalCode}) — {localizePlanName(f.planName, lang)} (
                    {new Date(f.createdAt).toLocaleDateString()})
                  </option>
                ))
              )}
            </select>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {selected && (
            <button
              type="button"
              disabled={deleting}
              onClick={handleDelete}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <Trash2 className="w-4 h-4" />
              {t(lang, 'delete')}
            </button>
          )}
          <button
            type="button"
            disabled={!selected}
            onClick={() => window.print()}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <Printer className="w-4 h-4" />
            {t(lang, 'print')}
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
        </div>
      )}

      {!selected || !schedule ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-600">
          {lang === 'en'
            ? 'No saved feed plans match your search.'
            : 'உங்கள் தேடலுக்குப் பொருந்தும் தீவனத் திட்டம் இல்லை.'}
        </div>
      ) : (
        <>
          {/* Printable Schedule Card */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-4">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900 flex items-center gap-2">
                  <CalendarClock className="w-5 h-5 text-emerald-700" />
                  {localizeAnimalName(schedule.animalName, lang)} —{' '}
                  {lang === 'en' ? 'Daily Feeding Schedule' : 'தினசரி தீவன அட்டவணை'}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {localizePlanName(selected.planName, lang)} ·{' '}
                  {localizeBreed(selected.animalSnapshot.breed, lang)} ·{' '}
                  {selected.animalSnapshot.dailyMilkLitres} L/{lang === 'ta' ? 'நாள் பால்' : 'day milk'}
                </p>
              </div>
              <div className="flex items-center gap-6 text-sm">
                <div>
                  <p className="text-xs text-slate-500">
                    {lang === 'en' ? 'Total Daily Feed' : 'மொத்த தினசரி தீவனம்'}
                  </p>
                  <p className="font-mono font-bold text-slate-900 tabular-nums">
                    {schedule.totalDailyAsFedKg} kg/{lang === 'ta' ? 'நாள்' : 'day'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">
                    {lang === 'en' ? 'Daily Water Target' : 'தினசரி குடிநீர்'}
                  </p>
                  <p className="font-mono font-bold text-sky-700 tabular-nums">
                    {schedule.totalWaterLitres} L/{lang === 'ta' ? 'நாள்' : 'day'}
                  </p>
                </div>
              </div>
            </div>

            {/* 3 Meal Windows */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {schedule.slots.map((slot) => (
                <div
                  key={slot.slotKey}
                  className="border border-slate-200 rounded-xl p-4 flex flex-col justify-between space-y-4 print-break-inside-avoid"
                >
                  <div>
                    <p className="text-xs font-mono font-semibold text-emerald-700">
                      {localizeTimeSlotLabel(slot.timeLabel, lang)}
                    </p>
                    <h3 className="font-display text-base font-bold text-slate-900 mt-0.5">
                      {lang === 'en' ? slot.titleEn : slot.titleTa}
                    </h3>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                      {lang === 'en' ? slot.rationShareNoteEn : slot.rationShareNoteTa}
                    </p>

                    <table className="w-full text-xs mt-4 border-t border-slate-100">
                      <thead>
                        <tr className="text-slate-500 border-b border-slate-100">
                          <th className="text-left py-1.5 font-medium">
                            {lang === 'en' ? 'Ingredient' : 'மூலப்பொருள்'}
                          </th>
                          <th className="text-right py-1.5 font-medium">
                            {lang === 'en' ? 'Portion (kg)' : 'அளவு (kg)'}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {slot.items.map((item, idx) => (
                          <tr key={idx}>
                            <td className="py-2 text-slate-800 font-medium pr-2">
                              {localizeCropName(item.cropName, lang)}
                            </td>
                            <td className="py-2 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                              {item.asFedKg.toFixed(2)} kg
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="pt-3 border-t border-slate-200 flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-900 font-mono tabular-nums">
                      {lang === 'en' ? 'Meal Total:' : 'வேளை மொத்தம்:'}{' '}
                      {slot.totalMealKg.toFixed(2)} kg
                    </span>
                    <span className="inline-flex items-center gap-1 text-sky-700 font-medium tabular-nums">
                      <Droplets className="w-3.5 h-3.5" />
                      {slot.waterReminderLitres} L {lang === 'en' ? 'water' : 'தண்ணீர்'}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* Management Notes */}
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-2">
              <h4 className="text-xs font-bold text-slate-900">
                {lang === 'en'
                  ? 'Feeding Management & Rumen Health Notes'
                  : 'தீவன மேலாண்மை குறிப்புகள்'}
              </h4>
              <ul className="list-disc pl-5 text-xs text-slate-700 space-y-1">
                {(lang === 'en' ? schedule.managementNotesEn : schedule.managementNotesTa).map(
                  (note, i) => (
                    <li key={i}>{note}</li>
                  )
                )}
              </ul>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
