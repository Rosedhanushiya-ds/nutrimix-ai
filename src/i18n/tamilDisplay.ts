import {
  AnimalHealthStatus,
  AnimalSex,
  AnimalSpecies,
  CropCategory,
  InventoryTransaction,
  LactationStage,
  Language,
  MoistureSource,
  NutrientSource,
  ObservedQuality,
  PregnancyStatus,
  StorageCondition,
} from '../shared/types';
import { REFERENCE_INGREDIENTS } from '../shared/referenceIngredients';

const HAS_TAMIL_RE = /[\u0B80-\u0BFF]/;

/**
 * Fallback deterministic English -> Tamil phonetic transliterator for arbitrary
 * user-entered crop or animal names so no English words remain untranslated in Tamil UI.
 */
export function transliterateWordToTamil(rawWord: string): string {
  if (!rawWord) return rawWord;
  if (HAS_TAMIL_RE.test(rawWord)) return rawWord;
  // Preserve pure numbers, codes with digits like COW-101, or SI units
  if (/^[\d.,+\-*/%₹°()]+$/.test(rawWord)) return rawWord;
  if (/^[A-Z0-9]+-[A-Z0-9-]+$/.test(rawWord)) return rawWord;

  const w = rawWord.toLowerCase();
  if (!/[a-z]/.test(w)) return rawWord;

  const vowels: Record<string, { indep: string; dep: string }> = {
    aa: { indep: 'ஆ', dep: 'ா' },
    ee: { indep: 'ஈ', dep: 'ீ' },
    oo: { indep: 'ஊ', dep: 'ூ' },
    ai: { indep: 'ஐ', dep: 'ை' },
    au: { indep: 'ஔ', dep: 'ௌ' },
    ou: { indep: 'ஔ', dep: 'ௌ' },
    ae: { indep: 'ஏ', dep: 'ே' },
    a: { indep: 'அ', dep: '' },
    e: { indep: 'எ', dep: 'ெ' },
    i: { indep: 'இ', dep: 'ி' },
    o: { indep: 'ஒ', dep: 'ொ' },
    u: { indep: 'உ', dep: 'ு' },
  };

  const consonants: Array<[string, string]> = [
    ['ksh', 'க்ஷ'],
    ['sh', 'ஷ'],
    ['ch', 'ச'],
    ['th', 'த'],
    ['dh', 'த'],
    ['bh', 'ப'],
    ['ph', 'ஃப'],
    ['gh', 'க'],
    ['kh', 'க'],
    ['ng', 'ங்க'],
    ['nj', 'ஞ'],
    ['zh', 'ழ'],
    ['ll', 'ல்ல'],
    ['tt', 'ட்ட'],
    ['dd', 'ட்ட'],
    ['nn', 'ன்ன'],
    ['pp', 'ப்ப'],
    ['kk', 'க்க'],
    ['mm', 'ம்ம'],
    ['rr', 'ர்ர'],
    ['ss', 'ஸ்ஸ'],
    ['k', 'க'],
    ['g', 'க'],
    ['c', 'க'],
    ['j', 'ஜ'],
    ['t', 'ட'],
    ['d', 'ட'],
    ['n', 'ன'],
    ['p', 'ப'],
    ['b', 'ப'],
    ['f', 'ஃப'],
    ['m', 'ம'],
    ['y', 'ய'],
    ['r', 'ர'],
    ['l', 'ல'],
    ['v', 'வ'],
    ['w', 'வ'],
    ['s', 'ச'],
    ['h', 'ஹ'],
    ['z', 'ஸ'],
    ['q', 'க'],
    ['x', 'க்ஸ'],
  ];

  let i = 0;
  let out = '';

  const matchVowel = (pos: number): { key: string; indep: string; dep: string } | null => {
    for (const key of ['aa', 'ee', 'oo', 'ai', 'au', 'ou', 'ae', 'a', 'e', 'i', 'o', 'u']) {
      if (w.startsWith(key, pos)) {
        return { key, ...vowels[key] };
      }
    }
    return null;
  };

  const matchConsonant = (pos: number): { key: string; base: string } | null => {
    for (const [key, base] of consonants) {
      if (w.startsWith(key, pos)) {
        return { key, base };
      }
    }
    return null;
  };

  while (i < w.length) {
    const ch = w[i];
    if (!/[a-z]/.test(ch)) {
      out += rawWord[i];
      i += 1;
      continue;
    }

    const v = matchVowel(i);
    if (v) {
      out += v.indep;
      i += v.key.length;
      continue;
    }

    const c = matchConsonant(i);
    if (c) {
      i += c.key.length;
      const nextV = matchVowel(i);
      if (nextV) {
        out += c.base + nextV.dep;
        i += nextV.key.length;
      } else if (c.base.length > 1 && c.base.endsWith('்')) {
        out += c.base;
      } else {
        out += c.base + '்';
      }
      continue;
    }

    i += 1;
  }

  return out || rawWord;
}

