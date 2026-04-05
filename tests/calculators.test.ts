import { describe, it, expect } from "vitest";
import { calculateEMI, calculateSIP, calculateCompoundInterest, calculateRentVsBuy, calculatePrepayVsInvest, calculateSIPvsLumpsum } from "../src/lib/calculators";

/* ════════════════════════════════════════════════════════════
 *  EMI Calculator
 * ════════════════════════════════════════════════════════════ */
describe("calculateEMI", () => {
  it("calculates standard home loan EMI correctly", () => {
    // 10L @ 8.5% for 20 years = well-known EMI ~8678
    const r = calculateEMI(1000000, 8.5, 240);
    expect(r.emi).toBeGreaterThan(8600);
    expect(r.emi).toBeLessThan(8700);
    expect(r.totalPayment).toBeCloseTo(r.emi * 240, -1);
    expect(r.totalInterest).toBeCloseTo(r.totalPayment - 1000000, -1);
  });

  it("calculates car loan EMI", () => {
    // 5L @ 9% for 5 years (60 months)
    const r = calculateEMI(500000, 9, 60);
    expect(r.emi).toBeGreaterThan(10000);
    expect(r.emi).toBeLessThan(10500);
  });

  it("returns zero for zero principal", () => {
    const r = calculateEMI(0, 10, 12);
    expect(r.emi).toBe(0);
    expect(r.totalPayment).toBe(0);
    expect(r.totalInterest).toBe(0);
  });

  it("returns zero for zero tenure", () => {
    const r = calculateEMI(100000, 10, 0);
    expect(r.emi).toBe(0);
  });

  it("handles zero interest rate (interest-free loan)", () => {
    const r = calculateEMI(120000, 0, 12);
    expect(r.emi).toBe(10000);
    expect(r.totalPayment).toBe(120000);
    expect(r.totalInterest).toBe(0);
  });

  it("total interest is always positive for positive rate", () => {
    const r = calculateEMI(1000000, 12, 120);
    expect(r.totalInterest).toBeGreaterThan(0);
  });

  it("shorter tenure means higher EMI but less total interest", () => {
    const short = calculateEMI(500000, 10, 36);
    const long = calculateEMI(500000, 10, 60);
    expect(short.emi).toBeGreaterThan(long.emi);
    expect(short.totalInterest).toBeLessThan(long.totalInterest);
  });

  it("higher rate means higher EMI", () => {
    const low = calculateEMI(500000, 8, 60);
    const high = calculateEMI(500000, 12, 60);
    expect(high.emi).toBeGreaterThan(low.emi);
  });

  it("results are rounded to 2 decimal places", () => {
    const r = calculateEMI(333333, 7.7, 47);
    const decimals = (r.emi.toString().split(".")[1] || "").length;
    expect(decimals).toBeLessThanOrEqual(2);
  });
});

/* ════════════════════════════════════════════════════════════
 *  SIP Calculator
 * ════════════════════════════════════════════════════════════ */
describe("calculateSIP", () => {
  it("calculates 10K/month @ 12% for 10 years", () => {
    const r = calculateSIP(10000, 12, 120);
    // Expected FV ~23.23L
    expect(r.futureValue).toBeGreaterThan(2300000);
    expect(r.futureValue).toBeLessThan(2400000);
    expect(r.totalInvested).toBe(1200000);
    expect(r.totalReturns).toBeCloseTo(r.futureValue - r.totalInvested, 0);
  });

  it("returns zero for zero monthly investment", () => {
    const r = calculateSIP(0, 12, 120);
    expect(r.futureValue).toBe(0);
    expect(r.totalInvested).toBe(0);
    expect(r.totalReturns).toBe(0);
  });

  it("returns zero for zero tenure", () => {
    const r = calculateSIP(10000, 12, 0);
    expect(r.futureValue).toBe(0);
  });

  it("handles zero return (plain saving)", () => {
    const r = calculateSIP(5000, 0, 60);
    expect(r.futureValue).toBe(300000);
    expect(r.totalInvested).toBe(300000);
    expect(r.totalReturns).toBe(0);
  });

  it("longer tenure yields more returns", () => {
    const short = calculateSIP(10000, 12, 60);
    const long = calculateSIP(10000, 12, 120);
    expect(long.futureValue).toBeGreaterThan(short.futureValue);
    expect(long.totalReturns).toBeGreaterThan(short.totalReturns);
  });

  it("higher return rate yields more wealth", () => {
    const low = calculateSIP(10000, 8, 120);
    const high = calculateSIP(10000, 15, 120);
    expect(high.futureValue).toBeGreaterThan(low.futureValue);
  });

  it("total invested = monthly × months", () => {
    const r = calculateSIP(7500, 10, 84);
    expect(r.totalInvested).toBe(7500 * 84);
  });

  it("results are rounded to 2 decimal places", () => {
    const r = calculateSIP(3333, 11.1, 77);
    const decimals = (r.futureValue.toString().split(".")[1] || "").length;
    expect(decimals).toBeLessThanOrEqual(2);
  });
});

