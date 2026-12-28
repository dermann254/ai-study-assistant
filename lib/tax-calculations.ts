// Progressive tax and social security calculations for net salary page.
// Real payroll formulas for each country's payslip deductions.

export interface FranceExtra {
  cadre: string;
  parts: number;
}

export interface SpainExtra {
  pagas: string;
  pagasAmount: number;
}

export interface UAEExtra {
  gratuity: number;
  yearsOfService: number;
  dailyWage: number;
}

export type TaxExtra = FranceExtra | SpainExtra | UAEExtra;

export interface TaxResult {
  monthlyGross: number;
  annualGross: number;
  monthlyNet: number;
  annualNet: number;
  deductions: { label: string; amount: number }[];
  effectiveRate: number;
  // Country-specific extras
  extra?: TaxExtra;
}

// --- France ---
// IR (impôt sur le revenu) progressive brackets 2024 + cotisations sociales
export function calculateFrance(annualGross: number, cadre: boolean, children: number): TaxResult {
  const monthlyGross = annualGross / 12;
  // Cotisations sociales (employee share)
  const csgCrds = annualGross * 0.092; // CSG 9.2% (deductible part)
  const csgNonDeductible = annualGross * 0.005; // CSG non-deductible 0.5%
  const crds = annualGross * 0.005; // CRDS 0.5%
  // Retraite complementaire (Agirc-Arrco)
  const retraiteBase = annualGross * (cadre ? 0.0401 : 0.0315); // T1
  const retraiteComplementaire = annualGross * (cadre ? 0.0972 : 0.07875); // T2 (approx)
  // Assurance chomage
  const chomage = annualGross * 0.000; // employee share 0 since 2018 reform (employer pays)
  // Total cotisations
  const totalCotisations = csgCrds + csgNonDeductible + crds + retraiteBase + retraiteComplementaire + chomage;
  const monthlyCotisations = totalCotisations / 12;

  // IR taxable income (after deductible cotisations)
  const taxableIncome = annualGross - csgCrds - retraiteBase - retraiteComplementaire;
  // Quotient familial
  const parts = 1 + children * 0.5;
  const quotient = taxableIncome / parts;
  // IR brackets 2024
  function irBracket(q: number): number {
    if (q <= 11294) return 0;
    if (q <= 28797) return (q - 11294) * 0.11;
    if (q <= 82341) return (28797 - 11294) * 0.11 + (q - 28797) * 0.30;
    if (q <= 177106) return (28797 - 11294) * 0.11 + (82341 - 28797) * 0.30 + (q - 82341) * 0.41;
    return (28797 - 11294) * 0.11 + (82341 - 28797) * 0.30 + (177106 - 82341) * 0.41 + (q - 177106) * 0.45;
  }
  const annualIR = irBracket(quotient) * parts;
  const monthlyIR = annualIR / 12;

  const totalMonthlyDeductions = monthlyCotisations + monthlyIR;
  const monthlyNet = monthlyGross - totalMonthlyDeductions;
  const annualNet = monthlyNet * 12;

  return {
    monthlyGross,
    annualGross,
    monthlyNet,
    annualNet,
    deductions: [
      { label: "CSG-CRDS (9.7%)", amount: (csgCrds + csgNonDeductible + crds) / 12 },
      { label: "Retraite (pension)", amount: (retraiteBase + retraiteComplementaire) / 12 },
      { label: "Income Tax (IR)", amount: monthlyIR },
    ],
    effectiveRate: monthlyGross > 0 ? (totalMonthlyDeductions / monthlyGross) * 100 : 0,
    extra: { cadre: cadre ? "Cadre" : "Non-Cadre", parts },
  };
}