const EXACT_CROP_TA: Record<string, string> = {
  'bajra (pearl millet) grain': 'கம்பு (பஜ்ரா) தானியம்',
  'bajra grain': 'கம்பு தானியம்',
  'moth bean (matki) grain / chuni': 'நரிப்பயறு தானியம் / சுனி',
  'moth bean grain / chuni': 'நரிப்பயறு தானியம் / சுனி',
  'moth bean grain': 'நரிப்பயறு தானியம்',
  'moth bean haulms (dry straw)': 'நரிப்பயறு கொடி (உலர் தீவனம்)',
  'moth bean haulms': 'நரிப்பயறு கொடி',
  'bajra stover / karbi (crop residue)': 'கம்பு தட்டை (பயிர் எச்சம்)',
  'bajra stover / karbi': 'கம்பு தட்டை (பயிர் எச்சம்)',
  'bajra stover': 'கம்பு தட்டை',
  'paddy straw (crop residue)': 'நெல் வைக்கோல் (பயிர் எச்சம்)',
  'paddy straw': 'நெல் வைக்கோல்',
  'sorghum / jowar kadbi (crop residue)': 'சோளத் தட்டை (பயிர் எச்சம்)',
  'sorghum / jowar kadbi': 'சோளத் தட்டை',
  'groundnut haulms (crop residue)': 'நிலக்கடலை கொடி (பயிர் எச்சம்)',
  'groundnut haulms': 'நிலக்கடலை கொடி',
  'groundnut oil cake (expeller)': 'கடலைப் பிண்ணாக்கு',
  'groundnut oil cake': 'கடலைப் பிண்ணாக்கு',
  'wheat bran / de-oiled rice bran': 'கோதுமை தவிடு / அரிசி தவிடு',
  'wheat bran': 'கோதுமை தவிடு',
  'rice bran': 'அரிசி தவிடு',
  'de-oiled rice bran': 'எண்ணெய் நீக்கிய அரிசி தவிடு',
  'co-4 / napier green fodder': 'கோ-4 / நேப்பியர் பசுந்தீவனம்',
  'napier green fodder': 'நேப்பியர் பசுந்தீவனம்',
  'area-specific mineral mixture (bis type ii)': 'தாது உப்பு கலவை (BIS வகை II)',
  'area-specific mineral mixture': 'தாது உப்பு கலவை',
  'mineral mixture': 'தாது உப்பு கலவை',
};

const CROP_WORD_TA: Record<string, string> = {
  bajra: 'கம்பு',
  pearl: 'பஜ்ரா',
  millet: 'சிறுதானியம்',
  moth: 'நரிப்பயறு',
  bean: 'பயறு',
  matki: 'நரிப்பயறு',
  maize: 'மக்காச்சோளம்',
  corn: 'மக்காச்சோளம்',
  sorghum: 'சோளம்',
  jowar: 'சோளம்',
  ragi: 'கேழ்வரகு',
  finger: 'கேழ்வரகு',
  wheat: 'கோதுமை',
  paddy: 'நெல்',
  rice: 'அரிசி',
  oats: 'ஓட்ஸ்',
  barley: 'பார்லி',
  gram: 'பயறு',
  greengram: 'பாசிப்பயறு',
  blackgram: 'உளுந்து',
  horsegram: 'கொள்ளு',
  cowpea: 'காராமணி',
  groundnut: 'நிலக்கடலை',
  peanut: 'நிலக்கடலை',
  cottonseed: 'பருத்திக்கொட்டை',
  cotton: 'பருத்தி',
  coconut: 'தேங்காய்',
  sesame: 'எள்',
  gingelly: 'எள்',
  mustard: 'கடுகு',
  sunflower: 'சூரியகாந்தி',
  soybean: 'சோயாபீன்ஸ்',
  soya: 'சோயா',
  grain: 'தானியம்',
  grains: 'தானியங்கள்',
  stover: 'தட்டை',
  karbi: 'தட்டை',
  kadbi: 'தட்டை',
  straw: 'வைக்கோல்',
  haulms: 'கொடி',
  haulm: 'கொடி',
  residue: 'எச்சம்',
  crop: 'பயிர்',
  bran: 'தவிடு',
  chuni: 'சுனி',
  husk: 'உமி',
  cake: 'பிண்ணாக்கு',
  oil: 'எண்ணெய்',
  oilcake: 'பிண்ணாக்கு',
  expeller: 'செக்கு',
  deoiled: 'எண்ணெய் நீக்கிய',
  green: 'பசும்',
  fodder: 'தீவனம்',
  forage: 'தீவனம்',
  grass: 'புல்',
  napier: 'நேப்பியர்',
  lucerne: 'குதிரைமசால்',
  alfalfa: 'குதிரைமசால்',
  guinea: 'கினி',
  azolla: 'அசோலா',
  subabul: 'சவுண்டல்',
  silage: 'ஊறுகாய் புல்',
  hay: 'உலர் புல்',
  dry: 'உலர்',
  fresh: 'புதிய',
  chopped: 'நறுக்கிய',
  crushed: 'உடைத்த',
  mixed: 'கலப்பு',
  mix: 'கலவை',
  mixture: 'கலவை',
  mineral: 'தாது உப்பு',
  minerals: 'தாது உப்பு',
  salt: 'உப்பு',
  molasses: 'வெல்லப்பாகு',
  urea: 'யூரியா',
  concentrate: 'அடர் தீவனம்',
  feed: 'தீவனம்',
  ration: 'தீவனத் திட்டம்',
  sample: 'மாதிரி',
  lot: 'தொகுப்பு',
  local: 'உள்ளூர்',
  area: 'பகுதி',
  specific: 'சார்ந்த',
  existing: 'தற்போதைய',
  morning: 'காலை',
  afternoon: 'மதிய',
  evening: 'மாலை',
  ponni: 'பொன்னி',
  samba: 'சம்பா',
  co: 'கோ',
  'co-4': 'கோ-4',
};