/* ════════════════════════════════════════════════════════════
 *  Compound Interest Calculator
 * ════════════════════════════════════════════════════════════ */
describe("calculateCompoundInterest", () => {
  it("calculates 5L @ 8% for 10 years (monthly compounding)", () => {
    const r = calculateCompoundInterest(500000, 8, 10, 12);
    // A ≈ 500000 × (1 + 0.08/12)^(120) ≈ 1,107,064
    expect(r.futureValue).toBeGreaterThan(1100000);
    expect(r.futureValue).toBeLessThan(1115000);
    expect(r.totalInterest).toBeCloseTo(r.futureValue - 500000, 0);
  });

  it("returns principal for zero rate", () => {
    const r = calculateCompoundInterest(100000, 0, 10, 12);
    expect(r.futureValue).toBe(100000);
    expect(r.totalInterest).toBe(0);
  });

  it("returns zero for zero principal", () => {
    const r = calculateCompoundInterest(0, 10, 10, 12);
    expect(r.futureValue).toBe(0);
    expect(r.totalInterest).toBe(0);
  });

  it("returns zero for zero tenure", () => {
    const r = calculateCompoundInterest(100000, 10, 0, 12);
    expect(r.futureValue).toBe(0);
  });

  it("more frequent compounding yields slightly more", () => {
    const yearly = calculateCompoundInterest(1000000, 10, 10, 1);
    const monthly = calculateCompoundInterest(1000000, 10, 10, 12);
    expect(monthly.futureValue).toBeGreaterThan(yearly.futureValue);
  });

  it("longer tenure yields exponentially more", () => {
    const ten = calculateCompoundInterest(1000000, 10, 10, 12);
    const twenty = calculateCompoundInterest(1000000, 10, 20, 12);
    // 20 years should be much more than 2× the interest of 10 years (compounding effect)
    expect(twenty.totalInterest).toBeGreaterThan(ten.totalInterest * 2);
  });

  it("defaults to monthly compounding", () => {
    const explicit = calculateCompoundInterest(100000, 10, 5, 12);
    const defaulted = calculateCompoundInterest(100000, 10, 5);
    expect(defaulted.futureValue).toBe(explicit.futureValue);
  });

  it("annual compounding matches simple formula", () => {
    // A = P(1+r)^t = 100000 × 1.1^5 = 161051.00
    const r = calculateCompoundInterest(100000, 10, 5, 1);
    expect(r.futureValue).toBeCloseTo(161051, 0);
  });

  it("results are rounded to 2 decimal places", () => {
    const r = calculateCompoundInterest(333333, 7.7, 7, 4);
    const decimals = (r.futureValue.toString().split(".")[1] || "").length;
    expect(decimals).toBeLessThanOrEqual(2);
  });
});

/* ════════════════════════════════════════════════════════════
 *  Rent vs Buy Calculator
 * ════════════════════════════════════════════════════════════ */
describe("calculateRentVsBuy", () => {
  it("returns year-by-year comparison for given tenure", () => {
    const r = calculateRentVsBuy(5000000, 20, 8.5, 20, 25000, 5, 4, 1, 12);
    expect(r.years.length).toBe(20);
    expect(r.years[0].year).toBe(1);
    expect(r.years[19].year).toBe(20);
  });

  it("computes EMI and down payment correctly", () => {
    const r = calculateRentVsBuy(5000000, 20, 8.5, 20, 25000, 5, 4, 1, 12);
    expect(r.downPayment).toBe(1000000);
    expect(r.loanAmount).toBe(4000000);
    expect(r.emi).toBeGreaterThan(30000);
    expect(r.emi).toBeLessThan(40000);
  });

  it("calculates final property value with appreciation", () => {
    const r = calculateRentVsBuy(5000000, 20, 8.5, 20, 25000, 5, 4, 1, 12);
    // 50L at 4% for 20 years ≈ 50L × 1.04^20 ≈ 109.6L
    expect(r.finalPropertyValue).toBeGreaterThan(10000000);
    expect(r.finalPropertyValue).toBeLessThan(12000000);
  });

  it("gives a verdict of buy or rent", () => {
    const r = calculateRentVsBuy(5000000, 20, 8.5, 20, 25000, 5, 4, 1, 12);
    expect(["buy", "rent"]).toContain(r.verdict);
  });

  it("high rent with low property price favors buying", () => {
    const r = calculateRentVsBuy(3000000, 20, 7, 15, 30000, 8, 5, 0.5, 8);
    expect(r.verdict).toBe("buy");
  });

  it("cumulative costs increase over years", () => {
    const r = calculateRentVsBuy(5000000, 20, 8.5, 20, 25000, 5, 4, 1, 12);
    for (let i = 1; i < r.years.length; i++) {
      expect(r.years[i].rentTotal).toBeGreaterThan(r.years[i - 1].rentTotal);
      expect(r.years[i].buyTotal).toBeGreaterThan(r.years[i - 1].buyTotal);
    }
  });
});

