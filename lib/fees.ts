import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  computeMonthlyStatus,
  computeStudentFeeSummary,
  formatBillingMonth,
  getCurrentYearMonth,
  isEligibleForMonthByAdmDate,
  roundCurrency,
  sortMonthlyFeesAsc,
  type MonthlyFeeRecord,
  type StudentFeeSummary,
} from "@/lib/fee-calc";

type DbClient = Prisma.TransactionClient | typeof prisma;

function generateReceiptNo(): string {
  const ts = String(Date.now()).slice(-5);
  const rand = Math.floor(10 + Math.random() * 90);
  return `REC-${ts}${rand}`;
}

function validateYearMonth(year: number, month: number): { year: number; month: number } {
  const y = Math.trunc(Number(year));
  const m = Math.trunc(Number(month));
  if (!Number.isInteger(y) || y < 2000 || y > 2100) {
    throw new Error("Year must be a valid integer between 2000 and 2100.");
  }
  if (!Number.isInteger(m) || m < 1 || m > 12) {
    throw new Error("Month must be a valid integer between 1 and 12.");
  }
  return { year: y, month: m };
}

/**
 * Recompute MonthlyFee paidAmount, remainingAmount, status, and lastPayDate
 * strictly from actual FeePaymentAllocation records.
 */
export async function recomputeMonthlyFeeFromAllocationsTx(
  tx: DbClient,
  monthlyFeeId: number
) {
  const mf = await tx.monthlyFee.findUnique({
    where: { id: monthlyFeeId },
    include: {
      allocations: {
        include: {
          payment: {
            select: { payDate: true, isLegacySuperseded: true },
          },
        },
      },
    },
  });
  if (!mf) return null;

  const activeAllocs = mf.allocations.filter((a) => !a.payment.isLegacySuperseded);
  const paidAmount = roundCurrency(
    activeAllocs.reduce((sum, a) => sum + Math.max(0, Number(a.amount || 0)), 0)
  );
  const netAmount = roundCurrency(Math.max(0, Number(mf.baseFee || 0) + Number(mf.adj || 0)));
  const remainingAmount = roundCurrency(Math.max(0, netAmount - paidAmount));
  const status = computeMonthlyStatus(netAmount, paidAmount, mf.adj);
  const dates = activeAllocs
    .map((a) => a.payment.payDate)
    .filter((d): d is string => Boolean(d && d.trim()))
    .sort();
  const lastPayDate = dates.length > 0 ? dates[dates.length - 1] : null;

  return await tx.monthlyFee.update({
    where: { id: monthlyFeeId },
    data: {
      netAmount,
      paidAmount,
      remainingAmount,
      status,
      lastPayDate,
    },
  });
}

/**
 * Allocate any unallocated FeePayment credits (creditAmount > 0) for a student
 * FIFO across oldest unpaid/partial MonthlyFee records (year ASC, month ASC).
 * Caller should hold a row lock on the Student inside a transaction.
 */