const ANIMAL_WORD_TA: Record<string, string> = {
  lakshmi: 'லட்சுமி',
  kaveri: 'காவேரி',
  ponni: 'பொன்னி',
  sundari: 'சுந்தரி',
  ganga: 'கங்கா',
  yamuna: 'யமுனா',
  saraswati: 'சரஸ்வதி',
  nandini: 'நந்தினி',
  kamadhenu: 'காமதேனு',
  gauri: 'கௌரி',
  meenakshi: 'மீனாட்சி',
  kalyani: 'கல்யாணி',
  radha: 'ராதா',
  seetha: 'சீதா',
  sita: 'சீதா',
  mullai: 'முல்லை',
  valli: 'வள்ளி',
  selvi: 'செல்வி',
  devi: 'தேவி',
  muthu: 'முத்து',
  karuppi: 'கருப்பி',
  karu: 'கரு',
  vellai: 'வெள்ளை',
  chella: 'செல்லா',
  mani: 'மணி',
  rani: 'ராணி',
  raja: 'ராஜா',
  bala: 'பாலா',
  anbu: 'அன்பு',
  kutti: 'குட்டி',
  tamizh: 'தமிழ்',
  parvathi: 'பார்வதி',
  gomathi: 'கோமதி',
  bhavani: 'பவானி',
  shanthi: 'சாந்தி',
  mallika: 'மல்லிகா',
  pooja: 'பூஜா',
  gita: 'கீதா',
  geetha: 'கீதா',
  latha: 'லதா',
  priya: 'பிரியா',
  cow: 'பசு',
  cattle: 'பசு',
  buffalo: 'எருமை',
  calf: 'கன்று',
  heifer: 'கிடாரி',
  bull: 'காளை',
  ox: 'எருது',
  sample: 'மாதிரி',
  dairy: 'கறவை',
};

const BREED_TA: Record<string, string> = {
  'jersey crossbred': 'ஜெர்சி கலப்பினம்',
  'jersey cross': 'ஜெர்சி கலப்பினம்',
  jersey: 'ஜெர்சி',
  murrah: 'முர்ரா எருமை',
  sahiwal: 'சாஹிவால்',
  kangayam: 'காங்கேயம்',
  umblachery: 'உம்பளாச்சேரி',
  bargur: 'பர்கூர்',
  pulikulam: 'புலிக்குளம்',
  alambadi: 'ஆலம்பாடி',
  gir: 'கிர்',
  'red sindhi': 'சிவப்பு சிந்து',
  sindhi: 'சிந்து',
  tharparkar: 'தார்பார்க்கர்',
  hf: 'ஹோல்ஸ்டீன் பிரீசியன் (HF)',
  'holstein friesian': 'ஹோல்ஸ்டீன் பிரீசியன்',
  crossbred: 'கலப்பினம்',
  surti: 'சூர்த்தி',
  mehsana: 'மெஹ்சானா',
  toda: 'தோடா',
  local: 'நாட்டு இனம்',
  indigenous: 'நாட்டு இனம்',
};

function translateByDictionary(
  text: string,
  wordMap: Record<string, string>,
  fallbackTransliterate = true
): string {
  if (!text) return text;
  // Preserve code patterns like (COW-101)
  return text
    .split(/(\s+|\/|,|\(|\)|—|-|:)/)
    .map((token) => {
      if (!token || /^(\s+|\/|,|\(|\)|—|-|:)$/.test(token)) return token;
      if (HAS_TAMIL_RE.test(token)) return token;
      if (/^[A-Z]{2,5}-\d+$/i.test(token)) return token;
      const lower = token.toLowerCase();
      if (wordMap[lower]) return wordMap[lower];
      if (fallbackTransliterate) return transliterateWordToTamil(token);
      return token;
    })
    .join('');
}

export function localizeCropName(
  name: string,
  lang: Language,
  referenceKey?: string
): string {
  if (lang !== 'ta' || !name) return name;

  // If saved earlier as "English Name (Tamil Name)", extract Tamil portion cleanly
  const parenTamilMatch = name.match(/\(([\u0B80-\u0BFF][^)]*)\)\s*$/);
  if (parenTamilMatch) {
    return parenTamilMatch[1].trim();
  }

  if (HAS_TAMIL_RE.test(name) && !/[A-Za-z]/.test(name)) {
    return name;
  }

  const normalized = name.trim().toLowerCase();
  if (EXACT_CROP_TA[normalized]) {
    return EXACT_CROP_TA[normalized];
  }

  if (referenceKey) {
    const preset = REFERENCE_INGREDIENTS.find((p) => p.key === referenceKey);
    if (
      preset &&
      (preset.nameEn.toLowerCase() === normalized ||
        normalized.startsWith(preset.nameEn.split('(')[0].trim().toLowerCase()))
    ) {
      return preset.nameTa;
    }
  }

  return translateByDictionary(name, CROP_WORD_TA, true);
}

