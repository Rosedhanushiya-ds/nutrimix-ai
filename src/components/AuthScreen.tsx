import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Calculator,
  FlaskConical,
  Globe,
  Lock,
  Scale,
  Sprout,
  UserCheck,
} from 'lucide-react';
import { Language, UserSessionInfo } from '../shared/types';
import { api, setAuthToken } from '../utils/api';
import { t } from '../i18n/translations';
import { BrandLogo } from './BrandLogo';
import { LogoCowAnimation } from './LogoCowAnimation';

interface AuthScreenProps {
  lang: Language;
  onToggleLang: () => void;
  onAuthenticated: (user: UserSessionInfo) => void;
}

interface ShowcaseSlide {
  src: string;
  categoryEn: string;
  categoryTa: string;
  titleEn: string;
  titleTa: string;
  metricEn: string;
  metricTa: string;
}

const SHOWCASE_SLIDES: ShowcaseSlide[] = [
  {
    src: '/src/assets/images/crop_bajra_mothbean_1796377832087.jpg',
    categoryEn: 'Local Grain & Pulse',
    categoryTa: 'உள்ளூர் தானியம் & பயறு',
    titleEn: 'Bajra (Pearl Millet) & Moth Bean',
    titleTa: 'கம்பு & நரிப்பயறு',
    metricEn: '11.4% – 24.2% CP · Moisture & Dry Matter tracked',
    metricTa: '11.4% – 24.2% புரதம் · ஈரப்பதம் & உலர் பொருள்',
  },
  {
    src: '/src/assets/images/dairy_buffalo_cattle_1796377833735.jpg',
    categoryEn: 'Dairy Herd Nutrition',
    categoryTa: 'கால்நடை ஊட்டச்சத்து',
    titleEn: 'Murrah Buffalo & Jersey Dairy Cow',
    titleTa: 'முர்ரா எருமை & ஜெர்சி கறவைப் பசு',
    metricEn: 'ICAR (2013) DMI, CP, ME & Ca/P ration balancing',
    metricTa: 'இந்திய வேளாண் ஆராய்ச்சி தரத்திற்கு ஏற்ப தீவனச் சமநிலை',
  },
  {
    src: '/src/assets/images/crop_residue_fodder_1796377833373.jpg',
    categoryEn: 'Dry & Green Fodder',
    categoryTa: 'உலர் & பசுந்தீவனம்',
    titleEn: 'Bajra Stover & CO-4 Napier Grass',
    titleTa: 'கம்பு தட்டை & கோ-4 நேப்பியர் புல்',
    metricEn: 'Effective NDF fibre · Low-cost roughage base',
    metricTa: 'செரிமான நார்ச்சத்து · குறைந்த செலவு தீவனம்',
  },
  {
    src: '/src/assets/images/farmfeed_hero_1796369629486.jpg',
    categoryEn: 'Balanced Daily Ration',
    categoryTa: 'சமச்சீர் தினசரி தீவனம்',
    titleEn: 'Smallholder Dairy Feed Mix',
    titleTa: 'சிறு பண்ணை கலப்பு தீவனம்',
    metricEn: '3-meal feeding schedule · Live stock & ₹ cost control',
    metricTa: '3 வேளை அட்டவணை · சரக்கு & ₹ செலவு கட்டுப்பாடு',
  },
];