export async function applyAvailableAdvanceCreditsTx(
  tx: DbClient,
  studentId: number
): Promise<{
  allocations: Array<{
    paymentId: number;
    monthlyFeeId: number;
    year: number;
    month: number;
    billingMonth: string;
    amount: number;
    statusAfter: string;
    remainingAfter: number;
  }>;
}> {
  const [unpaidMonths, creditPayments] = await Promise.all([
    tx.monthlyFee.findMany({
      where: { studentId, remainingAmount: { gt: 0 } },
      orderBy: [{ year: "asc" }, { month: "asc" }],
    }),
    tx.feePayment.findMany({
      where: {
        studentId,
        isLegacySuperseded: false,
        creditAmount: { gt: 0 },
      },
      orderBy: [{ payDate: "asc" }, { id: "asc" }],
    }),
  ]);

  const allocations: Array<{
    paymentId: number;
    monthlyFeeId: number;
    year: number;
    month: number;
    billingMonth: string;
    amount: number;
    statusAfter: string;
    remainingAfter: number;
  }> = [];

  if (unpaidMonths.length === 0 || creditPayments.length === 0) {
    const totalCredit = creditPayments.reduce(
      (sum, p) => sum + Math.max(0, Number(p.creditAmount || 0)),
      0
    );
    await tx.student.update({
      where: { id: studentId },
      data: { advanceBalance: roundCurrency(totalCredit) },
    });
    return { allocations };
  }

  // Pre-fetch existing allocations for these payments & months in a single query
  const existingAllocs = await tx.feePaymentAllocation.findMany({
    where: {
      paymentId: { in: creditPayments.map((p) => p.id) },
      monthlyFeeId: { in: unpaidMonths.map((m) => m.id) },
    },
  });
  const existingAllocMap = new Map<string, { id: number; amount: number }>();
  for (const ea of existingAllocs) {
    existingAllocMap.set(`${ea.paymentId}:${ea.monthlyFeeId}`, {
      id: ea.id,
      amount: Number(ea.amount || 0),
    });
  }

  // Track mutable remaining balances during allocation loop
  const monthStates = unpaidMonths.map((m) => ({
    ...m,
    curPaid: roundCurrency(Number(m.paidAmount || 0)),
    curRem: roundCurrency(Math.max(0, Number(m.remainingAmount || 0))),
    dirty: false,
    latestPayDate: m.lastPayDate,
  }));

  const allocCreates: Array<{
    paymentId: number;
    monthlyFeeId: number;
    studentId: number;
    amount: number;
  }> = [];
  const allocUpdates: Array<Promise<any>> = [];
  const paymentUpdates: Array<Promise<any>> = [];

  for (const pay of creditPayments) {
    let creditLeft = roundCurrency(Math.max(0, Number(pay.creditAmount || 0)));
    if (creditLeft <= 0) continue;

    let payAllocatedDelta = 0;

    for (const ms of monthStates) {
      if (creditLeft <= 0) break;
      if (ms.curRem <= 0) continue;

      const alloc = roundCurrency(Math.min(creditLeft, ms.curRem));
      if (alloc <= 0) continue;

      const key = `${pay.id}:${ms.id}`;
      const existingAlloc = existingAllocMap.get(key);
      if (existingAlloc) {
        const newAmt = roundCurrency(existingAlloc.amount + alloc);
        existingAlloc.amount = newAmt;
        allocUpdates.push(
          tx.feePaymentAllocation.update({
            where: { id: existingAlloc.id },
            data: { amount: newAmt },
          })
        );
      } else {
        allocCreates.push({
          paymentId: pay.id,
          monthlyFeeId: ms.id,
          studentId,
          amount: alloc,
        });
        existingAllocMap.set(key, { id: -1, amount: alloc });
      }

      ms.curPaid = roundCurrency(ms.curPaid + alloc);
      ms.curRem = roundCurrency(Math.max(0, ms.netAmount - ms.curPaid));
      ms.dirty = true;
      if (!ms.latestPayDate || pay.payDate > ms.latestPayDate) {
        ms.latestPayDate = pay.payDate;
      }
      creditLeft = roundCurrency(creditLeft - alloc);
      payAllocatedDelta = roundCurrency(payAllocatedDelta + alloc);

      const statusAfter = computeMonthlyStatus(ms.netAmount, ms.curPaid, ms.adj);

      allocations.push({
        paymentId: pay.id,
        monthlyFeeId: ms.id,
        year: ms.year,
        month: ms.month,
        billingMonth: ms.billingMonth,
        amount: alloc,
        statusAfter,
        remainingAfter: ms.curRem,
      });
    }

    if (payAllocatedDelta > 0) {
      paymentUpdates.push(
        tx.feePayment.update({
          where: { id: pay.id },
          data: {
            allocatedAmount: roundCurrency(pay.allocatedAmount + payAllocatedDelta),
            creditAmount: creditLeft,
          },
        })
      );
    }
  }

  const dbOps: Array<Promise<any>> = [...allocUpdates, ...paymentUpdates];
  if (allocCreates.length > 0) {
    dbOps.push(tx.feePaymentAllocation.createMany({ data: allocCreates, skipDuplicates: true }));
  }
  for (const ms of monthStates) {
    if (!ms.dirty) continue;
    dbOps.push(
      tx.monthlyFee.update({
        where: { id: ms.id },
        data: {
          paidAmount: ms.curPaid,
          remainingAmount: ms.curRem,
          status: computeMonthlyStatus(ms.netAmount, ms.curPaid, ms.adj),
          lastPayDate: ms.latestPayDate,
        },
      })
    );
  }
  if (dbOps.length > 0) {
    await Promise.all(dbOps);
  }

  // Recompute Student.advanceBalance strictly from remaining creditAmount
  const creditAgg = await tx.feePayment.aggregate({
    where: { studentId, isLegacySuperseded: false },
    _sum: { creditAmount: true },
  });
  const finalAdvance = roundCurrency(Math.max(0, Number(creditAgg._sum.creditAmount || 0)));

  await tx.student.update({
    where: { id: studentId },
    data: { advanceBalance: finalAdvance },
  });

  return { allocations };
}

/**
 * Sync legacy Student fields (advanceBalance, paid, adj) with current MonthlyFee ledger.
 */
