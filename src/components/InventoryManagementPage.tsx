import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  Package,
  PackageCheck,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import {
  CropRecord,
  FeedFormulationRecord,
  InventoryTransaction,
  Language,
} from '../shared/types';
import { api } from '../utils/api';
import {
  localizeAnimalName,
  localizeCropCategory,
  localizeCropName,
  localizePlanName,
  localizeTransactionNote,
  localizeTransactionType,
  localizeVariety,
  t,
} from '../i18n/translations';

interface InventoryManagementPageProps {
  lang: Language;
  crops: CropRecord[];
  formulations: FeedFormulationRecord[];
  transactions: InventoryTransaction[];
  onRefresh: () => Promise<void>;
}

export const InventoryManagementPage: React.FC<InventoryManagementPageProps> = ({
  lang,
  crops,
  formulations,
  transactions,
  onRefresh,
}) => {
  const [search, setSearch] = useState('');
  const [restockCropId, setRestockCropId] = useState<string>(crops[0]?.id || '');
  const [addQtyKg, setAddQtyKg] = useState('50');
  const [newPricePerKg, setNewPricePerKg] = useState('');
  const [purchaseNote, setPurchaseNote] = useState(
    lang === 'ta' ? 'உள்ளூர் சந்தை கொள்முதல்' : 'Local mandi restock'
  );
  const [submitting, setSubmitting] = useState(false);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [deletingKey, setDeletingKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [shortages, setShortages] = useState<string[]>([]);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    setPurchaseNote((prev) => {
      if (lang === 'ta' && prev === 'Local mandi restock') return 'உள்ளூர் சந்தை கொள்முதல்';
      if (lang === 'en' && prev === 'உள்ளூர் சந்தை கொள்முதல்') return 'Local mandi restock';
      return prev;
    });
  }, [lang]);

  useEffect(() => {
    if (crops.length > 0 && !crops.some((c) => c.id === restockCropId)) {
      setRestockCropId(crops[0].id);
    }
  }, [crops, restockCropId]);

  const q = search.trim().toLowerCase();
  const pendingBatches = formulations.filter(
    (f) =>
      f.status === 'saved' &&
      (!q ||
        f.planName.toLowerCase().includes(q) ||
        localizePlanName(f.planName, 'ta').toLowerCase().includes(q) ||
        f.animalSnapshot.name.toLowerCase().includes(q) ||
        localizeAnimalName(f.animalSnapshot.name, 'ta').toLowerCase().includes(q) ||
        f.animalSnapshot.animalCode.toLowerCase().includes(q) ||
        f.ration.some(
          (r) =>
            r.cropName.toLowerCase().includes(q) ||
            localizeCropName(r.cropName, 'ta').toLowerCase().includes(q)
        ))
  );
  const filteredCrops = crops.filter(
    (c) =>
      !q ||
      c.name.toLowerCase().includes(q) ||
      localizeCropName(c.name, 'ta', c.referenceKey).toLowerCase().includes(q) ||
      c.variety.toLowerCase().includes(q) ||
      localizeVariety(c.variety, 'ta').toLowerCase().includes(q) ||
      c.category.toLowerCase().includes(q) ||
      localizeCropCategory(c.category, 'ta').toLowerCase().includes(q)
  );
  const filteredTransactions = transactions.filter(
    (tx) =>
      !q ||
      tx.cropName.toLowerCase().includes(q) ||
      localizeCropName(tx.cropName, 'ta').toLowerCase().includes(q) ||
      tx.type.toLowerCase().includes(q) ||
      localizeTransactionType(tx.type, 'ta').toLowerCase().includes(q) ||
      tx.referenceNote.toLowerCase().includes(q) ||
      localizeTransactionNote(tx.referenceNote, 'ta').toLowerCase().includes(q)
  );

  // Compute total used per crop from batch_preparation transactions
  const usedByCrop = new Map<string, number>();
  for (const tx of transactions) {
    if (tx.type === 'batch_preparation') {
      usedByCrop.set(
        tx.cropId,
        (usedByCrop.get(tx.cropId) || 0) + Math.abs(tx.quantityChangeKg)
      );
    }
  }

  const handleConfirmPrepare = async (formId: string) => {
    setError(null);
    setShortages([]);
    setSuccessMsg(null);
    setConfirmingId(formId);
    try {
      const res = await api.confirmPrepareBatch(formId);
      await onRefresh();
      setSuccessMsg(
        lang === 'en'
          ? `Confirmed preparation of "${res.formulation.planName}". Ingredient quantities have been safely deducted from inventory.`
          : `"${localizePlanName(res.formulation.planName, lang)}" தயாரிப்பு உறுதிப்படுத்தப்பட்டது. மூலப்பொருள் அளவுகள் சரக்கிலிருந்து கழிக்கப்பட்டன.`
      );
    } catch (err) {
      const e = err as Error & { shortages?: string[] };
      setError(
        e.message ||
          (lang === 'en'
            ? 'Failed to confirm batch preparation.'
            : 'தொகுப்பு தயாரிப்பை உறுதிப்படுத்த முடியவில்லை.')
      );
      if (e.shortages) setShortages(e.shortages);
    } finally {
      setConfirmingId(null);
    }
  };

  const handleRestock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restockCropId) return;
    setError(null);
    setSuccessMsg(null);
    setSubmitting(true);
    try {
      const res = await api.restockCrop({
        cropId: restockCropId,
        addQtyKg: Number(addQtyKg),
        newPricePerKg: newPricePerKg !== '' ? Number(newPricePerKg) : undefined,
        note: purchaseNote,
      });
      await onRefresh();
      setSuccessMsg(
        lang === 'en'
          ? `Added ${addQtyKg} kg to ${res.crop.name}. Updated balance: ${res.crop.availableQtyKg.toFixed(1)} kg.`
          : `${localizeCropName(res.crop.name, lang, res.crop.referenceKey)} இருப்பில் ${addQtyKg} kg சேர்க்கப்பட்டது. புதிய இருப்பு: ${res.crop.availableQtyKg.toFixed(1)} kg.`
      );
      setNewPricePerKg('');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : lang === 'en'
          ? 'Failed to record purchase.'
          : 'கொள்முதலைப் பதிவு செய்ய முடியவில்லை.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeletePendingPlan = async (formId: string) => {
    setDeletingKey(`plan-${formId}`);
    setError(null);
    setSuccessMsg(null);
    try {
      await api.deleteFormulation(formId);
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
      setDeletingKey(null);
    }
  };

  const handleDeleteCrop = async (cropId: string) => {
    setDeletingKey(`crop-${cropId}`);
    setError(null);
    setSuccessMsg(null);
    try {
      await api.deleteCrop(cropId);
      await onRefresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : lang === 'en'
          ? 'Failed to delete crop.'
          : 'பயிரை நீக்க முடியவில்லை.'
      );
    } finally {
      setDeletingKey(null);
    }
  };

  const handleDeleteTransaction = async (txId: string) => {
    setDeletingKey(`tx-${txId}`);
    setError(null);
    setSuccessMsg(null);
    try {
      await api.deleteInventoryTransaction(txId);
      await onRefresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : lang === 'en'
          ? 'Failed to delete stock movement.'
          : 'சரக்கு பதிவை நீக்க முடியவில்லை.'
      );
    } finally {
      setDeletingKey(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Search Inventory Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              lang === 'en'
                ? 'Search batches, ingredients, or stock movements...'
                : 'சரக்கு, பயிர்கள், திட்டங்களைத் தேடுக...'
            }
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
          />
        </div>
        {q && (
          <button
            type="button"
            onClick={() => setSearch('')}
            className="text-xs font-medium text-emerald-700 hover:underline self-start sm:self-center"
          >
            {lang === 'en' ? 'Clear search' : 'தேடலை அழி'}
          </button>
        )}
      </div>

      {error && (
        <div role="alert" className="p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-800 space-y-1">
          <p className="font-semibold">{error}</p>
          {shortages.length > 0 && (
            <ul className="list-disc pl-5 text-xs">
              {shortages.map((s, idx) => (
                <li key={idx}>{s}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {successMsg && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-sm text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Pending Saved Formulations Requiring Preparation Confirmation */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
        <div>
          <h2 className="font-display text-base font-bold text-slate-900 flex items-center gap-2">
            <PackageCheck className="w-5 h-5 text-emerald-700" />
            {lang === 'en'
              ? 'Saved Formulations Awaiting Batch Preparation Confirmation'
              : 'தயாரிப்பு உறுதிப்படுத்தலுக்காக காத்திருக்கும் தீவனத் திட்டங்கள்'}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {lang === 'en'
              ? 'Stock is never deducted when generating a plan. Click "Confirm Batch Prepared" only when you physically mix the batch.'
              : 'திட்டத்தை உருவாக்கும்போது இருப்பு குறையாது. தீவனத்தை நேரில் கலக்கும்போது மட்டும் "தயாரிப்பை உறுதி செய்" என்பதை அழுத்தவும்.'}
          </p>
        </div>

        {pendingBatches.length === 0 ? (
          <p className="text-xs text-slate-500 py-2">
            {lang === 'en'
              ? 'No pending saved batches awaiting preparation.'
              : 'தயாரிப்புக்காக காத்திருக்கும் திட்டங்கள் எதுவும் இல்லை.'}
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {pendingBatches.map((f) => (
              <div
                key={f.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    {localizeAnimalName(f.animalSnapshot.name, lang)} (
                    {f.animalSnapshot.animalCode}) — {localizePlanName(f.planName, lang)}
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5 font-mono tabular-nums">
                    {f.batchDays}-{lang === 'ta' ? 'நாள் தொகுப்பு' : 'day batch'} ·{' '}
                    {f.ration
                      .map(
                        (r) =>
                          `${localizeCropName(r.cropName, lang).split(' ')[0]} ${r.batchAsFedKg} kg`
                      )
                      .join(' · ')}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={confirmingId === f.id}
                    onClick={() => handleConfirmPrepare(f.id)}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 disabled:opacity-60"
                  >
                    <PackageCheck className="w-4 h-4" />
                    {confirmingId === f.id
                      ? lang === 'en'
                        ? 'Deducting...'
                        : 'கழிக்கப்படுகிறது...'
                      : lang === 'en'
                      ? 'Confirm Batch Prepared'
                      : 'தயாரிப்பை உறுதி செய்'}
                  </button>
                  <button
                    type="button"
                    disabled={deletingKey === `plan-${f.id}`}
                    onClick={() => handleDeletePendingPlan(f.id)}
                    title={t(lang, 'delete')}
                    className="p-2 text-slate-500 hover:text-red-600 hover:bg-red-50 border border-slate-200 rounded-lg transition-colors disabled:opacity-50"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Main Stock Table + Restock Form */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-slate-900 flex items-center gap-2">
              <Package className="w-4 h-4 text-emerald-700" />
              {lang === 'en' ? 'Ingredient Stock Ledger' : 'மூலப்பொருள் சரக்குப் பதிவேடு'}
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                  <th className="text-left px-4 py-2.5 font-semibold">
                    {lang === 'en' ? 'Ingredient' : 'மூலப்பொருள்'}
                  </th>
                  <th className="text-right px-3 py-2.5 font-semibold">
                    {lang === 'en' ? 'Opening (kg)' : 'தொடக்கம் (kg)'}
                  </th>
                  <th className="text-right px-3 py-2.5 font-semibold">
                    {lang === 'en' ? 'Used (kg)' : 'பயன்பாடு (kg)'}
                  </th>
                  <th className="text-right px-3 py-2.5 font-semibold">
                    {lang === 'en' ? 'Remaining (kg)' : 'மீதம் (kg)'}
                  </th>
                  <th className="text-right px-3 py-2.5 font-semibold">
                    {lang === 'en' ? 'Price (₹/kg)' : 'விலை (₹/kg)'}
                  </th>
                  <th className="text-left px-4 py-2.5 font-semibold">
                    {lang === 'en' ? 'Stock Status' : 'இருப்பு நிலை'}
                  </th>
                  <th className="text-right px-4 py-2.5 font-semibold">{t(lang, 'delete')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredCrops.map((c) => {
                  const used = usedByCrop.get(c.id) || 0;
                  const low = c.availableQtyKg <= c.lowStockThresholdKg;
                  return (
                    <tr key={c.id}>
                      <td className="px-4 py-2.5">
                        <p className="font-medium text-slate-900">
                          {localizeCropName(c.name, lang, c.referenceKey)}
                        </p>
                        <p className="text-xs text-slate-500">{localizeVariety(c.variety, lang)}</p>
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-600">
                        {c.openingQtyKg.toFixed(1)} kg
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-600">
                        {used.toFixed(1)} kg
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums font-bold text-slate-900">
                        {c.availableQtyKg.toFixed(1)} kg
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                        ₹{c.pricePerKg.toFixed(2)}
                      </td>
                      <td className="px-4 py-2.5 text-xs">
                        {low ? (
                          <span className="inline-flex items-center gap-1 text-amber-700 font-semibold">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            {lang === 'en' ? 'Low' : 'குறைவு'} (&le; {c.lowStockThresholdKg} kg)
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5" />{' '}
                            {lang === 'en' ? 'Adequate' : 'போதுமானது'}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          disabled={deletingKey === `crop-${c.id}`}
                          onClick={() => handleDeleteCrop(c.id)}
                          title={t(lang, 'delete')}
                          className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded transition-colors disabled:opacity-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Record Purchase / Restock */}
        <form
          onSubmit={handleRestock}
          className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-4 h-fit"
        >
          <h3 className="font-display text-base font-bold text-slate-900 flex items-center gap-2">
            <Plus className="w-4 h-4 text-emerald-700" />
            {lang === 'en' ? 'Update Purchases & Restock' : 'புதிய கொள்முதல் / சரக்கு நிரப்புதல்'}
          </h3>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              {lang === 'en' ? 'Select Ingredient' : 'மூலப்பொருளைத் தேர்ந்தெடுக்கவும்'}
            </label>
            <select
              value={restockCropId}
              onChange={(e) => setRestockCropId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            >
              {crops.map((c) => (
                <option key={c.id} value={c.id}>
                  {localizeCropName(c.name, lang, c.referenceKey)} ({c.availableQtyKg.toFixed(1)} kg)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              {lang === 'en'
                ? 'Purchased Quantity to Add (kg) *'
                : 'சேர்க்க வேண்டிய கொள்முதல் அளவு (kg) *'}
            </label>
            <input
              type="number"
              required
              min="0.1"
              step="0.1"
              value={addQtyKg}
              onChange={(e) => setAddQtyKg(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              {lang === 'en'
                ? 'Updated Price per kg (₹, optional)'
                : 'புதிய விலை / kg (₹, விருப்பம்)'}
            </label>
            <input
              type="number"
              min="0"
              step="0.1"
              value={newPricePerKg}
              onChange={(e) => setNewPricePerKg(e.target.value)}
              placeholder={
                lang === 'en'
                  ? 'Leave blank to keep current price'
                  : 'தற்போதைய விலையைத் தொடர காலியாக விடவும்'
              }
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              {lang === 'en' ? 'Note' : 'குறிப்பு'}
            </label>
            <input
              type="text"
              value={purchaseNote}
              onChange={(e) => setPurchaseNote(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <button
            type="submit"
            disabled={submitting || crops.length === 0}
            className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-lg disabled:opacity-60"
          >
            {submitting
              ? lang === 'en'
                ? 'Updating...'
                : 'புதுப்பிக்கப்படுகிறது...'
              : lang === 'en'
              ? 'Record Stock Purchase'
              : 'கொள்முதலைப் பதிவு செய்'}
          </button>
        </form>
      </div>

      {/* Inventory Transactions Log */}
      <section className="bg-white border border-slate-200 rounded-xl p-5">
        <h3 className="font-display text-base font-bold text-slate-900 mb-3">
          {lang === 'en' ? 'Recent Stock Movements' : 'சமீபத்திய சரக்கு நகர்வுகள்'}
        </h3>
        {filteredTransactions.length === 0 ? (
          <p className="text-xs text-slate-500">
            {q
              ? lang === 'en'
                ? 'No matching inventory movements.'
                : 'பொருந்தும் சரக்கு நகர்வுகள் இல்லை.'
              : lang === 'en'
              ? 'No inventory movements recorded yet.'
              : 'இதுவரை சரக்கு நகர்வுகள் எதுவும் இல்லை.'}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="text-left py-2 font-medium">
                    {lang === 'en' ? 'Date' : 'தேதி'}
                  </th>
                  <th className="text-left py-2 font-medium">
                    {lang === 'en' ? 'Ingredient' : 'மூலப்பொருள்'}
                  </th>
                  <th className="text-left py-2 font-medium">
                    {lang === 'en' ? 'Type' : 'வகை'}
                  </th>
                  <th className="text-right py-2 font-medium">
                    {lang === 'en' ? 'Change (kg)' : 'மாற்றம் (kg)'}
                  </th>
                  <th className="text-right py-2 font-medium">
                    {lang === 'en' ? 'Balance (kg)' : 'மீதம் (kg)'}
                  </th>
                  <th className="text-left py-2 pl-4 font-medium">
                    {lang === 'en' ? 'Reference' : 'குறிப்பு'}
                  </th>
                  <th className="text-right py-2 font-medium">{t(lang, 'delete')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTransactions.slice(0, 20).map((tx) => (
                  <tr key={tx.id}>
                    <td className="py-2 text-slate-500 tabular-nums whitespace-nowrap pr-3">
                      {new Date(tx.createdAt).toLocaleString()}
                    </td>
                    <td className="py-2 font-medium text-slate-900 pr-3">
                      {localizeCropName(tx.cropName, lang)}
                    </td>
                    <td className="py-2 pr-3">
                      <span className="inline-flex items-center gap-1">
                        {tx.quantityChangeKg >= 0 ? (
                          <ArrowUpRight className="w-3.5 h-3.5 text-emerald-700" />
                        ) : (
                          <ArrowDownRight className="w-3.5 h-3.5 text-amber-700" />
                        )}
                        {localizeTransactionType(tx.type, lang)}
                      </span>
                    </td>
                    <td
                      className={`py-2 text-right font-mono tabular-nums font-semibold ${
                        tx.quantityChangeKg >= 0 ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    >
                      {tx.quantityChangeKg >= 0 ? '+' : ''}
                      {tx.quantityChangeKg.toFixed(2)} kg
                    </td>
                    <td className="py-2 text-right font-mono tabular-nums text-slate-900">
                      {tx.balanceAfterKg.toFixed(2)} kg
                    </td>
                    <td className="py-2 pl-4 text-slate-600">
                      {localizeTransactionNote(tx.referenceNote, lang)}
                    </td>
                    <td className="py-2 text-right">
                      <button
                        type="button"
                        disabled={deletingKey === `tx-${tx.id}`}
                        onClick={() => handleDeleteTransaction(tx.id)}
                        title={t(lang, 'delete')}
                        className="p-1 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors disabled:opacity-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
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