export const AuthScreen: React.FC<AuthScreenProps> = ({
  lang,
  onToggleLang,
  onAuthenticated,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [formulatorId, setFormulatorId] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [farmName, setFarmName] = useState('');
  const [demoEnabled, setDemoEnabled] = useState(true);
  const [demoIdLabel, setDemoIdLabel] = useState('DEMO-TN-01');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeSlide, setActiveSlide] = useState(0);
  const [failedImages, setFailedImages] = useState<Record<number, boolean>>({});

  useEffect(() => {
    api
      .authStatus()
      .then((res) => {
        setDemoEnabled(res.demoModeEnabled);
        if (res.demoFormulatorId) setDemoIdLabel(res.demoFormulatorId);
      })
      .catch(() => {
        // Defaults remain usable if status check fails
      });
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % SHOWCASE_SLIDES.length);
    }, 3600);
    return () => window.clearInterval(timer);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (mode === 'login') {
        const res = await api.login(formulatorId, password);
        setAuthToken(res.token);
        onAuthenticated(res.user);
      } else {
        const res = await api.register({
          formulatorId,
          displayName,
          farmName,
          password,
        });
        setAuthToken(res.token);
        onAuthenticated(res.user);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await api.loginDemo();
      setAuthToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start demo mode.');
    } finally {
      setLoading(false);
    }
  };

  const benefits = [
    {
      icon: <FlaskConical className="w-4 h-4 text-emerald-700 shrink-0" />,
      title: lang === 'en' ? 'Moisture & Spoilage Check' : 'ஈரப்பதம் & தர சோதனை',
      desc:
        lang === 'en'
          ? 'Convert moisture to Dry Matter and flag fungal risk on Bajra, Moth Bean & residues.'
          : 'கம்பு, நரிப்பயறு & பயிர் எச்சங்களின் ஈரப்பதம் மற்றும் பூஞ்சை அபாயத்தை உடனே அறியலாம்.',
    },
    {
      icon: <Scale className="w-4 h-4 text-emerald-700 shrink-0" />,
      title: lang === 'en' ? 'Least-Cost Feed Optimizer' : 'குறைந்த செலவு தீவனக் கலவை',
      desc:
        lang === 'en'
          ? 'Balances protein, energy & minerals to ICAR (2013) standards within your budget.'
          : 'உங்கள் பட்ஜெட்டில் ஊட்டச்சத்து தரத்திற்கு ஏற்ப சத்தான தீவனக் கலவையை உருவாக்குகிறது.',
    },
    {
      icon: <Calculator className="w-4 h-4 text-emerald-700 shrink-0" />,
      title: lang === 'en' ? 'Schedules, Stock & PDF Reports' : 'அட்டவணை, இருப்பு & அறிக்கைகள்',
      desc:
        lang === 'en'
          ? 'Automatic 3-meal feeding plans, stock deductions, and printable PDF farm reports.'
          : 'தினசரி 3 வேளை தீவன அட்டவணை, சரக்கு இருப்பு மற்றும் அச்சிடக்கூடிய அறிக்கைகளைப் பெறலாம்.',
    },
  ];

  const currentSlide = SHOWCASE_SLIDES[activeSlide];

  return (
    <div className="h-dvh w-full overflow-hidden bg-[#F8FAF8] flex flex-col">
      {/* Top Bar: Logo + Language Switcher */}
      <header className="shrink-0 bg-white border-b border-slate-200 px-4 sm:px-8 py-2">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center whitespace-nowrap shrink-0">
            <BrandLogo className="h-9 sm:h-10 w-auto" />
          </div>

          <button
            type="button"
            onClick={onToggleLang}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Globe className="w-3.5 h-3.5 text-emerald-700" />
            {lang === 'en' ? 'தமிழ்' : 'English'}
          </button>
        </div>
      </header>

      {/* Main: Single-screen split filling top-to-bottom */}
      <main className="flex-1 min-h-0 w-full px-3 sm:px-6 lg:px-8 py-2.5 sm:py-4 flex flex-col">
        <div className="max-w-6xl w-full mx-auto flex-1 min-h-0 bg-white border border-slate-200 rounded-xl overflow-hidden grid grid-cols-1 md:grid-cols-12">
          {/* Left Column: Formulator Sign In / Register (Formulator ID & Password each on one line) */}
          <section className="md:col-span-6 lg:col-span-5 min-h-0 p-4 sm:p-6 lg:p-7 flex flex-col justify-between md:border-r border-slate-200">
            <div>
              <div className="flex items-center justify-between gap-3 mb-2.5">
                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setError(null);
                    }}
                    className={`px-3.5 py-1 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                      mode === 'login'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {t(lang, 'loginTitle')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('register');
                      setError(null);
                    }}
                    className={`px-3.5 py-1 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                      mode === 'register'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {t(lang, 'registerTitle')}
                  </button>
                </div>

                <LogoCowAnimation variant="crest" className="w-11 h-11 sm:w-12 sm:h-12" />
              </div>

              <h1 className="font-display text-lg sm:text-xl font-bold text-slate-900">
                {mode === 'login' ? t(lang, 'loginTitle') : t(lang, 'registerTitle')}
              </h1>
              <p className="text-xs text-slate-600 mt-0.5">
                {mode === 'login'
                  ? lang === 'en'
                    ? 'Enter your Formulator ID and password to open your dairy feed workspace.'
                    : 'உங்கள் பண்ணை தீவனக் கணக்கைத் திறக்க உள்நுழையவும்.'
                  : lang === 'en'
                  ? 'Create a private farm workspace secured with server-side password hashing.'
                  : 'பாதுகாப்பான கடவுச்சொல் மூலம் புதிய பண்ணை கணக்கை உருவாக்கவும்.'}
              </p>
            </div>

            <form
              onSubmit={handleSubmit}
              className="flex-1 min-h-0 flex flex-col justify-center space-y-2.5 sm:space-y-3 my-2"
            >
              {error && (
                <div
                  role="alert"
                  className="p-2 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700"
                >
                  {error}
                </div>
              )}

              {/* Formulator ID on one full line */}
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {t(lang, 'formulatorId')}
                </label>
                <input
                  type="text"
                  required
                  value={formulatorId}
                  onChange={(e) => setFormulatorId(e.target.value)}
                  placeholder={lang === 'en' ? 'e.g. FARMER-CBE-01' : 'எ.கா. FARMER-CBE-01'}
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600"
                />
              </div>

              {/* Password on one full line */}
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {t(lang, 'password')}
                </label>
                <div className="relative">
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-3.5 py-2 pr-9 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600"
                  />
                  <Lock className="w-4 h-4 text-slate-400 absolute right-3 top-2.5 pointer-events-none" />
                </div>
              </div>

              {mode === 'register' && (
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      {t(lang, 'displayName')}
                    </label>
                    <input
                      type="text"
                      required
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder={lang === 'en' ? 'e.g. S. Karthik' : 'எ.கா. ச. கார்த்திக்'}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      {t(lang, 'farmName')}
                    </label>
                    <input
                      type="text"
                      value={farmName}
                      onChange={(e) => setFarmName(e.target.value)}
                      placeholder={lang === 'en' ? 'e.g. Green Valley' : 'எ.கா. பசுமைப் பண்ணை'}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-lg transition-colors disabled:opacity-60"
              >
                {mode === 'login' ? t(lang, 'signInBtn') : t(lang, 'registerBtn')}
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            {/* Demo Mode Action */}
            {demoEnabled && (
              <div className="pt-3 border-t border-slate-200 flex flex-col sm:flex-row md:flex-col lg:flex-row sm:items-center md:items-stretch lg:items-center justify-between gap-2.5">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900">
                    {lang === 'en' ? 'Instant Demo Farm Access' : 'உடனடி டெமோ பண்ணை அணுகல்'}
                  </p>
                  <p className="text-[11px] text-slate-500 truncate">
                    {lang === 'en'
                      ? `Demo ID: ${demoIdLabel} · Sample Bajra & Cattle`
                      : `டெமோ: ${demoIdLabel} · மாதிரி பயிர்கள் & கால்நடை`}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleDemoLogin}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
                >
                  <UserCheck className="w-4 h-4" />
                  {t(lang, 'launchDemoBtn')}
                </button>
              </div>
            )}
          </section>

          {/* Right Column (and compact animated strip on phones): Animated Crop & Animal Showcase */}
          <section
            aria-label={lang === 'en' ? 'Crops and dairy livestock showcase' : 'பயிர் மற்றும் கால்நடை காட்சி'}
            className="hidden md:flex md:col-span-6 lg:col-span-7 min-h-0 flex-col bg-[#F3F6F3] p-4 lg:p-5 gap-3"
          >
            {/* Primary Animated Stage */}
            <div className="relative flex-1 min-h-0 rounded-xl overflow-hidden bg-slate-900 border border-slate-200">
              {SHOWCASE_SLIDES.map((slide, idx) => {
                const isActive = idx === activeSlide;
                const hasFailed = failedImages[idx];
                return (
                  <div
                    key={slide.src}
                    aria-hidden={!isActive}
                    className={`absolute inset-0 transition-opacity duration-700 ease-out motion-reduce:transition-none ${
                      isActive ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
                    }`}
                  >
                    {!hasFailed ? (
                      <img
                        src={slide.src}
                        alt={lang === 'en' ? slide.titleEn : slide.titleTa}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedImages((prev) => ({ ...prev, [idx]: true }))
                        }
                        className={`w-full h-full object-cover transition-transform duration-[3600ms] ease-out motion-reduce:transition-none motion-reduce:transform-none ${
                          isActive ? 'scale-105' : 'scale-100'
                        }`}
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-emerald-900 to-slate-900 flex items-center justify-center">
                        <Sprout className="w-12 h-12 text-emerald-300" />
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
                  </div>
                );
              })}

              {/* Caption Overlay */}
              <div className="relative z-20 h-full flex flex-col justify-end p-5 text-white">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
                  {lang === 'en' ? currentSlide.categoryEn : currentSlide.categoryTa}
                </p>
                <h2 className="font-display text-lg lg:text-xl font-bold leading-snug mt-0.5">
                  {lang === 'en' ? currentSlide.titleEn : currentSlide.titleTa}
                </h2>
                <p className="text-xs text-slate-200 mt-1">
                  {lang === 'en' ? currentSlide.metricEn : currentSlide.metricTa}
                </p>
              </div>
            </div>

            {/* Clean & Sorted Animated Logo Cow Companion Bar */}
            <div className="shrink-0 bg-white border border-slate-200 rounded-xl px-3.5 py-1.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <LogoCowAnimation variant="scene" className="w-24 h-12 shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 truncate">
                    {lang === 'en'
                      ? 'NutriMix Cow Ration Companion'
                      : 'நியூட்ரிமிக்ஸ் பசு தீவனத் துணை'}
                  </p>
                  <p className="text-[11px] text-slate-500 truncate">
                    {lang === 'en'
                      ? 'Bajra · Moth Bean · Crop Residues balanced to ICAR (2013)'
                      : 'கம்பு · நரிப்பயறு · பயிர் எச்சங்கள் ஊட்டச்சத்து சமநிலை'}
                  </p>
                </div>
              </div>
              <span className="font-mono text-[11px] font-medium text-emerald-700 tabular-nums shrink-0">
                0{activeSlide + 1} / 0{SHOWCASE_SLIDES.length}
              </span>
            </div>

            {/* Interactive 4-Frame Crop & Animal Thumbnail Reel */}
            <div className="shrink-0 grid grid-cols-4 gap-2.5">
              {SHOWCASE_SLIDES.map((slide, idx) => {
                const isSelected = idx === activeSlide;
                const hasFailed = failedImages[idx];
                return (
                  <button
                    key={slide.src}
                    type="button"
                    onClick={() => setActiveSlide(idx)}
                    aria-label={lang === 'en' ? slide.titleEn : slide.titleTa}
                    className={`group relative h-16 lg:h-20 rounded-lg overflow-hidden border text-left transition-all duration-300 motion-reduce:transition-none ${
                      isSelected
                        ? 'border-emerald-700 ring-2 ring-emerald-700/25 opacity-100'
                        : 'border-slate-200 opacity-75 hover:opacity-100'
                    }`}
                  >
                    {!hasFailed ? (
                      <img
                        src={slide.src}
                        alt={lang === 'en' ? slide.titleEn : slide.titleTa}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedImages((prev) => ({ ...prev, [idx]: true }))
                        }
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transition-none"
                      />
                    ) : (
                      <div className="w-full h-full bg-emerald-950 flex items-center justify-center">
                        <Sprout className="w-4 h-4 text-emerald-300" />
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent flex items-end p-1.5">
                      <span className="text-[10px] font-medium text-white leading-tight line-clamp-1">
                        {lang === 'en' ? slide.titleEn : slide.titleTa}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Compact Animated Crop & Animal Strip for Phones (< md) */}
          <section className="md:hidden shrink-0 px-4 pb-3">
            <div className="relative h-20 rounded-lg overflow-hidden border border-slate-200 bg-slate-900">
              {SHOWCASE_SLIDES.map((slide, idx) => {
                const isActive = idx === activeSlide;
                return (
                  <div
                    key={slide.src}
                    aria-hidden={!isActive}
                    className={`absolute inset-0 transition-opacity duration-700 motion-reduce:transition-none ${
                      isActive ? 'opacity-100' : 'opacity-0 pointer-events-none'
                    }`}
                  >
                    {!failedImages[idx] ? (
                      <img
                        src={slide.src}
                        alt={lang === 'en' ? slide.titleEn : slide.titleTa}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedImages((prev) => ({ ...prev, [idx]: true }))
                        }
                        className={`w-full h-full object-cover transition-transform duration-[3600ms] ease-out motion-reduce:transition-none ${
                          isActive ? 'scale-105' : 'scale-100'
                        }`}
                      />
                    ) : (
                      <div className="w-full h-full bg-emerald-900" />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/45 to-transparent flex flex-col justify-center px-3">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
                        {lang === 'en' ? slide.categoryEn : slide.categoryTa}
                      </p>
                      <p className="text-xs font-semibold text-white">
                        {lang === 'en' ? slide.titleEn : slide.titleTa}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </main>

      {/* Bottom: App Benefits Strip */}
      <footer className="shrink-0 bg-white border-t border-slate-200 px-4 sm:px-8 py-2.5">
        <div className="max-w-6xl mx-auto grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-6">
          {benefits.map((b, idx) => (
            <div key={idx} className="flex items-start gap-2.5">
              <div className="mt-0.5">{b.icon}</div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-900">{b.title}</p>
                <p className="hidden sm:block text-[11px] text-slate-600 leading-snug mt-0.5">
                  {b.desc}
                </p>
              </div>
            </div>
          ))}
        </div>
      </footer>
    </div>
  );
};