export async function syncStudentFeeFieldsTx(
  tx: DbClient,
  studentId: number,
  extraPaymentMeta?: {
    receiptNo?: string;
    payDate?: string;
    payMethod?: string;
    payRemarks?: string | null;
  }
) {
  const { year: curYear, month: curMonth } = getCurrentYearMonth();
  const [monthlyFees, creditAgg] = await Promise.all([
    tx.monthlyFee.findMany({
      where: { studentId },
      orderBy: [{ year: "asc" }, { month: "asc" }],
    }),
    tx.feePayment.aggregate({
      where: { studentId, isLegacySuperseded: false },
      _sum: { creditAmount: true },
    }),
  ]);

  const currentOrLatest =
    monthlyFees.find((m) => m.year === curYear && m.month === curMonth) ||
    monthlyFees[monthlyFees.length - 1] ||
    null;

  const advanceBalance = roundCurrency(Math.max(0, Number(creditAgg._sum.creditAmount || 0)));

  return await tx.student.update({
    where: { id: studentId },
    data: {
      advanceBalance,
      ...(currentOrLatest
        ? {
            paid: currentOrLatest.paidAmount,
            adj: currentOrLatest.adj,
          }
        : {}),
      ...(extraPaymentMeta?.receiptNo ? { receiptNo: extraPaymentMeta.receiptNo } : {}),
      ...(extraPaymentMeta?.payDate ? { payDate: extraPaymentMeta.payDate } : {}),
      ...(extraPaymentMeta?.payMethod ? { payMethod: extraPaymentMeta.payMethod } : {}),
      ...(extraPaymentMeta?.payRemarks !== undefined
        ? { payRemarks: extraPaymentMeta.payRemarks ?? "" }
        : {}),
    },
  });
}

/**
 * Idempotently generate MonthlyFee records for (year, month) for all applicable active students.
 * Never duplicates and never overwrites existing MonthlyFee records.
 * Automatically settles newly generated fees from any existing Student advance credit.
 */
export async function ensureMonthlyFeesForMonth(
  yearInput: number,
  monthInput: number,
  options?: { studentIds?: number[] }
): Promise<{ generatedCount: number; settledFromAdvanceCount: number; billingMonth: string }> {
  const { year, month } = validateYearMonth(yearInput, monthInput);
  const billingMonth = formatBillingMonth(year, month);

  const students = await prisma.student.findMany({
    where: {
      status: "Active",
      ...(options?.studentIds && options.studentIds.length > 0
        ? { id: { in: options.studentIds } }
        : {}),
    },
    select: {
      id: true,
      fee: true,
      admDate: true,
      advanceBalance: true,
    },
  });

  const eligible = students.filter((s) => isEligibleForMonthByAdmDate(s.admDate, year, month));
  if (eligible.length === 0) {
    return { generatedCount: 0, settledFromAdvanceCount: 0, billingMonth };
  }

  const rowsToInsert = eligible.map((s) => {
    const baseFee = roundCurrency(Math.max(0, Number(s.fee || 0)));
    return {
      studentId: s.id,
      year,
      month,
      billingMonth,
      baseFee,
      adj: 0,
      netAmount: baseFee,
      paidAmount: 0,
      remainingAmount: baseFee,
      status: "UNPAID",
    };
  });

  const result = await prisma.monthlyFee.createMany({
    data: rowsToInsert,
    skipDuplicates: true,
  });

  // Check advance credits only when new monthly fees were actually generated
  let settledFromAdvanceCount = 0;
  if (result.count > 0) {
    const candidateIds = eligible
      .filter((s) => Number(s.advanceBalance || 0) > 0)
      .map((s) => s.id);
    const studentsWithAdvance =
      candidateIds.length > 0
        ? await prisma.feePayment.findMany({
            where: {
              studentId: { in: candidateIds },
              isLegacySuperseded: false,
              creditAmount: { gt: 0 },
            },
            select: { studentId: true },
            distinct: ["studentId"],
          })
        : [];

    for (const row of studentsWithAdvance) {
      await prisma.$transaction(
        async (tx) => {
          await tx.$executeRaw`SELECT id FROM "Student" WHERE id = ${row.studentId} FOR UPDATE`;
          const { allocations } = await applyAvailableAdvanceCreditsTx(tx, row.studentId);
          if (allocations.length > 0) {
            settledFromAdvanceCount += allocations.length;
            await syncStudentFeeFieldsTx(tx, row.studentId);
          }
        },
        { maxWait: 10000, timeout: 30000 }
      );
    }
  }

  return {
    generatedCount: result.count,
    settledFromAdvanceCount,
    billingMonth,
  };
}

/**
 * Automatically ensures monthly fees exist up through the current calendar month.
 * If months elapsed between the latest generated month and now (up to 24 months),
 * generates each missed month chronologically; otherwise ensures the current month.
 */
