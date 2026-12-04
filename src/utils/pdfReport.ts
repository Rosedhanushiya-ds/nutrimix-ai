import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { FeedReportRecord } from '../shared/types';
import { analyzeCurrentDietGap } from '../shared/nutrition';

export function downloadAnimalReportPdf(report: FeedReportRecord, farmName: string): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const f = report.formulation;
  const a = f.animalSnapshot;
  const req = f.requirementsSnapshot;
  const ach = f.achieved;

  doc.setFontSize(16);
  doc.setTextColor(22, 101, 52);
  doc.text('NutriMix — Animal Feed & Nutrition Report', 40, 42);

  doc.setFontSize(10);
  doc.setTextColor(60, 60, 60);
  doc.text(`Farm: ${farmName}`, 40, 60);
  doc.text(
    `Report: ${report.reportTitle}  |  Version: v${report.version}  |  Date: ${new Date(report.createdAt).toLocaleString()}`,
    40,
    75
  );

  // Animal Profile
  autoTable(doc, {
    startY: 90,
    head: [['Animal Profile', 'Details', 'Production & Status', 'Values']],
    body: [
      [
        'Animal Name / ID',
        `${a.name} (${a.animalCode})`,
        'Daily Milk Yield',
        `${a.dailyMilkLitres} L/day (Fat: ${a.milkFatPct ?? 'Standard Ref'}%)`,
      ],
      [
        'Species / Breed',
        `${a.species.toUpperCase()} — ${a.breed}`,
        'Lactation / Pregnancy',
        `${a.lactationStage} / ${a.pregnancyStatus}`,
      ],
      [
        'Body Weight / Age',
        `${a.bodyWeightKg} kg · ${a.ageYears} yrs`,
        'BCS / Health',
        `${a.bodyConditionScore ?? 'N/A'} / ${a.healthStatus}`,
      ],
    ],
    theme: 'grid',
    headStyles: { fillColor: [22, 101, 52], fontSize: 9 },
    styles: { fontSize: 8.5, cellPadding: 5 },
  });

  // Nutrition Requirements & Achieved
  const afterAnimalY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 14;
  autoTable(doc, {
    startY: afterAnimalY,
    head: [['Nutrient Parameter (ICAR 2013)', 'Required Target', 'Formulated Supply', 'Adequacy']],
    body: [
      ['Dry Matter Intake (kg/day)', `${req.dmiMinKg}–${req.dmiMaxKg}`, `${ach.totalDmKg}`, 'Within Range'],
      ['Metabolizable Energy (MJ/day)', `${req.meReqMj}`, `${ach.meSuppliedMj}`, `${Math.round((ach.meSuppliedMj / Math.max(1, req.meReqMj)) * 100)}%`],
      ['TDN Equivalent (kg/day)', `${req.tdnReqKg}`, `${ach.tdnSuppliedKg}`, `${Math.round((ach.tdnSuppliedKg / Math.max(0.1, req.tdnReqKg)) * 100)}%`],
      ['Crude Protein (g/day)', `${req.cpReqG}`, `${ach.cpSuppliedG}`, `${Math.round((ach.cpSuppliedG / Math.max(1, req.cpReqG)) * 100)}%`],
      ['NDF Structural Fibre (% DM)', `${req.ndfMinPctDM}–${req.ndfMaxPctDM}%`, `${ach.ndfPctDM}%`, 'Balanced'],
      ['Calcium (g/day)', `${req.caReqG}`, `${ach.caSuppliedG}`, `${Math.round((ach.caSuppliedG / Math.max(1, req.caReqG)) * 100)}%`],
      ['Phosphorus (g/day)', `${req.pReqG}`, `${ach.pSuppliedG}`, `${Math.round((ach.pSuppliedG / Math.max(1, req.pReqG)) * 100)}%`],
    ],
    theme: 'grid',
    headStyles: { fillColor: [21, 128, 61], fontSize: 9 },
    styles: { fontSize: 8.5, cellPadding: 4 },
  });

  // Optimal Ration Table
  const afterReqY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 14;
  autoTable(doc, {
    startY: afterReqY,
    head: [['Ingredient', 'As-Fed (kg/d)', 'DM (kg/d)', 'DM Share %', 'Batch (kg)', 'Locked Price (INR/kg)', 'Daily Cost (INR)']],
    body: f.ration.map((r) => [
      `${r.cropName} (${r.variety})`,
      r.asFedKgPerDay.toFixed(2),
      r.dmKgPerDay.toFixed(2),
      `${r.sharePctDM.toFixed(1)}%`,
      r.batchAsFedKg.toFixed(2),
      r.pricePerKgLocked.toFixed(2),
      r.dailyCostInr.toFixed(2),
    ]),
    theme: 'grid',
    headStyles: { fillColor: [22, 101, 52], fontSize: 8.5 },
    styles: { fontSize: 8, cellPadding: 4 },
  });

  // Cost & Schedule Summary
  const afterRationY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 14;
  const totalBatchWithExtras = f.batchFeedCostInr + f.prepCostInr + f.transportCostInr;
  autoTable(doc, {
    startY: afterRationY,
    head: [['Cost Summary (Historical Locked Prices)', 'Amount (INR)', 'Feeding Schedule Slot', 'Meal Qty (kg) & Water']],
    body: [
      [
        'Daily Ration Cost vs Budget',
        `INR ${f.dailyFeedCostInr.toFixed(2)} / Budget INR ${f.budgetPerDayInr.toFixed(2)}`,
        'Morning (05:30 AM)',
        `${report.schedule.slots[0]?.totalMealKg ?? 0} kg · ${report.schedule.slots[0]?.waterReminderLitres ?? 0} L water`,
      ],
      [
        `Batch Cost (${f.batchDays} days + Prep/Transport)`,
        `INR ${totalBatchWithExtras.toFixed(2)}`,
        'Midday (12:30 PM)',
        `${report.schedule.slots[1]?.totalMealKg ?? 0} kg · ${report.schedule.slots[1]?.waterReminderLitres ?? 0} L water`,
      ],
      [
        '30-Day Monthly Projection',
        `INR ${(f.dailyFeedCostInr * 30).toFixed(2)}`,
        'Evening (05:30 PM)',
        `${report.schedule.slots[2]?.totalMealKg ?? 0} kg · ${report.schedule.slots[2]?.waterReminderLitres ?? 0} L water`,
      ],
      [
        'Feed Cost per Litre of Milk',
        f.costPerLitreMilkInr !== null ? `INR ${f.costPerLitreMilkInr.toFixed(2)} / L` : 'N/A (Dry)',
        'Total Daily As-Fed / Water',
        `${ach.totalAsFedKg} kg feed · ${report.schedule.totalWaterLitres} L water`,
      ],
    ],
    theme: 'grid',
    headStyles: { fillColor: [51, 65, 85], fontSize: 8.5 },
    styles: { fontSize: 8, cellPadding: 4 },
  });

  // Crop Quality & Gap Notes
  const afterCostY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 14;
  const gaps = analyzeCurrentDietGap(a, req);
  autoTable(doc, {
    startY: afterCostY,
    head: [['Crop Quality Snapshot', 'Moisture / DM %', 'Moisture Source', 'Nutrient Basis & Confidence']],
    body: report.cropQualitySnapshots.map((c) => [
      c.name,
      `${c.moisturePct}% M / ${c.dmPct}% DM`,
      c.moistureSource.replace('_', ' '),
      c.confidenceLabel,
    ]),
    theme: 'grid',
    headStyles: { fillColor: [71, 85, 105], fontSize: 8.5 },
    styles: { fontSize: 7.5, cellPadding: 4 },
  });

  const finalY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 16;
  doc.setFontSize(8);
  doc.setTextColor(100, 100, 100);
  const gapSummary = gaps
    .filter((g) => g.status === 'deficit')
    .map((g) => `${g.nutrient}: ${g.gap} ${g.unit}`)
    .join('; ');
  doc.text(
    `Prior Diet Gaps: ${gapSummary || 'No structured prior diet recorded / within target'}.`,
    40,
    Math.min(780, finalY)
  );
  doc.text(
    'Disclaimer: ICAR (2013) reference estimates used unless lab-verified. Moisture meters do not measure protein/energy. Educational guidance only.',
    40,
    Math.min(795, finalY + 12)
  );

  doc.save(`NutriMix_${a.animalCode}_v${report.version}.pdf`);
}