export function localizeAnimalName(name: string, lang: Language): string {
  if (lang !== 'ta' || !name) return name;
  if (HAS_TAMIL_RE.test(name) && !/[A-Za-z]/.test(name)) {
    return name;
  }
  return translateByDictionary(name, ANIMAL_WORD_TA, true);
}

export function localizeBreed(breed: string, lang: Language): string {
  if (lang !== 'ta' || !breed) return breed;
  const lower = breed.trim().toLowerCase();
  if (BREED_TA[lower]) return BREED_TA[lower];
  return translateByDictionary(breed, { ...BREED_TA, ...ANIMAL_WORD_TA }, true);
}

export function localizeVariety(variety: string, lang: Language): string {
  if (lang !== 'ta' || !variety) return variety;
  let out = variety
    .replace(/Sample Lot/gi, 'மாதிரி தொகுப்பு')
    .replace(/Chopped Dry Karbi/gi, 'நறுக்கிய உலர் தட்டை')
    .replace(/Ponni Dry Straw/gi, 'பொன்னி உலர் வைக்கோல்')
    .replace(/Expeller Cake/gi, 'செக்கு பிண்ணாக்கு')
    .replace(/Fresh 45-Day Cut/gi, 'புதிய 45-நாள் அறுவடை')
    .replace(/Fresh Chopped \(45-day cut\)/gi, 'புதிய நறுக்கிய (45-நாள் அறுவடை)')
    .replace(/Sun-dried Vine Residue/gi, 'வெயிலில் உலர்ந்த கொடி')
    .replace(/Sun-Cured Haulms/gi, 'வெயிலில் உலர்ந்த கொடி')
    .replace(/Standard Mill Bran/gi, 'ஆலை தவிடு')
    .replace(/Chelated\/Standard/gi, 'கீலேட்டட் / சாதாரணம்')
    .replace(/Type II/gi, 'வகை II')
    .replace(/Local Arid/gi, 'உள்ளூர் வறண்ட இரகம்')
    .replace(/Local/gi, 'உள்ளூர்');

  return translateByDictionary(out, CROP_WORD_TA, false);
}

export function localizeCropCategory(category: CropCategory, lang: Language): string {
  if (lang !== 'ta') {
    const en: Record<CropCategory, string> = {
      bajra: 'Bajra',
      moth_bean: 'Moth Bean',
      crop_residue: 'Crop Residue',
      concentrate: 'Concentrate',
      green_fodder: 'Green Fodder',
      mineral: 'Mineral',
    };
    return en[category] || category;
  }
  const ta: Record<CropCategory, string> = {
    bajra: 'கம்பு',
    moth_bean: 'நரிப்பயறு',
    crop_residue: 'பயிர் எச்சம்',
    concentrate: 'அடர் தீவனம்',
    green_fodder: 'பசுந்தீவனம்',
    mineral: 'தாது உப்பு',
  };
  return ta[category] || category;
}

export function localizeStorageCondition(cond: StorageCondition, lang: Language): string {
  if (lang !== 'ta') {
    const en: Record<StorageCondition, string> = {
      sealed_bags: 'Sealed Woven Bags / Dry Bin',
      dry_ventilated: 'Dry Ventilated Room',
      open_shed: 'Open Covered Shed',
      damp_risk: 'Damp / High Humidity Area',
    };
    return en[cond] || cond;
  }
  const ta: Record<StorageCondition, string> = {
    sealed_bags: 'மூடிய சாக்குப்பைகள் / உலர் தொட்டி',
    dry_ventilated: 'உலர் காற்றோட்ட அறை',
    open_shed: 'திறந்த கூரைக் கொட்டகை',
    damp_risk: 'ஈரப்பத அபாயப் பகுதி',
  };
  return ta[cond] || cond;
}

export function localizeObservedQuality(q: ObservedQuality, lang: Language): string {
  if (lang !== 'ta') {
    const en: Record<ObservedQuality, string> = {
      good: 'Good',
      fair: 'Fair',
      musty_risk: 'Musty / Damp Risk',
      spoiled: 'Spoiled / Blocked',
    };
    return en[q] || q;
  }
  const ta: Record<ObservedQuality, string> = {
    good: 'நல்லது',
    fair: 'சுமார்',
    musty_risk: 'பூஞ்சை / ஈரப்பத அபாயம்',
    spoiled: 'கெட்டுப்போனது (தடை)',
  };
  return ta[q] || q;
}

export function localizeMoistureSource(src: MoistureSource, lang: Language): string {
  if (lang !== 'ta') return src.replace('_', ' ');
  const ta: Record<MoistureSource, string> = {
    user_entered: 'பயனர் பதிவு செய்தது',
    simulated_sensor: 'மாதிரி சென்சார் அளவீடு',
    hardware_sensor: 'வன்பொருள் சென்சார் அளவீடு',
    reference_default: 'அடிப்படைத் தரவு மதிப்பு',
  };
  return ta[src] || src;
}

