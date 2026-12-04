import { CropCategory, CropNutrientsDM, ObservedQuality } from './types';

export interface ReferenceIngredientPreset {
  key: string;
  nameEn: string;
  nameTa: string;
  nameHi: string;
  category: CropCategory;
  defaultVariety: string;
  defaultMoisturePct: number;
  safeMaxMoisturePct: number;
  warningMoisturePct: number;
  defaultPricePerKg: number;
  isRoughage: boolean;
  sourceReference: string;
  nutrientsDM: CropNutrientsDM;
  notesEn: string;
}

export const REFERENCE_INGREDIENTS: ReferenceIngredientPreset[] = [
  {
    key: 'bajra_grain',
    nameEn: 'Bajra (Pearl Millet) Grain',
    nameTa: 'கம்பு (பஜ்ரா) தானியம்',
    nameHi: 'बाजरा दाना',
    category: 'bajra',
    defaultVariety: 'Co (Cu) 9 / HHB 67',
    defaultMoisturePct: 11.5,
    safeMaxMoisturePct: 12.5,
    warningMoisturePct: 14.0,
    defaultPricePerKg: 26,
    isRoughage: false,
    sourceReference: 'ICAR (2013) Table 5.2 · Feedipedia Pearl Millet Grain',
    nutrientsDM: {
      cpPct: 11.4,
      tdnPct: 78.0,
      meMjPerKg: 11.8,
      ndfPct: 18.2,
      cfPct: 2.8,
      caPct: 0.05,
      pPct: 0.34,
      maxInclusionPctDM: 45,
    },
    notesEn: 'High-energy local cereal grain; crush/coarsely grind before feeding. Limit to <=45% ration DM to avoid rumen acidosis.',
  },
  {
    key: 'moth_bean_grain',
    nameEn: 'Moth Bean (Matki) Grain / Chuni',
    nameTa: 'நரிப்பயறு தானியம் / சுனி',
    nameHi: 'मोठ दाना / चुनी',
    category: 'moth_bean',
    defaultVariety: 'RMO-40 / Local Arid',
    defaultMoisturePct: 10.5,
    safeMaxMoisturePct: 12.0,
    warningMoisturePct: 13.5,
    defaultPricePerKg: 48,
    isRoughage: false,
    sourceReference: 'ICAR (2013) · CAZRI Arid Legume Feed Tables',
    nutrientsDM: {
      cpPct: 23.8,
      tdnPct: 74.5,
      meMjPerKg: 11.2,
      ndfPct: 24.0,
      cfPct: 5.5,
      caPct: 0.22,
      pPct: 0.42,
      maxInclusionPctDM: 30,
    },
    notesEn: 'Valuable drought-adapted protein concentrate. Soak or coarsely crack to improve digestibility; limit to <=30% ration DM.',
  },
  {
    key: 'moth_bean_haulms',
    nameEn: 'Moth Bean Haulms (Dry Straw)',
    nameTa: 'நரிப்பயறு கொடி / உலர் தீவனம்',
    nameHi: 'मोठ भूसा (सूखा चारा)',
    category: 'moth_bean',
    defaultVariety: 'Sun-dried Vine Residue',
    defaultMoisturePct: 10.0,
    safeMaxMoisturePct: 14.0,
    warningMoisturePct: 16.5,
    defaultPricePerKg: 9,
    isRoughage: true,
    sourceReference: 'CAZRI / ICAR Arid Forage & Legume Straw Data',
    nutrientsDM: {
      cpPct: 10.6,
      tdnPct: 54.0,
      meMjPerKg: 8.1,
      ndfPct: 54.0,
      cfPct: 28.5,
      caPct: 1.15,
      pPct: 0.18,
      maxInclusionPctDM: 55,
    },
    notesEn: 'Leguminous dry roughage much richer in protein and calcium than cereal straws.',
  },
  {
    key: 'bajra_stover',
    nameEn: 'Bajra Stover / Karbi (Crop Residue)',
    nameTa: 'கம்பு தட்டை (பயிர் எச்சம்)',
    nameHi: 'बाजरा कड़बी (फसल अवशेष)',
    category: 'crop_residue',
    defaultVariety: 'Chopped Dry Karbi',
    defaultMoisturePct: 11.0,
    safeMaxMoisturePct: 15.0,
    warningMoisturePct: 18.0,
    defaultPricePerKg: 5.5,
    isRoughage: true,
    sourceReference: 'ICAR (2013) · NDDB Dry Roughage Composition',
    nutrientsDM: {
      cpPct: 4.2,
      tdnPct: 47.0,
      meMjPerKg: 7.0,
      ndfPct: 69.5,
      cfPct: 34.0,
      caPct: 0.38,
      pPct: 0.12,
      maxInclusionPctDM: 60,
    },
    notesEn: 'Primary basal dry roughage. Chaff to 2–3 cm pieces to reduce wastage and improve intake.',
  },
  {
    key: 'paddy_straw',
    nameEn: 'Paddy Straw (Crop Residue)',
    nameTa: 'நெல் வைக்கோல் (பயிர் எச்சம்)',
    nameHi: 'धान का पुआल (फसल अवशेष)',
    category: 'crop_residue',
    defaultVariety: 'Ponni / Samba Dry Straw',
    defaultMoisturePct: 11.5,
    safeMaxMoisturePct: 15.0,
    warningMoisturePct: 18.0,
    defaultPricePerKg: 5.0,
    isRoughage: true,
    sourceReference: 'ICAR (2013) Table 5.1 · Feedipedia Rice Straw',
    nutrientsDM: {
      cpPct: 3.8,
      tdnPct: 43.5,
      meMjPerKg: 6.5,
      ndfPct: 71.0,
      cfPct: 35.2,
      caPct: 0.26,
      pPct: 0.09,
      maxInclusionPctDM: 55,
    },
    notesEn: 'Low-protein, high-silica basal roughage. Always pair with protein source and mineral mixture.',
  },
  {
    key: 'sorghum_kadbi',
    nameEn: 'Sorghum / Jowar Kadbi (Crop Residue)',
    nameTa: 'சோளத் தட்டை (பயிர் எச்சம்)',
    nameHi: 'ज्वार कड़बी (फसल अवशेष)',
    category: 'crop_residue',
    defaultVariety: 'Co-FS / Local Dry Kadbi',
    defaultMoisturePct: 11.5,
    safeMaxMoisturePct: 15.0,
    warningMoisturePct: 18.0,
    defaultPricePerKg: 6.0,
    isRoughage: true,
    sourceReference: 'ICAR (2013) · Feedipedia Sorghum Stover',
    nutrientsDM: {
      cpPct: 4.8,
      tdnPct: 50.0,
      meMjPerKg: 7.5,
      ndfPct: 66.0,
      cfPct: 32.5,
      caPct: 0.35,
      pPct: 0.14,
      maxInclusionPctDM: 60,
    },
    notesEn: 'Medium-quality dry cereal stover; ensure crop was mature before harvest to avoid HCN risk.',
  },
  {
    key: 'groundnut_haulms',
    nameEn: 'Groundnut Haulms (Crop Residue)',
    nameTa: 'நிலக்கடலை கொடி (பயிர் எச்சம்)',
    nameHi: 'मूंगफली भूसा (फसल अवशेष)',
    category: 'crop_residue',
    defaultVariety: 'TMV-7 Sun-Cured Haulms',
    defaultMoisturePct: 11.0,
    safeMaxMoisturePct: 14.0,
    warningMoisturePct: 16.5,
    defaultPricePerKg: 10.5,
    isRoughage: true,
    sourceReference: 'ICAR (2013) · Feedipedia Groundnut Haulms',
    nutrientsDM: {
      cpPct: 11.2,
      tdnPct: 56.0,
      meMjPerKg: 8.4,
      ndfPct: 48.5,
      cfPct: 26.0,
      caPct: 1.32,
      pPct: 0.19,
      maxInclusionPctDM: 50,
    },
    notesEn: 'Protein- and calcium-rich leguminous crop residue; inspect carefully for soil/mould contamination.',
  },
  {
    key: 'groundnut_cake',
    nameEn: 'Groundnut Oil Cake (Expeller)',
    nameTa: 'கடலைப் பிண்ணாக்கு',
    nameHi: 'मूंगफली की खली',
    category: 'concentrate',
    defaultVariety: 'Expeller Cake',
    defaultMoisturePct: 9.0,
    safeMaxMoisturePct: 11.0,
    warningMoisturePct: 12.5,
    defaultPricePerKg: 46.0,
    isRoughage: false,
    sourceReference: 'ICAR (2013) Table 5.3 · NDDB Oilseed Cakes',
    nutrientsDM: {
      cpPct: 43.0,
      tdnPct: 79.0,
      meMjPerKg: 11.9,
      ndfPct: 19.5,
      cfPct: 8.5,
      caPct: 0.22,
      pPct: 0.62,
      maxInclusionPctDM: 25,
    },
    notesEn: 'Concentrated bypass/degradable protein supplement; store in dry sealed bags to prevent aflatoxin.',
  },
  {
    key: 'wheat_bran',
    nameEn: 'Wheat Bran / De-oiled Rice Bran',
    nameTa: 'கோதுமை தவிடு',
    nameHi: 'गेहूं का चोकर',
    category: 'concentrate',
    defaultVariety: 'Standard Mill Bran',
    defaultMoisturePct: 11.0,
    safeMaxMoisturePct: 12.5,
    warningMoisturePct: 14.0,
    defaultPricePerKg: 24.0,
    isRoughage: false,
    sourceReference: 'ICAR (2013) Table 5.2 · Feedipedia Wheat Bran',
    nutrientsDM: {
      cpPct: 15.2,
      tdnPct: 68.0,
      meMjPerKg: 10.2,
      ndfPct: 41.0,
      cfPct: 10.8,
      caPct: 0.14,
      pPct: 1.05,
      maxInclusionPctDM: 30,
    },
    notesEn: 'Palatable phosphorus-rich bran that balances high-calcium leguminous fodders.',
  },
  {
    key: 'green_fodder_co4',
    nameEn: 'CO-4 / Napier Green Fodder',
    nameTa: 'கோ-4 / நேப்பியர் பசுந்தீவனம்',
    nameHi: 'नेपियर हरा चारा (CO-4)',
    category: 'green_fodder',
    defaultVariety: 'Fresh Chopped (45-day cut)',
    defaultMoisturePct: 79.0,
    safeMaxMoisturePct: 84.0,
    warningMoisturePct: 88.0,
    defaultPricePerKg: 3.2,
    isRoughage: true,
    sourceReference: 'TNAU / ICAR Green Forage Composition',
    nutrientsDM: {
      cpPct: 9.8,
      tdnPct: 56.0,
      meMjPerKg: 8.4,
      ndfPct: 63.0,
      cfPct: 30.0,
      caPct: 0.44,
      pPct: 0.28,
      maxInclusionPctDM: 55,
    },
    notesEn: 'Fresh succulent fodder (~21% DM); feed within 24 hours of harvest to prevent wilting heat.',
  },
  {
    key: 'mineral_mixture',
    nameEn: 'Area-Specific Mineral Mixture (BIS Type II)',
    nameTa: 'தாது உப்பு கலவை (மினரல் மிக்சர்)',
    nameHi: 'खनिज मिश्रण (मिनरल मिक्सचर)',
    category: 'mineral',
    defaultVariety: 'BIS IS:1664 Chelated/Standard',
    defaultMoisturePct: 3.0,
    safeMaxMoisturePct: 6.0,
    warningMoisturePct: 8.0,
    defaultPricePerKg: 115.0,
    isRoughage: false,
    sourceReference: 'BIS IS:1664 Type II · NDDB Mineral Supplement Spec',
    nutrientsDM: {
      cpPct: 0.0,
      tdnPct: 0.0,
      meMjPerKg: 0.0,
      ndfPct: 0.0,
      cfPct: 0.0,
      caPct: 20.0,
      pPct: 12.0,
      maxInclusionPctDM: 2.5,
    },
    notesEn: 'Essential Ca, P, and trace mineral balancer (50–120 g/day). Do not exceed 2.5% of ration DM.',
  },
];

