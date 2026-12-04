import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Cpu,
  FlaskConical,
  RefreshCw,
  Search,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { CropRecord, Language } from '../shared/types';
import { assessCropStorageRisk } from '../shared/referenceIngredients';
import { api } from '../utils/api';
import {
  localizeCropName,
  localizeCropNotes,
  localizeMoistureSource,
  localizeNutrientBasis,
  localizeStorageCondition,
  localizeVariety,
  t,
} from '../i18n/translations';
import { InfoTooltip } from './InfoTooltip';

interface CropQualityPageProps {
  lang: Language;
  crops: CropRecord[];
  onRefresh: () => Promise<void>;
}

export const CropQualityPage: React.FC<CropQualityPageProps> = ({
  lang,
  crops,
  onRefresh,
}) => {
  const [search, setSearch] = useState('');
  const [selectedCropId, setSelectedCropId] = useState<string>(crops[0]?.id || '');
  const [sensorMode, setSensorMode] = useState<'simulated' | 'hardware'>('simulated');
  const [hardwareInputPct, setHardwareInputPct] = useState('');
  const [readingResult, setReadingResult] = useState<{
    measuredMoisturePct: number;
    dmPct: number;
    ambientTempC: number;
    readingPoints: number[];
    isSimulated: boolean;
    disclaimer: string;
    timestamp: string;
  } | null>(null);
  const [readingLoading, setReadingLoading] = useState(false);
  const [applying, setApplying] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [probeImgFailed, setProbeImgFailed] = useState(false);

  const filteredCrops = crops.filter((c) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    const taName = localizeCropName(c.name, 'ta', c.referenceKey).toLowerCase();
    const taVar = localizeVariety(c.variety, 'ta').toLowerCase();
    return (
      c.name.toLowerCase().includes(q) ||
      taName.includes(q) ||
      c.variety.toLowerCase().includes(q) ||
      taVar.includes(q) ||
      c.category.toLowerCase().includes(q) ||
      c.qualityNotes.toLowerCase().includes(q)
    );
  });

  useEffect(() => {
    if (filteredCrops.length > 0 && !filteredCrops.some((c) => c.id === selectedCropId)) {
      setSelectedCropId(filteredCrops[0].id);
    }
  }, [filteredCrops, selectedCropId]);

  const selectedCrop = filteredCrops.find((c) => c.id === selectedCropId) || filteredCrops[0];

  const handleTriggerSensor = async () => {
    if (!selectedCrop) return;
    setMessage(null);
    setReadingLoading(true);
    try {
      const res = await api.readMoistureSensor({
        cropId: selectedCrop.id,
        mode: sensorMode,
        probeReadingPct:
          sensorMode === 'hardware' && hardwareInputPct !== ''
            ? Number(hardwareInputPct)
            : undefined,
      });
      setReadingResult(res);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Failed to capture sensor reading.');
    } finally {
      setReadingLoading(false);
    }
  };

  const handleApplySensorMoisture = async () => {
    if (!selectedCrop || !readingResult) return;
    setApplying(true);
    setMessage(null);
    try {
      await api.updateCrop(selectedCrop.id, {
        moisturePct: readingResult.measuredMoisturePct,
        moistureSource: readingResult.isSimulated ? 'simulated_sensor' : 'hardware_sensor',
        nutrientSource:
          selectedCrop.nutrientSource === 'MANUAL_LAB'
            ? 'MANUAL_LAB'
            : 'SENSOR_PLUS_REFERENCE',
        nutrientConfidenceLabel: readingResult.isSimulated
          ? 'Simulated Moisture Probe + ICAR Reference Nutrients'
          : 'Hardware Moisture Probe + ICAR Reference Nutrients',
      });
      await onRefresh();
      const displayCropName = localizeCropName(selectedCrop.name, lang, selectedCrop.referenceKey);
      setMessage(
        lang === 'en'
          ? `Applied ${readingResult.measuredMoisturePct}% moisture (${readingResult.dmPct}% DM) to ${displayCropName}.`
          : `${displayCropName} பயிருக்கு ${readingResult.measuredMoisturePct}% ஈரப்பதம் (${readingResult.dmPct}% உலர் பொருள்) சேமிக்கப்பட்டது.`
      );
    } catch (err) {
      setMessage(
        err instanceof Error
          ? err.message
          : lang === 'en'
          ? 'Failed to update crop moisture.'
          : 'ஈரப்பதத்தை சேமிக்க முடியவில்லை.'
      );
    } finally {
      setApplying(false);
    }
  };

  const handleDeleteCrop = async () => {
    if (!selectedCrop) return;
    setDeleting(true);
    setMessage(null);
    try {
      await api.deleteCrop(selectedCrop.id);
      setReadingResult(null);
      await onRefresh();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Failed to delete crop.');
    } finally {
      setDeleting(false);
    }
  };

  if (crops.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-600">
        {lang === 'en'
          ? 'Register at least one crop ingredient first to run quality analysis.'
          : 'தர பகுப்பாய்வு செய்ய முதலில் ஒரு பயிரைப் பதிவு செய்யவும்.'}
      </div>
    );
  }

  const risk = assessCropStorageRisk(
    selectedCrop.category,
    selectedCrop.referenceKey,
    selectedCrop.moisturePct,
    selectedCrop.observedQuality,
    selectedCrop.storageCondition
  );

  // As-fed vs DM conversion helpers (fallback safely if filtered list is empty)
  const dmRatio = selectedCrop ? selectedCrop.dmPct / 100 : 1;
  const asFedCpPct = selectedCrop ? (selectedCrop.nutrientsDM.cpPct * dmRatio).toFixed(2) : '0.00';
  const asFedMeMj = selectedCrop ? (selectedCrop.nutrientsDM.meMjPerKg * dmRatio).toFixed(2) : '0.00';
  const asFedTdnPct = selectedCrop ? (selectedCrop.nutrientsDM.tdnPct * dmRatio).toFixed(2) : '0.00';

  return (
    <div className="space-y-6">
      {/* Ingredient Search + Selector Strip */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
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
                placeholder={lang === 'en' ? 'Search ingredient...' : 'பயிர் தேடுக...'}
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
          </div>

          <div className="flex-1 max-w-md">
            <label className="block text-xs font-medium text-slate-600 mb-1">
              {lang === 'en' ? 'Select Registered Ingredient' : 'மூலப்பொருளைத் தேர்ந்தெடுக்கவும்'}
            </label>
            <select
              value={selectedCrop?.id || ''}
              disabled={filteredCrops.length === 0}
              onChange={(e) => {
                setSelectedCropId(e.target.value);
                setReadingResult(null);
                setMessage(null);
              }}
              className="w-full px-3 py-2 text-sm font-medium border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
            >
              {filteredCrops.length === 0 ? (
                <option value="">
                  {lang === 'en' ? 'No matching crops' : 'பொருந்தும் பயிர்கள் இல்லை'}
                </option>
              ) : (
                filteredCrops.map((c) => (
                  <option key={c.id} value={c.id}>
                    {localizeCropName(c.name, lang, c.referenceKey)} —{' '}
                    {localizeVariety(c.variety, lang)} ({c.moisturePct}%{' '}
                    {lang === 'en' ? 'moisture' : 'ஈரப்பதம்'})
                  </option>
                ))
              )}
            </select>
          </div>
        </div>

        {selectedCrop && (
          <div className="flex items-center justify-between lg:justify-end gap-4">
            <div className="text-xs text-slate-600 space-y-0.5">
              <p>
                <span className="font-semibold text-slate-800">
                  {lang === 'en' ? 'Moisture Basis:' : 'ஈரப்பதம் ஆதாரம்:'}
                </span>{' '}
                {localizeMoistureSource(selectedCrop.moistureSource, lang)}
              </p>
              <p>
                <span className="font-semibold text-slate-800">
                  {lang === 'en' ? 'Nutrient Basis:' : 'ஊட்டச்சத்து ஆதாரம்:'}
                </span>{' '}
                {localizeNutrientBasis(
                  selectedCrop.nutrientSource,
                  selectedCrop.nutrientConfidenceLabel,
                  lang
                )}
              </p>
            </div>
            <button
              type="button"
              disabled={deleting}
              onClick={handleDeleteCrop}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {t(lang, 'delete')}
            </button>
          </div>
        )}
      </div>

      {!selectedCrop ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-600">
          {lang === 'en'
            ? 'No crop ingredients match your search.'
            : 'உங்கள் தேடலுக்குப் பொருந்தும் பயிர் இல்லை.'}
        </div>
      ) : (
        <>

      {/* Main Split: Quality Profile (Left) + Portable Moisture Sensor Interface (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Quality & Nutrient Breakdown */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5">
          <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                {localizeCropName(selectedCrop.name, lang, selectedCrop.referenceKey)}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {localizeVariety(selectedCrop.variety, lang)} ·{' '}
                {lang === 'en' ? 'Harvested' : 'அறுவடை'} {selectedCrop.harvestDate} ·{' '}
                {lang === 'en' ? 'Storage:' : 'சேமிப்பு:'}{' '}
                {localizeStorageCondition(selectedCrop.storageCondition, lang)}
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs text-slate-500">
                {lang === 'en' ? 'Dry Matter' : 'உலர் பொருள்'}
              </p>
              <p className="font-mono text-xl font-bold text-emerald-700 tabular-nums">
                {selectedCrop.dmPct.toFixed(1)}%
              </p>
            </div>
          </div>

          {/* Storage Risk Indicator */}
          <div
            className={`p-4 rounded-lg border flex items-start gap-3 ${
              risk.level === 'high_risk'
                ? 'bg-red-50 border-red-200 text-red-900'
                : risk.level === 'caution'
                ? 'bg-amber-50 border-amber-200 text-amber-900'
                : 'bg-emerald-50 border-emerald-200 text-emerald-900'
            }`}
          >
            {risk.level === 'safe' ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-700 mt-0.5 shrink-0" />
            ) : (
              <AlertTriangle
                className={`w-5 h-5 mt-0.5 shrink-0 ${
                  risk.level === 'high_risk' ? 'text-red-600' : 'text-amber-600'
                }`}
              />
            )}
            <div>
              <p className="text-sm font-semibold">
                {lang === 'en' ? risk.labelEn : risk.labelTa}
              </p>
              <p className="text-xs mt-1 leading-relaxed">
                {lang === 'en' ? risk.detailEn : risk.detailTa}
              </p>
            </div>
          </div>

          {/* DM Basis vs As-Fed Basis Table */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                <FlaskConical className="w-4 h-4 text-emerald-700" />
                {lang === 'en'
                  ? 'Composition: Dry Matter vs As-Fed Basis'
                  : 'சத்து விவரம்: உலர் பொருள் vs நேரடி எடை'}
              </h3>
              <span className="text-xs text-slate-500">
                {localizeNutrientBasis(
                  selectedCrop.nutrientSource,
                  selectedCrop.nutrientConfidenceLabel,
                  lang
                )}
              </span>
            </div>

            <table className="w-full text-sm border border-slate-200 rounded-lg overflow-hidden">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                  <th className="text-left px-3 py-2 font-medium">
                    {lang === 'en' ? 'Nutrient' : 'ஊட்டச்சத்து'}
                  </th>
                  <th className="text-right px-3 py-2 font-medium">
                    {lang === 'en' ? 'DM Basis (100% DM)' : 'உலர் பொருள் (100%)'}
                  </th>
                  <th className="text-right px-3 py-2 font-medium">
                    {lang === 'en'
                      ? `As-Fed Basis (${selectedCrop.dmPct.toFixed(1)}% DM)`
                      : `நேரடி எடை (${selectedCrop.dmPct.toFixed(1)}%)`}
                  </th>
                  <th className="text-left px-3 py-2 font-medium">
                    {lang === 'en' ? 'Data Provenance' : 'தரவு ஆதாரம்'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="px-3 py-2 font-medium text-slate-800">
                    {lang === 'en' ? 'Moisture / Water' : 'ஈரப்பதம் / நீர்ச்சத்து'}
                  </td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-500">
                    0.0%
                  </td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums font-semibold text-slate-900">
                    {selectedCrop.moisturePct.toFixed(1)}%
                  </td>
                  <td className="px-3 py-2 text-xs text-slate-600">
                    {localizeMoistureSource(selectedCrop.moistureSource, lang)}
                  </td>
                </tr>
                <tr>
                  <td className="px-3 py-2 font-medium text-slate-800">
                    {lang === 'en' ? 'Crude Protein (CP)' : 'கச்சா புரதம்'}{' '}
                    <InfoTooltip text={t(lang, 'cpTooltip')} />
                  </td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-900">
                    {selectedCrop.nutrientsDM.cpPct.toFixed(1)}%
                  </td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-700">
                    {asFedCpPct}%
                  </td>
                  <td className="px-3 py-2 text-xs text-slate-600">
                    {selectedCrop.nutrientSource === 'MANUAL_LAB'
                      ? lang === 'en'
                        ? 'User/Lab'
                        : 'ஆய்வகம்/பயனர்'
                      : lang === 'en'
                      ? 'ICAR Ref'
                      : 'ஆராய்ச்சித் தரவு'}
                  </td>
                </tr>
                <tr>
                  <td className="px-3 py-2 font-medium text-slate-800">
                    {lang === 'en' ? 'Metabolizable Energy' : 'வளர்சிதை மாற்ற ஆற்றல்'}{' '}
                    <InfoTooltip text={t(lang, 'meTooltip')} />
                  </td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-900">
                    {selectedCrop.nutrientsDM.meMjPerKg.toFixed(1)} MJ/kg
                  </td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-700">
                    {asFedMeMj} MJ/kg
                  </td>
                  <td className="px-3 py-2 text-xs text-slate-600">
                    {selectedCrop.nutrientSource === 'MANUAL_LAB'
                      ? lang === 'en'
                        ? 'User/Lab'
                        : 'ஆய்வகம்/பயனர்'
                      : lang === 'en'
                      ? 'ICAR Ref'
                      : 'ஆராய்ச்சித் தரவு'}
                  </td>
                </tr>
                <tr>
                  <td className="px-3 py-2 font-medium text-slate-800">
                    {lang === 'en' ? 'TDN Digestibility' : 'மொத்த செரிமான சத்து'}
                  </td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-900">
                    {selectedCrop.nutrientsDM.tdnPct.toFixed(1)}%
                  </td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-700">
                    {asFedTdnPct}%
                  </td>
                  <td className="px-3 py-2 text-xs text-slate-600">
                    {selectedCrop.nutrientSource === 'MANUAL_LAB'
                      ? lang === 'en'
                        ? 'User/Lab'
                        : 'ஆய்வகம்/பயனர்'
                      : lang === 'en'
                      ? 'ICAR Ref'
                      : 'ஆராய்ச்சித் தரவு'}
                  </td>
                </tr>
                <tr>
                  <td className="px-3 py-2 font-medium text-slate-800">
                    {lang === 'en' ? 'NDF Fibre' : 'நார்ச்சத்து'}{' '}
                    <InfoTooltip text={t(lang, 'ndfTooltip')} />
                  </td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-900">
                    {selectedCrop.nutrientsDM.ndfPct.toFixed(1)}%
                  </td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-700">
                    {(selectedCrop.nutrientsDM.ndfPct * dmRatio).toFixed(1)}%
                  </td>
                  <td className="px-3 py-2 text-xs text-slate-600">
                    {lang === 'en' ? 'ICAR Ref' : 'ஆராய்ச்சித் தரவு'}
                  </td>
                </tr>
                <tr>
                  <td className="px-3 py-2 font-medium text-slate-800">
                    {lang === 'en' ? 'Calcium / Phosphorus' : 'கால்சியம் / பாஸ்பரஸ்'}
                  </td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-900">
                    {selectedCrop.nutrientsDM.caPct.toFixed(2)}% /{' '}
                    {selectedCrop.nutrientsDM.pPct.toFixed(2)}%
                  </td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-700">
                    {(selectedCrop.nutrientsDM.caPct * dmRatio).toFixed(2)}% /{' '}
                    {(selectedCrop.nutrientsDM.pPct * dmRatio).toFixed(2)}%
                  </td>
                  <td className="px-3 py-2 text-xs text-slate-600">
                    {lang === 'en' ? 'ICAR Ref' : 'ஆராய்ச்சித் தரவு'}
                  </td>
                </tr>
              </tbody>
            </table>

            <p className="mt-3 text-xs text-slate-500">
              {lang === 'en'
                ? `Source Citation: ${selectedCrop.sourceReference}. Safe max ration limit: ${selectedCrop.nutrientsDM.maxInclusionPctDM}% of DM.`
                : `ஆதாரம்: இந்திய வேளாண் ஆராய்ச்சி கவுன்சில் (2013). பாதுகாப்பான அதிகபட்ச சேர்ப்பு வரம்பு: ${selectedCrop.nutrientsDM.maxInclusionPctDM}%`}
            </p>
          </div>

          {selectedCrop.qualityNotes && (
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700">
              <span className="font-semibold">
                {lang === 'en' ? 'Quality Notes:' : 'தரக் குறிப்புகள்:'}
              </span>{' '}
              {localizeCropNotes(selectedCrop.qualityNotes, lang)}
            </div>
          )}
        </div>

        {/* Portable Moisture Sensor Interface */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-slate-900 flex items-center gap-2">
              <Cpu className="w-4 h-4 text-emerald-700" />
              {lang === 'en' ? 'Portable Moisture Sensor Bridge' : 'கையடக்க ஈரப்பத சென்சார்'}
            </h3>
          </div>

          <div className="h-44 rounded-lg border border-slate-200 bg-slate-50 overflow-hidden flex items-center justify-center">
            {!probeImgFailed ? (
              <img
                src="/src/assets/images/moisture_sensor_probe_1796369629165.jpg"
                alt={
                  lang === 'en'
                    ? 'Portable dual-pin agricultural grain and forage moisture meter'
                    : 'கையடக்க தானிய மற்றும் தீவன ஈரப்பதம் அளவி'
                }
                referrerPolicy="no-referrer"
                onError={() => setProbeImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="text-center text-slate-500 text-xs p-4">
                {lang === 'en'
                  ? 'Portable Grain & Forage Moisture Meter Interface'
                  : 'கையடக்க தானிய & தீவன ஈரப்பதம் அளவி'}
              </div>
            )}
          </div>

          {/* Mode selector */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setSensorMode('simulated')}
              className={`flex-1 px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                sensorMode === 'simulated'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600'
              }`}
            >
              {lang === 'en' ? 'Simulated Probe Mode' : 'மாதிரி சென்சார் முறை'}
            </button>
            <button
              type="button"
              onClick={() => setSensorMode('hardware')}
              className={`flex-1 px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                sensorMode === 'hardware'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600'
              }`}
            >
              {lang === 'en' ? 'Hardware Probe Input' : 'வன்பொருள் சென்சார் உள்ளீடு'}
            </button>
          </div>

          {sensorMode === 'simulated' ? (
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <span>
                {lang === 'en' ? (
                  <>
                    <strong>Simulated Sensor Mode Active:</strong> No physical USB/BLE probe is
                    connected. Readings below are clearly labeled simulated dielectric moisture
                    values for workflow demonstration.
                  </>
                ) : (
                  <>
                    <strong>மாதிரி சென்சார் முறை செயல்பாட்டில் உள்ளது:</strong> நேரடி சென்சார்
                    இணைக்கப்படவில்லை. கீழே உள்ள அளவீடுகள் சோதனைக்கான மாதிரி ஈரப்பத மதிப்புகளாகும்.
                  </>
                )}
              </span>
            </div>
          ) : (
            <div className="space-y-2">
              <label className="block text-xs font-medium text-slate-700">
                {lang === 'en'
                  ? 'Enter Reading from Handheld Moisture Probe (%)'
                  : 'கையடக்க ஈரப்பத கருவியின் அளவீட்டை உள்ளிடவும் (%)'}
              </label>
              <input
                type="number"
                step="0.1"
                min="1"
                max="95"
                value={hardwareInputPct}
                onChange={(e) => setHardwareInputPct(e.target.value)}
                placeholder={lang === 'en' ? 'e.g. 12.4' : 'எ.கா. 12.4'}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
          )}

          <button
            type="button"
            disabled={readingLoading}
            onClick={handleTriggerSensor}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-lg transition-colors disabled:opacity-60"
          >
            <RefreshCw className={`w-4 h-4 ${readingLoading ? 'animate-spin' : ''}`} />
            {sensorMode === 'simulated'
              ? lang === 'en'
                ? 'Capture Simulated 3-Point Moisture Reading'
                : 'மாதிரி 3-புள்ளி ஈரப்பத அளவீட்டை எடு'
              : lang === 'en'
              ? 'Record Hardware Probe Measurement'
              : 'வன்பொருள் சென்சார் அளவீட்டைப் பதிவு செய்'}
          </button>

          {readingResult && (
            <div className="p-4 rounded-lg bg-slate-900 text-slate-50 space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-300">
                <span className="flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5 text-emerald-400" />
                  {readingResult.isSimulated
                    ? lang === 'en'
                      ? 'SIMULATED PROBE'
                      : 'மாதிரி சென்சார்'
                    : lang === 'en'
                    ? 'HARDWARE PROBE'
                    : 'வன்பொருள் சென்சார்'}
                </span>
                <span className="font-mono">{readingResult.ambientTempC}°C</span>
              </div>

              <div className="flex items-baseline justify-between">
                <div>
                  <p className="text-xs text-slate-400">
                    {lang === 'en' ? 'Measured Moisture' : 'அளவிடப்பட்ட ஈரப்பதம்'}
                  </p>
                  <p className="font-mono text-3xl font-bold text-amber-300 tabular-nums">
                    {readingResult.measuredMoisturePct.toFixed(1)}%
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-slate-400">
                    {lang === 'en' ? 'Resulting Dry Matter' : 'கிடைக்கும் உலர் பொருள்'}
                  </p>
                  <p className="font-mono text-xl font-bold text-emerald-400 tabular-nums">
                    {readingResult.dmPct.toFixed(1)}%
                  </p>
                </div>
              </div>

              <p className="text-[11px] text-slate-300 font-mono">
                {lang === 'en' ? '3-point samples:' : '3-புள்ளி மாதிரிகள்:'}{' '}
                {readingResult.readingPoints.join('% · ')}%
              </p>

              <p className="text-[11px] text-slate-300 leading-relaxed border-t border-slate-700 pt-2">
                {lang === 'en'
                  ? readingResult.disclaimer
                  : 'குறிப்பு: ஈரப்பத சென்சார் நீர்ச்சத்தை மட்டுமே அளவிடும்; புரதம் அல்லது ஆற்றலை அளவிடாது.'}
              </p>

              <button
                type="button"
                disabled={applying}
                onClick={handleApplySensorMoisture}
                className="w-full py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-lg transition-colors disabled:opacity-60"
              >
                {applying
                  ? lang === 'en'
                    ? 'Updating Crop...'
                    : 'பயிர் புதுப்பிக்கப்படுகிறது...'
                  : lang === 'en'
                  ? 'Apply Moisture Reading to Crop Record'
                  : 'பயிர் பதிவில் ஈரப்பதத்தை சேமி'}
              </button>
            </div>
          )}

          {message && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900">
              {message}
            </div>
          )}

          <p className="text-[11px] text-slate-500 leading-relaxed border-t border-slate-200 pt-3">
            {lang === 'en' ? (
              <>
                <strong>Scientific Integrity Notice:</strong> Portable dielectric/resistance
                moisture sensors measure water percentage only. They never measure Crude Protein,
                Fibre (NDF), or Energy (ME). Nutrient concentrations remain ICAR (2013) reference
                estimates or user lab entries.
              </>
            ) : (
              <>
                <strong>அறிவியல் தகவல்:</strong> கையடக்க ஈரப்பத சென்சார்கள் நீர்ச்சத்து அளவை
                மட்டுமே அளவிடும். அவை புரதம், நார்ச்சத்து அல்லது ஆற்றலை அளவிடாது. ஊட்டச்சத்து
                மதிப்புகள் இந்திய வேளாண் ஆராய்ச்சி கவுன்சில் (2013) தரவுகளிலிருந்து பெறப்படுகின்றன.
              </>
            )}
          </p>
        </div>
      </div>
        </>
      )}
    </div>
  );
};
