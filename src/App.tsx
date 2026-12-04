import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import {
  ArrowLeft,
  Calculator,
  CalendarClock,
  ClipboardList,
  FlaskConical,
  Globe,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  RotateCcw,
  Scale,
  Sprout,
  Tractor,
  X,
} from 'lucide-react';
import {
  AnimalRecord,
  CropRecord,
  FeedFormulationRecord,
  FeedReportRecord,
  InventoryTransaction,
  Language,
  UserSessionInfo,
} from './shared/types';
import { api, setAuthToken } from './utils/api';
import { localizeFarmDisplay, t } from './i18n/translations';
import { AuthScreen } from './components/AuthScreen';
import { BrandLogo } from './components/BrandLogo';
import { LogoSplash } from './components/LogoSplash';
import { DashboardHome, NavSection } from './components/DashboardHome';
import { CropRegistrationPage } from './components/CropRegistrationPage';
import { CropQualityPage } from './components/CropQualityPage';
import { AnimalRegistrationPage } from './components/AnimalRegistrationPage';
import { CreateFeedMixturePage } from './components/CreateFeedMixturePage';
import { FeedingSchedulePage } from './components/FeedingSchedulePage';
import { CostCalculatorPage } from './components/CostCalculatorPage';
import { FeedReportsPage } from './components/FeedReportsPage';
import { InventoryManagementPage } from './components/InventoryManagementPage';
import { FeedHistoryPage } from './components/FeedHistoryPage';

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [lang, setLang] = useState<Language>('en');
  const [user, setUser] = useState<UserSessionInfo | null>(null);
  const [section, setSection] = useState<NavSection>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [crops, setCrops] = useState<CropRecord[]>([]);
  const [animals, setAnimals] = useState<AnimalRecord[]>([]);
  const [formulations, setFormulations] = useState<FeedFormulationRecord[]>([]);
  const [reports, setReports] = useState<FeedReportRecord[]>([]);
  const [transactions, setTransactions] = useState<InventoryTransaction[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [preselectedAnimalId, setPreselectedAnimalId] = useState<string | undefined>(undefined);
  const [activeFormulationId, setActiveFormulationId] = useState<string | undefined>(undefined);

  const fetchAllData = useCallback(async () => {
    setLoadingData(true);
    try {
      const [cropsRes, animalsRes, formRes, reportsRes, txRes] = await Promise.all([
        api.getCrops(),
        api.getAnimals(),
        api.getFormulations(),
        api.getReports(),
        api.getInventoryTransactions(),
      ]);
      setCrops(cropsRes.crops);
      setAnimals(animalsRes.animals);
      setFormulations(formRes.formulations);
      setReports(reportsRes.reports);
      setTransactions(txRes.transactions);
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (user) {
      fetchAllData().catch((err) => {
        console.error('Failed loading workspace data:', err);
      });
    }
  }, [user, fetchAllData]);

  const handleLogout = async () => {
    try {
      await api.logout();
    } catch {
      // Ignore logout error on expired token
    }
    setAuthToken(null);
    setUser(null);
    setCrops([]);
    setAnimals([]);
    setFormulations([]);
    setReports([]);
    setTransactions([]);
  };

  const handleResetDemo = async () => {
    await api.resetDemo();
    await fetchAllData();
  };

  const toggleLang = () => setLang((prev) => (prev === 'en' ? 'ta' : 'en'));

  if (!user) {
    return (
      <>
        <AnimatePresence>
          {showSplash && <LogoSplash onComplete={() => setShowSplash(false)} />}
        </AnimatePresence>
        <AuthScreen
          lang={lang}
          onToggleLang={toggleLang}
          onAuthenticated={(u) => {
            setUser(u);
            setSection('dashboard');
          }}
        />
      </>
    );
  }

  const navItems: Array<{ key: NavSection; label: string; icon: React.ReactNode }> = [
    { key: 'dashboard', label: t(lang, 'navDashboard'), icon: <LayoutDashboard className="w-4 h-4" /> },
    { key: 'crops', label: t(lang, 'navCrops'), icon: <Sprout className="w-4 h-4" /> },
    { key: 'animals', label: t(lang, 'navAnimals'), icon: <Tractor className="w-4 h-4" /> },
    { key: 'quality', label: t(lang, 'navQuality'), icon: <FlaskConical className="w-4 h-4" /> },
    { key: 'mixture', label: t(lang, 'navMixture'), icon: <Scale className="w-4 h-4" /> },
    { key: 'schedule', label: t(lang, 'navSchedule'), icon: <CalendarClock className="w-4 h-4" /> },
    { key: 'cost', label: t(lang, 'navCost'), icon: <Calculator className="w-4 h-4" /> },
    { key: 'reports', label: t(lang, 'navReports'), icon: <ClipboardList className="w-4 h-4" /> },
    { key: 'inventory', label: t(lang, 'navInventory'), icon: <Package className="w-4 h-4" /> },
    { key: 'history', label: t(lang, 'navHistory'), icon: <History className="w-4 h-4" /> },
  ];

  const currentNavLabel = navItems.find((n) => n.key === section)?.label || 'Dashboard';

  return (
    <div className="min-h-screen bg-[#F8FAF8] flex">
      {/* Desktop Sidebar (260px) */}
      <aside className="no-print hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white border-r border-slate-200 z-30">
        <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-center">
          <button
            type="button"
            onClick={() => setSection('dashboard')}
            aria-label={t(lang, 'navDashboard')}
            className="focus:outline-none rounded-lg"
          >
            <BrandLogo className="h-12 w-auto" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const active = section === item.key;
            const isCoreMixture = item.key === 'mixture';
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  setSection(item.key);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm rounded-lg transition-colors text-left ${
                  active
                    ? 'bg-emerald-700 text-white font-semibold'
                    : isCoreMixture
                    ? 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100 font-semibold'
                    : 'text-slate-700 hover:bg-slate-100 font-medium'
                }`}
              >
                <span className="shrink-0">{item.icon}</span>
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 space-y-3 text-xs">
          <div>
            <p className="font-semibold text-slate-900 truncate">
              {lang === 'ta' && user.isDemo ? 'டெமோ பால் பண்ணையாளர்' : user.displayName}
            </p>
            <p className="text-slate-500 truncate">
              {user.formulatorId} · {localizeFarmDisplay(user.farmName, lang)}
            </p>
            {user.isDemo && (
              <p className="text-amber-700 font-medium mt-1">{t(lang, 'demoBadge')}</p>
            )}
          </div>

          {user.isDemo && (
            <button
              type="button"
              onClick={handleResetDemo}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {t(lang, 'resetDemo')}
            </button>
          )}

          <button
            type="button"
            onClick={handleLogout}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            {t(lang, 'signOut')}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-white h-full flex flex-col border-r border-slate-200 z-10">
            <div className="px-4 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center">
                <BrandLogo className="h-10 w-auto" />
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
              {navItems.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    setSection(item.key);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm rounded-lg text-left ${
                    section === item.key
                      ? 'bg-emerald-700 text-white font-semibold'
                      : 'text-slate-700 hover:bg-slate-100 font-medium'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              ))}
            </nav>
            <div className="p-4 border-t border-slate-200">
              <button
                type="button"
                onClick={handleLogout}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg"
              >
                <LogOut className="w-3.5 h-3.5" />
                {t(lang, 'signOut')}
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Bar Contract: Back to Dashboard + Title + Language + Primary Action */}
        <header className="no-print sticky top-0 z-20 bg-white border-b border-slate-200 px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label={lang === 'en' ? 'Open navigation menu' : 'பட்டியலைத் திறக்கவும்'}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>

            {section !== 'dashboard' && (
              <button
                type="button"
                onClick={() => setSection('dashboard')}
                aria-label={t(lang, 'backToDashboard')}
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
                <span className="sm:hidden">{lang === 'en' ? 'Dashboard' : 'முகப்பு'}</span>
                <span className="hidden sm:inline">{t(lang, 'backToDashboard')}</span>
              </button>
            )}

            <div className="min-w-0">
              <h1 className="font-display text-base sm:text-lg font-bold text-slate-900 truncate">
                {currentNavLabel}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={toggleLang}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Globe className="w-3.5 h-3.5 text-emerald-700" />
              {lang === 'en' ? 'தமிழ்' : 'English'}
            </button>

            {section !== 'mixture' && (
              <button
                type="button"
                onClick={() => setSection('mixture')}
                className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Scale className="w-3.5 h-3.5" />
                {t(lang, 'generateMixCta')}
              </button>
            )}
          </div>
        </header>

        {/* Demo Mode Sample Data Banner (when active) */}
        {user.isDemo && (
          <div className="no-print bg-amber-50 border-b border-amber-200 px-4 sm:px-6 py-2 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-2">
            <span>
              {lang === 'en' ? (
                <>
                  <strong>Demo Mode Active ({user.formulatorId}):</strong> Preloaded crops and
                  animals are clearly labeled sample records for testing. Sensor readings are
                  simulated unless hardware values are entered.
                </>
              ) : (
                <>
                  <strong>டெமோ பயன்முறை செயல்பாட்டில் ({user.formulatorId}):</strong> முன்-பதிவு
                  செய்யப்பட்ட பயிர்கள் மற்றும் கால்நடைகள் சோதனைக்கான மாதிரித் தரவுகளாகும். வன்பொருள்
                  மதிப்புகள் உள்ளிடப்படாவிட்டால் சென்சார் அளவீடுகள் மாதிரியாகக் காட்டப்படும்.
                </>
              )}
            </span>
          </div>
        )}

        {/* Active Viewport */}
        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          {loadingData && crops.length === 0 && animals.length === 0 ? (
            <div className="space-y-4">
              <div className="h-24 bg-white border border-slate-200 rounded-xl animate-pulse" />
              <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />
            </div>
          ) : (
            <>
              {section === 'dashboard' && (
                <DashboardHome
                  lang={lang}
                  crops={crops}
                  animals={animals}
                  formulations={formulations}
                  reports={reports}
                  onNavigate={(s) => setSection(s)}
                  onRefresh={fetchAllData}
                />
              )}
              {section === 'crops' && (
                <CropRegistrationPage lang={lang} crops={crops} onRefresh={fetchAllData} />
              )}
              {section === 'quality' && (
                <CropQualityPage lang={lang} crops={crops} onRefresh={fetchAllData} />
              )}
              {section === 'animals' && (
                <AnimalRegistrationPage
                  lang={lang}
                  animals={animals}
                  onRefresh={fetchAllData}
                  onGoToMixture={(animalId) => {
                    setPreselectedAnimalId(animalId);
                    setSection('mixture');
                  }}
                />
              )}
              {section === 'mixture' && (
                <CreateFeedMixturePage
                  lang={lang}
                  animals={animals}
                  crops={crops}
                  formulations={formulations}
                  preselectedAnimalId={preselectedAnimalId}
                  onRefresh={fetchAllData}
                  onSavedFormulation={(f) => setActiveFormulationId(f.id)}
                  onNavigateSchedule={() => setSection('schedule')}
                />
              )}
              {section === 'schedule' && (
                <FeedingSchedulePage
                  lang={lang}
                  formulations={formulations}
                  activeFormulationId={activeFormulationId}
                  onRefresh={fetchAllData}
                />
              )}
              {section === 'cost' && (
                <CostCalculatorPage
                  lang={lang}
                  formulations={formulations}
                  crops={crops}
                  onRefresh={fetchAllData}
                />
              )}
              {section === 'reports' && (
                <FeedReportsPage
                  lang={lang}
                  reports={reports}
                  farmName={user.farmName}
                  onRefresh={fetchAllData}
                />
              )}
              {section === 'inventory' && (
                <InventoryManagementPage
                  lang={lang}
                  crops={crops}
                  formulations={formulations}
                  transactions={transactions}
                  onRefresh={fetchAllData}
                />
              )}
              {section === 'history' && (
                <FeedHistoryPage
                  lang={lang}
                  formulations={formulations}
                  onRefresh={fetchAllData}
                />
              )}
            </>
          )}
        </main>

        {/* Quiet Scientific Integrity Footer */}
        <footer className="no-print border-t border-slate-200 bg-white px-4 sm:px-6 py-4 text-xs text-slate-500">
          <div className="max-w-7xl mx-auto">{t(lang, 'scientificDisclaimer')}</div>
        </footer>
      </div>
    </div>
  );
}