export async function ensureCurrentMonthFees(now: Date = new Date()): Promise<{
  generatedCount: number;
  currentBillingMonth: string;
}> {
  const { year: curYear, month: curMonth, billingMonth: currentBillingMonth } =
    getCurrentYearMonth(now);

  const latest = await prisma.monthlyFee.findFirst({
    orderBy: [{ year: "desc" }, { month: "desc" }],
    select: { year: true, month: true },
  });

  const curTotal = curYear * 12 + curMonth;
  let totalGenerated = 0;

  if (latest) {
    const latestTotal = latest.year * 12 + latest.month;
    const gap = curTotal - latestTotal;
    if (gap > 1 && gap <= 24) {
      for (let idx = latestTotal + 1; idx < curTotal; idx++) {
        const y = Math.floor((idx - 1) / 12);
        const m = ((idx - 1) % 12) + 1;
        const res = await ensureMonthlyFeesForMonth(y, m);
        totalGenerated += res.generatedCount;
      }
    }
  }

  const curRes = await ensureMonthlyFeesForMonth(curYear, curMonth);
  totalGenerated += curRes.generatedCount;

  return {
    generatedCount: totalGenerated,
    currentBillingMonth,
  };
}

// ── In-process cache: skip DB checks once current month is confirmed generated ──
let _ensuredMonth: string | null = null; // "YYYY-MM"

/**
 * Lightweight wrapper around ensureCurrentMonthFees:
 * 1. Returns immediately (0 DB queries) if current month was already verified in this process.
 * 2. On cold start or new month, runs ONE lightweight indexed existence check for missing active students.
 * 3. Only runs multi-month generation + inserts if at least one eligible active student is actually missing curMonth.
 */
export async function maybeEnsureCurrentMonthFees(now: Date = new Date()): Promise<{
  generatedCount: number;
  currentBillingMonth: string;
}> {
  const { year, month, billingMonth: currentBillingMonth } = getCurrentYearMonth(now);
  const key = `${year}-${String(month).padStart(2, "0")}`;

  if (_ensuredMonth === key) {
    return { generatedCount: 0, currentBillingMonth };
  }

  // Single lightweight query: find active students missing current (year, month) fee row
  const missing = await prisma.$queryRaw<Array<{ id: number; admDate: string }>>`
    SELECT s.id, s."admDate"
    FROM "Student" s
    WHERE s.status = 'Active'
      AND NOT EXISTS (
        SELECT 1 FROM "MonthlyFee" mf
        WHERE mf."studentId" = s.id AND mf.year = ${year} AND mf.month = ${month}
      )
  `;

  const eligibleMissing = missing.filter((s) =>
    isEligibleForMonthByAdmDate(s.admDate, year, month)
  );

  if (eligibleMissing.length === 0) {
    _ensuredMonth = key;
    return { generatedCount: 0, currentBillingMonth };
  }

  const result = await ensureCurrentMonthFees(now);
  _ensuredMonth = key;
  return result;
}

/**
 * Ensures current month's fee exists for a single newly admitted / reactivated active student.
 */
export async function ensureCurrentMonthFeeForStudent(studentId: number, now: Date = new Date()) {
  const { year, month } = getCurrentYearMonth(now);
  return await ensureMonthlyFeesForMonth(year, month, { studentIds: [studentId] });
}

export interface RecordPaymentInput {
  studentId: number;
  amount: number;
  adj?: number;
  receiptNo?: string;
  billingMonth?: string;
  payDate?: string;
  payMethod?: string;
  payRemarks?: string;
}

/**
 * Record a student fee payment with automatic FIFO allocation (oldest unpaid month first).
 * Partial payments mark a month PARTIAL; full payments mark PAID; excess goes to advanceBalance.
 */
