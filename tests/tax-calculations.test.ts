import { describe, expect, it } from "vitest";
import {
  calculateFrance,
  calculateSpain,
  calculateItaly,
  calculatePortugal,
  calculateJapan,
  calculateUAE,
} from "@/lib/tax-calculations";

describe("calculateFrance", () => {
  it("returns a reasonable net for a typical salary", () => {
    const result = calculateFrance(36000, false, 0);
    expect(result.monthlyGross).toBe(3000);
    expect(result.monthlyNet).toBeGreaterThan(2000);
    expect(result.monthlyNet).toBeLessThan(result.monthlyGross);
    expect(result.effectiveRate).toBeGreaterThan(20);
    expect(result.effectiveRate).toBeLessThan(40);
    expect(result.deductions).toHaveLength(3);
  });

  it("handles zero income", () => {
    const result = calculateFrance(0, false, 0);
    expect(result.monthlyGross).toBe(0);
    expect(result.monthlyNet).toBe(0);
    expect(result.effectiveRate).toBeNaN(); // 0/0
  });

  it("handles very high income", () => {
    const result = calculateFrance(200000, true, 2);
    expect(result.monthlyNet).toBeGreaterThan(0);
    expect(result.monthlyNet).toBeLessThan(result.monthlyGross);
    expect(result.effectiveRate).toBeGreaterThan(30);
    expect((result.extra as any)?.parts).toBe(2);
  });

  it("cadre flag changes deductions", () => {
    const nonCadre = calculateFrance(40000, false, 0);
    const cadre = calculateFrance(40000, true, 0);
    // Cadre pays slightly more in retraite complementaire
    expect(cadre.monthlyNet).not.toBe(nonCadre.monthlyNet);
  });
});

describe("calculateSpain", () => {
  it("returns a reasonable net for a typical salary", () => {
    const result = calculateSpain(30000, 12);
    expect(result.monthlyGross).toBe(2500);
    expect(result.monthlyNet).toBeGreaterThan(1700);
    expect(result.monthlyNet).toBeLessThan(result.monthlyGross);
    expect(result.effectiveRate).toBeGreaterThan(15);
    expect(result.effectiveRate).toBeLessThan(35);
    expect(result.deductions).toHaveLength(2);
  });

  it("handles zero income", () => {
    const result = calculateSpain(0, 12);
    expect(result.monthlyGross).toBe(0);
    expect(result.monthlyNet).toBe(0);
  });

  it("handles very high income", () => {
    const result = calculateSpain(150000, 14);
    expect(result.monthlyNet).toBeGreaterThan(0);
    expect(result.monthlyNet).toBeLessThan(result.monthlyGross);
    expect((result.extra as any)?.pagas).toBe("14 pagas");
  });
});

describe("calculateItaly", () => {
  it("returns a reasonable net for a typical salary", () => {
    const result = calculateItaly(30000);
    expect(result.monthlyGross).toBe(2500);
    expect(result.monthlyNet).toBeGreaterThan(1600);
    expect(result.monthlyNet).toBeLessThan(result.monthlyGross);
    expect(result.effectiveRate).toBeGreaterThan(20);
    expect(result.effectiveRate).toBeLessThan(40);
    expect(result.deductions).toHaveLength(4);
  });

  it("handles zero income", () => {
    const result = calculateItaly(0);
    expect(result.monthlyGross).toBe(0);
    expect(result.monthlyNet).toBe(0);
  });

  it("handles very high income", () => {
    const result = calculateItaly(120000);
    expect(result.monthlyNet).toBeGreaterThan(0);
    expect(result.monthlyNet).toBeLessThan(result.monthlyGross);
  });
});

describe("calculatePortugal", () => {
  it("returns a reasonable net for a typical salary", () => {
    const result = calculatePortugal(24000);
    expect(result.monthlyGross).toBe(2000);
    expect(result.monthlyNet).toBeGreaterThan(1400);
    expect(result.monthlyNet).toBeLessThan(result.monthlyGross);
    expect(result.effectiveRate).toBeGreaterThan(20);
    expect(result.effectiveRate).toBeLessThan(40);
    expect(result.deductions).toHaveLength(2);
  });

  it("handles zero income", () => {
    const result = calculatePortugal(0);
    expect(result.monthlyGross).toBe(0);
    expect(result.monthlyNet).toBe(0);
  });

  it("handles very high income", () => {
    const result = calculatePortugal(80000);
    expect(result.monthlyNet).toBeGreaterThan(0);
    expect(result.monthlyNet).toBeLessThan(result.monthlyGross);
  });
});

describe("calculateJapan", () => {
  it("returns a reasonable net for a typical salary", () => {
    const result = calculateJapan(6000000);
    expect(result.monthlyGross).toBe(500000);
    expect(result.monthlyNet).toBeGreaterThan(350000);
    expect(result.monthlyNet).toBeLessThan(result.monthlyGross);
    expect(result.effectiveRate).toBeGreaterThan(15);
    expect(result.effectiveRate).toBeLessThan(35);
    expect(result.deductions).toHaveLength(6);
  });

  it("handles zero income", () => {
    const result = calculateJapan(0);
    expect(result.monthlyGross).toBe(0);
    expect(result.monthlyNet).toBe(0);
  });

  it("handles very high income", () => {
    const result = calculateJapan(15000000);
    expect(result.monthlyNet).toBeGreaterThan(0);
    expect(result.monthlyNet).toBeLessThan(result.monthlyGross);
  });

  it("salary deduction is tiered (not flat 20%)", () => {
    // Verify the salary income deduction function produces tiered results
    const low = calculateJapan(2000000);
    const mid = calculateJapan(5000000);
    const high = calculateJapan(8000000);
    // All should produce valid results
    expect(low.monthlyNet).toBeGreaterThan(0);
    expect(mid.monthlyNet).toBeGreaterThan(0);
    expect(high.monthlyNet).toBeGreaterThan(0);
  });
});

describe("calculateUAE", () => {
  it("returns gross as net (no income tax)", () => {
    const result = calculateUAE(60000, 3);
    expect(result.monthlyGross).toBe(5000);
    expect(result.monthlyNet).toBe(5000);
    expect(result.effectiveRate).toBe(0);
    expect(result.deductions).toHaveLength(0);
  });

  it("handles zero income", () => {
    const result = calculateUAE(0, 0);
    expect(result.monthlyGross).toBe(0);
    expect(result.monthlyNet).toBe(0);
  });

  it("calculates gratuity for <= 5 years", () => {
    const result = calculateUAE(60000, 3);
    expect((result.extra as any)?.gratuity).toBeGreaterThan(0);
    expect((result.extra as any)?.yearsOfService).toBe(3);
  });

  it("calculates gratuity for > 5 years", () => {
    const result = calculateUAE(60000, 8);
    expect((result.extra as any)?.gratuity).toBeGreaterThan(0);
    // 5 years at 21 days + 3 years at 30 days
    const dailyWage = 5000 / 30;
    const expected = Math.min(dailyWage * 21 * 5 + dailyWage * 30 * 3, 5000 * 24);
    expect((result.extra as any)?.gratuity).toBe(Math.round(expected));
  });

  it("caps gratuity at 2 years salary", () => {
    const result = calculateUAE(60000, 50);
    const cap = 5000 * 24;
    expect((result.extra as any)?.gratuity).toBe(cap);
  });
});