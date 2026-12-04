import {
  AnimalRecord,
  FeedingSchedulePlan,
  MealScheduleSlot,
  NutrientGapRow,
  NutritionRequirements,
  RationIngredientLine,
} from './types';
import { isRoughageCategory } from './referenceIngredients';

/**
 * Computes daily nutritional requirements using documented
 * ICAR (2013) "Nutrient Requirements of Cattle and Buffalo" factorial equations
 * aligned with NRC (2001) Dairy standards.
 */
export function calculateAnimalRequirements(animal: AnimalRecord): NutritionRequirements {
  const bw = Math.max(80, Number(animal.bodyWeightKg) || 400);
  const milk = Math.max(0, Number(animal.dailyMilkLitres) || 0);
  const isBuffalo = animal.species === 'buffalo';
  const defaultFat = isBuffalo ? 6.5 : 4.2;
  const fatPct = animal.milkFatPct ?? defaultFat;

  const missingInputs: string[] = [];
  const assumptions: string[] = [
    `Standard: ICAR (2013) Nutrient Requirements of Cattle & Buffalo (factorial maintenance + milk + pregnancy model).`,
    `Metabolic body weight (BW^0.75) = ${Math.pow(bw, 0.75).toFixed(2)} kg.`,
  ];

  if (animal.milkFatPct === null || animal.milkFatPct === undefined) {
    missingInputs.push(`Milk Fat % (assumed ${defaultFat.toFixed(1)}% for ${animal.species})`);
  }
  if (animal.daysInMilk === null || animal.daysInMilk === undefined) {
    missingInputs.push('Days in Milk (DIM)');
  }
  if (animal.bodyConditionScore === null || animal.bodyConditionScore === undefined) {
    missingInputs.push('Body Condition Score (BCS 1–5)');
  }
  if (animal.currentFeedIntakeKg === null || animal.currentFeedIntakeKg === undefined) {
    missingInputs.push('Current Daily Feed Intake (kg/day)');
  }

  // 1. Dry Matter Intake (DMI) Target
  let baseDmiPctBW = isBuffalo ? 0.022 : 0.023;
  if (animal.lactationStage === 'dry' || milk === 0) {
    baseDmiPctBW = 0.019;
  } else if (animal.lactationStage === 'early') {
    baseDmiPctBW = 0.021; // early lactation intake lag
  } else if (animal.lactationStage === 'heifer') {
    baseDmiPctBW = 0.024;
  }

  const milkDmiFactor = isBuffalo ? 0.36 : 0.31;
  let dmiTarget = bw * baseDmiPctBW + milk * milkDmiFactor;
  if (animal.pregnancyStatus === 'late_trimester') {
    dmiTarget += 0.6;
  }
  dmiTarget = Number(Math.max(3.5, dmiTarget).toFixed(2));
  const dmiMinKg = Number((dmiTarget * 0.92).toFixed(2));
  const dmiMaxKg = Number((dmiTarget * 1.08).toFixed(2));

  assumptions.push(
    `DMI target: ${(baseDmiPctBW * 100).toFixed(1)}% BW + ${milkDmiFactor.toFixed(2)} kg/L milk (±8% intake tolerance).`
  );

  // 2. Metabolizable Energy (ME, MJ/day) & TDN (kg/day)
  const metabolicBW = Math.pow(bw, 0.75);
  const maintCoeff = isBuffalo ? 0.525 : 0.489;
  const activityAllowance = 1.1; // 10% smallholder housing/walking allowance
  const meMaint = maintCoeff * metabolicBW * activityAllowance;

  // Milk energy scaled by fat % (MJ ME per L milk at ~62% efficiency)
  const milkEnergyPerLitre = 2.6 + 0.55 * fatPct;
  const meLactation = milk * milkEnergyPerLitre;

  let mePregnancy = 0;
  if (animal.pregnancyStatus === 'late_trimester') {
    mePregnancy = 12.5;
    assumptions.push('Late pregnancy (last 2 months): +12.5 MJ ME/day and +160 g CP/day added.');
  } else if (animal.pregnancyStatus === 'early_mid') {
    mePregnancy = 2.0;
  }

  let meGrowth = 0;
  if (animal.ageYears < 3 || animal.lactationStage === 'heifer') {
    meGrowth = 6.5;
    assumptions.push('Growing animal (<3 yrs / heifer): +6.5 MJ ME/day and +95 g CP/day allowance.');
  }

  const meReqMj = Number((meMaint + meLactation + mePregnancy + meGrowth).toFixed(1));
  const tdnReqKg = Number((meReqMj / 15.07).toFixed(2)); // 1 kg TDN ≈ 15.07 MJ ME

  // 3. Crude Protein (CP, g/day)
  const cpMaint = (isBuffalo ? 4.0 : 3.8) * metabolicBW;
  const cpPerLitre = isBuffalo ? 105 : 88; // g CP / L milk
  const cpLactation = milk * cpPerLitre;
  const cpPregnancy =
    animal.pregnancyStatus === 'late_trimester' ? 160 : animal.pregnancyStatus === 'early_mid' ? 25 : 0;
  const cpGrowth = animal.ageYears < 3 || animal.lactationStage === 'heifer' ? 95 : 0;
  const cpReqG = Math.round(cpMaint + cpLactation + cpPregnancy + cpGrowth);

  assumptions.push(
    `Protein: ${(isBuffalo ? 4.0 : 3.8).toFixed(1)} g/kg BW^0.75 maintenance + ${cpPerLitre} g/L milk.`
  );

  // 4. Structural Fibre (NDF) & Minimum Forage Share
  const ndfMinPctDM = milk >= 15 ? 28 : 30;
  const ndfMaxPctDM = 62;
  const minForagePctDM = milk >= 15 ? 40 : 45;

  // 5. Calcium (Ca) & Phosphorus (P) (g/day)
  const caMaint = 0.031 * bw;
  const pMaint = 0.028 * bw;
  const caMilk = milk * (isBuffalo ? 4.0 : 3.2);
  const pMilk = milk * (isBuffalo ? 2.4 : 2.0);
  const caPreg = animal.pregnancyStatus === 'late_trimester' ? 12 : 0;
  const pPreg = animal.pregnancyStatus === 'late_trimester' ? 7 : 0;

  const caReqG = Number((caMaint + caMilk + caPreg).toFixed(1));
  const pReqG = Number((pMaint + pMilk + pPreg).toFixed(1));

  // 6. Water requirement estimate (L/day)
  const waterLitresPerDay = Math.round(dmiTarget * 4.2 + milk * 3.0 + 10);

  return {
    standardName: 'ICAR (2013) Cattle & Buffalo Standard',
    assumptions,
    missingInputs,
    dmiTargetKg: dmiTarget,
    dmiMinKg,
    dmiMaxKg,
    meReqMj,
    tdnReqKg,
    cpReqG,
    ndfMinPctDM,
    ndfMaxPctDM,
    minForagePctDM,
    caReqG,
    pReqG,
    waterLitresPerDay,
  };
}