export async function recordFeePaymentWithAllocation(input: RecordPaymentInput) {
  const studentId = Number(input.studentId);
  const amount = roundCurrency(Number(input.amount || 0));
  const adj = roundCurrency(Number(input.adj || 0));
  const payDate = (input.payDate && String(input.payDate).trim()) || new Date().toISOString().slice(0, 10);
  const payMethod = (input.payMethod && String(input.payMethod).trim()) || "Cash";
  const payRemarks = input.payRemarks ? String(input.payRemarks).trim() : null;

  if (!Number.isInteger(studentId) || studentId <= 0) {
    throw new Error("Invalid student ID.");
  }
  if (isNaN(amount) || amount < 0) {
    throw new Error("Payment amount must be a valid non-negative number.");
  }
  if (isNaN(adj)) {
    throw new Error("Adjustment must be a valid number.");
  }
  if (amount === 0 && adj === 0) {
    throw new Error("Payment amount must be greater than zero unless applying a fee adjustment.");
  }

  const { year: curYear, month: curMonth, billingMonth: currentBillingMonth } = getCurrentYearMonth();

  return await prisma.$transaction(async (tx) => {
    // Acquire row-level lock on Student to guarantee concurrency safety
    const lockedRows = await tx.$queryRaw<Array<{ id: number }>>`
      SELECT id FROM "Student" WHERE id = ${studentId} FOR UPDATE
    `;
    if (lockedRows.length === 0) {
      const err: any = new Error("Student record not found.");
      err.code = "P2025";
      throw err;
    }

    const student = await tx.student.findUniqueOrThrow({ where: { id: studentId } });

    // Ensure current month fee exists if student is Active and eligible
    if (
      student.status === "Active" &&
      isEligibleForMonthByAdmDate(student.admDate, curYear, curMonth)
    ) {
      const baseFee = roundCurrency(Math.max(0, Number(student.fee || 0)));
      await tx.monthlyFee.createMany({
        data: [
          {
            studentId,
            year: curYear,
            month: curMonth,
            billingMonth: currentBillingMonth,
            baseFee,
            adj: 0,
            netAmount: baseFee,
            paidAmount: 0,
            remainingAmount: baseFee,
            status: "UNPAID",
          },
        ],
        skipDuplicates: true,
      });
    }

    // Apply adjustment (if non-zero) to target MonthlyFee before allocation
    if (adj !== 0) {
      const allMonths = await tx.monthlyFee.findMany({
        where: { studentId },
        orderBy: [{ year: "asc" }, { month: "asc" }],
      });

      const targetMf =
        (input.billingMonth
          ? allMonths.find((m) => m.billingMonth === input.billingMonth)
          : undefined) ||
        allMonths.find((m) => m.remainingAmount > 0) ||
        allMonths[allMonths.length - 1];

      if (targetMf) {
        const newAdj = roundCurrency(targetMf.adj + adj);
        const newNet = roundCurrency(Math.max(0, targetMf.baseFee + newAdj));

        // If a discount reduced netAmount below already paidAmount, release excess allocations back to credit
        if (targetMf.paidAmount > newNet) {
          let excessToRelease = roundCurrency(targetMf.paidAmount - newNet);
          const allocs = await tx.feePaymentAllocation.findMany({
            where: { monthlyFeeId: targetMf.id },
            include: { payment: true },
            orderBy: { id: "desc" },
          });

          for (const alloc of allocs) {
            if (excessToRelease <= 0) break;
            if (alloc.payment.isLegacySuperseded) continue;
            const release = roundCurrency(Math.min(excessToRelease, alloc.amount));
            const newAllocAmt = roundCurrency(alloc.amount - release);

            if (newAllocAmt <= 0) {
              await tx.feePaymentAllocation.delete({ where: { id: alloc.id } });
            } else {
              await tx.feePaymentAllocation.update({
                where: { id: alloc.id },
                data: { amount: newAllocAmt },
              });
            }

            await tx.feePayment.update({
              where: { id: alloc.paymentId },
              data: {
                allocatedAmount: roundCurrency(Math.max(0, alloc.payment.allocatedAmount - release)),
                creditAmount: roundCurrency(alloc.payment.creditAmount + release),
              },
            });
            excessToRelease = roundCurrency(excessToRelease - release);
          }
        }

        await tx.monthlyFee.update({
          where: { id: targetMf.id },
          data: { adj: newAdj, netAmount: newNet },
        });
        await recomputeMonthlyFeeFromAllocationsTx(tx, targetMf.id);
      }
    }

    // Pure adjustment without cash payment
    if (amount === 0) {
      await applyAvailableAdvanceCreditsTx(tx, studentId);
      const updatedStudent = await syncStudentFeeFieldsTx(tx, studentId);
      const ledger = await fetchStudentLedgerRawTx(tx, studentId, updatedStudent);
      return {
        payment: null,
        allocations: [],
        student: updatedStudent,
        monthlyFees: ledger.monthlyFees,
        feeSummary: ledger.feeSummary,
      };
    }

    const actualReceiptNo =
      (input.receiptNo && String(input.receiptNo).trim()) || generateReceiptNo();

    // Create the new payment record (initially all amount sits in creditAmount until FIFO allocation)
    const createdPayment = await tx.feePayment.create({
      data: {
        studentId,
        receiptNo: actualReceiptNo,
        billingMonth: input.billingMonth || currentBillingMonth,
        amount,
        adj,
        allocatedAmount: 0,
        creditAmount: amount,
        isLegacySuperseded: false,
        payDate,
        payMethod,
        payRemarks,
      },
    });

    // Run FIFO allocation across any existing credits AND the newly created payment
    const { allocations: allAllocations } = await applyAvailableAdvanceCreditsTx(tx, studentId);
    const paymentAllocations = allAllocations.filter((a) => a.paymentId === createdPayment.id);

    // Update payment's summary billingMonth label based on actual allocated months
    let resolvedBillingMonth = input.billingMonth || currentBillingMonth;
    if (paymentAllocations.length === 1) {
      resolvedBillingMonth = paymentAllocations[0].billingMonth;
    } else if (paymentAllocations.length > 1) {
      resolvedBillingMonth = `${paymentAllocations[0].billingMonth} – ${
        paymentAllocations[paymentAllocations.length - 1].billingMonth
      }`;
    } else {
      resolvedBillingMonth = "Advance Credit";
    }

    const updatedPayment = await tx.feePayment.update({
      where: { id: createdPayment.id },
      data: { billingMonth: resolvedBillingMonth },
      include: {
        allocations: {
          include: {
            monthlyFee: {
              select: { id: true, year: true, month: true, billingMonth: true, status: true },
            },
          },
          orderBy: { id: "asc" },
        },
      },
    });

    const updatedStudent = await syncStudentFeeFieldsTx(tx, studentId, {
      receiptNo: updatedPayment.receiptNo,
      payDate,
      payMethod,
      payRemarks,
    });

    const ledger = await fetchStudentLedgerRawTx(tx, studentId, updatedStudent);

    return {
      payment: updatedPayment,
      allocations: paymentAllocations,
      allAllocationsSettled: allAllocations,
      student: updatedStudent,
      monthlyFees: ledger.monthlyFees,
      feeSummary: ledger.feeSummary,
    };
  }, { maxWait: 10000, timeout: 30000 });
}