export function localizeNutrientBasis(
  nutrientSource: NutrientSource,
  rawLabel: string,
  lang: Language
): string {
  if (lang !== 'ta') return rawLabel;
  if (nutrientSource === 'MANUAL_LAB') return 'ஆய்வக / பயனர் பதிவு மதிப்பு';
  if (nutrientSource === 'SENSOR_PLUS_REFERENCE') {
    return 'ஈரப்பத சென்சார் + ICAR (2013) மதிப்பீடு';
  }
  if (rawLabel.toLowerCase().includes('sample')) {
    return 'மாதிரி தரவு · ICAR (2013) மதிப்பீடு';
  }
  return 'ICAR (2013) அடிப்படை மதிப்பீடு';
}

export function localizeSpecies(species: AnimalSpecies, lang: Language): string {
  if (lang !== 'ta') return species === 'buffalo' ? 'Buffalo' : 'Cattle';
  return species === 'buffalo' ? 'எருமை' : 'பசு (கால்நடை)';
}

export function localizeSex(sex: AnimalSex, lang: Language): string {
  if (lang !== 'ta') return sex === 'female' ? 'Female' : 'Male';
  return sex === 'female' ? 'பெண்' : 'ஆண்';
}

export function localizeLactationStage(stage: LactationStage, lang: Language): string {
  if (lang !== 'ta') {
    const en: Record<LactationStage, string> = {
      early: 'Early Lactation',
      mid: 'Mid Lactation',
      late: 'Late Lactation',
      dry: 'Dry Period',
      heifer: 'Growing Heifer',
    };
    return en[stage] || stage;
  }
  const ta: Record<LactationStage, string> = {
    early: 'ஆரம்ப கறவை',
    mid: 'நடு கறவை',
    late: 'கடைசி கறவை',
    dry: 'வறண்ட காலம்',
    heifer: 'வளரும் கிடாரி',
  };
  return ta[stage] || stage;
}

export function localizePregnancyStatus(status: PregnancyStatus, lang: Language): string {
  if (lang !== 'ta') {
    const en: Record<PregnancyStatus, string> = {
      non_pregnant: 'Non-Pregnant',
      early_mid: 'Early / Mid Pregnancy',
      late_trimester: 'Late Pregnancy (7–9 mo)',
    };
    return en[status] || status;
  }
  const ta: Record<PregnancyStatus, string> = {
    non_pregnant: 'சினை இல்லை',
    early_mid: 'ஆரம்ப / நடு சினை (1–6 மாதம்)',
    late_trimester: 'கடைசி சினை காலம் (7–9 மாதம்)',
  };
  return ta[status] || status;
}

export function localizeHealthStatus(status: AnimalHealthStatus, lang: Language): string {
  if (lang !== 'ta') {
    const en: Record<AnimalHealthStatus, string> = {
      healthy: 'Healthy',
      recovering: 'Recovering',
      under_observation: 'Under Observation',
    };
    return en[status] || status;
  }
  const ta: Record<AnimalHealthStatus, string> = {
    healthy: 'ஆரோக்கியமானது',
    recovering: 'குணமடைகிறது',
    under_observation: 'மருத்துவ கண்காணிப்பு',
  };
  return ta[status] || status;
}

export function localizeTransactionType(
  type: InventoryTransaction['type'],
  lang: Language
): string {
  if (lang !== 'ta') return type.replace('_', ' ');
  const ta: Record<InventoryTransaction['type'], string> = {
    opening: 'தொடக்க இருப்பு',
    purchase: 'கொள்முதல்',
    batch_preparation: 'தீவனத் தயாரிப்பு கழிவு',
    adjustment: 'சரிசெய்தல்',
  };
  return ta[type] || type;
}

export function localizePlanName(planName: string, lang: Language): string {
  if (lang !== 'ta' || !planName) return planName;
  if (HAS_TAMIL_RE.test(planName) && !/[A-Za-z]/.test(planName)) return planName;

  let out = planName
    .replace(/Sample Balanced Bajra-Moth Ration/gi, 'மாதிரி சமச்சீர் கம்பு-நரிப்பயறு தீவனத் திட்டம்')
    .replace(/Balanced Dairy Ration/gi, 'சமச்சீர் கறவைத் தீவனத் திட்டம்')
    .replace(/Feed Plan/gi, 'தீவனத் திட்டம்')
    .replace(/Ration/gi, 'தீவனத் திட்டம்')
    .replace(/Sample/gi, 'மாதிரி');

  return translateByDictionary(out, { ...CROP_WORD_TA, ...ANIMAL_WORD_TA }, true);
}

export function localizeReportTitle(title: string, lang: Language): string {
  if (lang !== 'ta' || !title) return title;
  let out = title
    .replace(/Feed Report/gi, 'தீவன அறிக்கை')
    .replace(/Feed Plan/gi, 'தீவனத் திட்டம்')
    .replace(/Ration/gi, 'தீவனத் திட்டம்')
    .replace(/\(Sample\)/gi, '(மாதிரி)');
  return translateByDictionary(out, { ...ANIMAL_WORD_TA, ...CROP_WORD_TA }, true);
}

export function localizeTimeSlotLabel(timeLabel: string, lang: Language): string {
  if (lang !== 'ta') return timeLabel;
  return timeLabel
    .replace(/05:30 AM – 07:00 AM/g, 'காலை 05:30 – 07:00')
    .replace(/12:30 PM – 02:00 PM/g, 'மதியம் 12:30 – 02:00')
    .replace(/05:30 PM – 07:30 PM/g, 'மாலை 05:30 – 07:30');
}

