import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Edit3,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import {
  CropCategory,
  CropNutrientsDM,
  CropRecord,
  Language,
  NutrientSource,
  ObservedQuality,
  StorageCondition,
} from '../shared/types';
import {
  REFERENCE_INGREDIENTS,
  assessCropStorageRisk,
  getReferencePreset,
} from '../shared/referenceIngredients';
import { api } from '../utils/api';
import {
  localizeCropCategory,
  localizeCropName,
  localizeNutrientBasis,
  localizePresetNotes,
  localizeVariety,
  t,
} from '../i18n/translations';
import { InfoTooltip } from './InfoTooltip';

interface CropRegistrationPageProps {
  lang: Language;
  crops: CropRecord[];
  onRefresh: () => Promise<void>;
}

export const CropRegistrationPage: React.FC<CropRegistrationPageProps> = ({
  lang,
  crops,
  onRefresh,
}) => {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | CropCategory>('all');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Form state
  const [referenceKey, setReferenceKey] = useState('bajra_grain');
  const [name, setName] = useState('Bajra (Pearl Millet) Grain');
  const [category, setCategory] = useState<CropCategory>('bajra');
  const [variety, setVariety] = useState('Co (Cu) 9');
  const [availableQtyKg, setAvailableQtyKg] = useState('150');
  const [lowStockThresholdKg, setLowStockThresholdKg] = useState('30');
  const [pricePerKg, setPricePerKg] = useState('26');
  const [moisturePct, setMoisturePct] = useState('11.5');
  const [harvestDate, setHarvestDate] = useState(new Date().toISOString().slice(0, 10));
  const [storageCondition, setStorageCondition] = useState<StorageCondition>('sealed_bags');
  const [observedQuality, setObservedQuality] = useState<ObservedQuality>('good');
  const [nutrientSource, setNutrientSource] = useState<NutrientSource>('ICAR_REFERENCE');
  const [sourceReference, setSourceReference] = useState(
    'ICAR (2013) Table 5.2 · Feedipedia Pearl Millet Grain'
  );
  const [qualityNotes, setQualityNotes] = useState('');
  const [nutrientsDM, setNutrientsDM] = useState<CropNutrientsDM>(
    getReferencePreset('bajra_grain').nutrientsDM
  );
  const [showNutrientsEdit, setShowNutrientsEdit] = useState(false);

  const applyPreset = (key: string) => {
    const p = getReferencePreset(key);
    setReferenceKey(p.key);
    setName(lang === 'ta' ? p.nameTa : p.nameEn);
    setCategory(p.category);
    setVariety(localizeVariety(p.defaultVariety, lang));
    setPricePerKg(String(p.defaultPricePerKg));
    setMoisturePct(String(p.defaultMoisturePct));
    setNutrientSource('ICAR_REFERENCE');
    setSourceReference(p.sourceReference);
    setNutrientsDM({ ...p.nutrientsDM });
    setQualityNotes(localizePresetNotes(p.key, p.notesEn, lang));
  };

  const openNewForm = () => {
    setEditingId(null);
    applyPreset('bajra_grain');
    setAvailableQtyKg('150');
    setLowStockThresholdKg('30');
    setStorageCondition('sealed_bags');
    setObservedQuality('good');
    setShowNutrientsEdit(false);
    setError(null);
    setShowForm(true);
  };

  const openEditForm = (crop: CropRecord) => {
    setEditingId(crop.id);
    setReferenceKey(crop.referenceKey);
    setName(crop.name);
    setCategory(crop.category);
    setVariety(crop.variety);
    setAvailableQtyKg(String(crop.availableQtyKg));
    setLowStockThresholdKg(String(crop.lowStockThresholdKg));
    setPricePerKg(String(crop.pricePerKg));
    setMoisturePct(String(crop.moisturePct));
    setHarvestDate(crop.harvestDate);
    setStorageCondition(crop.storageCondition);
    setObservedQuality(crop.observedQuality);
    setNutrientSource(crop.nutrientSource);
    setSourceReference(crop.sourceReference);
    setNutrientsDM({ ...crop.nutrientsDM });
    setQualityNotes(crop.qualityNotes);
    setShowNutrientsEdit(false);
    setError(null);
    setShowForm(true);
  };

  const liveMoisture = Math.min(95, Math.max(0, Number(moisturePct) || 0));
  const liveDmPct = Number((100 - liveMoisture).toFixed(2));
  const liveQty = Math.max(0, Number(availableQtyKg) || 0);
  const liveDmQty = Number(((liveQty * liveDmPct) / 100).toFixed(2));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const qtyNum = Number(availableQtyKg);
    const priceNum = Number(pricePerKg);
    const moistNum = Number(moisturePct);
    const threshNum = Number(lowStockThresholdKg);

    if (!name.trim()) {
      setError(lang === 'en' ? 'Ingredient name is required.' : 'மூலப்பொருள் பெயர் அவசியம்.');
      return;
    }
    if (!Number.isFinite(qtyNum) || qtyNum < 0) {
      setError(
        lang === 'en'
          ? 'Available quantity must be 0 kg or higher.'
          : 'கிடைக்கும் அளவு 0 kg அல்லது அதற்கு மேல் இருக்க வேண்டும்.'
      );
      return;
    }
    if (!Number.isFinite(priceNum) || priceNum < 0) {
      setError(
        lang === 'en'
          ? 'Price per kg must be ₹0 or higher.'
          : '1 kg விலை ₹0 அல்லது அதற்கு மேல் இருக்க வேண்டும்.'
      );
      return;
    }
    if (!Number.isFinite(moistNum) || moistNum < 0 || moistNum > 95) {
      setError(
        lang === 'en'
          ? 'Moisture percentage must be between 0% and 95%.'
          : 'ஈரப்பதம் 0% முதல் 95% வரை இருக்க வேண்டும்.'
      );
      return;
    }

    setSaving(true);
    try {
      const confidenceLabel =
        nutrientSource === 'MANUAL_LAB'
          ? 'User / Lab Entered Nutrient Composition'
          : 'ICAR (2013) Reference Estimate';

      const payload: Partial<CropRecord> = {
        name: name.trim(),
        category,
        variety: variety.trim() || (lang === 'en' ? 'Local' : 'உள்ளூர்'),
        referenceKey,
        availableQtyKg: qtyNum,
        lowStockThresholdKg: Number.isFinite(threshNum) ? threshNum : 25,
        pricePerKg: priceNum,
        moisturePct: moistNum,
        harvestDate,
        storageCondition,
        observedQuality,
        moistureSource: 'user_entered',
        nutrientSource,
        nutrientConfidenceLabel: confidenceLabel,
        sourceReference,
        nutrientsDM,
        qualityNotes,
      };

      if (editingId) {
        await api.updateCrop(editingId, payload);
      } else {
        await api.createCrop(payload);
      }
      await onRefresh();
      setShowForm(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save crop record.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (crop: CropRecord) => {
    setDeletingId(crop.id);
    setError(null);
    try {
      await api.deleteCrop(crop.id);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete crop.');
    } finally {
      setDeletingId(null);
    }
  };

  const filteredCrops = useMemo(() => {
    return crops.filter((c) => {
      const matchesCat = categoryFilter === 'all' || c.category === categoryFilter;
      const q = search.trim().toLowerCase();
      const taName = localizeCropName(c.name, 'ta', c.referenceKey).toLowerCase();
      const taVar = localizeVariety(c.variety, 'ta').toLowerCase();
      const taCat = localizeCropCategory(c.category, 'ta').toLowerCase();
      const matchesQ =
        !q ||
        c.name.toLowerCase().includes(q) ||
        taName.includes(q) ||
        c.variety.toLowerCase().includes(q) ||
        taVar.includes(q) ||
        c.category.toLowerCase().includes(q) ||
        taCat.includes(q) ||
        c.storageCondition.toLowerCase().includes(q) ||
        c.qualityNotes.toLowerCase().includes(q);
      return matchesCat && matchesQ;
    });
  }, [crops, categoryFilter, search]);

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
          <div className="relative flex-1 max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t(lang, 'search')}
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
            {(
              [
                ['all', lang === 'en' ? 'All' : 'அனைத்தும்'],
                ['bajra', lang === 'en' ? 'Bajra' : 'கம்பு'],
                ['moth_bean', lang === 'en' ? 'Moth Bean' : 'நரிப்பயறு'],
                ['crop_residue', lang === 'en' ? 'Residues' : 'பயிர் எச்சங்கள்'],
                ['concentrate', lang === 'en' ? 'Concentrates' : 'அடர் தீவனம்'],
                ['green_fodder', lang === 'en' ? 'Green' : 'பசுந்தீவனம்'],
                ['mineral', lang === 'en' ? 'Minerals' : 'தாது உப்பு'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setCategoryFilter(key)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  categoryFilter === key
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={openNewForm}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          {lang === 'en' ? 'Register Crop / Feed' : 'புதிய பயிர் சேர்க்க'}
        </button>
      </div>

      {error && (
        <div role="alert" className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Add / Edit Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-emerald-300 rounded-xl p-5 sm:p-6 space-y-5"
        >
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <div>
              <h3 className="font-display text-base font-bold text-slate-900">
                {editingId
                  ? lang === 'en'
                    ? 'Edit Registered Crop Ingredient'
                    : 'பயிர் விவரம் திருத்து'
                  : lang === 'en'
                  ? 'Register New Crop / Feed Ingredient'
                  : 'புதிய பயிர் / தீவன மூலப்பொருள் பதிவு'}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {lang === 'en'
                  ? 'Dry matter is computed automatically from moisture. Protein, fibre & energy use ICAR (2013) reference data unless lab values are entered.'
                  : 'ஈரப்பதத்திலிருந்து உலர் பொருள் தானாகக் கணக்கிடப்படும்.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="text-sm text-slate-500 hover:text-slate-800"
            >
              {t(lang, 'cancel')}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {lang === 'en' ? 'ICAR Reference Template' : 'பயிர் வகை மாதிரி'}
              </label>
              <select
                value={referenceKey}
                onChange={(e) => applyPreset(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              >
                {REFERENCE_INGREDIENTS.map((preset) => (
                  <option key={preset.key} value={preset.key}>
                    {lang === 'ta' ? preset.nameTa : preset.nameEn}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {lang === 'en' ? 'Ingredient Name *' : 'மூலப்பொருள் பெயர் *'}
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {lang === 'en' ? 'Variety / Type' : 'இரகம் / வகை'}
              </label>
              <input
                type="text"
                value={variety}
                onChange={(e) => setVariety(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {lang === 'en' ? 'Available Quantity (kg) *' : 'கிடைக்கும் அளவு (kg) *'}
              </label>
              <input
                type="number"
                step="0.1"
                min="0"
                required
                value={availableQtyKg}
                onChange={(e) => setAvailableQtyKg(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {lang === 'en' ? 'Price per kg (INR ₹) *' : '1 kg விலை (₹) *'}
              </label>
              <input
                type="number"
                step="0.1"
                min="0"
                required
                value={pricePerKg}
                onChange={(e) => setPricePerKg(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {lang === 'en' ? 'Moisture % *' : 'ஈரப்பதம் % *'}
                <InfoTooltip text={t(lang, 'dryMatterTooltip')} />
              </label>
              <input
                type="number"
                step="0.1"
                min="0"
                max="95"
                required
                value={moisturePct}
                onChange={(e) => setMoisturePct(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {lang === 'en' ? 'Low-Stock Alert (kg)' : 'குறைந்த இருப்பு எச்சரிக்கை (kg)'}
              </label>
              <input
                type="number"
                step="1"
                min="0"
                value={lowStockThresholdKg}
                onChange={(e) => setLowStockThresholdKg(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
          </div>

          {/* Live Dry Matter Calculation Preview */}
          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg flex flex-wrap items-center justify-between gap-4 text-sm">
            <div>
              <span className="text-slate-600">
                {lang === 'en' ? 'Calculated Dry Matter %:' : 'கணக்கிடப்பட்ட உலர் பொருள் %:'}
              </span>{' '}
              <span className="font-mono font-bold text-emerald-700 tabular-nums">
                100 − {liveMoisture.toFixed(1)}% = {liveDmPct.toFixed(1)}% {lang === 'en' ? 'DM' : 'உலர் பொருள்'}
              </span>
            </div>
            <div>
              <span className="text-slate-600">
                {lang === 'en' ? 'Dry Matter Quantity:' : 'உலர் பொருள் எடை:'}
              </span>{' '}
              <span className="font-mono font-bold text-slate-900 tabular-nums">
                {liveDmQty.toFixed(1)} kg
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {lang === 'en' ? 'Harvest / Purchase Date' : 'அறுவடை / வாங்கிய தேதி'}
              </label>
              <input
                type="date"
                value={harvestDate}
                onChange={(e) => setHarvestDate(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {lang === 'en' ? 'Storage Condition' : 'சேமிப்பு நிலை'}
              </label>
              <select
                value={storageCondition}
                onChange={(e) => setStorageCondition(e.target.value as StorageCondition)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              >
                <option value="sealed_bags">
                  {lang === 'en'
                    ? 'Sealed Woven Bags / Dry Bin'
                    : 'மூடிய சாக்குப்பைகள் / உலர் தொட்டி'}
                </option>
                <option value="dry_ventilated">
                  {lang === 'en' ? 'Dry Ventilated Room' : 'உலர் காற்றோட்ட அறை'}
                </option>
                <option value="open_shed">
                  {lang === 'en' ? 'Open Covered Shed' : 'திறந்த கூரைக் கொட்டகை'}
                </option>
                <option value="damp_risk">
                  {lang === 'en' ? 'Damp / High Humidity Area' : 'ஈரப்பத அபாயப் பகுதி'}
                </option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {lang === 'en' ? 'Observed Physical Quality' : 'பார்வைத் தரம்'}
              </label>
              <select
                value={observedQuality}
                onChange={(e) => setObservedQuality(e.target.value as ObservedQuality)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              >
                <option value="good">
                  {lang === 'en'
                    ? 'Good — Clean, dry, free of odour'
                    : 'நல்லது — சுத்தமான, உலர்ந்த, நாற்றமற்ற'}
                </option>
                <option value="fair">
                  {lang === 'en'
                    ? 'Fair — Slight dust/sun bleaching'
                    : 'சுமார் — சிறிது தூசி / வெயில் நிறமாற்றம்'}
                </option>
                <option value="musty_risk">
                  {lang === 'en'
                    ? 'Musty / Damp Risk — Needs drying'
                    : 'பூஞ்சை / ஈரப்பத அபாயம் — உலர்த்த வேண்டும்'}
                </option>
                <option value="spoiled">
                  {lang === 'en'
                    ? 'Spoiled / Visible Mould (Blocked)'
                    : 'கெட்டுப்போனது / பூஞ்சை (தடை)'}
                </option>
              </select>
            </div>
          </div>

          {/* Transparent Editable Nutrient Assumptions */}
          <div className="border-t border-slate-200 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-slate-600">
                <span className="font-semibold text-slate-800">
                  {lang === 'en' ? 'Nutrient Composition Basis:' : 'ஊட்டச்சத்து மதிப்பு அடிப்படை:'}
                </span>{' '}
                {localizeNutrientBasis(nutrientSource, '', lang)}
              </div>
              <button
                type="button"
                onClick={() => setShowNutrientsEdit((v) => !v)}
                className="text-xs font-medium text-emerald-700 hover:underline"
              >
                {showNutrientsEdit
                  ? lang === 'en'
                    ? 'Hide Nutrient Assumptions'
                    : 'சத்து மதிப்புகளை மறை'
                  : lang === 'en'
                  ? 'Inspect / Edit Nutrient Values (DM Basis)'
                  : 'சத்து மதிப்புகளைப் பார்க்க / திருத்த'}
              </button>
            </div>

            {showNutrientsEdit && (
              <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-4 rounded-lg border border-slate-200">
                <div>
                  <label className="block text-xs text-slate-600 mb-1">
                    {lang === 'en' ? 'CP (% DM)' : 'கச்சா புரதம் (%)'}
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={nutrientsDM.cpPct}
                    onChange={(e) => {
                      setNutrientSource('MANUAL_LAB');
                      setNutrientsDM({ ...nutrientsDM, cpPct: Number(e.target.value) });
                    }}
                    className="w-full px-2.5 py-1.5 text-sm font-mono border border-slate-300 rounded bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-600 mb-1">
                    {lang === 'en' ? 'ME (MJ/kg DM)' : 'ஆற்றல் (MJ/kg)'}
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={nutrientsDM.meMjPerKg}
                    onChange={(e) => {
                      setNutrientSource('MANUAL_LAB');
                      setNutrientsDM({ ...nutrientsDM, meMjPerKg: Number(e.target.value) });
                    }}
                    className="w-full px-2.5 py-1.5 text-sm font-mono border border-slate-300 rounded bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-600 mb-1">
                    {lang === 'en' ? 'TDN (% DM)' : 'செரிமான சத்து (%)'}
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={nutrientsDM.tdnPct}
                    onChange={(e) => {
                      setNutrientSource('MANUAL_LAB');
                      setNutrientsDM({ ...nutrientsDM, tdnPct: Number(e.target.value) });
                    }}
                    className="w-full px-2.5 py-1.5 text-sm font-mono border border-slate-300 rounded bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-600 mb-1">
                    {lang === 'en' ? 'NDF (% DM)' : 'நார்ச்சத்து (%)'}
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={nutrientsDM.ndfPct}
                    onChange={(e) => {
                      setNutrientSource('MANUAL_LAB');
                      setNutrientsDM({ ...nutrientsDM, ndfPct: Number(e.target.value) });
                    }}
                    className="w-full px-2.5 py-1.5 text-sm font-mono border border-slate-300 rounded bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-600 mb-1">
                    {lang === 'en' ? 'Calcium (% DM)' : 'கால்சியம் (%)'}
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={nutrientsDM.caPct}
                    onChange={(e) => {
                      setNutrientSource('MANUAL_LAB');
                      setNutrientsDM({ ...nutrientsDM, caPct: Number(e.target.value) });
                    }}
                    className="w-full px-2.5 py-1.5 text-sm font-mono border border-slate-300 rounded bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-600 mb-1">
                    {lang === 'en' ? 'Phosphorus (% DM)' : 'பாஸ்பரஸ் (%)'}
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={nutrientsDM.pPct}
                    onChange={(e) => {
                      setNutrientSource('MANUAL_LAB');
                      setNutrientsDM({ ...nutrientsDM, pPct: Number(e.target.value) });
                    }}
                    className="w-full px-2.5 py-1.5 text-sm font-mono border border-slate-300 rounded bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-600 mb-1">
                    {lang === 'en' ? 'Max Inclusion (% DM)' : 'அதிகபட்ச சேர்ப்பு (%)'}
                  </label>
                  <input
                    type="number"
                    step="1"
                    min="1"
                    max="100"
                    value={nutrientsDM.maxInclusionPctDM}
                    onChange={(e) => {
                      setNutrientsDM({
                        ...nutrientsDM,
                        maxInclusionPctDM: Number(e.target.value),
                      });
                    }}
                    className="w-full px-2.5 py-1.5 text-sm font-mono border border-slate-300 rounded bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-600 mb-1">
                    {lang === 'en' ? 'Source Note' : 'ஆதாரக் குறிப்பு'}
                  </label>
                  <input
                    type="text"
                    value={sourceReference}
                    onChange={(e) => setSourceReference(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
            >
              {t(lang, 'cancel')}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors disabled:opacity-60"
            >
              {saving ? (lang === 'en' ? 'Saving...' : 'சேமிக்கிறது...') : t(lang, 'save')}
            </button>
          </div>
        </form>
      )}

      {/* Crops Inventory & Quality Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filteredCrops.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm text-slate-600">
              {lang === 'en'
                ? 'No crop ingredients match your filter. Register Bajra, Moth Bean, or crop residues to begin.'
                : 'பயிர் விவரங்கள் இல்லை. கம்பு, நரிப்பயறு அல்லது பயிர் எச்சங்களைப் பதிவு செய்யவும்.'}
            </p>
            <button
              type="button"
              onClick={openNewForm}
              className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-700 text-white text-sm font-semibold rounded-lg"
            >
              <Plus className="w-4 h-4" />
              {lang === 'en' ? 'Register First Crop' : 'முதல் பயிரை சேர்க்க'}
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                  <th className="text-left px-4 py-3 font-semibold">
                    {lang === 'en' ? 'Ingredient & Variety' : 'மூலப்பொருள் & இரகம்'}
                  </th>
                  <th className="text-right px-3 py-3 font-semibold">
                    {lang === 'en' ? 'Stock (kg)' : 'இருப்பு (kg)'}
                  </th>
                  <th className="text-right px-3 py-3 font-semibold">
                    {lang === 'en' ? 'Price (₹/kg)' : 'விலை (₹/kg)'}
                  </th>
                  <th className="text-right px-3 py-3 font-semibold">
                    {lang === 'en' ? 'Moisture / DM %' : 'ஈரப்பதம் / உலர் பொருள் %'}
                  </th>
                  <th className="text-right px-3 py-3 font-semibold">
                    {lang === 'en' ? 'DM Qty (kg)' : 'உலர் பொருள் (kg)'}
                  </th>
                  <th className="text-right px-3 py-3 font-semibold">
                    {lang === 'en' ? 'CP / ME' : 'புரதம் / ஆற்றல்'}{' '}
                    <InfoTooltip text={t(lang, 'cpTooltip')} />
                  </th>
                  <th className="text-left px-3 py-3 font-semibold">
                    {lang === 'en' ? 'Safety & Source' : 'தரம் & ஆதாரம்'}
                  </th>
                  <th className="text-right px-4 py-3 font-semibold">
                    {lang === 'en' ? 'Actions' : 'செயல்கள்'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredCrops.map((crop) => {
                  const risk = assessCropStorageRisk(
                    crop.category,
                    crop.referenceKey,
                    crop.moisturePct,
                    crop.observedQuality,
                    crop.storageCondition
                  );
                  const isLow = crop.availableQtyKg <= crop.lowStockThresholdKg;
                  return (
                    <tr key={crop.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">
                          {localizeCropName(crop.name, lang, crop.referenceKey)}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {localizeVariety(crop.variety, lang)} ·{' '}
                          {localizeCropCategory(crop.category, lang)}
                          {crop.isSampleData
                            ? lang === 'en'
                              ? ' · Sample Data'
                              : ' · மாதிரி தரவு'
                            : ''}
                        </p>
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums">
                        <span className={isLow ? 'text-amber-700 font-bold' : 'text-slate-900'}>
                          {crop.availableQtyKg.toFixed(1)}
                        </span>
                        {isLow && (
                          <span className="block text-[11px] text-amber-700 font-sans">
                            {lang === 'en' ? 'Low stock' : 'குறைந்த இருப்பு'}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-800">
                        ₹{crop.pricePerKg.toFixed(2)}
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums">
                        <span className="text-slate-900">{crop.moisturePct.toFixed(1)}%</span>
                        <span className="text-slate-400 mx-1">/</span>
                        <span className="text-emerald-700 font-semibold">
                          {crop.dmPct.toFixed(1)}%
                        </span>
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-800">
                        {crop.dmQuantityKg.toFixed(1)}
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-xs text-slate-700">
                        {crop.nutrientsDM.cpPct}% {lang === 'en' ? 'CP' : 'புரதம்'}
                        <br />
                        {crop.nutrientsDM.meMjPerKg} MJ/kg
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-1.5 text-xs">
                          {risk.level === 'safe' ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                          ) : (
                            <AlertTriangle
                              className={`w-3.5 h-3.5 shrink-0 ${
                                risk.level === 'high_risk' ? 'text-red-600' : 'text-amber-600'
                              }`}
                            />
                          )}
                          <span
                            className={`font-medium ${
                              risk.level === 'high_risk'
                                ? 'text-red-700'
                                : risk.level === 'caution'
                                ? 'text-amber-700'
                                : 'text-emerald-800'
                            }`}
                          >
                            {risk.level === 'safe'
                              ? lang === 'en'
                                ? 'Safe'
                                : 'பாதுகாப்பானது'
                              : risk.level === 'caution'
                              ? lang === 'en'
                                ? 'Monitor'
                                : 'கண்காணிக்கவும்'
                              : lang === 'en'
                              ? 'Blocked'
                              : 'தடை செய்யப்பட்டது'}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5 truncate max-w-[190px]">
                          {localizeNutrientBasis(
                            crop.nutrientSource,
                            crop.nutrientConfidenceLabel,
                            lang
                          )}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditForm(crop)}
                            title={t(lang, 'edit')}
                            className="p-1.5 text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 rounded transition-colors"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            disabled={deletingId === crop.id}
                            onClick={() => handleDelete(crop)}
                            title={t(lang, 'delete')}
                            className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded transition-colors disabled:opacity-50"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