const MONTHLY_FEE_FLAT_SELECT = {
  id: true,
  studentId: true,
  year: true,
  month: true,
  billingMonth: true,
  baseFee: true,
  adj: true,
  netAmount: true,
  paidAmount: true,
  remainingAmount: true,
  status: true,
  lastPayDate: true,
  generatedAt: true,
  updatedAt: true,
} as const;

const FEE_PAYMENT_FLAT_SELECT = {
  id: true,
  studentId: true,
  receiptNo: true,
  billingMonth: true,
  amount: true,
  adj: true,
  allocatedAmount: true,
  creditAmount: true,
  isLegacySuperseded: true,
  payDate: true,
  payMethod: true,
  payRemarks: true,
  createdAt: true,
} as const;

const ALLOCATION_FLAT_SELECT = {
  id: true,
  paymentId: true,
  monthlyFeeId: true,
  studentId: true,
  amount: true,
} as const;

/**
 * Joins flat MonthlyFee, FeePayment, and FeePaymentAllocation arrays in O(N) memory,
 * avoiding duplicate Prisma relation queries.
 */
export function assembleLedgersFromFlat(
  allMonthlyFees: any[],
  allPayments: any[],
  allAllocations: any[]
): {
  mfByStudent: Map<number, any[]>;
  payByStudent: Map<number, any[]>;
  enrichedPayments: any[];
} {
  const mfById = new Map<number, any>();
  const payById = new Map<number, any>();
  const allocsByMfId = new Map<number, any[]>();
  const allocsByPayId = new Map<number, any[]>();

  for (const mf of allMonthlyFees) {
    mfById.set(mf.id, mf);
  }
  for (const p of allPayments) {
    payById.set(p.id, p);
  }

  for (const alloc of allAllocations) {
    const payment = payById.get(alloc.paymentId);
    const mf = mfById.get(alloc.monthlyFeeId);

    if (payment) {
      const mfAllocList = allocsByMfId.get(alloc.monthlyFeeId) || [];
      mfAllocList.push({
        id: alloc.id,
        paymentId: alloc.paymentId,
        monthlyFeeId: alloc.monthlyFeeId,
        studentId: alloc.studentId,
        amount: alloc.amount,
        payment: {
          id: payment.id,
          receiptNo: payment.receiptNo,
          payDate: payment.payDate,
          payMethod: payment.payMethod,
          payRemarks: payment.payRemarks,
          isLegacySuperseded: payment.isLegacySuperseded,
        },
      });
      allocsByMfId.set(alloc.monthlyFeeId, mfAllocList);
    }

    if (mf) {
      const payAllocList = allocsByPayId.get(alloc.paymentId) || [];
      payAllocList.push({
        id: alloc.id,
        paymentId: alloc.paymentId,
        monthlyFeeId: alloc.monthlyFeeId,
        studentId: alloc.studentId,
        amount: alloc.amount,
        monthlyFee: {
          id: mf.id,
          year: mf.year,
          month: mf.month,
          billingMonth: mf.billingMonth,
          status: mf.status,
        },
      });
      allocsByPayId.set(alloc.paymentId, payAllocList);
    }
  }

  const mfByStudent = new Map<number, any[]>();
  for (const mf of allMonthlyFees) {
    const list = mfByStudent.get(mf.studentId) || [];
    list.push({
      ...mf,
      allocations: allocsByMfId.get(mf.id) || [],
    });
    mfByStudent.set(mf.studentId, list);
  }

  const payByStudent = new Map<number, any[]>();
  const enrichedPayments: any[] = [];
  for (const p of allPayments) {
    const withAllocs = {
      ...p,
      allocations: allocsByPayId.get(p.id) || [],
    };
    enrichedPayments.push(withAllocs);
    const list = payByStudent.get(p.studentId) || [];
    list.push(withAllocs);
    payByStudent.set(p.studentId, list);
  }

  return { mfByStudent, payByStudent, enrichedPayments };
}