// --- Spain ---
// IRPF progressive + Seguridad Social (employee ~6.35%)
// Note: IRPF rates below are combined (state + regional) approximations.
// State-only rates vary by autonomous community; combined rates shown here
// approximate the total for a typical region (e.g., Madrid).
export function calculateSpain(annualGross: number, pagas: number): TaxResult {
  const monthlyGross = annualGross / 12;
  // Seguridad Social employee contribution (~6.35%)
  const ssRate = 0.0635;
  const monthlySS = monthlyGross * ssRate;
  const annualSS = monthlySS * 12;

  // IRPF (simplified progressive brackets 2024)
  const taxableIncome = annualGross - annualSS;
  function irpfBracket(taxable: number): number {
    if (taxable <= 12450) return taxable * 0.19;
    if (taxable <= 20200) return 12450 * 0.19 + (taxable - 12450) * 0.24;
    if (taxable <= 35200) return 12450 * 0.19 + (20200 - 12450) * 0.24 + (taxable - 20200) * 0.30;
    if (taxable <= 60000) return 12450 * 0.19 + (20200 - 12450) * 0.24 + (35200 - 20200) * 0.30 + (taxable - 35200) * 0.37;
    if (taxable <= 300000) return 12450 * 0.19 + (20200 - 12450) * 0.24 + (35200 - 20200) * 0.30 + (60000 - 35200) * 0.37 + (taxable - 60000) * 0.45;
    return 12450 * 0.19 + (20200 - 12450) * 0.24 + (35200 - 20200) * 0.30 + (60000 - 35200) * 0.37 + (300000 - 60000) * 0.45 + (taxable - 300000) * 0.47;
  }
  const annualIRPF = irpfBracket(taxableIncome);
  const monthlyIRPF = annualIRPF / 12;

  const totalMonthlyDeductions = monthlySS + monthlyIRPF;
  const monthlyNet = monthlyGross - totalMonthlyDeductions;
  const annualNet = monthlyNet * 12;

  return {
    monthlyGross,
    annualGross,
    monthlyNet,
    annualNet,
    deductions: [
      { label: "Seguridad Social (6.35%)", amount: monthlySS },
      { label: "IRPF (income tax)", amount: monthlyIRPF },
    ],
    effectiveRate: monthlyGross > 0 ? (totalMonthlyDeductions / monthlyGross) * 100 : 0,
    extra: { pagas: `${pagas} pagas`, pagasAmount: pagas === 14 ? monthlyGross * 2 : 0 },
  };
}

// --- Italy ---
// IRPEF progressive + INPS (~9.19% employee) + regional/municipal
export function calculateItaly(annualGross: number): TaxResult {
  const monthlyGross = annualGross / 12;
  // INPS employee contribution (~9.19%)
  const annualINPS = annualGross * 0.0919;
  const monthlyINPS = annualINPS / 12;

  // IRPEF brackets 2024
  const taxableIncome = annualGross - annualINPS;
  function irpefBracket(taxable: number): number {
    if (taxable <= 28000) return taxable * 0.23;
    if (taxable <= 50000) return 28000 * 0.23 + (taxable - 28000) * 0.35;
    return 28000 * 0.23 + (50000 - 28000) * 0.35 + (taxable - 50000) * 0.43;
  }
  const annualIRPEF = irpefBracket(taxableIncome);
  const monthlyIRPEF = annualIRPEF / 12;

  // Regional tax (approx 1.73% - 3.33%, use 2.03% average)
  const regionalTax = taxableIncome * 0.0203;
  const monthlyRegional = regionalTax / 12;
  // Municipal tax (approx 0.1% - 0.9%, use 0.5%)
  const municipalTax = taxableIncome * 0.005;
  const monthlyMunicipal = municipalTax / 12;

  const totalMonthlyDeductions = monthlyINPS + monthlyIRPEF + monthlyRegional + monthlyMunicipal;
  const monthlyNet = monthlyGross - totalMonthlyDeductions;
  const annualNet = monthlyNet * 12;

  return {
    monthlyGross,
    annualGross,
    monthlyNet,
    annualNet,
    deductions: [
      { label: "INPS (9.19%)", amount: monthlyINPS },
      { label: "IRPEF (income tax)", amount: monthlyIRPEF },
      { label: "Regional tax (2.03%)", amount: monthlyRegional },
      { label: "Municipal tax (0.5%)", amount: monthlyMunicipal },
    ],
    effectiveRate: monthlyGross > 0 ? (totalMonthlyDeductions / monthlyGross) * 100 : 0,
  };
}

