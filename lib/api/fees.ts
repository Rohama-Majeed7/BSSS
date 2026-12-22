import { api } from "./client";
import { StudentRecord } from "./students";
import type { MonthlyFeeRecord, StudentFeeSummary } from "@/lib/fee-calc";

export type { MonthlyFeeRecord, StudentFeeSummary };

export interface FeePaymentPayload {
  studentId: number;
  receiptNo?: string;
  billingMonth?: string;
  amount: number;
  adj?: number;
  payDate?: string;
  payMethod?: string;
  payRemarks?: string;
}

export interface FeePaymentAllocationRecord {
  id: number;
  paymentId: number;
  monthlyFeeId: number;
  studentId: number;
  amount: number;
  monthlyFee?: {
    id: number;
    year: number;
    month: number;
    billingMonth: string;
    status: string;
  };
}

export interface FeePaymentRecord {
  id: number;
  studentId: number;
  receiptNo: string;
  billingMonth: string;
  amount: number;
  adj: number;
  allocatedAmount?: number;
  creditAmount?: number;
  isLegacySuperseded?: boolean;
  payDate: string;
  payMethod: string;
  payRemarks?: string | null;
  createdAt?: string;
  allocations?: FeePaymentAllocationRecord[];
}

export interface FeePaymentResponse {
  ok: boolean;
  payment: FeePaymentRecord | null;
  allocations?: Array<{
    paymentId: number;
    monthlyFeeId: number;
    year: number;
    month: number;
    billingMonth: string;
    amount: number;
    statusAfter: string;
    remainingAfter: number;
  }>;
  student: StudentRecord;
  monthlyFees?: MonthlyFeeRecord[];
  feeSummary?: StudentFeeSummary;
}

export interface StudentFeeHistoryResponse {
  ok: boolean;
  student: StudentRecord;
  monthlyFees: MonthlyFeeRecord[];
  payments: FeePaymentRecord[];
  feeSummary: StudentFeeSummary;
}

export interface GenerateMonthlyFeesResponse {
  ok: boolean;
  generatedCount: number;
  settledFromAdvanceCount: number;
  billingMonth: string;
}

/**
 * Fetch recent fee payments from the database.
 */
export async function getFeePayments(): Promise<FeePaymentRecord[]> {
  const res = await api.get<{ ok: boolean; payments: FeePaymentRecord[] }>("/api/fees");
  return res.payments || [];
}

/**
 * Fetch complete month-wise fee history and payment allocations for a single student.
 */
export async function getStudentFeeHistory(
  studentId: number
): Promise<StudentFeeHistoryResponse> {
  return await api.get<StudentFeeHistoryResponse>(`/api/fees?studentId=${studentId}`);
}

/**
 * Record a student fee payment in the database with FIFO month-wise allocation.
 */
export async function recordFeePayment(
  data: FeePaymentPayload
): Promise<FeePaymentResponse> {
  return await api.post<FeePaymentResponse>("/api/fees", data);
}

/** Check for missing current and missed months before displaying fee totals. */
export async function ensureCurrentFees() {
  return api.post<{ ok: boolean; generatedCount: number; currentBillingMonth: string }>(
    "/api/fees/generate", { ensureCurrent: true }
  );
}

/**
 * Trigger idempotent monthly fee generation for a specific or current month.
 */
export async function generateMonthlyFees(params?: {
  year?: number;
  month?: number;
  billingMonth?: string;
}): Promise<GenerateMonthlyFeesResponse> {
  return await api.post<GenerateMonthlyFeesResponse>("/api/fees/generate", params || {});
}