export function analyzeCurrentDietGap(
  animal: AnimalRecord,
  req: NutritionRequirements
): NutrientGapRow[] {
  const items = animal.existingDietItems || [];
  const hasStructuredDiet = items.length > 0;
  const hasIntakeOnly =
    !hasStructuredDiet &&
    animal.currentFeedIntakeKg !== null &&
    animal.currentFeedIntakeKg > 0;

  let dmSupplied = 0;
  let meSupplied = 0;
  let cpSuppliedG = 0;
  let caSuppliedG = 0;
  let pSuppliedG = 0;

  if (hasStructuredDiet) {
    for (const item of items) {
      const dmKg = item.asFedKgPerDay * (item.dmPct / 100);
      dmSupplied += dmKg;
      meSupplied += dmKg * item.meMjPerKgDM;
      cpSuppliedG += dmKg * (item.cpPctDM / 100) * 1000;
      caSuppliedG += dmKg * (item.caPctDM / 100) * 1000;
      pSuppliedG += dmKg * (item.pPctDM / 100) * 1000;
    }
  } else if (hasIntakeOnly && animal.currentFeedIntakeKg) {
    // Only total intake recorded without composition breakdown — cannot estimate CP/ME without composition
    dmSupplied = animal.currentFeedIntakeKg * 0.85;
  }

  const makeRow = (
    nutrient: string,
    unit: string,
    required: number,
    supplied: number,
    known: boolean
  ): NutrientGapRow => {
    if (!known) {
      return {
        nutrient,
        unit,
        required: Number(required.toFixed(1)),
        suppliedByCurrentDiet: 0,
        gap: Number((-required).toFixed(1)),
        adequacyPct: 0,
        status: 'no_diet_data',
      };
    }
    const gap = Number((supplied - required).toFixed(1));
    const adequacyPct = required > 0 ? Math.round((supplied / required) * 100) : 100;
    let status: NutrientGapRow['status'] = 'adequate';
    if (adequacyPct < 85) status = 'deficit';
    else if (adequacyPct < 96) status = 'marginal';
    else if (adequacyPct > 125) status = 'excess';

    return {
      nutrient,
      unit,
      required: Number(required.toFixed(1)),
      suppliedByCurrentDiet: Number(supplied.toFixed(1)),
      gap,
      adequacyPct,
      status,
    };
  };

  return [
    makeRow('Dry Matter Intake (DMI)', 'kg/day', req.dmiTargetKg, dmSupplied, hasStructuredDiet || hasIntakeOnly),
    makeRow('Metabolizable Energy (ME)', 'MJ/day', req.meReqMj, meSupplied, hasStructuredDiet),
    makeRow('Crude Protein (CP)', 'g/day', req.cpReqG, cpSuppliedG, hasStructuredDiet),
    makeRow('Calcium (Ca)', 'g/day', req.caReqG, caSuppliedG, hasStructuredDiet),
    makeRow('Phosphorus (P)', 'g/day', req.pReqG, pSuppliedG, hasStructuredDiet),
  ];
}

