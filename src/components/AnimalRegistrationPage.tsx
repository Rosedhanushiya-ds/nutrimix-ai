import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Edit3,
  Plus,
  Scale,
  Search,
  Trash2,
} from 'lucide-react';
import {
  AnimalHealthStatus,
  AnimalRecord,
  AnimalSex,
  AnimalSpecies,
  ExistingFeedEntry,
  LactationStage,
  Language,
  PregnancyStatus,
} from '../shared/types';
import {
  analyzeCurrentDietGap,
  calculateAnimalRequirements,
} from '../shared/nutrition';
import { api } from '../utils/api';
import {
  localizeAnimalName,
  localizeBreed,
  localizeGapUnit,
  localizeLactationStage,
  localizeNutrientGapLabel,
  localizeSpecies,
  t,
} from '../i18n/translations';
import { InfoTooltip } from './InfoTooltip';

interface AnimalRegistrationPageProps {
  lang: Language;
  animals: AnimalRecord[];
  onRefresh: () => Promise<void>;
  onGoToMixture: (animalId: string) => void;
}

export const AnimalRegistrationPage: React.FC<AnimalRegistrationPageProps> = ({
  lang,
  animals,
  onRefresh,
  onGoToMixture,
}) => {
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string>(animals[0]?.id || '');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Form fields
  const [animalCode, setAnimalCode] = useState('');
  const [name, setName] = useState('');
  const [species, setSpecies] = useState<AnimalSpecies>('cattle');
  const [breed, setBreed] = useState('Jersey Crossbred');
  const [ageYears, setAgeYears] = useState('4');
  const [sex, setSex] = useState<AnimalSex>('female');
  const [bodyWeightKg, setBodyWeightKg] = useState('400');
  const [dailyMilkLitres, setDailyMilkLitres] = useState('12');
  const [milkFatPct, setMilkFatPct] = useState('4.2');
  const [lactationStage, setLactationStage] = useState<LactationStage>('mid');
  const [daysInMilk, setDaysInMilk] = useState('110');
  const [pregnancyStatus, setPregnancyStatus] = useState<PregnancyStatus>('non_pregnant');
  const [bodyConditionScore, setBodyConditionScore] = useState('3.2');
  const [healthStatus, setHealthStatus] = useState<AnimalHealthStatus>('healthy');
  const [currentFeedIntakeKg, setCurrentFeedIntakeKg] = useState('14');
  const [currentDietNotes, setCurrentDietNotes] = useState('');
  const [existingDietItems, setExistingDietItems] = useState<ExistingFeedEntry[]>([]);

  const filteredAnimals = animals.filter((a) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    const taName = localizeAnimalName(a.name, 'ta').toLowerCase();
    const taBreed = localizeBreed(a.breed, 'ta').toLowerCase();
    const taSpecies = localizeSpecies(a.species, 'ta').toLowerCase();
    const taStage = localizeLactationStage(a.lactationStage, 'ta').toLowerCase();
    return (
      a.name.toLowerCase().includes(q) ||
      taName.includes(q) ||
      a.animalCode.toLowerCase().includes(q) ||
      a.breed.toLowerCase().includes(q) ||
      taBreed.includes(q) ||
      a.species.toLowerCase().includes(q) ||
      taSpecies.includes(q) ||
      a.lactationStage.toLowerCase().includes(q) ||
      taStage.includes(q)
    );
  });

  useEffect(() => {
    if (filteredAnimals.length > 0 && !filteredAnimals.some((a) => a.id === selectedId)) {
      setSelectedId(filteredAnimals[0].id);
    }
  }, [filteredAnimals, selectedId]);

  const openNewForm = () => {
    setEditingId(null);
    setAnimalCode(`COW-${String(animals.length + 101)}`);
    setName('');
    setSpecies('cattle');
    setBreed('Jersey Crossbred');
    setAgeYears('4');
    setSex('female');
    setBodyWeightKg('400');
    setDailyMilkLitres('12');
    setMilkFatPct('4.2');
    setLactationStage('mid');
    setDaysInMilk('110');
    setPregnancyStatus('non_pregnant');
    setBodyConditionScore('3.2');
    setHealthStatus('healthy');
    setCurrentFeedIntakeKg('');
    setCurrentDietNotes('');
    setExistingDietItems([]);
    setError(null);
    setShowForm(true);
  };

  const openEditForm = (a: AnimalRecord) => {
    setEditingId(a.id);
    setAnimalCode(a.animalCode);
    setName(a.name);
    setSpecies(a.species);
    setBreed(a.breed);
    setAgeYears(String(a.ageYears));
    setSex(a.sex);
    setBodyWeightKg(String(a.bodyWeightKg));
    setDailyMilkLitres(String(a.dailyMilkLitres));
    setMilkFatPct(a.milkFatPct !== null ? String(a.milkFatPct) : '');
    setLactationStage(a.lactationStage);
    setDaysInMilk(a.daysInMilk !== null ? String(a.daysInMilk) : '');
    setPregnancyStatus(a.pregnancyStatus);
    setBodyConditionScore(a.bodyConditionScore !== null ? String(a.bodyConditionScore) : '');
    setHealthStatus(a.healthStatus);
    setCurrentFeedIntakeKg(a.currentFeedIntakeKg !== null ? String(a.currentFeedIntakeKg) : '');
    setCurrentDietNotes(a.currentDietNotes);
    setExistingDietItems(a.existingDietItems || []);
    setError(null);
    setShowForm(true);
  };

  const addExistingDietRow = () => {
    setExistingDietItems([
      ...existingDietItems,
      {
        label: 'Paddy Straw (Existing)',
        asFedKgPerDay: 3.0,
        dmPct: 89.0,
        cpPctDM: 3.8,
        meMjPerKgDM: 6.5,
        ndfPctDM: 71.0,
        caPctDM: 0.26,
        pPctDM: 0.09,
      },
    ]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const payload: Partial<AnimalRecord> = {
        animalCode: animalCode.trim(),
        name: name.trim(),
        species,
        breed: breed.trim(),
        ageYears: Number(ageYears),
        sex,
        bodyWeightKg: Number(bodyWeightKg),
        dailyMilkLitres: Number(dailyMilkLitres) || 0,
        milkFatPct: milkFatPct !== '' ? Number(milkFatPct) : null,
        lactationStage,
        daysInMilk: daysInMilk !== '' ? Number(daysInMilk) : null,
        pregnancyStatus,
        bodyConditionScore: bodyConditionScore !== '' ? Number(bodyConditionScore) : null,
        healthStatus,
        currentFeedIntakeKg: currentFeedIntakeKg !== '' ? Number(currentFeedIntakeKg) : null,
        currentDietNotes,
        existingDietItems,
      };

      if (editingId) {
        const res = await api.updateAnimal(editingId, payload);
        setSelectedId(res.animal.id);
      } else {
        const res = await api.createAnimal(payload);
        setSelectedId(res.animal.id);
      }
      await onRefresh();
      setShowForm(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save animal profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    setError(null);
    try {
      await api.deleteAnimal(id);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete animal.');
    } finally {
      setDeletingId(null);
    }
  };

  const selectedAnimal =
    filteredAnimals.find((a) => a.id === selectedId) || filteredAnimals[0];
  const requirements = selectedAnimal ? calculateAnimalRequirements(selectedAnimal) : null;
  const gaps =
    selectedAnimal && requirements ? analyzeCurrentDietGap(selectedAnimal, requirements) : [];

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-base font-bold text-slate-900">
            {lang === 'en'
              ? 'Registered Dairy Herd & ICAR Nutrition Analysis'
              : 'பதிவு செய்த கால்நடைகள் & ஊட்டச்சத்து பகுப்பாய்வு'}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {lang === 'en'
              ? 'Each animal stores a dedicated profile for automatic ration optimization.'
              : 'ஒவ்வொரு கால்நடைக்கும் தனிப்பட்ட தீவன அளவு கணக்கிடப்படும்.'}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="relative sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                lang === 'en' ? 'Search name, ID, breed...' : 'பெயர், எண், இனம் தேடுக...'
              }
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>

          <button
            type="button"
            onClick={openNewForm}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            {lang === 'en' ? 'Register Animal' : 'புதிய கால்நடை சேர்க்க'}
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-emerald-300 rounded-xl p-5 sm:p-6 space-y-5"
        >
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <h3 className="font-display text-base font-bold text-slate-900">
              {editingId
                ? lang === 'en'
                  ? 'Edit Animal Profile'
                  : 'கால்நடை விவரம் திருத்து'
                : lang === 'en'
                ? 'Register New Dairy Animal'
                : 'புதிய கறவைக் கால்நடை பதிவு'}
            </h3>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="text-sm text-slate-500 hover:text-slate-800"
            >
              {t(lang, 'cancel')}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {lang === 'en' ? 'Unique Animal ID *' : 'கால்நடை அடையாள எண் *'}
              </label>
              <input
                type="text"
                required
                value={animalCode}
                onChange={(e) => setAnimalCode(e.target.value)}
                placeholder={lang === 'en' ? 'e.g. COW-105' : 'எ.கா. COW-105'}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {lang === 'en' ? 'Animal Name *' : 'கால்நடை பெயர் *'}
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={lang === 'en' ? 'e.g. Sundari' : 'எ.கா. சுந்தரி'}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {lang === 'en' ? 'Species *' : 'இனம் (வகை) *'}
              </label>
              <select
                value={species}
                onChange={(e) => {
                  const sp = e.target.value as AnimalSpecies;
                  setSpecies(sp);
                  if (sp === 'buffalo') {
                    setBreed(lang === 'en' ? 'Murrah' : 'முர்ரா எருமை');
                    setMilkFatPct('6.8');
                  } else {
                    setBreed(lang === 'en' ? 'Jersey Crossbred' : 'ஜெர்சி கலப்பினம்');
                    setMilkFatPct('4.2');
                  }
                }}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              >
                <option value="cattle">
                  {lang === 'en' ? 'Dairy Cow (Cattle)' : 'கறவைப் பசு (மாடு)'}
                </option>
                <option value="buffalo">
                  {lang === 'en' ? 'Dairy Buffalo' : 'கறவை எருமை'}
                </option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {lang === 'en' ? 'Breed *' : 'கால்நடை இனம் *'}
              </label>
              <input
                type="text"
                required
                value={breed}
                onChange={(e) => setBreed(e.target.value)}
                placeholder={lang === 'en' ? 'e.g. Jersey Cross / Murrah' : 'எ.கா. ஜெர்சி கலப்பினம் / முர்ரா'}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {lang === 'en' ? 'Body Weight (kg) *' : 'உடல் எடை (kg) *'}
              </label>
              <input
                type="number"
                required
                min="40"
                max="1200"
                step="1"
                value={bodyWeightKg}
                onChange={(e) => setBodyWeightKg(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {lang === 'en' ? 'Daily Milk Yield (L/day) *' : 'தினசரி பால் அளவு (L/நாள்) *'}
              </label>
              <input
                type="number"
                required
                min="0"
                max="65"
                step="0.5"
                value={dailyMilkLitres}
                onChange={(e) => setDailyMilkLitres(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {lang === 'en' ? 'Milk Fat % (Optional)' : 'பால் கொழுப்பு % (விருப்பம்)'}
              </label>
              <input
                type="number"
                min="2"
                max="11"
                step="0.1"
                value={milkFatPct}
                onChange={(e) => setMilkFatPct(e.target.value)}
                placeholder={lang === 'en' ? 'e.g. 4.2' : 'எ.கா. 4.2'}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {lang === 'en' ? 'Age (Years) *' : 'வயது (ஆண்டுகள்) *'}
              </label>
              <input
                type="number"
                required
                min="0.5"
                max="25"
                step="0.5"
                value={ageYears}
                onChange={(e) => setAgeYears(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {lang === 'en' ? 'Sex' : 'பாலினம்'}
              </label>
              <select
                value={sex}
                onChange={(e) => setSex(e.target.value as AnimalSex)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              >
                <option value="female">{lang === 'en' ? 'Female' : 'பெண்'}</option>
                <option value="male">{lang === 'en' ? 'Male' : 'ஆண்'}</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {lang === 'en' ? 'Lactation Stage' : 'பால் கறவை நிலை'}
              </label>
              <select
                value={lactationStage}
                onChange={(e) => setLactationStage(e.target.value as LactationStage)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              >
                <option value="early">
                  {lang === 'en' ? 'Early Lactation (0–90 d)' : 'ஆரம்ப கறவை (0–90 நாட்கள்)'}
                </option>
                <option value="mid">
                  {lang === 'en' ? 'Mid Lactation (91–210 d)' : 'நடு கறவை (91–210 நாட்கள்)'}
                </option>
                <option value="late">
                  {lang === 'en' ? 'Late Lactation (>210 d)' : 'கடைசி கறவை (>210 நாட்கள்)'}
                </option>
                <option value="dry">{lang === 'en' ? 'Dry Period' : 'வறண்ட காலம்'}</option>
                <option value="heifer">{lang === 'en' ? 'Growing Heifer' : 'வளரும் கிடாரி'}</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {lang === 'en' ? 'Days in Milk (if known)' : 'கறவை நாட்கள் (தெரிந்தால்)'}
              </label>
              <input
                type="number"
                min="0"
                max="600"
                value={daysInMilk}
                onChange={(e) => setDaysInMilk(e.target.value)}
                placeholder={lang === 'en' ? 'Optional' : 'விருப்பம்'}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {lang === 'en' ? 'Pregnancy Status' : 'சினை நிலை'}
              </label>
              <select
                value={pregnancyStatus}
                onChange={(e) => setPregnancyStatus(e.target.value as PregnancyStatus)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              >
                <option value="non_pregnant">
                  {lang === 'en' ? 'Non-Pregnant' : 'சினை இல்லை'}
                </option>
                <option value="early_mid">
                  {lang === 'en' ? 'Early / Mid Pregnancy (1–6 mo)' : 'ஆரம்ப / நடு சினை (1–6 மாதம்)'}
                </option>
                <option value="late_trimester">
                  {lang === 'en' ? 'Late Pregnancy (7–9 mo)' : 'கடைசி சினை காலம் (7–9 மாதம்)'}
                </option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {lang === 'en' ? 'Body Condition Score (1–5)' : 'உடல் நிலை மதிப்பெண் (1–5)'}
              </label>
              <input
                type="number"
                min="1"
                max="5"
                step="0.25"
                value={bodyConditionScore}
                onChange={(e) => setBodyConditionScore(e.target.value)}
                placeholder={lang === 'en' ? 'e.g. 3.25' : 'எ.கா. 3.25'}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {lang === 'en' ? 'Health Status' : 'உடல்நல நிலை'}
              </label>
              <select
                value={healthStatus}
                onChange={(e) => setHealthStatus(e.target.value as AnimalHealthStatus)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              >
                <option value="healthy">{lang === 'en' ? 'Healthy' : 'ஆரோக்கியமானது'}</option>
                <option value="recovering">{lang === 'en' ? 'Recovering' : 'குணமடைகிறது'}</option>
                <option value="under_observation">
                  {lang === 'en'
                    ? 'Under Observation (Vet advised)'
                    : 'மருத்துவ கண்காணிப்பில்'}
                </option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {lang === 'en'
                  ? 'Current Total Feed Intake (kg/day)'
                  : 'தற்போதைய தினசரி தீவன அளவு (kg/நாள்)'}
              </label>
              <input
                type="number"
                min="0"
                step="0.5"
                value={currentFeedIntakeKg}
                onChange={(e) => setCurrentFeedIntakeKg(e.target.value)}
                placeholder={lang === 'en' ? 'Optional' : 'விருப்பம்'}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {lang === 'en' ? 'Current Diet Notes' : 'தற்போதைய தீவனக் குறிப்புகள்'}
              </label>
              <input
                type="text"
                value={currentDietNotes}
                onChange={(e) => setCurrentDietNotes(e.target.value)}
                placeholder={lang === 'en' ? 'e.g. 5 kg straw + 2 kg bran' : 'எ.கா. 5 kg வைக்கோல் + 2 kg தவிடு'}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          {/* Optional Existing Diet Items for Gap Analysis & Ration Accounting */}
          <div className="border-t border-slate-200 pt-4 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-xs font-semibold text-slate-800">
                  {lang === 'en'
                    ? 'Existing Daily Feed / Roughage Intake (Optional — for Gap Analysis)'
                    : 'தற்போதைய தினசரி தீவன அளவு (சத்து இடைவெளி பகுப்பாய்வுக்கு)'}
                </h4>
                <p className="text-[11px] text-slate-500">
                  {lang === 'en'
                    ? 'Record what the animal already eats daily so the gap analyzer and optimizer can account for it.'
                    : 'கால்நடை தற்போது உண்ணும் தீவனங்களைப் பதிவு செய்தால் சத்து இடைவெளியைக் கணக்கிடலாம்.'}
                </p>
              </div>
              <button
                type="button"
                onClick={addExistingDietRow}
                className="text-xs font-medium text-emerald-700 hover:underline whitespace-nowrap"
              >
                {lang === 'en' ? '+ Add Current Feed Item' : '+ தற்போதைய தீவனம் சேர்க்க'}
              </button>
            </div>

            {existingDietItems.map((item, idx) => (
              <div
                key={idx}
                className="grid grid-cols-2 sm:grid-cols-6 gap-2 bg-slate-50 p-2.5 rounded-lg border border-slate-200 items-end"
              >
                <div className="col-span-2">
                  <label className="block text-[11px] text-slate-600 mb-0.5">
                    {lang === 'en' ? 'Feed Label' : 'தீவனப் பெயர்'}
                  </label>
                  <input
                    type="text"
                    value={item.label}
                    onChange={(e) => {
                      const next = [...existingDietItems];
                      next[idx] = { ...item, label: e.target.value };
                      setExistingDietItems(next);
                    }}
                    className="w-full px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-600 mb-0.5">
                    {lang === 'en' ? 'As-Fed kg/d' : 'அளவு kg/நாள்'}
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={item.asFedKgPerDay}
                    onChange={(e) => {
                      const next = [...existingDietItems];
                      next[idx] = { ...item, asFedKgPerDay: Number(e.target.value) };
                      setExistingDietItems(next);
                    }}
                    className="w-full px-2 py-1 text-xs font-mono border border-slate-300 rounded bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-600 mb-0.5">
                    {lang === 'en' ? 'DM %' : 'உலர் பொருள் %'}
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    value={item.dmPct}
                    onChange={(e) => {
                      const next = [...existingDietItems];
                      next[idx] = { ...item, dmPct: Number(e.target.value) };
                      setExistingDietItems(next);
                    }}
                    className="w-full px-2 py-1 text-xs font-mono border border-slate-300 rounded bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-600 mb-0.5">
                    {lang === 'en' ? 'CP % DM' : 'புரதம் %'}
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={item.cpPctDM}
                    onChange={(e) => {
                      const next = [...existingDietItems];
                      next[idx] = { ...item, cpPctDM: Number(e.target.value) };
                      setExistingDietItems(next);
                    }}
                    className="w-full px-2 py-1 text-xs font-mono border border-slate-300 rounded bg-white"
                  />
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() =>
                      setExistingDietItems(existingDietItems.filter((_, i) => i !== idx))
                    }
                    className="px-2 py-1 text-xs text-red-600 hover:bg-red-50 rounded"
                  >
                    {lang === 'en' ? 'Remove' : 'நீக்கு'}
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
            >
              {t(lang, 'cancel')}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg disabled:opacity-60"
            >
              {saving ? (lang === 'en' ? 'Saving...' : 'சேமிக்கிறது...') : t(lang, 'save')}
            </button>
          </div>
        </form>
      )}

      {/* Split Layout: Registered Animals List + ICAR Nutrition Analysis */}
      {animals.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
          <p className="text-sm text-slate-600">
            {lang === 'en'
              ? 'No animals registered yet. Register your cows or buffaloes to calculate their ICAR nutritional requirements.'
              : 'இதுவரை கால்நடைகள் பதிவு செய்யப்படவில்லை. ஊட்டச்சத்து தேவைகளைக் கணக்கிட பசு அல்லது எருமையைப் பதிவு செய்யவும்.'}
          </p>
          <button
            type="button"
            onClick={openNewForm}
            className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-700 text-white text-sm font-semibold rounded-lg"
          >
            <Plus className="w-4 h-4" />
            {lang === 'en' ? 'Register First Animal' : 'முதல் கால்நடையை பதிவு செய்க'}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Animal List */}
          <div className="lg:col-span-4 space-y-3">
            {filteredAnimals.length === 0 ? (
              <div className="p-6 bg-white border border-slate-200 rounded-xl text-center text-xs text-slate-500">
                {lang === 'en'
                  ? 'No registered animals match your search.'
                  : 'உங்கள் தேடலுக்குப் பொருந்தும் கால்நடைகள் இல்லை.'}
              </div>
            ) : (
              filteredAnimals.map((a) => {
                const active = selectedAnimal?.id === a.id;
                return (
                  <div
                    key={a.id}
                    onClick={() => setSelectedId(a.id)}
                    className={`p-4 rounded-xl border cursor-pointer transition-colors ${
                      active
                        ? 'bg-emerald-50/70 border-emerald-400'
                        : 'bg-white border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-display font-bold text-slate-900">
                          {localizeAnimalName(a.name, lang)}{' '}
                          <span className="font-mono text-xs font-normal text-slate-500">
                            ({a.animalCode})
                          </span>
                        </h3>
                        <p className="text-xs text-slate-600 mt-0.5">
                          {localizeSpecies(a.species, lang)} · {localizeBreed(a.breed, lang)} ·{' '}
                          {a.bodyWeightKg} kg
                        </p>
                        <p className="text-xs text-emerald-800 font-medium mt-1 tabular-nums">
                          {a.dailyMilkLitres} L/{lang === 'en' ? 'day' : 'நாள்'} ·{' '}
                          {localizeLactationStage(a.lactationStage, lang)}
                          {a.isSampleData ? (lang === 'en' ? ' · Sample' : ' · மாதிரி') : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => openEditForm(a)}
                          title={t(lang, 'edit')}
                          className="p-1.5 text-slate-500 hover:text-emerald-700 rounded"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === a.id}
                          onClick={() => handleDelete(a.id)}
                          title={t(lang, 'delete')}
                          className="p-1.5 text-slate-500 hover:text-red-600 rounded disabled:opacity-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Detailed ICAR Nutrition Analysis Panel */}
          {selectedAnimal && requirements && (
            <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
                <div>
                  <h3 className="font-display text-lg font-bold text-slate-900">
                    {localizeAnimalName(selectedAnimal.name, lang)} ({selectedAnimal.animalCode}) —{' '}
                    {lang === 'en' ? 'Nutrition Analysis' : 'ஊட்டச்சத்து பகுப்பாய்வு'}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {lang === 'en'
                      ? requirements.standardName
                      : 'இந்திய வேளாண் ஆராய்ச்சி கவுன்சில் (2013) பசு & எருமை ஊட்டச்சத்து தரம்'}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onGoToMixture(selectedAnimal.id)}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <Scale className="w-4 h-4" />
                  {lang === 'en'
                    ? `Create Feed Mixture for ${selectedAnimal.name}`
                    : `${localizeAnimalName(selectedAnimal.name, lang)} கால்நடைக்கு தீவனக் கலவை உருவாக்கு`}
                </button>
              </div>

              {/* Missing Inputs Warning */}
              {requirements.missingInputs.length > 0 && (
                <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold">
                      {lang === 'en'
                        ? 'Optional inputs missing (default physiological values applied):'
                        : 'சில விருப்பத் தகவல்கள் இல்லை (அடிப்படை மதிப்புகள் பயன்படுத்தப்பட்டன):'}
                    </p>
                    <p className="mt-0.5">
                      {lang === 'en'
                        ? requirements.missingInputs.join(' · ')
                        : requirements.missingInputs
                            .map((m) =>
                              m
                                .replace(/Milk Fat %/i, 'பால் கொழுப்பு %')
                                .replace(/assumed/i, 'எடுக்கப்பட்டது')
                                .replace(/for cattle/i, 'பசுவுக்கு')
                                .replace(/for buffalo/i, 'எருமைக்கு')
                                .replace(/Days in Milk \(DIM\)/i, 'கறவை நாட்கள்')
                                .replace(/Body Condition Score \(BCS 1–5\)/i, 'உடல் நிலை மதிப்பெண் (1–5)')
                                .replace(/Current Daily Feed Intake \(kg\/day\)/i, 'தற்போதைய தினசரி தீவன அளவு (kg/நாள்)')
                            )
                            .join(' · ')}
                    </p>
                  </div>
                </div>
              )}

              {/* Daily Nutrient Requirement Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <p className="text-xs text-slate-500">
                    {lang === 'en' ? 'DMI Target' : 'உலர் பொருள் இலக்கு'}{' '}
                    <InfoTooltip text={t(lang, 'dryMatterTooltip')} />
                  </p>
                  <p className="font-mono text-lg font-bold text-slate-900 tabular-nums mt-1">
                    {requirements.dmiTargetKg} kg/{lang === 'en' ? 'd' : 'நாள்'}
                  </p>
                  <p className="text-[11px] text-slate-500 tabular-nums">
                    {lang === 'en' ? 'Range' : 'வரம்பு'} {requirements.dmiMinKg}–
                    {requirements.dmiMaxKg} kg
                  </p>
                </div>

                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <p className="text-xs text-slate-500">
                    {lang === 'en' ? 'Energy (ME)' : 'ஆற்றல் (ME)'}{' '}
                    <InfoTooltip text={t(lang, 'meTooltip')} />
                  </p>
                  <p className="font-mono text-lg font-bold text-slate-900 tabular-nums mt-1">
                    {requirements.meReqMj} MJ/{lang === 'en' ? 'd' : 'நாள்'}
                  </p>
                  <p className="text-[11px] text-slate-500 tabular-nums">
                    {requirements.tdnReqKg} kg {lang === 'en' ? 'TDN/d' : 'செரிமான சத்து'}
                  </p>
                </div>

                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <p className="text-xs text-slate-500">
                    {lang === 'en' ? 'Crude Protein' : 'கச்சா புரதம்'}{' '}
                    <InfoTooltip text={t(lang, 'cpTooltip')} />
                  </p>
                  <p className="font-mono text-lg font-bold text-slate-900 tabular-nums mt-1">
                    {requirements.cpReqG} g/{lang === 'en' ? 'd' : 'நாள்'}
                  </p>
                  <p className="text-[11px] text-slate-500 tabular-nums">
                    {lang === 'en' ? 'Min NDF' : 'குறைந்த நார்ச்சத்து'}{' '}
                    {requirements.ndfMinPctDM}%
                  </p>
                </div>

                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <p className="text-xs text-slate-500">
                    {lang === 'en' ? 'Calcium / Phosphorus' : 'கால்சியம் / பாஸ்பரஸ்'}
                  </p>
                  <p className="font-mono text-lg font-bold text-slate-900 tabular-nums mt-1">
                    {requirements.caReqG} / {requirements.pReqG} g
                  </p>
                  <p className="text-[11px] text-slate-500 tabular-nums">
                    {lang === 'en' ? 'Water' : 'குடிநீர்'} ~{requirements.waterLitresPerDay} L/
                    {lang === 'en' ? 'd' : 'நாள்'}
                  </p>
                </div>
              </div>

              {/* Current Diet Gap Comparison */}
              <div>
                <h4 className="text-sm font-semibold text-slate-900 mb-3">
                  {lang === 'en'
                    ? 'Current Diet vs ICAR Requirements (Gap Analysis)'
                    : 'தற்போதைய தீவனம் vs தேவையான அளவு (இடைவெளி பகுப்பாய்வு)'}
                </h4>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm border border-slate-200 rounded-lg overflow-hidden">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                        <th className="text-left px-3 py-2 font-medium">
                          {lang === 'en' ? 'Nutrient' : 'ஊட்டச்சத்து'}
                        </th>
                        <th className="text-right px-3 py-2 font-medium">
                          {lang === 'en' ? 'Required' : 'தேவை'}
                        </th>
                        <th className="text-right px-3 py-2 font-medium">
                          {lang === 'en' ? 'Current Diet' : 'தற்போதைய தீவனம்'}
                        </th>
                        <th className="text-right px-3 py-2 font-medium">
                          {lang === 'en' ? 'Gap' : 'வேறுபாடு'}
                        </th>
                        <th className="text-left px-3 py-2 font-medium">
                          {lang === 'en' ? 'Status' : 'நிலை'}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {gaps.map((g) => (
                        <tr key={g.nutrient}>
                          <td className="px-3 py-2 font-medium text-slate-800">
                            {localizeNutrientGapLabel(g.nutrient, lang)}
                          </td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums">
                            {g.required} {localizeGapUnit(g.unit, lang)}
                          </td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-700">
                            {g.status === 'no_diet_data'
                              ? lang === 'en'
                                ? 'Not logged'
                                : 'பதிவு இல்லை'
                              : `${g.suppliedByCurrentDiet} ${localizeGapUnit(g.unit, lang)}`}
                          </td>
                          <td
                            className={`px-3 py-2 text-right font-mono tabular-nums font-semibold ${
                              g.status === 'deficit'
                                ? 'text-red-700'
                                : g.status === 'adequate'
                                ? 'text-emerald-700'
                                : 'text-slate-600'
                            }`}
                          >
                            {g.status === 'no_diet_data'
                              ? '—'
                              : `${g.gap >= 0 ? '+' : ''}${g.gap} ${localizeGapUnit(g.unit, lang)}`}
                          </td>
                          <td className="px-3 py-2 text-xs">
                            {g.status === 'adequate' ? (
                              <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                                <CheckCircle2 className="w-3.5 h-3.5" />{' '}
                                {lang === 'en' ? 'Adequate' : 'போதுமானது'} ({g.adequacyPct}%)
                              </span>
                            ) : g.status === 'no_diet_data' ? (
                              <span className="text-slate-500">
                                {lang === 'en'
                                  ? 'Add diet items to measure'
                                  : 'அளவிட தீவன விவரம் சேர்க்கவும்'}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-amber-700 font-medium">
                                <AlertCircle className="w-3.5 h-3.5" />{' '}
                                {lang === 'en'
                                  ? g.status.toUpperCase()
                                  : g.status === 'deficit'
                                  ? 'குறைபாடு'
                                  : g.status === 'marginal'
                                  ? 'சற்று குறைவு'
                                  : 'அதிகம்'}{' '}
                                ({g.adequacyPct}%)
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Calculation Assumptions & Educational Guidance */}
              <div className="pt-3 border-t border-slate-200 space-y-2 text-xs text-slate-600">
                <p className="font-semibold text-slate-800">
                  {lang === 'en'
                    ? 'Documented ICAR Assumptions:'
                    : 'ஊட்டச்சத்து கணக்கீட்டு அடிப்படைகள்:'}
                </p>
                {lang === 'en' ? (
                  <ul className="list-disc pl-5 space-y-1">
                    {requirements.assumptions.map((line, i) => (
                      <li key={i}>{line}</li>
                    ))}
                  </ul>
                ) : (
                  <ul className="list-disc pl-5 space-y-1">
                    <li>
                      தரநிலை: இந்திய வேளாண் ஆராய்ச்சி கவுன்சில் (2013) பசு & எருமை ஊட்டச்சத்து
                      அளவுகோல் (உடல் பராமரிப்பு + பால் உற்பத்தி + சினை).
                    </li>
                    <li>
                      உடல் எடை மற்றும் பால் உற்பத்திக்கு ஏற்ப தினசரி உலர் பொருள் தேவை (±8% வரம்பு)
                      கணக்கிடப்படுகிறது.
                    </li>
                    <li>
                      பால் கொழுப்பு % மற்றும் கறவை நிலைக்கு ஏற்ப ஆற்றல் (MJ) மற்றும் புரதம் (g)
                      விகிதங்கள் அமைக்கப்படுகின்றன.
                    </li>
                  </ul>
                )}
                <p className="text-[11px] text-slate-500 pt-1">
                  {lang === 'en'
                    ? 'Note: Nutritional calculations are educational ration planning tools and do not replace veterinary diagnosis or guarantee milk yield increases.'
                    : 'குறிப்பு: இந்த ஊட்டச்சத்து கணக்கீடுகள் தீவனத் திட்டமிடலுக்கான கல்வி வழிமுறை மட்டுமே; கால்நடை மருத்துவ ஆலோசனைக்கு மாற்றாகாது.'}
                </p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