export function getReferencePreset(key: string): ReferenceIngredientPreset {
  return (
    REFERENCE_INGREDIENTS.find((item) => item.key === key) || REFERENCE_INGREDIENTS[0]
  );
}

export function isRoughageCategory(category: CropCategory, referenceKey?: string): boolean {
  if (referenceKey) {
    const preset = REFERENCE_INGREDIENTS.find((r) => r.key === referenceKey);
    if (preset) return preset.isRoughage;
  }
  return category === 'crop_residue' || category === 'green_fodder';
}

export interface StorageRiskAssessment {
  level: 'safe' | 'caution' | 'high_risk';
  labelEn: string;
  labelTa: string;
  labelHi: string;
  detailEn: string;
  detailTa: string;
  detailHi: string;
  blockedFromFormulation: boolean;
}

export function assessCropStorageRisk(
  category: CropCategory,
  referenceKey: string,
  moisturePct: number,
  observedQuality: ObservedQuality,
  storageCondition: string
): StorageRiskAssessment {
  const preset = REFERENCE_INGREDIENTS.find((r) => r.key === referenceKey);
  const safeMax = preset ? preset.safeMaxMoisturePct : category === 'green_fodder' ? 84 : 13;
  const warnMax = preset ? preset.warningMoisturePct : category === 'green_fodder' ? 88 : 15.5;

  if (observedQuality === 'spoiled') {
    return {
      level: 'high_risk',
      labelEn: 'Spoiled / Unsafe — Excluded from Ration',
      labelTa: 'கெட்டுப்போனது / பாதுகாப்பற்றது — தீவனத்தில் சேர்க்கப்படாது',
      labelHi: 'खराब / असुरक्षित — राशन से बाहर रखा गया',
      detailEn:
        'Observed spoilage/visible mould. Do not feed to dairy animals due to mycotoxin/aflatoxin risk. Seek veterinary or lab assessment.',
      detailTa:
        'பூஞ்சை அல்லது கெட்டுப்போன அறிகுறி உள்ளது. கால்நடைகளுக்கு அளிக்க வேண்டாம். கால்நடை மருத்துவர் அல்லது ஆய்வக பரிசோதனை செய்யவும்.',
      detailHi:
        'फफूंदी या सड़न दिखाई दे रही है। माइकोटॉक्सिन जोखिम के कारण पशुओं को न खिलाएं। पशु चिकित्सक से जांच कराएं।',
      blockedFromFormulation: true,
    };
  }

  if (
    observedQuality === 'musty_risk' ||
    (category !== 'green_fodder' && moisturePct > warnMax)
  ) {
    return {
      level: 'high_risk',
      labelEn: 'High Moisture / Mycotoxin Risk',
      labelTa: 'அதிக ஈரப்பதம் / பூஞ்சை அபாயம்',
      labelHi: 'अधिक नमी / फफूंदी का जोखिम',
      detailEn: `Moisture (${moisturePct.toFixed(1)}%) exceeds safe storage limit (${warnMax}%). Sun-dry immediately and request professional lab testing before feeding.`,
      detailTa: `ஈரப்பதம் (${moisturePct.toFixed(1)}%) பாதுகாப்பான அளவை (${warnMax}%) விட அதிகம். உடனே வெயிலில் உலர்த்தவும்.`,
      detailHi: `नमी (${moisturePct.toFixed(1)}%) सुरक्षित सीमा (${warnMax}%) से अधिक है। तुरंत धूप में सुखाएं।`,
      blockedFromFormulation: true,
    };
  }

  if (
    (category !== 'green_fodder' && moisturePct > safeMax) ||
    storageCondition === 'damp_risk' ||
    observedQuality === 'fair'
  ) {
    return {
      level: 'caution',
      labelEn: 'Moderate Storage Risk',
      labelTa: 'மிதமான சேமிப்பு எச்சரிக்கை',
      labelHi: 'मध्यम भंडारण चेतावनी',
      detailEn: `Moisture (${moisturePct.toFixed(1)}%) or storage condition needs monitoring. Improve ventilation and re-test within 7 days.`,
      detailTa: `ஈரப்பதம் (${moisturePct.toFixed(1)}%) அல்லது சேமிப்பு நிலையைக் கண்காணிக்கவும். காற்றோட்டத்தை மேம்படுத்தவும்.`,
      detailHi: `नमी (${moisturePct.toFixed(1)}%) या भंडारण स्थिति की निगरानी करें और वेंटिलेशन सुधारें।`,
      blockedFromFormulation: false,
    };
  }

  return {
    level: 'safe',
    labelEn: 'Safe for Storage & Feeding',
    labelTa: 'பாதுகாப்பானது — தீவனத்திற்கு ஏற்றது',
    labelHi: 'भंडारण और खिलाने के लिए सुरक्षित',
    detailEn: `Moisture (${moisturePct.toFixed(1)}%) is within safe storage bounds (${safeMax}% max).`,
    detailTa: `ஈரப்பதம் (${moisturePct.toFixed(1)}%) பாதுகாப்பான வரம்பில் உள்ளது.`,
    detailHi: `नमी (${moisturePct.toFixed(1)}%) सुरक्षित सीमा (${safeMax}% अधिकतम) के भीतर है।`,
    blockedFromFormulation: false,
  };
}