export function localizeNutrientGapLabel(nutrient: string, lang: Language): string {
  if (lang !== 'ta') return nutrient;
  const lower = nutrient.toLowerCase();
  if (lower.includes('dry matter')) return 'உலர் பொருள் உட்கொள்ளல் (DMI)';
  if (lower.includes('energy')) return 'வளர்சிதை மாற்ற ஆற்றல் (ME)';
  if (lower.includes('crude protein') || lower.includes('protein')) return 'கச்சா புரதம் (CP)';
  if (lower.includes('calcium')) return 'கால்சியம் (Ca)';
  if (lower.includes('phosphorus')) return 'பாஸ்பரஸ் (P)';
  return nutrient;
}

export function localizeGapUnit(unit: string, lang: Language): string {
  // Keep SI units intact (`kg`, `g`, `MJ`), translate only word `/day` -> `/நாள்`
  if (lang !== 'ta') return unit;
  return unit.replace('/day', '/நாள்');
}

export function localizeCropNotes(notes: string, lang: Language): string {
  if (lang !== 'ta' || !notes) return notes;
  const n = notes.toLowerCase();
  if (n.includes('pearl millet grain in woven sacks')) {
    return 'மாதிரி தரவு: சாக்குப்பைகளில் சேமிக்கப்பட்ட சுத்தமான உலர் கம்பு தானியம்.';
  }
  if (n.includes('arid pulse grain for protein')) {
    return 'மாதிரி தரவு: புரதச் சத்துக்கான வறட்சி தாங்கும் நரிப்பயறு தானியம்.';
  }
  if (n.includes('primary dry cereal stover')) {
    return 'மாதிரி தரவு: அறுவடையிலிருந்து பெறப்பட்ட உலர் கம்பு தட்டை.';
  }
  if (n.includes('clean stacked dry rice straw')) {
    return 'மாதிரி தரவு: சுத்தமாக அடுக்கப்பட்ட உலர் நெல் வைக்கோல்.';
  }
  if (n.includes('local oil mill cake')) {
    return 'மாதிரி தரவு: அதிக பால் உற்பத்திக்குப் பயன்படும் கடலைப் பிண்ணாக்கு.';
  }
  if (n.includes('fresh farm-cut green fodder')) {
    return 'மாதிரி தரவு: பண்ணையில் அறுவடை செய்யப்பட்ட புதிய பசுந்தீவனம்.';
  }
  if (n.includes('essential ca/p')) {
    return 'மாதிரி தரவு: கால்சியம், பாஸ்பரஸ் மற்றும் நுண் தாது உப்பு கலவை.';
  }
  return notes;
}

export function localizeTransactionNote(note: string, lang: Language): string {
  if (lang !== 'ta' || !note) return note;
  const n = note.toLowerCase();
  if (n === 'sample demo opening stock') return 'மாதிரி டெமோ தொடக்க இருப்பு';
  if (n === 'local mandi restock') return 'உள்ளூர் சந்தை கொள்முதல்';
  if (n.startsWith('initial stock')) return note.replace(/Initial stock/i, 'தொடக்க இருப்பு');
  if (n.startsWith('prepared')) {
    const m = note.match(/Prepared\s+(\d+)-day batch\s+\((.+)\)/i);
    if (m) {
      return `${m[1]}-நாள் தொகுப்பு தயாரிக்கப்பட்டது (${localizePlanName(m[2], lang)})`;
    }
    return note.replace(/Prepared/i, 'தயாரிக்கப்பட்டது');
  }
  return note;
}

export function localizeExistingDietLabel(label: string, lang: Language): string {
  if (lang !== 'ta' || !label) return label;
  return translateByDictionary(label, CROP_WORD_TA, true);
}

export function localizeFarmDisplay(text: string, lang: Language): string {
  if (lang !== 'ta' || !text) return text;
  if (text === 'Smallholder Dairy Farm') return 'சிறு பால் பண்ணை';
  if (text === 'Demo Sample Dairy Farm') return 'டெமோ மாதிரி பால் பண்ணை';
  return text;
}