/* ════════════════════════════════════════════════════════════
 *  Prepay vs Invest Calculator
 * ════════════════════════════════════════════════════════════ */
describe("calculatePrepayVsInvest", () => {
  it("returns neutral for zero/negative inputs", () => {
    const r = calculatePrepayVsInvest(0, 8, 120, 100000, 12);
    expect(r.verdict).toBe("neutral");
    expect(r.interestSaved).toBe(0);
  });

  it("calculates interest saved and investment gain", () => {
    const r = calculatePrepayVsInvest(3000000, 8.5, 180, 500000, 12);
    expect(r.interestSaved).toBeGreaterThan(0);
    expect(r.investmentGain).toBeGreaterThan(0);
    expect(r.emi).toBeGreaterThan(0);
  });

  it("months saved is non-negative", () => {
    const r = calculatePrepayVsInvest(3000000, 8.5, 180, 500000, 12);
    expect(r.monthsSaved).toBeGreaterThanOrEqual(0);
  });

  it("higher investment return favors investing", () => {
    const r = calculatePrepayVsInvest(3000000, 8.5, 240, 500000, 18);
    expect(r.verdict).toBe("invest");
    expect(r.investmentGain).toBeGreaterThan(r.interestSaved);
  });

  it("very low investment return favors prepaying", () => {
    const r = calculatePrepayVsInvest(3000000, 12, 240, 500000, 5);
    expect(r.verdict).toBe("prepay");
    expect(r.interestSaved).toBeGreaterThan(r.investmentGain);
  });

  it("investment value includes the principal", () => {
    const r = calculatePrepayVsInvest(3000000, 8.5, 180, 500000, 12);
    expect(r.investmentValue).toBeGreaterThan(500000);
    expect(r.investmentGain).toBe(r.investmentValue - 500000);
  });
});

/* ════════════════════════════════════════════════════════════
 *  SIP vs Lumpsum Calculator
 * ════════════════════════════════════════════════════════════ */
describe("calculateSIPvsLumpsum", () => {
  it("returns zero values for zero amount", () => {
    const r = calculateSIPvsLumpsum(0, 12, 10);
    expect(r.sipValue).toBe(0);
    expect(r.lumpsumValue).toBe(0);
    expect(r.verdict).toBe("equal");
  });

  it("lumpsum always wins with positive returns in steady markets", () => {
    // Mathematically, lumpsum > SIP when returns are positive and steady
    const r = calculateSIPvsLumpsum(1200000, 12, 10);
    expect(r.lumpsumValue).toBeGreaterThan(r.sipValue);
    expect(r.verdict).toBe("lumpsum");
  });

  it("both equal at 0% return", () => {
    const r = calculateSIPvsLumpsum(1200000, 0, 10);
    expect(r.sipValue).toBe(r.lumpsumValue);
    expect(r.sipValue).toBe(1200000);
    expect(r.verdict).toBe("equal");
  });

  it("calculates monthly amount by dividing total by months", () => {
    const r = calculateSIPvsLumpsum(1200000, 12, 10);
    expect(r.monthlyAmount).toBe(10000);
  });

  it("returns year-by-year comparison", () => {
    const r = calculateSIPvsLumpsum(1200000, 12, 10);
    expect(r.yearlyComparison.length).toBe(10);
    expect(r.yearlyComparison[0].year).toBe(1);
    expect(r.yearlyComparison[9].year).toBe(10);
  });

  it("yearly values increase over time", () => {
    const r = calculateSIPvsLumpsum(1200000, 12, 10);
    for (let i = 1; i < r.yearlyComparison.length; i++) {
      expect(r.yearlyComparison[i].lumpsumValue).toBeGreaterThan(r.yearlyComparison[i - 1].lumpsumValue);
      expect(r.yearlyComparison[i].sipValue).toBeGreaterThan(r.yearlyComparison[i - 1].sipValue);
    }
  });

  it("returns are total value minus invested amount", () => {
    const r = calculateSIPvsLumpsum(1200000, 12, 10);
    expect(r.sipReturns).toBe(r.sipValue - 1200000);
    expect(r.lumpsumReturns).toBe(r.lumpsumValue - 1200000);
  });
});
