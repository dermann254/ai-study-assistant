import { describe, expect, it } from "vitest";
import { calculateGermany2026, type Germany2026Input } from "@/lib/salary-calculators/germany-2026";

const defaults: Germany2026Input = {
  grossMonthly: 0, isAnnual: true, taxClass: "1", state: "nw", churchTax: false,
  healthInsurance: "gkv", zusatzbeitrag: 2.5, pkvPremium: 400,
  children: false, age23Plus: true, saxony: false,
};

const calculate = (annualGross: number, isAnnual = true) => calculateGermany2026({
  ...defaults, grossMonthly: isAnnual ? annualGross : annualGross / 12, isAnnual,
});

describe("Germany salary regression cases", () => {
  it.each([true, false])("returns a finite zero deduction rate at zero income (annual=%s)", isAnnual => {
    const result = calculate(0, isAnnual);
    expect(result.monthlyGross).toBe(0);
    expect(result.monthlyNet).toBe(0);
    expect(result.totalDeductions).toBe(0);
    expect(result.effectiveRate).toBe(0);
    expect(result.effectiveRate.toFixed(1)).toBe("0.0");
  });

  it("does not divide a private insurance premium by zero income", () => {
    const result = calculateGermany2026({ ...defaults, healthInsurance: "pkv" });
    expect(result.health).toBe(400);
    expect(result.effectiveRate).toBe(0);
    expect(Number.isFinite(result.monthlyNet)).toBe(true);
  });

  it.each([true, false])("uses the displayed Blue Card threshold for its gap (annual=%s)", isAnnual => {
    const result = calculate(40000, isAnnual);
    expect(result.blueCardEligible).toBe(false);
    expect(result.blueCardThreshold).toBe(45934.2);
    expect(result.blueCardGap).toBeCloseTo(5934.2, 6);
    expect(result.blueCardGap).toBeCloseTo(result.blueCardThreshold - result.annualGross, 6);
  });

  it.each([0, 40000, 45934.19, 45934.2, 45934.21, 50000, 50699.99, 50700, 55000])(
    "keeps eligibility, gap and the selected threshold consistent at gross %s", annualGross => {
      const result = calculate(annualGross);
      expect(result.blueCardThreshold).toBe(annualGross >= 50700 ? 50700 : 45934.2);
      expect(result.blueCardEligible).toBe(annualGross >= result.blueCardThreshold);
      expect(result.blueCardGap).toBeCloseTo(Math.max(0, result.blueCardThreshold - annualGross), 6);
      if (result.blueCardEligible) expect(result.blueCardGap).toBe(0);
    },
  );

  it("preserves ordinary positive-income calculations and annual/monthly equivalence", () => {
    const annual = calculate(55000);
    const monthly = calculate(55000, false);
    expect(monthly).toEqual(annual);
    expect(annual.monthlyNet).toBeGreaterThan(0);
    expect(annual.monthlyNet).toBeLessThan(annual.monthlyGross);
    expect(annual.effectiveRate).toBeCloseTo(annual.totalDeductions / annual.monthlyGross * 100, 10);
  });
});