export function localizePresetNotes(key: string, fallbackEn: string, lang: Language): string {
  if (lang !== 'ta') return fallbackEn;
  const map: Record<string, string> = {
    bajra_grain: 'அதிக ஆற்றல் தரும் உள்ளூர் தானியம்; கொரகொரப்பாக உடைத்து கொடுக்கவும். உலர் பொருளில் 45% வரை மட்டுமே சேர்க்கவும்.',
    moth_bean_grain: 'வறட்சியைத் தாங்கும் புரதச் சத்து நிறைந்த பயறு. ஊறவைத்து அல்லது உடைத்து கொடுக்கவும்; உலர் பொருளில் 30% வரை சேர்க்கவும்.',
    moth_bean_haulms: 'தானிய வைக்கோலை விட அதிக புரதம் மற்றும் கால்சியம் கொண்ட பயறு வகை உலர் தீவனம்.',
    bajra_stover: 'அடிப்படை உலர் தீவனம். தீவனம் வீணாவதைத் தவிர்க்க 2–3 cm அளவில் நறுக்கிக் கொடுக்கவும்.',
    paddy_straw: 'குறைந்த புரதச்சத்து கொண்ட உலர் தீவனம். எப்போதும் புரதத் தீவனம் மற்றும் தாது உப்பு கலவையுடன் சேர்த்து வழங்கவும்.',
    sorghum_kadbi: 'நடுத்தர தர உலர் தட்டை; நச்சு அபாயத்தைத் தவிர்க்க முற்றிய பயிரை மட்டுமே பயன்படுத்தவும்.',
    groundnut_haulms: 'புரதம் மற்றும் கால்சியம் நிறைந்த பயிர் எச்சம்; மண் மற்றும் பூஞ்சை இல்லாமல் சரிபார்க்கவும்.',
    groundnut_cake: 'அதிக புரதச்சத்து கொண்ட பிண்ணாக்கு; பூஞ்சை (அஃப்ளாடாக்சின்) தவிர்க்க உலர் மூடிய பைகளில் சேமிக்கவும்.',
    wheat_bran: 'பாஸ்பரஸ் நிறைந்த சுவையான தவிடு; கால்சியம் அதிகமுள்ள தீவனங்களுடன் சமநிலைப்படுத்த உதவுகிறது.',
    green_fodder_co4: 'புதிய சத்தான பசுந்தீவனம்; அறுவடை செய்த 24 மணி நேரத்திற்குள் கொடுக்கவும்.',
    mineral_mixture: 'கால்சியம், பாஸ்பரஸ் மற்றும் நுண் தாது உப்பு சமநிலைக்கு அவசியம் (50–120 g/நாள்). உலர் பொருளில் 2.5% மிகாமல் சேர்க்கவும்.',
  };
  return map[key] || fallbackEn;
}

export function localizeWarningText(text: string, lang: Language): string {
  if (lang !== 'ta' || !text) return text;
  if (text.includes('sample/demo dataset')) {
    return 'மாதிரி / டெமோ தரவுத்தொகுப்பைப் பயன்படுத்தி உருவாக்கப்பட்டது.';
  }
  if (text.startsWith('Assumed defaults for:')) {
    const rest = text.replace('Assumed defaults for:', '').trim();
    return `இயல்புநிலை மதிப்புகள் பயன்படுத்தப்பட்டவை: ${rest}`;
  }
  return text;
}

export function localizeCitationText(text: string, lang: Language): string {
  if (lang !== 'ta' || !text) return text;
  if (text.toLowerCase().includes('icar')) {
    return text.replace(
      /ICAR \(2013\) Nutrient Requirements of Cattle and Buffalo/gi,
      'ICAR (2013) பசு மற்றும் எருமைக்கான ஊட்டச்சத்து தேவைகள்'
    );
  }
  return text;
}