/**
 * Generates an animal-specific 3-meal feeding schedule grounded in dairy rumen
 * physiology: higher concentrate/mineral proportion around milking (morning/evening),
 * roughage distributed to buffer rumen pH, and midday hydration during peak ambient heat.
 */
export function generateFeedingSchedule(
  animal: AnimalRecord,
  ration: RationIngredientLine[],
  waterLitres: number
): FeedingSchedulePlan {
  const totalDailyAsFedKg = Number(
    ration.reduce((acc, r) => acc + r.asFedKgPerDay, 0).toFixed(2)
  );

  // Split fractions:
  // Concentrates & Minerals: 45% Morning (milking), 10% Afternoon, 45% Evening (milking)
  // Crop Residues & Green Fodder (Roughages): 35% Morning, 30% Afternoon, 35% Evening
  const slotConfigs: Array<{
    slotKey: MealScheduleSlot['slotKey'];
    timeLabel: string;
    titleEn: string;
    titleTa: string;
    titleHi: string;
    concShare: number;
    roughShare: number;
    waterShare: number;
    noteEn: string;
    noteTa: string;
    noteHi: string;
  }> = [
    {
      slotKey: 'morning',
      timeLabel: '05:30 AM – 07:00 AM',
      titleEn: 'Morning Feeding (Milking Window)',
      titleTa: 'காலை தீவன நேரம் (பால் கறவை நேரம்)',
      titleHi: 'सुबह का चारा (दुग्ध दोहन समय)',
      concShare: 0.45,
      roughShare: 0.35,
      waterShare: 0.35,
      noteEn: '45% concentrates & minerals during milking; 35% roughage offered 30 mins after grain to buffer rumen pH.',
      noteTa: 'கறவையின் போது 45% அடர் தீவனம் & தாது உப்பு; 30 நிமிடம் கழித்து 35% உலர்/பசுந்தீவனம்.',
      noteHi: 'दोहन के समय 45% दाना व खनिज मिश्रण; 30 मिनट बाद 35% सूखा/हरा चारा दें।',
    },
    {
      slotKey: 'afternoon',
      timeLabel: '12:30 PM – 02:00 PM',
      titleEn: 'Midday Hydration & Forage',
      titleTa: 'மதிய தீவனம் மற்றும் குடிநீர்',
      titleHi: 'दोपहर का चारा और पानी',
      concShare: 0.1,
      roughShare: 0.3,
      waterShare: 0.4,
      noteEn: '30% chopped roughage + fresh cool water (40% of daily intake) to counter midday heat stress.',
      noteTa: '30% நறுக்கிய உலர்/பசுந்தீவனம் மற்றும் 40% குளிர்ந்த சுத்தமான குடிநீர்.',
      noteHi: '30% कटा हुआ चारा और 40% ताज़ा ठंडा पीने का पानी।',
    },
    {
      slotKey: 'evening',
      timeLabel: '05:30 PM – 07:30 PM',
      titleEn: 'Evening Feeding (Overnight Rumination)',
      titleTa: 'மாலை தீவன நேரம் (இரவு அசைபோடுதல்)',
      titleHi: 'शाम का चारा (रात की जुगाली)',
      concShare: 0.45,
      roughShare: 0.35,
      waterShare: 0.25,
      noteEn: '45% concentrates at evening milking + 35% long-fibre roughage for steady overnight cud chewing.',
      noteTa: 'மாலை கறவையில் 45% அடர் தீவனம் + இரவு அசைபோட 35% நார்ச்சத்து தீவனம்.',
      noteHi: 'शाम के दोहन में 45% दाना + रात में जुगाली के लिए 35% रेशेदार चारा।',
    },
  ];

  const slots: MealScheduleSlot[] = slotConfigs.map((cfg) => {
    const items = ration
      .map((line) => {
        const isRough = isRoughageCategory(line.category);
        const share = isRough ? cfg.roughShare : cfg.concShare;
        return {
          cropName: line.cropName,
          category: line.category,
          asFedKg: Number((line.asFedKgPerDay * share).toFixed(2)),
        };
      })
      .filter((item) => item.asFedKg > 0.01);

    const totalMealKg = Number(
      items.reduce((sum, item) => sum + item.asFedKg, 0).toFixed(2)
    );

    return {
      slotKey: cfg.slotKey,
      timeLabel: cfg.timeLabel,
      titleEn: cfg.titleEn,
      titleTa: cfg.titleTa,
      titleHi: cfg.titleHi,
      rationShareNoteEn: cfg.noteEn,
      rationShareNoteTa: cfg.noteTa,
      rationShareNoteHi: cfg.noteHi,
      items,
      totalMealKg,
      waterReminderLitres: Math.round(waterLitres * cfg.waterShare),
    };
  });

  const managementNotesEn = [
    'Chop dry crop residues (Bajra Stover, Paddy Straw, Kadbi) to 2–3 cm lengths to reduce sorting and refusal.',
    'Coarsely crush Bajra and Moth Bean grains (do not pulverize to fine flour) and mix thoroughly with mineral supplement.',
    'Transition gradually over 5–7 days whenever introducing a new feed formulation.',
    'Educational guidance only — consult a qualified veterinarian or dairy nutritionist if signs of acidosis, bloat, or ketosis appear.',
  ];

  const managementNotesTa = [
    'உலர் தீவனங்களை (கம்பு தட்டை, வைக்கோல்) 2–3 செ.மீ அளவாக நறுக்கிக் கொடுப்பதால் வீணாவதைத் தவிர்க்கலாம்.',
    'கம்பு மற்றும் நரிப்பயறை கொரகொரப்பாக உடைத்து தாது உப்பு கலவையுடன் சேர்த்து அளிக்கவும்.',
    'புதிய தீவன அட்டவணையை 5–7 நாட்களில் படிப்படியாக மாற்றவும்.',
    'இது கல்வி வழிமுறை மட்டுமே — உடல்நலக் குறைவு ஏற்பட்டால் கால்நடை மருத்துவரை அணுகவும்.',
  ];

  const managementNotesHi = [
    'सूखे चारे (बाजरा कड़बी, पुआल) को 2–3 सेमी टुकड़ों में काटकर खिलाएं ताकि बर्बादी कम हो।',
    'बाजरा और मोठ दाने को दरदरा पीसकर खनिज मिश्रण के साथ अच्छी तरह मिलाएं।',
    'नया राशन 5–7 दिनों में धीरे-धीरे शुरू करें।',
    'यह केवल शैक्षिक मार्गदर्शन है — किसी भी बीमारी के लक्षण दिखने पर पशु चिकित्सक से सलाह लें।',
  ];

  return {
    animalId: animal.id,
    animalName: `${animal.name} (${animal.animalCode})`,
    totalDailyAsFedKg,
    totalWaterLitres: waterLitres,
    slots,
    managementNotesEn,
    managementNotesTa,
    managementNotesHi,
  };
}
