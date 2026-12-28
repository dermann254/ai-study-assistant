import { describe, expect, it } from "vitest";
import { calculateFrance, calculateSpain, calculateItaly, calculatePortugal, calculateJapan, calculateUAE } from "@/lib/tax-calculations";

const calculators = [
  ["France", (gross: number) => calculateFrance(gross, false, 0)],
  ["Spain", (gross: number) => calculateSpain(gross, 12)],
  ["Italy", calculateItaly],
  ["Portugal", calculatePortugal],
  ["Japan", calculateJapan],
  ["UAE", (gross: number) => calculateUAE(gross, 3)],
] as const;

describe.each(calculators)("%s salary zero-income regression", (_, calculate) => {
  it("returns finite zero amounts and a displayable zero rate", () => {
    const result = calculate(0);
    expect(result.monthlyGross).toBe(0);
    expect(result.annualGross).toBe(0);
    expect(result.monthlyNet).toBe(0);
    expect(result.annualNet).toBe(0);
    expect(result.deductions.every(d => d.amount === 0)).toBe(true);
    expect(result.effectiveRate).toBe(0);
    expect(result.effectiveRate.toFixed(1)).toBe("0.0");
  });
});