// --- Portugal ---
// IRS progressive + Segurança Social (11% employee)
export function calculatePortugal(annualGross: number): TaxResult {
  const monthlyGross = annualGross / 12;
  // Segurança Social employee (11%)
  const annualSS = annualGross * 0.11;
  const monthlySS = annualSS / 12;

  // IRS brackets 2024 (official table per Law 33/2024)
  const taxableIncome = annualGross - annualSS;
  function irsBracket(taxable: number): number {
    if (taxable <= 7703) return taxable * 0.13;
    if (taxable <= 11623) return 7703 * 0.13 + (taxable - 7703) * 0.165;
    if (taxable <= 16472) return 7703 * 0.13 + (11623 - 7703) * 0.165 + (taxable - 11623) * 0.22;
    if (taxable <= 21321) return 7703 * 0.13 + (11623 - 7703) * 0.165 + (16472 - 11623) * 0.22 + (taxable - 16472) * 0.25;
    if (taxable <= 27146) return 7703 * 0.13 + (11623 - 7703) * 0.165 + (16472 - 11623) * 0.22 + (21321 - 16472) * 0.25 + (taxable - 21321) * 0.32;
    if (taxable <= 39791) return 7703 * 0.13 + (11623 - 7703) * 0.165 + (16472 - 11623) * 0.22 + (21321 - 16472) * 0.25 + (27146 - 21321) * 0.32 + (taxable - 27146) * 0.355;
    if (taxable <= 43000) return 7703 * 0.13 + (11623 - 7703) * 0.165 + (16472 - 11623) * 0.22 + (21321 - 16472) * 0.25 + (27146 - 21321) * 0.32 + (39791 - 27146) * 0.355 + (taxable - 39791) * 0.435;
    if (taxable <= 80000) return 7703 * 0.13 + (11623 - 7703) * 0.165 + (16472 - 11623) * 0.22 + (21321 - 16472) * 0.25 + (27146 - 21321) * 0.32 + (39791 - 27146) * 0.355 + (43000 - 39791) * 0.435 + (taxable - 43000) * 0.45;
    return 7703 * 0.13 + (11623 - 7703) * 0.165 + (16472 - 11623) * 0.22 + (21321 - 16472) * 0.25 + (27146 - 21321) * 0.32 + (39791 - 27146) * 0.355 + (43000 - 39791) * 0.435 + (80000 - 43000) * 0.45 + (taxable - 80000) * 0.48;
  }
  const annualIRS = irsBracket(taxableIncome);
  const monthlyIRS = annualIRS / 12;

  const totalMonthlyDeductions = monthlySS + monthlyIRS;
  const monthlyNet = monthlyGross - totalMonthlyDeductions;
  const annualNet = monthlyNet * 12;

  return {
    monthlyGross,
    annualGross,
    monthlyNet,
    annualNet,
    deductions: [
      { label: "Segurança Social (11%)", amount: monthlySS },
      { label: "IRS (income tax)", amount: monthlyIRS },
    ],
    effectiveRate: monthlyGross > 0 ? (totalMonthlyDeductions / monthlyGross) * 100 : 0,
  };
}