async function fetchStudentLedgerRawTx(
  tx: DbClient,
  studentId: number,
  preloadedStudent?: any
) {
  const [student, monthlyFeesRaw, paymentsRaw, allocationsRaw] = await Promise.all([
    preloadedStudent !== undefined
      ? Promise.resolve(preloadedStudent)
      : tx.student.findUnique({ where: { id: studentId } }),
    tx.monthlyFee.findMany({
      where: { studentId },
      orderBy: [{ year: "asc" }, { month: "asc" }],
      select: MONTHLY_FEE_FLAT_SELECT,
    }),
    tx.feePayment.findMany({
      where: { studentId },
      orderBy: [{ payDate: "desc" }, { id: "desc" }],
      select: FEE_PAYMENT_FLAT_SELECT,
    }),
    tx.feePaymentAllocation.findMany({
      where: { studentId },
      orderBy: { id: "asc" },
      select: ALLOCATION_FLAT_SELECT,
    }),
  ]);

  const { mfByStudent, payByStudent } = assembleLedgersFromFlat(
    monthlyFeesRaw,
    paymentsRaw,
    allocationsRaw
  );
  const monthlyFees = formatMonthlyFeeRows(mfByStudent.get(studentId) || []);
  const payments = payByStudent.get(studentId) || [];
  const feeSummary = computeStudentFeeSummary(monthlyFees, payments, student || undefined);

  return { student, monthlyFees, payments, feeSummary };
}

export function formatMonthlyFeeRows(monthlyFeesRaw: any[]): MonthlyFeeRecord[] {
  return sortMonthlyFeesAsc(
    monthlyFeesRaw.map((mf) => {
      const activeAllocs = (mf.allocations || []).filter(
        (a: any) => !a.payment?.isLegacySuperseded
      );
      const paymentDates: string[] = Array.from(
        new Set<string>(
          activeAllocs
            .map((a: any) => a.payment?.payDate)
            .filter((d: any): d is string => Boolean(d && String(d).trim()))
        )
      ).sort();

      return {
        id: mf.id,
        studentId: mf.studentId,
        year: mf.year,
        month: mf.month,
        billingMonth: mf.billingMonth,
        baseFee: Number(mf.baseFee || 0),
        adj: Number(mf.adj || 0),
        netAmount: Number(mf.netAmount || 0),
        paidAmount: Number(mf.paidAmount || 0),
        remainingAmount: Number(mf.remainingAmount || 0),
        status: mf.status,
        lastPayDate: mf.lastPayDate || (paymentDates.length ? paymentDates[paymentDates.length - 1] : null),
        generatedAt: mf.generatedAt?.toISOString?.() ?? mf.generatedAt,
        updatedAt: mf.updatedAt?.toISOString?.() ?? mf.updatedAt,
        paymentDates,
        allocations: activeAllocs.map((a: any) => ({
          id: a.id,
          paymentId: a.paymentId,
          monthlyFeeId: a.monthlyFeeId,
          studentId: a.studentId,
          amount: Number(a.amount || 0),
          receiptNo: a.payment?.receiptNo,
          payDate: a.payment?.payDate,
          payMethod: a.payment?.payMethod,
          payRemarks: a.payment?.payRemarks,
          billingMonth: mf.billingMonth,
          year: mf.year,
          month: mf.month,
        })),
      };
    })
  );
}

/**
 * Fetches full fee history & summary for a single student (4 flat parallel queries).
 * Checks in-memory whether the current month fee already exists before triggering any write.
 */
export async function getStudentFeeLedger(studentId: number): Promise<{
  student: any;
  monthlyFees: MonthlyFeeRecord[];
  payments: any[];
  feeSummary: StudentFeeSummary;
} | null> {
  const initial = await fetchStudentLedgerRawTx(prisma, studentId);
  if (!initial.student) return null;

  const { year: curYear, month: curMonth } = getCurrentYearMonth();
  const hasCurMonth = initial.monthlyFees.some(
    (mf) => mf.year === curYear && mf.month === curMonth
  );

  if (
    !hasCurMonth &&
    initial.student.status === "Active" &&
    isEligibleForMonthByAdmDate(initial.student.admDate, curYear, curMonth)
  ) {
    await ensureCurrentMonthFeeForStudent(studentId);
    return await fetchStudentLedgerRawTx(prisma, studentId, initial.student);
  }

  return initial;
}

export async function fetchFlatFeeSummaries(studentIds?: number[]) {
  const whereStudent =
    studentIds && studentIds.length > 0 ? { studentId: { in: studentIds } } : {};
  const [allMonthlyFees, paymentAggs] = await Promise.all([
    prisma.monthlyFee.findMany({
      where: whereStudent,
      orderBy: [{ year: "asc" }, { month: "asc" }],
      select: MONTHLY_FEE_FLAT_SELECT,
    }),
    prisma.feePayment.groupBy({
      by: ["studentId"],
      where: { ...whereStudent, isLegacySuperseded: false },
      _sum: { amount: true, creditAmount: true },
      _count: { _all: true },
    }),
  ]);
  return { allMonthlyFees, paymentAggs };
}

