export const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

export type MonthlyFeeStatus = "PAID" | "PARTIAL" | "UNPAID";

export interface FeeAllocationDetail {
  id?: number;
  paymentId: number;
  monthlyFeeId: number;
  studentId?: number;
  amount: number;
  receiptNo?: string;
  payDate?: string;
  payMethod?: string;
  payRemarks?: string | null;
  billingMonth?: string;
  year?: number;
  month?: number;
}

export interface MonthlyFeeRecord {
  id: number;
  studentId: number;
  year: number;
  month: number;
  billingMonth: string;
  baseFee: number;
  adj: number;
  netAmount: number;
  paidAmount: number;
  remainingAmount: number;
  status: MonthlyFeeStatus | string;
  lastPayDate?: string | null;
  generatedAt?: string;
  updatedAt?: string;
  allocations?: FeeAllocationDetail[];
  paymentDates?: string[];
}

export interface StudentFeeSummary {
  totalCharged: number;
  totalPaid: number;
  totalAllocated: number;
  totalOutstanding: number;
  advanceBalance: number;
  overallStatus: MonthlyFeeStatus;
  unpaidMonthsCount: number;
  currentMonthRecord: MonthlyFeeRecord | null;
}

export function roundCurrency(n: number): number {
  return Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;
}

export function formatBillingMonth(year: number, month: number): string {
  const mIdx = Math.max(1, Math.min(12, Math.trunc(month))) - 1;
  return `${MONTH_NAMES[mIdx]} ${Math.trunc(year)}`;
}

export function parseBillingMonth(label: string): { year: number; month: number } | null {
  const raw = String(label || "").trim();
  if (!raw) return null;
  const match = raw.match(/^([A-Za-z]+)\s+(\d{4})$/);
  if (!match) return null;
  const monthIdx = MONTH_NAMES.findIndex(
    (m) => m.toLowerCase() === match[1].toLowerCase()
  );
  const year = Number(match[2]);
  if (monthIdx === -1 || !Number.isInteger(year) || year < 2000 || year > 2100) {
    return null;
  }
  return { year, month: monthIdx + 1 };
}

export function getCurrentYearMonth(date: Date = new Date()): {
  year: number;
  month: number;
  billingMonth: string;
} {
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  return { year, month, billingMonth: formatBillingMonth(year, month) };
}

export function isEligibleForMonthByAdmDate(
  admDate: string | null | undefined,
  year: number,
  month: number
): boolean {
  const raw = String(admDate || "").trim();
  if (!raw) return true;
  const match = raw.match(/^(\d{4})-(\d{2})/);
  if (!match) return true;
  const admYear = Number(match[1]);
  const admMonth = Number(match[2]);
  if (!Number.isInteger(admYear) || !Number.isInteger(admMonth) || admMonth < 1 || admMonth > 12) {
    return true;
  }
  return admYear * 12 + admMonth <= year * 12 + month;
}

export function computeMonthlyStatus(
  netAmount: number,
  paidAmount: number,
  adj: number = 0
): MonthlyFeeStatus {
  const net = roundCurrency(Math.max(0, netAmount));
  const paid = roundCurrency(Math.max(0, paidAmount));
  if (paid >= net && (net > 0 || adj < 0)) {
    return "PAID";
  }
  if (paid > 0) {
    return "PARTIAL";
  }
  return "UNPAID";
}

export function sortMonthlyFeesAsc<T extends { year: number; month: number }>(
  list: T[]
): T[] {
  return [...list].sort((a, b) => a.year - b.year || a.month - b.month);
}

export interface AllocationPreviewItem {
  monthlyFeeId: number;
  year: number;
  month: number;
  billingMonth: string;
  netAmount: number;
  previouslyPaid: number;
  dueBefore: number;
  allocatedNow: number;
  remainingAfter: number;
  statusAfter: MonthlyFeeStatus;
}

export interface FifoPreviewResult {
  items: AllocationPreviewItem[];
  totalAppliedToDues: number;
  creditAdded: number;
  projectedAdvanceBalance: number;
  projectedTotalOutstanding: number;
}

/**
 * Pure simulation of FIFO month-wise fee allocation (oldest unpaid month first).
 * Used in PaymentModal for live preview before submitting.
 */
