export interface Germany2026Input {
  grossMonthly: number;
  isAnnual: boolean;
  taxClass: string;
  state: string;
  churchTax: boolean;
  healthInsurance: "gkv" | "pkv";
  zusatzbeitrag: number;
  pkvPremium: number;
  children: boolean;
  age23Plus: boolean;
  saxony: boolean;
}

export interface Germany2026Result {
  monthlyGross: number;
  annualGross: number;
  monthlyNet: number;
  annualNet: number;
  incomeTax: number; // monthly
  soli: number; // monthly
  churchTaxAmount: number; // monthly
  pension: number; // monthly
  unemployment: number; // monthly
  health: number; // monthly
  care: number; // monthly
  totalDeductions: number; // monthly
  effectiveRate: number;
  blueCardEligible: boolean;
  blueCardThreshold: number;
  blueCardGap: number;
}

// 2026 German Lohnsteuer calculation based on §32a EStG tariff
// Uses 2026 tax brackets and the employee allowance (Arbeitnehmer-Pauschbetrag)
// Source: BMF 2026 PAP Anlage 1 and §32a EStG

export function calculateGermany2026(input: Germany2026Input): Germany2026Result {
  const annualGross = input.isAnnual ? input.grossMonthly : input.grossMonthly * 12;
  const monthlyGross = annualGross / 12;

  // 2026 employee allowance (Arbeitnehmer-Pauschbetrag)
  const arbeitsnehmerPauschbetrag = 1230;
  const sonderausgabenPauschbetrag = 36;

  // Social insurance (employee share) - for net pay display
  const BBG_HEALTH = 5512.5;
  const BBG_PENSION = 8450.0;
  const pensionBase = Math.min(monthlyGross, BBG_PENSION);
  const pension = pensionBase * 0.093;
  const unemploymentBase = Math.min(monthlyGross, BBG_PENSION);
  const unemployment = unemploymentBase * 0.013;
  const healthBase = Math.min(monthlyGross, BBG_HEALTH);
  let health: number;
  if (input.healthInsurance === "pkv") {
    health = input.pkvPremium;
  } else {
    const healthRate = 0.073 + input.zusatzbeitrag / 2 / 100;
    health = healthBase * healthRate;
  }
  const careBase = Math.min(monthlyGross, BBG_HEALTH);
  let careRate = 0.018;
  if (!input.children && input.age23Plus) {
    careRate = 0.024;
  }
  if (input.saxony) {
    careRate = input.children ? 0.023 : 0.029;
  }
  const care = careBase * careRate;

  // Vorsorgepauschale (tax allowance for social insurance) - 2026 PAP rules
  // Uses 7.0% base health rate (not 7.3%) per BMF PAP
  const vorsorgePension = Math.min(annualGross, BBG_PENSION * 12) * 0.093;
  const vorsorgeHealthRate = 0.07 + (input.zusatzbeitrag / 2 / 100);
  const vorsorgeHealth = Math.min(annualGross, BBG_HEALTH * 12) * vorsorgeHealthRate;
  const vorsorgeCare = Math.min(annualGross, BBG_HEALTH * 12) * careRate;
  const vorsorgeUnemploymentRaw = Math.min(annualGross, BBG_PENSION * 12) * 0.013;
  const healthCareTotal = vorsorgeHealth + vorsorgeCare;
  const vorsorgeUnemployment = healthCareTotal + vorsorgeUnemploymentRaw <= 1900 ? vorsorgeUnemploymentRaw : Math.max(0, 1900 - healthCareTotal);
  const vorsorgepauschale = Math.ceil(vorsorgePension + vorsorgeHealth + vorsorgeCare + vorsorgeUnemployment);

  // Taxable income: annual gross minus allowances
  const taxableIncome = annualGross - arbeitsnehmerPauschbetrag - vorsorgepauschale - sonderausgabenPauschbetrag;
  // 2026 Grundfreibetrag (basic allowance) - already subtracted via zvE below
  // 2026 income tax tariff (§ 32a EStG) zones and coefficients:
  // Zone 1: tax-free up to €12,348 (Grundfreibetrag)
  // Zone 2: €12,349–€17,799, formula: (914.51·y + 1400)·y, y = (zvE − 12348)/10000
  // Zone 3: €17,800–€69,878, formula: (173.10·z + 2397)·z + 1034.87, z = (zvE − 17799)/10000
  // Zone 4: €69,879–€277,825, tax = 0.42 × zvE − €11,135.63
  // Zone 5: from €277,826, tax = 0.45 × zvE − €19,470.38
  // zvE = taxable income minus Grundfreibetrag
  // zvE is the taxable income (zu versteuerndes Einkommen)
  // The §32a tariff already accounts for the Grundfreibetrag (Zone 1: tax-free up to €12,348)
  const zvE = Math.max(0, taxableIncome);

  let annualIncomeTax = 0;
  if (zvE <= 12348) {
    annualIncomeTax = 0;
  } else if (zvE <= 17799) {
    // Zone 2
    const y = (zvE - 12348) / 10000;
    annualIncomeTax = Math.floor((914.51 * y + 1400) * y);
  } else if (zvE <= 69878) {
    // Zone 3
    const z = (zvE - 17799) / 10000;
    annualIncomeTax = Math.floor((173.10 * z + 2397) * z + 1034.87);
  } else if (zvE <= 277825) {
    // Zone 4
    annualIncomeTax = Math.floor(0.42 * zvE - 11135.63);
  } else {
    // Zone 5
    annualIncomeTax = Math.floor(0.45 * zvE - 19470.38);
  }

  const monthlyIncomeTax = annualIncomeTax / 12;

  // Solidarity surcharge: 5.5% of annual income tax, but only above threshold
  // and with mitigation for tax classes I-IV
  const soliThreshold = input.taxClass === "3" || input.taxClass === "4" ? 40700 : 20350;
  let annualSoli = 0;
  if (annualIncomeTax > soliThreshold) {
    const excess = annualIncomeTax - soliThreshold;
    const fullSoli = annualIncomeTax * 0.055;
    const mitigation = excess * 0.119; // 11.9% mitigation
    annualSoli = Math.min(fullSoli, mitigation);
  }
  const monthlySoli = annualSoli / 12;

  // Church tax: 8% or 9% of income tax, depending on Bundesland
  const churchRate = input.state === "by" || input.state === "bw" ? 0.08 : 0.09;
  const annualChurchTax = input.churchTax ? annualIncomeTax * churchRate : 0;
  const monthlyChurchTax = annualChurchTax / 12;

  const totalMonthlyDeductions = monthlyIncomeTax + monthlySoli + monthlyChurchTax + pension + unemployment + health + care;
  const monthlyNet = monthlyGross - totalMonthlyDeductions;

  // EU Blue Card thresholds (2026)
  const blueCardGeneral = 50700;
  const blueCardShortage = 45934.20;
  const blueCardEligible = annualGross >= blueCardShortage;
  const blueCardThreshold = annualGross >= blueCardGeneral ? blueCardGeneral : blueCardShortage;
  const blueCardGap = Math.max(0, blueCardThreshold - annualGross);

  return {
    monthlyGross,
    annualGross,
    monthlyNet,
    annualNet: monthlyNet * 12,
    incomeTax: monthlyIncomeTax,
    soli: monthlySoli,
    churchTaxAmount: monthlyChurchTax,
    pension,
    unemployment,
    health,
    care,
    totalDeductions: totalMonthlyDeductions,
    effectiveRate: monthlyGross > 0 ? (totalMonthlyDeductions / monthlyGross) * 100 : 0,
    blueCardEligible,
    blueCardThreshold,
    blueCardGap,
  };
}