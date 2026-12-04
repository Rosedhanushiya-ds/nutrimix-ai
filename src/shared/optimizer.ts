import {
  AnimalRecord,
  CropRecord,
  NutrientAchievedSummary,
  NutritionRequirements,
  OptimizationResult,
  RationIngredientLine,
} from './types';
import { assessCropStorageRisk, isRoughageCategory } from './referenceIngredients';

interface LPConstraint {
  coeffs: number[]; // length nVars
  op: '<=' | '>=';
  rhs: number;
}

interface LPSolution {
  status: 'optimal' | 'infeasible' | 'unbounded';
  x: number[];
  objectiveValue: number;
}

/**
 * Exact Two-Phase Simplex Linear Programming Solver (with Bland's anti-cycling rule).
 * Minimizes c^T x subject to constraints and x >= 0.
 */
export function solveLinearProgram(
  objectiveC: number[],
  constraints: LPConstraint[]
): LPSolution {
  const nVars = objectiveC.length;
  if (nVars === 0) {
    return { status: 'infeasible', x: [], objectiveValue: 0 };
  }

  // Normalize all constraints so RHS >= 0
  const normConstraints: LPConstraint[] = constraints.map((con) => {
    if (con.rhs < 0) {
      return {
        coeffs: con.coeffs.map((v) => -v),
        op: con.op === '<=' ? '>=' : '<=',
        rhs: -con.rhs,
      };
    }
    return {
      coeffs: [...con.coeffs],
      op: con.op,
      rhs: con.rhs,
    };
  });

  const m = normConstraints.length;
  let numSlacks = 0;
  let numArtificials = 0;
  const rowTypes: Array<{ slackIdx: number; artIdx: number | null; isLe: boolean }> = [];

  for (const con of normConstraints) {
    if (con.op === '<=') {
      rowTypes.push({ slackIdx: numSlacks++, artIdx: null, isLe: true });
    } else {
      // >= with rhs >= 0
      if (con.rhs === 0) {
        // 0 >= 0 is trivially satisfied at x=0? No, a^T x >= 0 -> -a^T x <= 0
        rowTypes.push({ slackIdx: numSlacks++, artIdx: null, isLe: true });
      } else {
        rowTypes.push({
          slackIdx: numSlacks++,
          artIdx: numArtificials++,
          isLe: false,
        });
      }
    }
  }

  // Fix any >= 0 constraints that were converted to <= 0
  for (let i = 0; i < m; i++) {
    if (normConstraints[i].op === '>=' && normConstraints[i].rhs === 0) {
      normConstraints[i].coeffs = normConstraints[i].coeffs.map((v) => -v);
      normConstraints[i].op = '<=';
    }
  }

  const totalCols = nVars + numSlacks + numArtificials;
  const slackStart = nVars;
  const artStart = nVars + numSlacks;

  // Build tableau: m constraint rows + 1 objective row at index m
  // Each row has totalCols + 1 entries (last entry is RHS)
  const tableau: number[][] = Array.from({ length: m + 1 }, () =>
    new Array(totalCols + 1).fill(0)
  );
  const basis: number[] = new Array(m).fill(-1);

  for (let i = 0; i < m; i++) {
    const con = normConstraints[i];
    for (let j = 0; j < nVars; j++) {
      tableau[i][j] = con.coeffs[j];
    }
    const rt = rowTypes[i];
    if (rt.isLe) {
      tableau[i][slackStart + rt.slackIdx] = 1;
      basis[i] = slackStart + rt.slackIdx;
    } else {
      tableau[i][slackStart + rt.slackIdx] = -1;
      const artCol = artStart + (rt.artIdx as number);
      tableau[i][artCol] = 1;
      basis[i] = artCol;
    }
    tableau[i][totalCols] = con.rhs;
  }

  const EPS = 1e-8;
  const MAX_ITER = 2500;

  const pivot = (pRow: number, pCol: number, activeCols: number) => {
    const pivVal = tableau[pRow][pCol];
    if (Math.abs(pivVal) < 1e-12) return;
    for (let j = 0; j <= totalCols; j++) {
      if (j < activeCols || j === totalCols) {
        tableau[pRow][j] /= pivVal;
      }
    }
    for (let i = 0; i <= m; i++) {
      if (i === pRow) continue;
      const factor = tableau[i][pCol];
      if (Math.abs(factor) < 1e-12) continue;
      for (let j = 0; j <= totalCols; j++) {
        if (j < activeCols || j === totalCols) {
          tableau[i][j] -= factor * tableau[pRow][j];
        }
      }
    }
    basis[pRow] = pCol;
  };

  const runSimplex = (activeCols: number): 'optimal' | 'unbounded' => {
    for (let iter = 0; iter < MAX_ITER; iter++) {
      // Bland's rule: first column with negative reduced cost
      let enterCol = -1;
      for (let j = 0; j < activeCols; j++) {
        if (tableau[m][j] < -EPS) {
          enterCol = j;
          break;
        }
      }
      if (enterCol === -1) {
        return 'optimal';
      }

      // Minimum ratio test with Bland's tie-breaker (smallest basic var index)
      let leaveRow = -1;
      let minRatio = Infinity;
      for (let i = 0; i < m; i++) {
        const coeff = tableau[i][enterCol];
        if (coeff > EPS) {
          const ratio = Math.max(0, tableau[i][totalCols]) / coeff;
          if (
            ratio < minRatio - 1e-10 ||
            (Math.abs(ratio - minRatio) <= 1e-10 &&
              (leaveRow === -1 || basis[i] < basis[leaveRow]))
          ) {
            minRatio = ratio;
            leaveRow = i;
          }
        }
      }

      if (leaveRow === -1) {
        return 'unbounded';
      }

      pivot(leaveRow, enterCol, activeCols);
    }
    return 'optimal';
  };

  // Phase I if artificial variables exist
  if (numArtificials > 0) {
    // Objective: minimize sum of artificials (min w = sum a_k)
    // In minimization tableau: objRow = c - sum(c_B * row_i)
    for (let j = artStart; j < totalCols; j++) {
      tableau[m][j] = 1;
    }
    for (let i = 0; i < m; i++) {
      if (basis[i] >= artStart) {
        for (let j = 0; j <= totalCols; j++) {
          tableau[m][j] -= tableau[i][j];
        }
      }
    }

    runSimplex(totalCols);

    // Note: in minimization tableau with objRow = z - c_B B^{-1} b,
    // RHS of objective row equals -W. Wait: let's verify sign!
    // Initially w = sum a_k -> w - sum a_k = 0 -> subtracting basic rows gives:
    // w + sum(reduced_cost_j * x_j) = -W_0.
    // Wait: let's trace:
    // Row 0: x + a_0 = 5.
    // Initial obj row: a_0 = 5 => (0)*x + (1)*a_0 = 0 in row[m], then subtract row 0:
    // row[m] becomes: (-1)*x + 0*a_0 | -5.
    // When x enters and pivots out a_0, x becomes 5, row[m] becomes 0*x + 1*a_0 | 0.
    // So row[m][totalCols] equals -(Phase I objective value)!
    const phase1Obj = -tableau[m][totalCols];
    if (phase1Obj > 1e-4) {
      return { status: 'infeasible', x: [], objectiveValue: Infinity };
    }

    // Pivot out any remaining artificials still in basis at value 0
    for (let i = 0; i < m; i++) {
      if (basis[i] >= artStart) {
        let swapped = false;
        for (let j = 0; j < artStart; j++) {
          if (Math.abs(tableau[i][j]) > EPS) {
            pivot(i, j, totalCols);
            swapped = true;
            break;
          }
        }
        if (!swapped) {
          // Redundant row (0 = 0), clear it
          basis[i] = -1;
        }
      }
    }
  }

  // Phase II: set original objective c^T x over non-artificial columns
  tableau[m].fill(0);
  for (let j = 0; j < nVars; j++) {
    tableau[m][j] = objectiveC[j];
  }
  for (let i = 0; i < m; i++) {
    const bVar = basis[i];
    if (bVar >= 0 && bVar < nVars) {
      const cb = objectiveC[bVar];
      if (Math.abs(cb) > 1e-12) {
        for (let j = 0; j < artStart; j++) {
          tableau[m][j] -= cb * tableau[i][j];
        }
        tableau[m][totalCols] -= cb * tableau[i][totalCols];
      }
    }
  }

  const phase2Status = runSimplex(artStart);
  if (phase2Status === 'unbounded') {
    return { status: 'unbounded', x: [], objectiveValue: -Infinity };
  }

  const x = new Array(nVars).fill(0);
  for (let i = 0; i < m; i++) {
    if (basis[i] >= 0 && basis[i] < nVars) {
      x[basis[i]] = Math.max(0, tableau[i][totalCols]);
    }
  }

  const objValue = x.reduce((sum, val, idx) => sum + val * objectiveC[idx], 0);
  return { status: 'optimal', x, objectiveValue: objValue };
}