export function mergeFeeSummariesOntoStudents<
  T extends { id: number; fee: number; adj?: number; paid?: number; advanceBalance?: number }
>(students: T[], allMonthlyFees: any[], paymentAggs: any[]) {
  const mfByStudent = new Map<number, any[]>();
  for (const mf of allMonthlyFees) {
    const arr = mfByStudent.get(mf.studentId) || [];
    arr.push(mf);
    mfByStudent.set(mf.studentId, arr);
  }

  const aggByStudent = new Map<number, { amount: number; creditAmount: number; count: number }>();
  for (const row of paymentAggs) {
    aggByStudent.set(row.studentId, {
      amount: Number(row._sum.amount || 0),
      creditAmount: Number(row._sum.creditAmount || 0),
      count: Number(row._count._all || 0),
    });
  }

  return students.map((s) => {
    const monthlyFees = formatMonthlyFeeRows(mfByStudent.get(s.id) || []);
    const agg = aggByStudent.get(s.id);
    const syntheticPayments =
      agg && agg.count > 0
        ? [{ amount: agg.amount, creditAmount: agg.creditAmount, isLegacySuperseded: false }]
        : [];
    const feeSummary = computeStudentFeeSummary(monthlyFees, syntheticPayments, s);
    return {
      ...s,
      monthlyFees,
      feePayments: [],
      feeSummary,
    };
  });
}

/**
 * Attach lightweight monthlyFees + DB-aggregated feeSummary onto students (2 flat queries).
 * Used for Dashboard & Students directory where full payment/allocation history is not needed.
 */
export async function attachFeeSummariesToStudents<
  T extends { id: number; fee: number; adj?: number; paid?: number; advanceBalance?: number }
>(
  students: T[]
): Promise<
  Array<
    T & {
      monthlyFees: MonthlyFeeRecord[];
      feePayments: any[];
      feeSummary: StudentFeeSummary;
    }
  >
> {
  if (students.length === 0) return [];
  const ids = students.map((s) => s.id);
  const { allMonthlyFees, paymentAggs } = await fetchFlatFeeSummaries(ids);
  return mergeFeeSummariesOntoStudents(students, allMonthlyFees, paymentAggs);
}

export async function fetchFlatFeeLedgers(studentIds?: number[]) {
  const whereStudent =
    studentIds && studentIds.length > 0 ? { studentId: { in: studentIds } } : {};
  const [allMonthlyFees, allPayments, allAllocations] = await Promise.all([
    prisma.monthlyFee.findMany({
      where: whereStudent,
      orderBy: [{ year: "asc" }, { month: "asc" }],
      select: MONTHLY_FEE_FLAT_SELECT,
    }),
    prisma.feePayment.findMany({
      where: whereStudent,
      orderBy: [{ payDate: "desc" }, { id: "desc" }],
      select: FEE_PAYMENT_FLAT_SELECT,
    }),
    prisma.feePaymentAllocation.findMany({
      where: whereStudent,
      orderBy: { id: "asc" },
      select: ALLOCATION_FLAT_SELECT,
    }),
  ]);
  return { allMonthlyFees, allPayments, allAllocations };
}

export function mergeFeeLedgersOntoStudents<
  T extends { id: number; fee: number; adj?: number; paid?: number; advanceBalance?: number }
>(
  students: T[],
  allMonthlyFees: any[],
  allPayments: any[],
  allAllocations: any[]
) {
  const { mfByStudent, payByStudent, enrichedPayments } = assembleLedgersFromFlat(
    allMonthlyFees,
    allPayments,
    allAllocations
  );

  const enrichedStudents = students.map((s) => {
    const monthlyFees = formatMonthlyFeeRows(mfByStudent.get(s.id) || []);
    const payments = payByStudent.get(s.id) || [];
    const feeSummary = computeStudentFeeSummary(monthlyFees, payments, s);
    return {
      ...s,
      monthlyFees,
      feePayments: payments,
      feeSummary,
    };
  });

  return { enrichedStudents, enrichedPayments };
}

/**
 * Attach full monthlyFees, feePayments, and feeSummary onto an array of student rows
 * using 3 flat parallel queries (zero duplicate MonthlyFee/FeePayment/Allocation queries).
 */
export async function attachFeeLedgersToStudents<
  T extends { id: number; fee: number; adj?: number; paid?: number; advanceBalance?: number }
>(
  students: T[]
): Promise<
  Array<
    T & {
      monthlyFees: MonthlyFeeRecord[];
      feePayments: any[];
      feeSummary: StudentFeeSummary;
    }
  >
> {
  if (students.length === 0) return [];
  const ids = students.map((s) => s.id);
  const { allMonthlyFees, allPayments, allAllocations } = await fetchFlatFeeLedgers(ids);
  return mergeFeeLedgersOntoStudents(students, allMonthlyFees, allPayments, allAllocations)
    .enrichedStudents;
}
