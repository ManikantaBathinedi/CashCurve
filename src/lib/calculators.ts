/**
 * Pure financial calculator functions — no dependencies, fully testable.
 */

/** EMI = P × r × (1+r)^n / ((1+r)^n − 1) */
export function calculateEMI(principal: number, annualRate: number, tenureMonths: number) {
  if (principal <= 0 || tenureMonths <= 0) return { emi: 0, totalPayment: 0, totalInterest: 0 };
  if (annualRate <= 0) return { emi: principal / tenureMonths, totalPayment: principal, totalInterest: 0 };

  const r = annualRate / 100 / 12;
  const n = tenureMonths;
  const rn = Math.pow(1 + r, n);
  const emi = (principal * r * rn) / (rn - 1);
  const totalPayment = emi * n;
  const totalInterest = totalPayment - principal;
  return { emi: Math.round(emi * 100) / 100, totalPayment: Math.round(totalPayment * 100) / 100, totalInterest: Math.round(totalInterest * 100) / 100 };
}

/** SIP future value  = P × [((1+r)^n − 1) / r] × (1+r) */
export function calculateSIP(monthlyInvestment: number, annualReturn: number, tenureMonths: number) {
  if (monthlyInvestment <= 0 || tenureMonths <= 0) return { futureValue: 0, totalInvested: 0, totalReturns: 0 };
  if (annualReturn <= 0) {
    const total = monthlyInvestment * tenureMonths;
    return { futureValue: total, totalInvested: total, totalReturns: 0 };
  }

  const r = annualReturn / 100 / 12;
  const n = tenureMonths;
  const futureValue = monthlyInvestment * ((Math.pow(1 + r, n) - 1) / r) * (1 + r);
  const totalInvested = monthlyInvestment * n;
  const totalReturns = futureValue - totalInvested;
  return {
    futureValue: Math.round(futureValue * 100) / 100,
    totalInvested: Math.round(totalInvested * 100) / 100,
    totalReturns: Math.round(totalReturns * 100) / 100,
  };
}

/** Compound interest: A = P × (1 + r/n)^(n×t) */
export function calculateCompoundInterest(
  principal: number,
  annualRate: number,
  tenureYears: number,
  compoundingFrequency: number = 12,
) {
  if (principal <= 0 || tenureYears <= 0) return { futureValue: 0, totalInterest: 0 };
  if (annualRate <= 0) return { futureValue: principal, totalInterest: 0 };

  const r = annualRate / 100;
  const n = compoundingFrequency;
  const t = tenureYears;
  const futureValue = principal * Math.pow(1 + r / n, n * t);
  const totalInterest = futureValue - principal;
  return {
    futureValue: Math.round(futureValue * 100) / 100,
    totalInterest: Math.round(totalInterest * 100) / 100,
  };
}

/**
 * Rent vs Buy comparison.
 * Compares total cost of renting (with annual increases + investing the down payment)
 * vs buying (EMI + maintenance + opportunity cost of down payment).
 * Returns year-by-year comparison over the given tenure.
 */
export function calculateRentVsBuy(
  propertyPrice: number,
  downPaymentPct: number,
  loanRate: number,
  loanTenureYears: number,
  monthlyRent: number,
  annualRentIncrease: number,
  propertyAppreciation: number,
  maintenancePct: number,
  investmentReturn: number,
) {
  const downPayment = propertyPrice * (downPaymentPct / 100);
  const loanAmount = propertyPrice - downPayment;
  const emi = loanAmount > 0 && loanRate > 0
    ? (() => { const r = loanRate / 100 / 12; const n = loanTenureYears * 12; const rn = Math.pow(1 + r, n); return (loanAmount * r * rn) / (rn - 1); })()
    : loanAmount > 0 ? loanAmount / (loanTenureYears * 12) : 0;

  const years: { year: number; rentTotal: number; buyTotal: number; propertyValue: number; rentWealth: number }[] = [];
  let cumulativeRent = 0;
  let cumulativeBuy = downPayment;
  let rentInvestmentCorpus = downPayment; // renter invests the down payment
  let currentRent = monthlyRent;

  for (let y = 1; y <= loanTenureYears; y++) {
    const yearlyRent = currentRent * 12;
    cumulativeRent += yearlyRent;
    // Renter invests savings (buy cost - rent cost) if positive, plus corpus grows
    rentInvestmentCorpus *= (1 + investmentReturn / 100);

    const yearlyEmi = emi * 12;
    const yearlyMaintenance = propertyPrice * Math.pow(1 + propertyAppreciation / 100, y) * (maintenancePct / 100);
    cumulativeBuy += yearlyEmi + yearlyMaintenance;

    const propertyValue = propertyPrice * Math.pow(1 + propertyAppreciation / 100, y);
    currentRent *= (1 + annualRentIncrease / 100);

    years.push({
      year: y,
      rentTotal: Math.round(cumulativeRent),
      buyTotal: Math.round(cumulativeBuy),
      propertyValue: Math.round(propertyValue),
      rentWealth: Math.round(rentInvestmentCorpus),
    });
  }

  const finalPropertyValue = propertyPrice * Math.pow(1 + propertyAppreciation / 100, loanTenureYears);
  const buyNetWealth = finalPropertyValue - cumulativeBuy;
  const rentNetWealth = rentInvestmentCorpus - cumulativeRent;

  return {
    emi: Math.round(emi),
    downPayment: Math.round(downPayment),
    loanAmount: Math.round(loanAmount),
    totalBuyCost: Math.round(cumulativeBuy),
    totalRentCost: Math.round(cumulativeRent),
    finalPropertyValue: Math.round(finalPropertyValue),
    rentInvestmentCorpus: Math.round(rentInvestmentCorpus),
    buyNetWealth: Math.round(buyNetWealth),
    rentNetWealth: Math.round(rentNetWealth),
    verdict: buyNetWealth > rentNetWealth ? "buy" as const : "rent" as const,
    years,
  };
}

