import { Language } from '../shared/types';

export * from './tamilDisplay';

export const TRANSLATIONS: Record<'en' | 'ta', Record<string, string>> &
  Partial<Record<Language, Record<string, string>>> = {
  en: {
    appName: 'NutriMix',
    appSubtitle: 'Portable Livestock Feed Quality & Smart Ration Formulation',
    navDashboard: 'Dashboard',
    backToDashboard: 'Back to Dashboard',
    navCrops: 'Crop Registration',
    navQuality: 'Crop Quality Analysis',
    navAnimals: 'Animal Registration',
    navMixture: 'Create Feed Mixture',
    navSchedule: 'Feeding Schedule',
    navCost: 'Cost Calculator',
    navReports: 'Feed Reports',
    navInventory: 'Inventory Management',
    navHistory: 'Feed History',
    signOut: 'Log Out',
    demoBadge: 'Demo Mode (Sample Data)',
    resetDemo: 'Reset Sample Data',
    totalAnimals: 'Registered Animals',
    totalCrops: 'Crop Ingredients',
    savedPlans: 'Saved Feed Plans',
    totalStock: 'Available Stock',
    dailyExpenditure: 'Est. Daily Feed Cost',
    recentReports: 'Recent Reports',
    quickStartTitle: '3-Step Farmer Formulation Workflow',
    quickStartStep1: '1. Register Crops & Moisture',
    quickStartStep2: '2. Register Dairy Animals',
    quickStartStep3: '3. Set Budget & Generate Mix',
    generateMixCta: 'Create Feed Mixture',
    lowStockAlerts: 'Low Stock & Quality Alerts',
    noAlerts: 'All registered ingredients are within safe moisture and stock thresholds.',
    // Auth
    loginTitle: 'Formulator Sign In',
    registerTitle: 'Register Formulator Account',
    formulatorId: 'Formulator ID',
    password: 'Password',
    displayName: 'Full Name',
    farmName: 'Farm / Dairy Name',
    signInBtn: 'Sign In',
    registerBtn: 'Create Account',
    launchDemoBtn: 'Enter Demo Mode (Sample Farm)',
    demoNotice:
      'Demo Mode uses clearly labeled sample Bajra, Moth Bean, crop residues, and dairy cattle records so you can test the entire workflow immediately.',
    // Units & common (SI units preserved)
    kg: 'kg',
    grams: 'g',
    inr: '₹',
    litres: 'L',
    perDay: '/day',
    save: 'Save',
    cancel: 'Cancel',
    edit: 'Edit',
    delete: 'Delete',
    print: 'Print',
    downloadPdf: 'Download PDF',
    search: 'Search...',
    dryMatterTooltip:
      'Dry Matter (DM) = Feed weight excluding water (100% − Moisture%). Nutritionists balance rations on DM because water adds weight without nutrients.',
    cpTooltip:
      'Crude Protein (CP): Total nitrogen-based protein content on Dry Matter basis, essential for milk protein synthesis and rumen microbes.',
    meTooltip:
      'Metabolizable Energy (ME, MJ/kg DM): Usable energy after digestive and urinary losses, driving milk yield and body maintenance.',
    ndfTooltip:
      'Neutral Detergent Fibre (NDF % DM): Structural plant cell-wall fibre required for healthy rumen cud chewing and milk fat.',
    scientificDisclaimer:
      'Reference nutrient values are sourced from ICAR (2013) & Feedipedia. Moisture sensors measure water content only and do not measure protein, fibre, or energy. Guidance is educational — consult a qualified veterinarian or nutritionist for clinical or unusual cases.',
  },
  ta: {
    appName: 'நியூட்ரிமிக்ஸ்',
    appSubtitle: 'கையடக்க கால்நடை தீவனத் தரம் & ஸ்மார்ட் தீவனக் கலவை அமைப்பு',
    navDashboard: 'முகப்பு பலகை',
    backToDashboard: 'முகப்புக்குத் திரும்பு',
    navCrops: 'பயிர் பதிவு',
    navQuality: 'பயிர் தர பகுப்பாய்வு',
    navAnimals: 'கால்நடை பதிவு',
    navMixture: 'தீவனக் கலவை உருவாக்கு',
    navSchedule: 'தீவன அட்டவணை',
    navCost: 'செலவு கணிப்பான்',
    navReports: 'தீவன அறிக்கைகள்',
    navInventory: 'சரக்கு மேலாண்மை',
    navHistory: 'தீவன வரலாறு',
    signOut: 'வெளியேறு',
    demoBadge: 'டெமோ பயன்முறை (மாதிரி தரவு)',
    resetDemo: 'மாதிரி தரவை மீட்டமை',
    totalAnimals: 'பதிவு செய்த கால்நடைகள்',
    totalCrops: 'பயிர் மூலப்பொருட்கள்',
    savedPlans: 'சேமித்த தீவனத் திட்டங்கள்',
    totalStock: 'கிடைக்கும் இருப்பு',
    dailyExpenditure: 'தினசரி தீவன செலவு',
    recentReports: 'சமீபத்திய அறிக்கைகள்',
    quickStartTitle: '3-படி எளிய தீவன உருவாக்க முறை',
    quickStartStep1: '1. பயிர் & ஈரப்பதம் பதிவு',
    quickStartStep2: '2. கால்நடை விவரம் பதிவு',
    quickStartStep3: '3. பட்ஜெட் & கலவை உருவாக்கம்',
    generateMixCta: 'தீவனக் கலவை உருவாக்கு',
    lowStockAlerts: 'குறைந்த இருப்பு & தர எச்சரிக்கைகள்',
    noAlerts: 'அனைத்து மூலப்பொருட்களும் பாதுகாப்பான ஈரப்பதம் மற்றும் இருப்பில் உள்ளன.',
    // Auth
    loginTitle: 'உருவாக்குநர் உள்நுழைவு',
    registerTitle: 'புதிய கணக்கு பதிவு',
    formulatorId: 'உருவாக்குநர் குறியீடு',
    password: 'கடவுச்சொல்',
    displayName: 'முழு பெயர்',
    farmName: 'பண்ணை பெயர்',
    signInBtn: 'உள்நுழைக',
    registerBtn: 'கணக்கு உருவாக்கு',
    launchDemoBtn: 'டெமோ பண்ணையில் நுழைக (மாதிரி தரவு)',
    demoNotice:
      'டெமோ பயன்முறையில் கம்பு, நரிப்பயறு, பயிர் எச்சங்கள் மற்றும் மாதிரி கால்நடைகள் உடனடியாக சோதனைக்கு தயாராக உள்ளன.',
    // SI Units preserved verbatim as requested
    kg: 'kg',
    grams: 'g',
    inr: '₹',
    litres: 'L',
    perDay: '/நாள்',
    save: 'சேமி',
    cancel: 'ரத்து',
    edit: 'திருத்து',
    delete: 'நீக்கு',
    print: 'அச்சிடு',
    downloadPdf: 'அறிக்கை பதிவிறக்கம்',
    search: 'தேடுக...',
    dryMatterTooltip:
      'உலர் பொருள் (DM) = நீர்ச்சத்து நீக்கிய தீவன எடை (100% − ஈரப்பதம்%). சத்துக்கள் உலர் பொருள் அடிப்படையிலேயே கணக்கிடப்படுகின்றன.',
    cpTooltip:
      'கச்சா புரதம்: பால் உற்பத்தி மற்றும் செரிமான நுண்ணுயிரிகளுக்கு அவசியமான புரத அளவு (உலர் பொருள் அடிப்படையில்).',
    meTooltip:
      'வளர்சிதை மாற்ற ஆற்றல் (MJ/kg): பால் கறவை மற்றும் உடல் பராமரிப்புக்குப் பயன்படும் ஆற்றல்.',
    ndfTooltip:
      'நார்ச்சத்து (%): அசைபோடுதல் மற்றும் பால் கொழுப்புச் சத்துக்கான தாவர நார்ச்சத்து.',
    scientificDisclaimer:
      'சத்து மதிப்புகள் இந்திய வேளாண் ஆராய்ச்சி கவுன்சில் (2013) தரவுகளிலிருந்து எடுக்கப்பட்டவை. ஈரப்பத சென்சார் நீர்ச்சத்தை மட்டுமே அளவிடும்; புரதம் அல்லது ஆற்றலை அளவிடாது. இது கல்வி வழிமுறை மட்டுமே — மருத்துவ ஆலோசனைக்கு கால்நடை மருத்துவரை அணுகவும்.',
  },
};

export function t(lang: Language, key: string): string {
  return TRANSLATIONS[lang]?.[key] ?? TRANSLATIONS.en[key] ?? key;
}
