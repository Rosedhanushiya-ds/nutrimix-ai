import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calculator,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  FlaskConical,
  History,
  Package,
  Scale,
  Search,
  Sprout,
  Tractor,
  Trash2,
} from 'lucide-react';
import {
  AnimalRecord,
  CropRecord,
  FeedFormulationRecord,
  FeedReportRecord,
  Language,
} from '../shared/types';
import { assessCropStorageRisk } from '../shared/referenceIngredients';
import { api } from '../utils/api';
import {
  localizeAnimalName,
  localizeCropName,
  localizePlanName,
  t,
} from '../i18n/translations';
import { LogoCowAnimation } from './LogoCowAnimation';

export type NavSection =
  | 'dashboard'
  | 'crops'
  | 'quality'
  | 'animals'
  | 'mixture'
  | 'schedule'
  | 'cost'
  | 'reports'
  | 'inventory'
  | 'history';

interface DashboardHomeProps {
  lang: Language;
  crops: CropRecord[];
  animals: AnimalRecord[];
  formulations: FeedFormulationRecord[];
  reports: FeedReportRecord[];
  onNavigate: (section: NavSection) => void;
  onRefresh: () => Promise<void>;
}

export const DashboardHome: React.FC<DashboardHomeProps> = ({
  lang,
  crops,
  animals,
  formulations,
  reports,
  onNavigate,
  onRefresh,
}) => {
  const [search, setSearch] = React.useState('');
  const [deletingReportId, setDeletingReportId] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const totalStockKg = crops.reduce((sum, c) => sum + c.availableQtyKg, 0);
  const totalDmKg = crops.reduce((sum, c) => sum + c.dmQuantityKg, 0);

  // Latest active formulation per animal for daily estimated expenditure
  const latestByAnimal = new Map<string, FeedFormulationRecord>();
  for (const f of formulations) {
    if (!latestByAnimal.has(f.animalId)) {
      latestByAnimal.set(f.animalId, f);
    }
  }
  const dailyExpenditureInr = Array.from(latestByAnimal.values()).reduce(
    (sum, f) => sum + f.dailyFeedCostInr,
    0
  );

  // Low stock & quality risk alerts
  const alerts: Array<{ id: string; title: string; detail: string; severity: 'warn' | 'danger' }> = [];
  for (const crop of crops) {
    const cropTitle = localizeCropName(crop.name, lang, crop.referenceKey);
    if (crop.availableQtyKg <= crop.lowStockThresholdKg) {
      alerts.push({
        id: `stock-${crop.id}`,
        title: `${cropTitle} — ${lang === 'en' ? 'Low Stock' : 'குறைந்த இருப்பு'}`,
        detail:
          lang === 'en'
            ? `${crop.availableQtyKg.toFixed(1)} kg remaining (threshold ${crop.lowStockThresholdKg} kg)`
            : `${crop.availableQtyKg.toFixed(1)} kg மீதமுள்ளது (குறைந்தபட்ச வரம்பு ${crop.lowStockThresholdKg} kg)`,
        severity: crop.availableQtyKg <= 0 ? 'danger' : 'warn',
      });
    }
    const risk = assessCropStorageRisk(
      crop.category,
      crop.referenceKey,
      crop.moisturePct,
      crop.observedQuality,
      crop.storageCondition
    );
    if (risk.level !== 'safe') {
      alerts.push({
        id: `risk-${crop.id}`,
        title: `${cropTitle} — ${lang === 'en' ? risk.labelEn : risk.labelTa}`,
        detail: lang === 'en' ? risk.detailEn : risk.detailTa,
        severity: risk.level === 'high_risk' ? 'danger' : 'warn',
      });
    }
  }

  const quickModules: Array<{
    key: NavSection;
    title: string;
    desc: string;
    icon: React.ReactNode;
    primary?: boolean;
  }> = [
    {
      key: 'mixture',
      title: t(lang, 'navMixture'),
      desc:
        lang === 'en'
          ? 'Least-cost Linear Programming ration from Bajra, Moth Bean & residues'
          : 'கம்பு, நரிப்பயறு & பயிர் எச்சங்களில் குறைந்த செலவு தீவனக் கலவை',
      icon: <Scale className="w-5 h-5" />,
      primary: true,
    },
    {
      key: 'crops',
      title: t(lang, 'navCrops'),
      desc:
        lang === 'en'
          ? 'Register ingredients, moisture %, price & ICAR reference composition'
          : 'பயிர் வகைகள், ஈரப்பதம், விலை மற்றும் சத்து விவரம் பதிவு',
      icon: <Sprout className="w-5 h-5" />,
    },
    {
      key: 'animals',
      title: t(lang, 'navAnimals'),
      desc:
        lang === 'en'
          ? 'Manage dairy cows/buffaloes & inspect ICAR nutrient gap analysis'
          : 'கறவை மாடு/எருமை பதிவு மற்றும் ஊட்டச்சத்து தேவை பகுப்பாய்வு',
      icon: <Tractor className="w-5 h-5" />,
    },
    {
      key: 'quality',
      title: t(lang, 'navQuality'),
      desc:
        lang === 'en'
          ? 'Portable moisture probe readings, dry matter & spoilage checks'
          : 'ஈரப்பத சென்சார் அளவீடு, உலர் பொருள் & பூஞ்சை அபாய சோதனை',
      icon: <FlaskConical className="w-5 h-5" />,
    },
    {
      key: 'schedule',
      title: t(lang, 'navSchedule'),
      desc:
        lang === 'en'
          ? 'Morning, midday & evening ration portions + water reminders'
          : 'காலை, மதியம், மாலை தீவன அளவு & குடிநீர் அட்டவணை',
      icon: <CalendarClock className="w-5 h-5" />,
    },
    {
      key: 'cost',
      title: t(lang, 'navCost'),
      desc:
        lang === 'en'
          ? 'Daily, weekly, monthly & per-litre milk cost comparisons'
          : 'தினசரி, வாராந்திர, மாதாந்திர மற்றும் லிட்டர் பால் செலவு கணிப்பு',
      icon: <Calculator className="w-5 h-5" />,
    },
    {
      key: 'reports',
      title: t(lang, 'navReports'),
      desc:
        lang === 'en'
          ? 'Downloadable PDF & printable per-animal and herd feed reports'
          : 'அச்சிடக்கூடிய மற்றும் PDF கால்நடை தீவன அறிக்கைகள்',
      icon: <ClipboardList className="w-5 h-5" />,
    },
    {
      key: 'inventory',
      title: t(lang, 'navInventory'),
      desc:
        lang === 'en'
          ? 'Confirm batch preparation, deduct stock & log purchases'
          : 'தீவன தயாரிப்பை உறுதிப்படுத்தி சரக்கு இருப்பை நிர்வகிக்கவும்',
      icon: <Package className="w-5 h-5" />,
    },
    {
      key: 'history',
      title: t(lang, 'navHistory'),
      desc:
        lang === 'en'
          ? 'Search past plans & compare historical prices vs updated rations'
          : 'பழைய மற்றும் புதிய தீவனத் திட்டங்களை ஒப்பிட்டுப் பார்க்கவும்',
      icon: <History className="w-5 h-5" />,
    },
  ];

  const q = search.trim().toLowerCase();
  const filteredModules = quickModules.filter(
    (m) => !q || m.title.toLowerCase().includes(q) || m.desc.toLowerCase().includes(q)
  );
  const filteredAlerts = alerts.filter(
    (a) => !q || a.title.toLowerCase().includes(q) || a.detail.toLowerCase().includes(q)
  );
  const filteredReports = reports.filter((r) => {
    if (!q) return true;
    const taAnimal = localizeAnimalName(r.animalName, 'ta').toLowerCase();
    const taPlan = localizePlanName(r.formulation.planName, 'ta').toLowerCase();
    return (
      r.animalName.toLowerCase().includes(q) ||
      taAnimal.includes(q) ||
      r.animalCode.toLowerCase().includes(q) ||
      r.reportTitle.toLowerCase().includes(q) ||
      r.formulation.planName.toLowerCase().includes(q) ||
      taPlan.includes(q)
    );
  });

  const handleDeleteReport = async (id: string) => {
    setError(null);
    setDeletingReportId(id);
    try {
      await api.deleteReport(id);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete report.');
    } finally {
      setDeletingReportId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Primary Action Workflow Banner */}
      <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <LogoCowAnimation variant="scene" className="w-24 h-12 shrink-0 hidden sm:flex" />
          <div className="space-y-1 min-w-0">
            <h2 className="font-display text-base sm:text-lg font-bold text-slate-900">
              {t(lang, 'quickStartTitle')}
            </h2>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm text-slate-600">
              <button
                type="button"
                onClick={() => onNavigate('crops')}
                className="hover:text-emerald-700 font-medium transition-colors"
              >
                {t(lang, 'quickStartStep1')}
              </button>
              <span aria-hidden="true" className="text-slate-300">→</span>
              <button
                type="button"
                onClick={() => onNavigate('animals')}
                className="hover:text-emerald-700 font-medium transition-colors"
              >
                {t(lang, 'quickStartStep2')}
              </button>
              <span aria-hidden="true" className="text-slate-300">→</span>
              <span className="font-semibold text-emerald-800">{t(lang, 'quickStartStep3')}</span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('mixture')}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <Scale className="w-4 h-4" />
          {t(lang, 'generateMixCta')}
          <ArrowRight className="w-4 h-4" />
        </button>
      </section>

      {/* Dashboard Search Bar */}
      <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              lang === 'en'
                ? 'Search modules, stock alerts, animals, or recent reports...'
                : 'பகுதிகள், எச்சரிக்கைகள், கால்நடை அல்லது அறிக்கைகளைத் தேடுக...'
            }
            className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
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
        <div role="alert" className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
        </div>
      )}

      {/* 6 KPI Summary Strip */}
      <section className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        <div className="bg-white border border-slate-200 rounded-xl p-3.5">
          <p className="text-xs font-medium text-slate-500">{t(lang, 'totalAnimals')}</p>
          <p className="mt-1 text-xl font-bold text-slate-900 tabular-nums font-mono">
            {animals.length}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            {animals.filter((a) => a.dailyMilkLitres > 0).length}{' '}
            {lang === 'en' ? 'lactating' : 'கறவை'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-3.5">
          <p className="text-xs font-medium text-slate-500">{t(lang, 'totalCrops')}</p>
          <p className="mt-1 text-xl font-bold text-slate-900 tabular-nums font-mono">
            {crops.length}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            {crops.filter((c) => c.availableQtyKg > 0).length}{' '}
            {lang === 'en' ? 'in stock' : 'இருப்பில்'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-3.5">
          <p className="text-xs font-medium text-slate-500">{t(lang, 'savedPlans')}</p>
          <p className="mt-1 text-xl font-bold text-slate-900 tabular-nums font-mono">
            {formulations.length}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            {formulations.filter((f) => f.status === 'prepared').length}{' '}
            {lang === 'en' ? 'prepared' : 'தயாரிக்கப்பட்டது'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-3.5">
          <p className="text-xs font-medium text-slate-500">{t(lang, 'totalStock')}</p>
          <p className="mt-1 text-xl font-bold text-slate-900 tabular-nums font-mono">
            {totalStockKg.toFixed(0)} <span className="text-sm font-normal">kg</span>
          </p>
          <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
            {totalDmKg.toFixed(0)} kg {lang === 'en' ? 'DM' : 'உலர் பொருள்'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-3.5">
          <p className="text-xs font-medium text-slate-500">{t(lang, 'dailyExpenditure')}</p>
          <p className="mt-1 text-xl font-bold text-emerald-700 tabular-nums font-mono">
            ₹{dailyExpenditureInr.toFixed(0)}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
            ₹{(dailyExpenditureInr * 30).toFixed(0)} / 30 {lang === 'en' ? 'd' : 'நாட்கள்'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-3.5">
          <p className="text-xs font-medium text-slate-500">{t(lang, 'recentReports')}</p>
          <p className="mt-1 text-xl font-bold text-slate-900 tabular-nums font-mono">
            {reports.length}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            {lang === 'en' ? 'PDF ready' : 'அறிக்கை தயார்'}
          </p>
        </div>
      </section>

      {/* Main Module Navigation Grid */}
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
        {filteredModules.map((mod) => (
          <button
            key={mod.key}
            type="button"
            onClick={() => onNavigate(mod.key)}
            className={`text-left p-4 rounded-xl border transition-colors flex items-start gap-3.5 ${
              mod.primary
                ? 'bg-emerald-50/70 border-emerald-300 hover:bg-emerald-50'
                : 'bg-white border-slate-200 hover:border-emerald-300 hover:bg-slate-50/50'
            }`}
          >
            <div
              className={`p-2 rounded-lg shrink-0 ${
                mod.primary
                  ? 'bg-emerald-700 text-white'
                  : 'bg-slate-100 text-emerald-700'
              }`}
            >
              {mod.icon}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display font-semibold text-slate-900 text-sm truncate">
                  {mod.title}
                </h3>
                <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
              </div>
              <p className="mt-0.5 text-xs text-slate-600 leading-snug">{mod.desc}</p>
            </div>
          </button>
        ))}
      </section>

      {/* Bottom Split: Alerts & Recent Reports */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display font-semibold text-slate-900">
              {t(lang, 'lowStockAlerts')}
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('inventory')}
              className="text-xs font-medium text-emerald-700 hover:underline whitespace-nowrap"
            >
              {t(lang, 'navInventory')}
            </button>
          </div>

          {filteredAlerts.length === 0 ? (
            <div className="flex items-center gap-2.5 text-sm text-emerald-800 py-4">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>
                {q
                  ? lang === 'en'
                    ? 'No matching alerts.'
                    : 'பொருத்தமான எச்சரிக்கைகள் இல்லை.'
                  : t(lang, 'noAlerts')}
              </span>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {filteredAlerts.map((al) => (
                <li key={al.id} className="py-3 flex items-start gap-2.5">
                  <AlertTriangle
                    className={`w-4 h-4 mt-0.5 shrink-0 ${
                      al.severity === 'danger' ? 'text-red-600' : 'text-amber-600'
                    }`}
                  />
                  <div>
                    <p className="text-sm font-medium text-slate-900">{al.title}</p>
                    <p className="text-xs text-slate-600 mt-0.5">{al.detail}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display font-semibold text-slate-900">
              {t(lang, 'recentReports')}
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="text-xs font-medium text-emerald-700 hover:underline whitespace-nowrap"
            >
              {t(lang, 'navReports')}
            </button>
          </div>

          {filteredReports.length === 0 ? (
            <div className="py-6 text-center text-sm text-slate-500">
              {q
                ? lang === 'en'
                  ? 'No matching feed reports found.'
                  : 'பொருத்தமான அறிக்கைகள் இல்லை.'
                : lang === 'en'
                ? 'No saved feed reports yet. Create a feed mixture to generate your first report.'
                : 'இதுவரை அறிக்கைகள் எதுவும் இல்லை. முதலில் தீவனக் கலவையை உருவாக்கவும்.'}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500">
                    <th className="text-left py-2 font-medium">
                      {lang === 'en' ? 'Animal & Version' : 'கால்நடை & பதிப்பு'}
                    </th>
                    <th className="text-right py-2 font-medium">
                      {lang === 'en' ? 'Ration (kg/d)' : 'தினசரி அளவு'}
                    </th>
                    <th className="text-right py-2 font-medium">
                      {lang === 'en' ? 'Daily Cost' : 'தினசரி செலவு'}
                    </th>
                    <th className="text-right py-2 font-medium">
                      {lang === 'en' ? 'Date' : 'தேதி'}
                    </th>
                    <th className="text-right py-2 font-medium">
                      {t(lang, 'delete')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredReports.slice(0, 5).map((r) => (
                    <tr
                      key={r.id}
                      onClick={() => onNavigate('reports')}
                      className="hover:bg-slate-50 cursor-pointer transition-colors"
                    >
                      <td className="py-2.5 pr-3">
                        <p className="font-medium text-slate-900">
                          {localizeAnimalName(r.animalName, lang)} ·{' '}
                          {lang === 'en' ? `v${r.version}` : `பதிப்பு ${r.version}`}
                        </p>
                        <p className="text-xs text-slate-500">{r.animalCode}</p>
                      </td>
                      <td className="py-2.5 text-right font-mono tabular-nums text-slate-700">
                        {r.formulation.achieved.totalAsFedKg} kg
                      </td>
                      <td className="py-2.5 text-right font-mono tabular-nums font-medium text-emerald-700">
                        ₹{r.formulation.dailyFeedCostInr.toFixed(2)}
                      </td>
                      <td className="py-2.5 text-right text-xs text-slate-500 tabular-nums">
                        {new Date(r.createdAt).toLocaleDateString()}
                      </td>
                      <td
                        className="py-2.5 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          disabled={deletingReportId === r.id}
                          onClick={() => handleDeleteReport(r.id)}
                          title={t(lang, 'delete')}
                          className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors disabled:opacity-50"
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
      </section>
    </div>
  );
};