/**
 * Prepay Loan vs Invest comparison.
 * Given an extra lump sum, compare: (a) prepaying loan to save interest vs (b) investing that amount.
 */
export function calculatePrepayVsInvest(
  loanOutstanding: number,
  loanRate: number,
  remainingTenureMonths: number,
  extraAmount: number,
  investmentReturn: number,
) {
  if (loanOutstanding <= 0 || remainingTenureMonths <= 0 || extraAmount <= 0) {
    return { emi: 0, interestSaved: 0, investmentGain: 0, verdict: "neutral" as const, monthsSaved: 0, investmentValue: 0 };
  }

  const r = loanRate / 100 / 12;
  const n = remainingTenureMonths;

  // Current EMI
  const rn = r > 0 ? Math.pow(1 + r, n) : 1;
  const emi = r > 0 ? (loanOutstanding * r * rn) / (rn - 1) : loanOutstanding / n;
  const totalWithoutPrepay = emi * n;
  const interestWithout = totalWithoutPrepay - loanOutstanding;

  // After prepayment: new outstanding = loanOutstanding - extraAmount
  const newOutstanding = Math.max(loanOutstanding - extraAmount, 0);
  let interestWith = 0;
  let monthsNeeded = 0;
  if (newOutstanding > 0 && r > 0) {
    // Keep same EMI, find new tenure
    let balance = newOutstanding;
    while (balance > 0 && monthsNeeded < n) {
      const interest = balance * r;
      const principal = emi - interest;
      if (principal <= 0) break; // EMI doesn't cover interest
      balance -= principal;
      interestWith += interest;
      monthsNeeded++;
    }
  } else if (newOutstanding > 0) {
    monthsNeeded = Math.ceil(newOutstanding / emi);
    interestWith = 0;
  }

  const interestSaved = interestWithout - interestWith;
  const monthsSaved = n - monthsNeeded;

  // Investment option: invest the extra amount for the remaining tenure
  const tenureYears = remainingTenureMonths / 12;
  const investmentValue = extraAmount * Math.pow(1 + investmentReturn / 100, tenureYears);
  const investmentGain = investmentValue - extraAmount;

  return {
    emi: Math.round(emi),
    interestSaved: Math.round(interestSaved),
    investmentGain: Math.round(investmentGain),
    investmentValue: Math.round(investmentValue),
    monthsSaved,
    verdict: interestSaved > investmentGain ? "prepay" as const : "invest" as const,
  };
}

/**
 * SIP vs Lumpsum comparison.
 * Compare investing a total amount as SIP (monthly) vs lump sum over the same period.
 */
export function calculateSIPvsLumpsum(
  totalAmount: number,
  annualReturn: number,
  tenureYears: number,
) {
  if (totalAmount <= 0 || tenureYears <= 0) {
    return { sipValue: 0, lumpsumValue: 0, sipReturns: 0, lumpsumReturns: 0, verdict: "equal" as const, yearlyComparison: [] };
  }

  const months = tenureYears * 12;
  const monthlyAmount = totalAmount / months;

  // Lumpsum: A = P × (1 + r)^t
  const lumpsumValue = annualReturn > 0
    ? totalAmount * Math.pow(1 + annualReturn / 100, tenureYears)
    : totalAmount;
  const lumpsumReturns = lumpsumValue - totalAmount;

  // SIP: FV = P × [((1+r)^n − 1) / r] × (1+r)
  let sipValue: number;
  if (annualReturn > 0) {
    const r = annualReturn / 100 / 12;
    sipValue = monthlyAmount * ((Math.pow(1 + r, months) - 1) / r) * (1 + r);
  } else {
    sipValue = totalAmount;
  }
  const sipReturns = sipValue - totalAmount;

  // Year-by-year comparison
  const yearlyComparison: { year: number; sipValue: number; lumpsumValue: number }[] = [];
  for (let y = 1; y <= tenureYears; y++) {
    const lv = annualReturn > 0 ? totalAmount * Math.pow(1 + annualReturn / 100, y) : totalAmount;
    let sv: number;
    if (annualReturn > 0) {
      const r = annualReturn / 100 / 12;
      const m = y * 12;
      sv = monthlyAmount * ((Math.pow(1 + r, m) - 1) / r) * (1 + r);
    } else {
      sv = monthlyAmount * y * 12;
    }
    yearlyComparison.push({ year: y, sipValue: Math.round(sv), lumpsumValue: Math.round(lv) });
  }

  return {
    sipValue: Math.round(sipValue),
    lumpsumValue: Math.round(lumpsumValue),
    sipReturns: Math.round(sipReturns),
    lumpsumReturns: Math.round(lumpsumReturns),
    monthlyAmount: Math.round(monthlyAmount),
    verdict: lumpsumValue > sipValue ? "lumpsum" as const : sipValue > lumpsumValue ? "sip" as const : "equal" as const,
    yearlyComparison,
  };
}