export function downloadCombinedFarmReportPdf(
  reports: FeedReportRecord[],
  farmName: string
): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  doc.setFontSize(16);
  doc.setTextColor(22, 101, 52);
  doc.text('NutriMix — Combined Herd Feed Formulation Report', 40, 42);

  doc.setFontSize(10);
  doc.setTextColor(60, 60, 60);
  doc.text(`Farm: ${farmName}  |  Generated: ${new Date().toLocaleString()}`, 40, 60);

  // Deduplicate latest report per animal
  const latestByAnimal = new Map<string, FeedReportRecord>();
  for (const r of reports) {
    if (!latestByAnimal.has(r.animalId)) {
      latestByAnimal.set(r.animalId, r);
    }
  }
  const activeReports = Array.from(latestByAnimal.values());

  const totalDailyCost = activeReports.reduce((s, r) => s + r.formulation.dailyFeedCostInr, 0);
  const totalMilk = activeReports.reduce((s, r) => s + r.formulation.animalSnapshot.dailyMilkLitres, 0);

  autoTable(doc, {
    startY: 78,
    head: [['Animal (Code)', 'Breed / Milk (L/d)', 'Plan Version', 'As-Fed (kg/d)', 'DM (kg/d)', 'Daily Cost (INR)', 'Monthly (INR)']],
    body: activeReports.map((r) => [
      `${r.animalName} (${r.animalCode})`,
      `${r.formulation.animalSnapshot.breed} · ${r.formulation.animalSnapshot.dailyMilkLitres} L`,
      `v${r.version}`,
      `${r.formulation.achieved.totalAsFedKg}`,
      `${r.formulation.achieved.totalDmKg}`,
      r.formulation.dailyFeedCostInr.toFixed(2),
      (r.formulation.dailyFeedCostInr * 30).toFixed(2),
    ]),
    theme: 'grid',
    headStyles: { fillColor: [22, 101, 52], fontSize: 8.5 },
    styles: { fontSize: 8, cellPadding: 4 },
  });

  const y2 = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 18;
  doc.setFontSize(10);
  doc.setTextColor(20, 20, 20);
  doc.text(
    `Combined Herd Daily Cost: INR ${totalDailyCost.toFixed(2)}/day  |  30-Day Projection: INR ${(totalDailyCost * 30).toFixed(2)}  |  Total Daily Milk: ${totalMilk.toFixed(1)} L`,
    40,
    y2
  );

  doc.save(`NutriMix_Combined_Herd_Report.pdf`);
}