export function localizeOptimizationText(text: string, lang: Language): string {
  if (lang !== 'ta' || !text) return text;

  const optimalMatch = text.match(
    /Optimal least-cost ration found at ₹([\d.]+)\/day \(₹([\d.]+) under your ₹([\d.]+)\/day budget\)\./
  );
  if (optimalMatch) {
    return `சிறந்த குறைந்த செலவு தீவனத் திட்டம் ₹${optimalMatch[1]}/நாள் என்ற அளவில் உருவாக்கப்பட்டது (உங்கள் ₹${optimalMatch[3]}/நாள் பட்ஜெட்டை விட ₹${optimalMatch[2]} குறைவு).`;
  }

  const overBudgetMatch = text.match(
    /No nutritionally valid ration is feasible within ₹([\d.]+)\/day\. Minimum feasible daily cost is ₹([\d.]+)\/day\./
  );
  if (overBudgetMatch) {
    return `₹${overBudgetMatch[1]}/நாள் பட்ஜெட்டிற்குள் ஊட்டச்சத்து நிறைந்த தீவனத் திட்டம் சாத்தியமில்லை. குறைந்தபட்ச சாத்தியமான தினசரி செலவு ₹${overBudgetMatch[2]}/நாள் ஆகும்.`;
  }

  const shortfallMatch = text.match(
    /Daily budget shortfall of ₹([\d.]+)\/day against ICAR requirements \(([\d.]+) g CP, ([\d.]+) MJ ME, ([\d.]+) g Ca\)\./
  );
  if (shortfallMatch) {
    return `ICAR தேவைகளுக்கு (${shortfallMatch[2]} g கச்சா புரதம், ${shortfallMatch[3]} MJ ஆற்றல், ${shortfallMatch[4]} g கால்சியம்) தினசரி பட்ஜெட்டில் ₹${shortfallMatch[1]}/நாள் பற்றாக்குறை உள்ளது.`;
  }

  const increaseBudgetMatch = text.match(
    /Increase daily budget to at least ₹([\d.]+)\/day to satisfy all protein, energy, and mineral requirements\./
  );
  if (increaseBudgetMatch) {
    return `அனைத்து புரதம், ஆற்றல் மற்றும் தாது தேவைகளை பூர்த்தி செய்ய தினசரி பட்ஜெட்டை குறைந்தபட்சம் ₹${increaseBudgetMatch[1]}/நாள் ஆக உயர்த்தவும்.`;
  }

  const stockBatchMatch = text.match(
    /Available ingredient stock is insufficient to sustain a valid (\d+)-day batch\./
  );
  if (stockBatchMatch) {
    return `${stockBatchMatch[1]}-நாள் தொகுப்புக்கு தேவையான மூலப்பொருள் இருப்பு போதுமானதாக இல்லை.`;
  }

  const needStockMatch = text.match(
    /^(.+?): needs ([\d.]+) kg for (\d+)-day batch \(stock insufficient\)$/
  );
  if (needStockMatch) {
    return `${localizeCropName(needStockMatch[1], lang)}: ${needStockMatch[3]}-நாள் தொகுப்புக்கு ${needStockMatch[2]} kg தேவை (இருப்பு போதாது)`;
  }

  const reduceBatchMatch = text.match(
    /Reduce the batch preparation period \(currently (\d+) days\) or restock low ingredients in Inventory Management\./
  );
  if (reduceBatchMatch) {
    return `தயாரிப்பு நாட்களைக் குறைக்கவும் (தற்போது ${reduceBatchMatch[1]} நாட்கள்) அல்லது சரக்கு மேலாண்மையில் குறைந்த பொருட்களை நிரப்பவும்.`;
  }

  const minStockCostMatch = text.match(
    /Minimum daily cost with adequate stock would be ₹([\d.]+)\/day\./
  );
  if (minStockCostMatch) {
    return `போதுமான இருப்பு இருந்தால் குறைந்தபட்ச தினசரி செலவு ₹${minStockCostMatch[1]}/நாள் ஆகும்.`;
  }

  if (text.includes('No safe, in-stock ingredients')) {
    return 'கணக்கீட்டிற்கு பாதுகாப்பான மற்றும் இருப்பிலுள்ள மூலப்பொருட்கள் எதுவும் தேர்ந்தெடுக்கப்படவில்லை.';
  }
  if (text.includes('Restock depleted ingredients')) {
    return 'சரக்கு மேலாண்மையில் தீர்ந்த மூலப்பொருட்களை மீண்டும் நிரப்பவும் அல்லது பாதுகாப்பானவற்றைத் தேர்ந்தெடுக்கவும்.';
  }
  if (text.includes('No nutritionally valid feed mixture exists')) {
    return 'தற்போது தேர்ந்தெடுக்கப்பட்ட மூலப்பொருட்கள் மற்றும் பாதுகாப்பு வரம்புகளுடன் ஊட்டச்சத்து நிறைந்த கலவை சாத்தியமில்லை.';
  }
  if (text.includes('Or add lower-cost crop residues')) {
    return 'அல்லது அடர் தீவனச் செலவைக் குறைக்க குறைந்த விலை பயிர் எச்சங்கள் / பசுந்தீவனத்தைச் சேர்க்கவும்.';
  }
  if (text.includes('Minimum forage/roughage requirement')) {
    return 'குறைந்தபட்ச உலர்/பசுந்தீவனத் தேவை பூர்த்தியாகவில்லை — நார்ச்சத்து தீவனம் எதுவும் தேர்ந்தெடுக்கப்படவில்லை.';
  }
  if (text.includes('Crude Protein deficit')) {
    return 'கச்சா புரதப் பற்றாக்குறை: தேர்ந்தெடுத்த பொருட்கள் தேவையான அளவு புரதத்தை அளிக்கவில்லை.';
  }
  if (text.includes('Mineral deficit')) {
    return 'தாது உப்புப் பற்றாக்குறை: கால்சியம் மற்றும் பாஸ்பரஸ் தேவைக்கு தாது உப்பு கலவை சேர்க்க வேண்டும்.';
  }
  if (text.includes('Metabolizable Energy deficit')) {
    return 'ஆற்றல் பற்றாக்குறை: தேர்ந்தெடுத்த பொருட்கள் தேவையான அளவு ஆற்றலை (MJ) அளிக்கவில்லை.';
  }
  if (text.includes('Include a crop residue')) {
    return 'பயிர் எச்சம் (கம்பு தட்டை, நெல் வைக்கோல்) அல்லது பசுந்தீவனம் சேர்க்கவும்.';
  }
  if (text.includes('Include a protein-dense feed')) {
    return 'நரிப்பயறு அல்லது கடலைப் பிண்ணாக்கு போன்ற புரதம் நிறைந்த தீவனத்தைச் சேர்க்கவும்.';
  }
  if (text.includes('Include Area-Specific Mineral Mixture')) {
    return 'தாது உப்பு கலவை (BIS வகை II) அல்லது பயறு வகை கொடிகளைச் சேர்க்கவும்.';
  }
  if (text.includes('Include energy-dense Bajra grain')) {
    return 'ஆற்றல் நிறைந்த கம்பு தானியம் அல்லது அடர் தீவனத்தைச் சேர்க்கவும்.';
  }
  if (text.includes('Total roughage or concentrate stock')) {
    return 'தேர்ந்தெடுத்த நாட்களுக்கான மொத்த உலர் அல்லது அடர் தீவன இருப்பு போதாது.';
  }
  if (text.includes('Ensure at least one dry roughage')) {
    return 'குறைந்தது ஒரு உலர்/பசுந்தீவனம், ஒரு தானியம் (கம்பு), ஒரு புரதத் தீவனம் (நரிப்பயறு/பிண்ணாக்கு) மற்றும் தாது உப்பு கலவையைத் தேர்ந்தெடுக்கவும்.';
  }

  return text;
}