// --- Japan ---
// Income tax (progressive) + Shakai Hoken (health, pension, unemployment, nursing care) + resident tax
// Note: Some values are approximations that vary by prefecture/municipality:
// - Health insurance rate (4.9%) varies by prefecture
// - Resident tax (10%) is an average; actual rates vary by municipality
// - Nursing care insurance (0.8%) applies only to those aged 40+
// - Salary income deduction (給与所得控除) uses tiered brackets per Japanese tax law
//   (not a flat 20% approximation)
export function calculateJapan(annualGross: number): TaxResult {
  const monthlyGross = annualGross / 12;
  // Shakai Hoken (employee share)
  // Health insurance: ~4.9% (varies by prefecture, use 4.9%)
  const healthInsurance = annualGross * 0.049;
  // Pension (kosei nenkin): 9.15%
  const pension = annualGross * 0.0915;
  // Unemployment insurance: 0.3%
  const unemployment = annualGross * 0.003;
  // Nursing care insurance (age 40+): 0.8% (assume applicable)
  const nursingCare = annualGross * 0.008;
  const totalShakaiHoken = healthInsurance + pension + unemployment + nursingCare;
  const monthlyShakaiHoken = totalShakaiHoken / 12;

  // Income tax (progressive)
  // Basic deduction (基礎控除): 480,000 JPY for income up to 24,000,000
  const basicDeduction = annualGross <= 24000000 ? 480000 : 0;
  // Salary income deduction (給与所得控除) - tiered per Japanese tax law
  function salaryIncomeDeduction(gross: number): number {
    if (gross <= 1625000) return 550000;
    if (gross <= 1800000) return Math.floor(gross * 0.4) - 100000;
    if (gross <= 3600000) return Math.floor(gross * 0.3) + 80000;
    if (gross <= 6600000) return Math.floor(gross * 0.2) + 440000;
    if (gross <= 8500000) return Math.floor(gross * 0.1) + 1100000;
    return 1950000; // cap per Japanese tax law (Reiwa 6 year)
  }
  const salaryDeduction = salaryIncomeDeduction(annualGross);
  const taxableIncome = Math.max(0, annualGross - basicDeduction - salaryDeduction);
  function japanIncomeTax(taxable: number): number {
    if (taxable <= 1950000) return taxable * 0.05;
    if (taxable <= 3300000) return 1950000 * 0.05 + (taxable - 1950000) * 0.10;
    if (taxable <= 6950000) return 1950000 * 0.05 + (3300000 - 1950000) * 0.10 + (taxable - 3300000) * 0.20;
    if (taxable <= 9000000) return 1950000 * 0.05 + (3300000 - 1950000) * 0.10 + (6950000 - 3300000) * 0.20 + (taxable - 6950000) * 0.23;
    if (taxable <= 18000000) return 1950000 * 0.05 + (3300000 - 1950000) * 0.10 + (6950000 - 3300000) * 0.20 + (9000000 - 6950000) * 0.23 + (taxable - 9000000) * 0.33;
    return 1950000 * 0.05 + (3300000 - 1950000) * 0.10 + (6950000 - 3300000) * 0.20 + (9000000 - 6950000) * 0.23 + (18000000 - 9000000) * 0.33 + (taxable - 18000000) * 0.40;
  }
  const annualIncomeTax = japanIncomeTax(taxableIncome);
  // Reconstruction surtax (2.1%)
  const reconstructionTax = annualIncomeTax * 0.021;
  const monthlyIncomeTax = (annualIncomeTax + reconstructionTax) / 12;

  // Resident tax (approx 10% of taxable income, paid monthly from June)
  const residentTax = taxableIncome * 0.10;
  const monthlyResidentTax = residentTax / 12;

  const totalMonthlyDeductions = monthlyShakaiHoken + monthlyIncomeTax + monthlyResidentTax;
  const monthlyNet = monthlyGross - totalMonthlyDeductions;
  const annualNet = monthlyNet * 12;

  return {
    monthlyGross,
    annualGross,
    monthlyNet,
    annualNet,
    deductions: [
      { label: "Health Insurance (4.9%)", amount: healthInsurance / 12 },
      { label: "Pension (9.15%)", amount: pension / 12 },
      { label: "Unemployment (0.3%)", amount: unemployment / 12 },
      { label: "Nursing Care (0.8%)", amount: nursingCare / 12 },
      { label: "Income Tax", amount: monthlyIncomeTax },
      { label: "Resident Tax (10%)", amount: monthlyResidentTax },
    ],
    effectiveRate: monthlyGross > 0 ? (totalMonthlyDeductions / monthlyGross) * 100 : 0,
  };
}

// --- UAE ---
// No income tax. Gratuity (end of service benefit) estimator.
export function calculateUAE(annualGross: number, yearsOfService: number): TaxResult {
  const monthlyGross = annualGross / 12;
  // Gratuity: 21 days salary per year for first 5 years, 30 days for years 6+
  const dailyWage = monthlyGross / 30;
  let gratuity = 0;
  if (yearsOfService <= 5) {
    gratuity = dailyWage * 21 * yearsOfService;
  } else {
    gratuity = dailyWage * 21 * 5 + dailyWage * 30 * (yearsOfService - 5);
  }
  // Cap at 2 years salary
  const cap = monthlyGross * 24;
  gratuity = Math.min(gratuity, cap);

  // No deductions
  const monthlyNet = monthlyGross;
  const annualNet = monthlyNet * 12;

  return {
    monthlyGross,
    annualGross,
    monthlyNet,
    annualNet,
    deductions: [],
    effectiveRate: 0,
    extra: {
      gratuity: Math.round(gratuity),
      yearsOfService,
      dailyWage: Math.round(dailyWage * 100) / 100,
    },
  };
}