export interface OptimizeFeedInput {
  animal: AnimalRecord;
  requirements: NutritionRequirements;
  crops: CropRecord[];
  selectedCropIds: string[];
  dailyBudgetInr: number;
  batchDays: number;
  accountExistingDiet: boolean;
}

export function optimizeFeedMixture(input: OptimizeFeedInput): OptimizationResult {
  const {
    animal,
    requirements,
    crops,
    selectedCropIds,
    dailyBudgetInr,
    batchDays,
    accountExistingDiet,
  } = input;

  // 1. Account for existing roughage/diet if requested and structured items exist
  let existingDm = 0;
  let existingMe = 0;
  let existingCpG = 0;
  let existingNdfKg = 0;
  let existingForageDm = 0;
  let existingCaG = 0;
  let existingPG = 0;

  const hasExistingItems =
    accountExistingDiet && animal.existingDietItems && animal.existingDietItems.length > 0;

  if (hasExistingItems) {
    for (const item of animal.existingDietItems) {
      const dm = Math.max(0, item.asFedKgPerDay * (item.dmPct / 100));
      existingDm += dm;
      existingMe += dm * item.meMjPerKgDM;
      existingCpG += dm * (item.cpPctDM / 100) * 1000;
      existingNdfKg += dm * (item.ndfPctDM / 100);
      if (item.ndfPctDM >= 45) {
        existingForageDm += dm;
      }
      existingCaG += dm * (item.caPctDM / 100) * 1000;
      existingPG += dm * (item.pPctDM / 100) * 1000;
    }
  }

  const existingDietSummary = hasExistingItems
    ? {
        totalDmKg: Number(existingDm.toFixed(2)),
        cpG: Math.round(existingCpG),
        meMj: Number(existingMe.toFixed(1)),
        caG: Number(existingCaG.toFixed(1)),
        pG: Number(existingPG.toFixed(1)),
      }
    : null;

  // 2. Filter candidate ingredients: selected, positive stock, not spoiled/high-risk
  const selectedCrops = crops.filter((c) => selectedCropIds.includes(c.id));
  const blockedCrops: string[] = [];
  const candidateCrops: CropRecord[] = [];

  for (const crop of selectedCrops) {
    const risk = assessCropStorageRisk(
      crop.category,
      crop.referenceKey,
      crop.moisturePct,
      crop.observedQuality,
      crop.storageCondition
    );
    if (risk.blockedFromFormulation) {
      blockedCrops.push(`${crop.name} (${risk.labelEn})`);
      continue;
    }
    if (crop.availableQtyKg <= 0.05 || crop.dmPct <= 1) {
      continue;
    }
    candidateCrops.push(crop);
  }

  if (candidateCrops.length === 0) {
    return {
      feasible: false,
      withinBudget: false,
      reasonCode: 'NO_SAFE_INGREDIENTS',
      summaryMessage:
        'No safe, in-stock ingredients are selected for optimization.',
      limitingFactors: [
        ...blockedCrops,
        'Select at least one roughage, energy/protein concentrate, and mineral source with positive stock.',
      ],
      suggestions: [
        'Restock depleted ingredients in Inventory Management or select safe ingredients.',
      ],
      minimumFeasibleDailyCostInr: null,
      minimumFeasibleRation: null,
      minimumFeasibleNutrients: null,
      ration: [],
      achieved: null,
      dailyFeedCostInr: 0,
      batchFeedCostInr: 0,
      budgetPerDayInr: dailyBudgetInr,
      budgetDifferenceInr: -dailyBudgetInr,
      accountedExistingDiet: hasExistingItems,
      existingDietSummary,
    };
  }

  // Remaining target requirements for the formulated mixture
  const remDmiMin = Math.max(0.5, requirements.dmiMinKg - existingDm);
  const remDmiMax = Math.max(remDmiMin + 0.5, requirements.dmiMaxKg - existingDm);
  const remMeMin = Math.max(0, requirements.meReqMj - existingMe);
  const remMeMax = Math.max(remMeMin + 5, requirements.meReqMj * 1.25 - existingMe);
  const remCpGMin = Math.max(0, requirements.cpReqG - existingCpG);
  const remCaGMin = Math.max(0, requirements.caReqG - existingCaG);
  const remPGMin = Math.max(0, requirements.pReqG - existingPG);

  const n = candidateCrops.length;
  // Objective: minimize daily cost (pricePerKgAsFed / (dmPct / 100)) * x_i
  const costPerKgDM = candidateCrops.map(
    (c) => c.pricePerKg / Math.max(0.05, c.dmPct / 100)
  );

  const buildConstraints = (respectStock: boolean): LPConstraint[] => {
    const cons: LPConstraint[] = [];

    // 1. Total DM bounds: remDmiMin <= sum(x_i) <= remDmiMax
    cons.push({ coeffs: new Array(n).fill(1), op: '>=', rhs: remDmiMin });
    cons.push({ coeffs: new Array(n).fill(1), op: '<=', rhs: remDmiMax });

    // 2. ME bounds
    cons.push({
      coeffs: candidateCrops.map((c) => c.nutrientsDM.meMjPerKg),
      op: '>=',
      rhs: remMeMin,
    });
    cons.push({
      coeffs: candidateCrops.map((c) => c.nutrientsDM.meMjPerKg),
      op: '<=',
      rhs: remMeMax,
    });

    // 3. CP (g/day): sum(cpPct * 10 * x_i) >= remCpGMin
    cons.push({
      coeffs: candidateCrops.map((c) => c.nutrientsDM.cpPct * 10),
      op: '>=',
      rhs: remCpGMin,
    });

    // 4. Total Ration NDF bounds (including existing diet if accounted):
    // sum(ndf_i * x_i) + existingNdfKg >= (ndfMinPct/100) * (sum(x_i) + existingDm)
    const ndfMinF = requirements.ndfMinPctDM / 100;
    const ndfMaxF = requirements.ndfMaxPctDM / 100;
    cons.push({
      coeffs: candidateCrops.map((c) => c.nutrientsDM.ndfPct / 100 - ndfMinF),
      op: '>=',
      rhs: ndfMinF * existingDm - existingNdfKg,
    });
    cons.push({
      coeffs: candidateCrops.map((c) => c.nutrientsDM.ndfPct / 100 - ndfMaxF),
      op: '<=',
      rhs: ndfMaxF * existingDm - existingNdfKg,
    });

    // 5. Minimum Forage/Roughage DM share
    const minForageF = requirements.minForagePctDM / 100;
    cons.push({
      coeffs: candidateCrops.map((c) =>
        (isRoughageCategory(c.category, c.referenceKey) ? 1 : 0) - minForageF
      ),
      op: '>=',
      rhs: minForageF * existingDm - existingForageDm,
    });

    // 6. Calcium & Phosphorus (g/day)
    cons.push({
      coeffs: candidateCrops.map((c) => c.nutrientsDM.caPct * 10),
      op: '>=',
      rhs: remCaGMin,
    });
    cons.push({
      coeffs: candidateCrops.map((c) => c.nutrientsDM.pPct * 10),
      op: '>=',
      rhs: remPGMin,
    });

    // 7. Ingredient Safe Inclusion Limits: x_i <= (maxPct/100) * (sum(x_j) + existingDm)
    for (let i = 0; i < n; i++) {
      const maxF = Math.min(1, Math.max(0.01, candidateCrops[i].nutrientsDM.maxInclusionPctDM / 100));
      const row = new Array(n).fill(-maxF);
      row[i] += 1;
      cons.push({
        coeffs: row,
        op: '<=',
        rhs: maxF * existingDm,
      });
    }

    // 8. Stock Availability over batchDays: (x_i / (dmPct/100)) * batchDays <= availableQtyKg
    if (respectStock) {
      for (let i = 0; i < n; i++) {
        const maxDailyDmFromStock =
          (candidateCrops[i].availableQtyKg * (candidateCrops[i].dmPct / 100)) /
          Math.max(1, batchDays);
        const row = new Array(n).fill(0);
        row[i] = 1;
        cons.push({
          coeffs: row,
          op: '<=',
          rhs: maxDailyDmFromStock,
        });
      }
    }

    return cons;
  };

  const buildOutputFromX = (x: number[]) => {
    const lines: RationIngredientLine[] = [];
    let totalAsFedKg = 0;
    let totalDmKg = 0;
    let meSuppliedMj = existingMe;
    let tdnSuppliedKg = existingMe / 15.07;
    let cpSuppliedG = existingCpG;
    let ndfKg = existingNdfKg;
    let forageDmKg = existingForageDm;
    let caSuppliedG = existingCaG;
    let pSuppliedG = existingPG;
    let dailyFeedCostInr = 0;

    const totalMixDm = x.reduce((s, v) => s + v, 0);
    for (let i = 0; i < n; i++) {
      const dmKg = x[i];
      if (dmKg <= 0.002) continue; // ignore numerical noise < 2 g DM
      const crop = candidateCrops[i];
      const asFedKg = dmKg / (crop.dmPct / 100);
      const batchAsFed = asFedKg * batchDays;
      const dailyCost = asFedKg * crop.pricePerKg;
      const batchCost = batchAsFed * crop.pricePerKg;
      const cpG = dmKg * crop.nutrientsDM.cpPct * 10;
      const meMj = dmKg * crop.nutrientsDM.meMjPerKg;
      const tdnKg = dmKg * (crop.nutrientsDM.tdnPct / 100);
      const itemNdfKg = dmKg * (crop.nutrientsDM.ndfPct / 100);
      const caG = dmKg * crop.nutrientsDM.caPct * 10;
      const pG = dmKg * crop.nutrientsDM.pPct * 10;

      totalAsFedKg += asFedKg;
      totalDmKg += dmKg;
      meSuppliedMj += meMj;
      tdnSuppliedKg += tdnKg;
      cpSuppliedG += cpG;
      ndfKg += itemNdfKg;
      if (isRoughageCategory(crop.category, crop.referenceKey)) {
        forageDmKg += dmKg;
      }
      caSuppliedG += caG;
      pSuppliedG += pG;
      dailyFeedCostInr += dailyCost;

      lines.push({
        cropId: crop.id,
        cropName: crop.name,
        variety: crop.variety,
        category: crop.category,
        asFedKgPerDay: Number(asFedKg.toFixed(3)),
        dmKgPerDay: Number(dmKg.toFixed(3)),
        sharePctDM: totalMixDm > 0 ? Number(((dmKg / totalMixDm) * 100).toFixed(1)) : 0,
        batchAsFedKg: Number(batchAsFed.toFixed(2)),
        pricePerKgLocked: crop.pricePerKg,
        dailyCostInr: Number(dailyCost.toFixed(2)),
        batchCostInr: Number(batchCost.toFixed(2)),
        stockPctUsed: Number(((batchAsFed / Math.max(0.01, crop.availableQtyKg)) * 100).toFixed(1)),
        nutrientSource: crop.nutrientSource,
        confidenceLabel: crop.nutrientConfidenceLabel,
        cpContribG: Math.round(cpG),
        meContribMj: Number(meMj.toFixed(2)),
        tdnContribKg: Number(tdnKg.toFixed(2)),
        ndfContribKg: Number(itemNdfKg.toFixed(2)),
        caContribG: Number(caG.toFixed(1)),
        pContribG: Number(pG.toFixed(1)),
      });
    }

    const combinedDm = totalDmKg + existingDm;
    const achieved: NutrientAchievedSummary = {
      totalAsFedKg: Number(totalAsFedKg.toFixed(2)),
      totalDmKg: Number(combinedDm.toFixed(2)),
      meSuppliedMj: Number(meSuppliedMj.toFixed(1)),
      tdnSuppliedKg: Number(tdnSuppliedKg.toFixed(2)),
      cpSuppliedG: Math.round(cpSuppliedG),
      ndfPctDM: combinedDm > 0 ? Number(((ndfKg / combinedDm) * 100).toFixed(1)) : 0,
      foragePctDM: combinedDm > 0 ? Number(((forageDmKg / combinedDm) * 100).toFixed(1)) : 0,
      caSuppliedG: Number(caSuppliedG.toFixed(1)),
      pSuppliedG: Number(pSuppliedG.toFixed(1)),
      caToPRatio: pSuppliedG > 0 ? Number((caSuppliedG / pSuppliedG).toFixed(2)) : 0,
    };

    return {
      lines,
      achieved,
      dailyCost: Number(dailyFeedCostInr.toFixed(2)),
      batchCost: Number((dailyFeedCostInr * batchDays).toFixed(2)),
    };
  };

  // Solve with full nutritional + stock constraints
  const sol = solveLinearProgram(costPerKgDM, buildConstraints(true));

  if (sol.status === 'optimal') {
    const built = buildOutputFromX(sol.x);
    const withinBudget = built.dailyCost <= dailyBudgetInr + 0.01;
    const diff = Number((dailyBudgetInr - built.dailyCost).toFixed(2));

    if (withinBudget) {
      return {
        feasible: true,
        withinBudget: true,
        reasonCode: 'OPTIMAL',
        summaryMessage: `Optimal least-cost ration found at ₹${built.dailyCost.toFixed(2)}/day (₹${diff.toFixed(2)} under your ₹${dailyBudgetInr.toFixed(2)}/day budget).`,
        limitingFactors: blockedCrops,
        suggestions: [],
        minimumFeasibleDailyCostInr: built.dailyCost,
        minimumFeasibleRation: built.lines,
        minimumFeasibleNutrients: built.achieved,
        ration: built.lines,
        achieved: built.achieved,
        dailyFeedCostInr: built.dailyCost,
        batchFeedCostInr: built.batchCost,
        budgetPerDayInr: dailyBudgetInr,
        budgetDifferenceInr: diff,
        accountedExistingDiet: hasExistingItems,
        existingDietSummary,
      };
    }

    // Nutritionally feasible, but exceeds daily budget
    return {
      feasible: true,
      withinBudget: false,
      reasonCode: 'OVER_BUDGET',
      summaryMessage: `No nutritionally valid ration is feasible within ₹${dailyBudgetInr.toFixed(2)}/day. Minimum feasible daily cost is ₹${built.dailyCost.toFixed(2)}/day.`,
      limitingFactors: [
        `Daily budget shortfall of ₹${Math.abs(diff).toFixed(2)}/day against ICAR requirements (${requirements.cpReqG} g CP, ${requirements.meReqMj} MJ ME, ${requirements.caReqG} g Ca).`,
        ...blockedCrops,
      ],
      suggestions: [
        `Increase daily budget to at least ₹${Math.ceil(built.dailyCost)}/day to satisfy all protein, energy, and mineral requirements.`,
        'Or add lower-cost crop residues / green fodder to reduce concentrate expenditure.',
      ],
      minimumFeasibleDailyCostInr: built.dailyCost,
      minimumFeasibleRation: built.lines,
      minimumFeasibleNutrients: built.achieved,
      ration: [],
      achieved: null,
      dailyFeedCostInr: built.dailyCost,
      batchFeedCostInr: built.batchCost,
      budgetPerDayInr: dailyBudgetInr,
      budgetDifferenceInr: diff,
      accountedExistingDiet: hasExistingItems,
      existingDietSummary,
    };
  }

  // Infeasible with stock! Check if feasible WITHOUT stock limits to isolate stock vs nutrition infeasibility
  const noStockSol = solveLinearProgram(costPerKgDM, buildConstraints(false));
  if (noStockSol.status === 'optimal') {
    const builtNoStock = buildOutputFromX(noStockSol.x);
    const shortStockItems = builtNoStock.lines
      .filter((line) => line.stockPctUsed > 100)
      .map(
        (line) =>
          `${line.cropName}: needs ${line.batchAsFedKg} kg for ${batchDays}-day batch (stock insufficient)`
      );

    return {
      feasible: false,
      withinBudget: false,
      reasonCode: 'INSUFFICIENT_STOCK',
      summaryMessage: `Available ingredient stock is insufficient to sustain a valid ${batchDays}-day batch.`,
      limitingFactors:
        shortStockItems.length > 0
          ? shortStockItems
          : ['Total roughage or concentrate stock cannot cover the selected batch period.'],
      suggestions: [
        `Reduce the batch preparation period (currently ${batchDays} days) or restock low ingredients in Inventory Management.`,
        `Minimum daily cost with adequate stock would be ₹${builtNoStock.dailyCost.toFixed(2)}/day.`,
      ],
      minimumFeasibleDailyCostInr: builtNoStock.dailyCost,
      minimumFeasibleRation: null,
      minimumFeasibleNutrients: null,
      ration: [],
      achieved: null,
      dailyFeedCostInr: 0,
      batchFeedCostInr: 0,
      budgetPerDayInr: dailyBudgetInr,
      budgetDifferenceInr: -dailyBudgetInr,
      accountedExistingDiet: hasExistingItems,
      existingDietSummary,
    };
  }

  // Nutritionally infeasible regardless of stock -> diagnose exact limiting nutrients!
  const limitingFactors: string[] = [...blockedCrops];
  const suggestions: string[] = [];

  const maxCPPossible =
    existingCpG +
    candidateCrops.reduce(
      (sum, c) =>
        sum +
        remDmiMax *
          (c.nutrientsDM.maxInclusionPctDM / 100) *
          c.nutrientsDM.cpPct *
          10,
      0
    );
  const maxCaPossible =
    existingCaG +
    candidateCrops.reduce(
      (sum, c) =>
        sum +
        remDmiMax *
          (c.nutrientsDM.maxInclusionPctDM / 100) *
          c.nutrientsDM.caPct *
          10,
      0
    );
  const maxPPossible =
    existingPG +
    candidateCrops.reduce(
      (sum, c) =>
        sum +
        remDmiMax *
          (c.nutrientsDM.maxInclusionPctDM / 100) *
          c.nutrientsDM.pPct *
          10,
      0
    );
  const hasRoughage = candidateCrops.some((c) => isRoughageCategory(c.category, c.referenceKey)) || existingForageDm > 0;
  const maxMEPossible =
    existingMe +
    candidateCrops.reduce(
      (sum, c) =>
        sum +
        remDmiMax *
          (c.nutrientsDM.maxInclusionPctDM / 100) *
          c.nutrientsDM.meMjPerKg,
      0
    );

  if (!hasRoughage) {
    limitingFactors.push(
      `Minimum forage/roughage requirement (${requirements.minForagePctDM}% DM) cannot be met — no roughage ingredient selected.`
    );
    suggestions.push('Include a crop residue (Bajra Stover, Paddy Straw) or Green Fodder.');
  }
  if (maxCPPossible < requirements.cpReqG) {
    limitingFactors.push(
      `Crude Protein deficit: selected ingredients can supply at most ~${Math.round(maxCPPossible)} g/day under safe inclusion limits vs ${requirements.cpReqG} g/day required.`
    );
    suggestions.push('Include a protein-dense feed such as Moth Bean Grain/Chuni or Groundnut Oil Cake.');
  }
  if (maxCaPossible < requirements.caReqG || maxPPossible < requirements.pReqG) {
    limitingFactors.push(
      `Mineral deficit: Calcium (${requirements.caReqG} g/day) or Phosphorus (${requirements.pReqG} g/day) cannot be met without mineral supplementation.`
    );
    suggestions.push('Include Area-Specific Mineral Mixture (BIS Type II) or legume haulms.');
  }
  if (maxMEPossible < requirements.meReqMj) {
    limitingFactors.push(
      `Metabolizable Energy deficit: selected feeds cannot reach ${requirements.meReqMj} MJ/day within DMI gut-fill limits.`
    );
    suggestions.push('Include energy-dense Bajra grain or concentrate feed.');
  }

  if (limitingFactors.length === 0) {
    limitingFactors.push(
      'Simultaneous NDF fibre, forage ratio, safe inclusion caps, and nutrient density constraints cannot be satisfied by the selected combination.'
    );
    suggestions.push(
      'Ensure at least one dry roughage/green fodder, one energy grain (Bajra), one protein feed (Moth Bean/Oilcake), and a mineral mixture are selected.'
    );
  }

  return {
    feasible: false,
    withinBudget: false,
    reasonCode: 'NO_VALID_NUTRITION_SOLUTION',
    summaryMessage:
      'No nutritionally valid feed mixture exists with the currently selected ingredients and safe inclusion constraints.',
    limitingFactors,
    suggestions,
    minimumFeasibleDailyCostInr: null,
    minimumFeasibleRation: null,
    minimumFeasibleNutrients: null,
    ration: [],
    achieved: null,
    dailyFeedCostInr: 0,
    batchFeedCostInr: 0,
    budgetPerDayInr: dailyBudgetInr,
    budgetDifferenceInr: -dailyBudgetInr,
    accountedExistingDiet: hasExistingItems,
    existingDietSummary,
  };
}