export function previewFifoAllocation(
  monthlyFees: MonthlyFeeRecord[],
  paymentAmount: number,
  currentAdvanceBalance: number = 0,
  adj: number = 0,
  targetBillingMonth?: string
): FifoPreviewResult {
  const sorted = sortMonthlyFeesAsc(monthlyFees).map((mf) => ({ ...mf }));

  // Simulate adjustment on target month (if provided and matched) or oldest unpaid or latest
  const adjVal = roundCurrency(Number(adj || 0));
  if (adjVal !== 0 && sorted.length > 0) {
    const target =
      (targetBillingMonth
        ? sorted.find((m) => m.billingMonth === targetBillingMonth)
        : undefined) ||
      sorted.find((m) => m.remainingAmount > 0) ||
      sorted[sorted.length - 1];
    if (target) {
      target.adj = roundCurrency(target.adj + adjVal);
      target.netAmount = roundCurrency(Math.max(0, target.baseFee + target.adj));
      target.remainingAmount = roundCurrency(Math.max(0, target.netAmount - target.paidAmount));
      target.status = computeMonthlyStatus(target.netAmount, target.paidAmount, target.adj);
    }
  }

  let available = roundCurrency(Math.max(0, Number(paymentAmount || 0)));
  const items: AllocationPreviewItem[] = [];
  let totalAppliedToDues = 0;
  let projectedTotalOutstanding = 0;

  for (const mf of sorted) {
    const dueBefore = roundCurrency(Math.max(0, mf.netAmount - mf.paidAmount));
    if (dueBefore <= 0) continue;

    const alloc = roundCurrency(Math.min(available, dueBefore));
    available = roundCurrency(available - alloc);
    totalAppliedToDues = roundCurrency(totalAppliedToDues + alloc);

    const newPaid = roundCurrency(mf.paidAmount + alloc);
    const remainingAfter = roundCurrency(Math.max(0, mf.netAmount - newPaid));
    projectedTotalOutstanding = roundCurrency(projectedTotalOutstanding + remainingAfter);

    items.push({
      monthlyFeeId: mf.id,
      year: mf.year,
      month: mf.month,
      billingMonth: mf.billingMonth,
      netAmount: mf.netAmount,
      previouslyPaid: mf.paidAmount,
      dueBefore,
      allocatedNow: alloc,
      remainingAfter,
      statusAfter: computeMonthlyStatus(mf.netAmount, newPaid, mf.adj),
    });
  }

  const creditAdded = roundCurrency(available);
  const projectedAdvanceBalance = roundCurrency(
    Math.max(0, Number(currentAdvanceBalance || 0) + creditAdded)
  );

  return {
    items,
    totalAppliedToDues,
    creditAdded,
    projectedAdvanceBalance,
    projectedTotalOutstanding,
  };
}

/**
 * Computes complete student fee totals from actual MonthlyFee and FeePayment records,
 * with safe fallback when a student has no monthly records yet.
 */
export function computeStudentFeeSummary(
  monthlyFees: MonthlyFeeRecord[] = [],
  payments: Array<{
    amount: number;
    creditAmount?: number;
    isLegacySuperseded?: boolean;
  }> = [],
  fallbackStudent?: {
    fee?: number;
    adj?: number;
    paid?: number;
    advanceBalance?: number;
  }
): StudentFeeSummary {
  const { year: curYear, month: curMonth } = getCurrentYearMonth();

  if (monthlyFees.length === 0) {
    const base = Number(fallbackStudent?.fee || 0);
    const adj = Number(fallbackStudent?.adj || 0);
    const net = roundCurrency(Math.max(0, base + adj));
    const paid = roundCurrency(Math.max(0, Number(fallbackStudent?.paid || 0)));
    const allocated = roundCurrency(Math.min(paid, net));
    const outstanding = roundCurrency(Math.max(0, net - allocated));
    const adv = roundCurrency(
      Math.max(0, Number(fallbackStudent?.advanceBalance ?? Math.max(0, paid - net)))
    );
    return {
      totalCharged: net,
      totalPaid: paid,
      totalAllocated: allocated,
      totalOutstanding: outstanding,
      advanceBalance: adv,
      overallStatus: computeMonthlyStatus(net, allocated, adj),
      unpaidMonthsCount: outstanding > 0 ? 1 : 0,
      currentMonthRecord: null,
    };
  }

  const sorted = sortMonthlyFeesAsc(monthlyFees);
  let totalCharged = 0;
  let totalAllocated = 0;
  let totalOutstanding = 0;
  let unpaidMonthsCount = 0;

  for (const mf of sorted) {
    const net = roundCurrency(Math.max(0, Number(mf.netAmount ?? mf.baseFee + (mf.adj || 0))));
    const paid = roundCurrency(Math.max(0, Number(mf.paidAmount || 0)));
    const rem = roundCurrency(Math.max(0, mf.remainingAmount ?? net - paid));
    totalCharged = roundCurrency(totalCharged + net);
    totalAllocated = roundCurrency(totalAllocated + paid);
    totalOutstanding = roundCurrency(totalOutstanding + rem);
    if (rem > 0 || mf.status !== "PAID") {
      unpaidMonthsCount++;
    }
  }

  const activePayments = payments.filter((p) => !p.isLegacySuperseded);
  const advanceFromPayments = activePayments.reduce(
    (sum, p) => sum + Math.max(0, Number(p.creditAmount || 0)),
    0
  );
  const advanceBalance = roundCurrency(
    payments.length > 0
      ? advanceFromPayments
      : Math.max(0, Number(fallbackStudent?.advanceBalance || 0))
  );

  const totalPaidFromPayments = activePayments.reduce(
    (sum, p) => sum + Math.max(0, Number(p.amount || 0)),
    0
  );
  const totalPaid = roundCurrency(
    payments.length > 0 ? totalPaidFromPayments : totalAllocated + advanceBalance
  );

  const currentMonthRecord =
    sorted.find((m) => m.year === curYear && m.month === curMonth) ||
    sorted[sorted.length - 1] ||
    null;

  let overallStatus: MonthlyFeeStatus = "UNPAID";
  if (totalOutstanding <= 0 && totalCharged > 0) {
    overallStatus = "PAID";
  } else if (totalAllocated > 0) {
    overallStatus = "PARTIAL";
  } else {
    overallStatus = "UNPAID";
  }

  return {
    totalCharged,
    totalPaid,
    totalAllocated,
    totalOutstanding,
    advanceBalance,
    overallStatus,
    unpaidMonthsCount,
    currentMonthRecord,
  };
}
