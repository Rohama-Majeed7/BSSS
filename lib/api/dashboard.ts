import { api } from "./client";
import { StudentRecord } from "./students";
import { StaffRecord } from "./staff";
import { ExamResultRecord } from "./results";
import { FeePaymentRecord } from "./fees";
import type { MonthlyFeeRecord, StudentFeeSummary } from "@/lib/fee-calc";

export interface SchoolSettingRecord {
  id: number;
  name: string;
  nameUpper: string;
  urduName: string;
  emis: string;
  principal: string;
  address: string;
  urduAddress: string;
  logo?: string | null;
  sign?: string | null;
  feeReminderTemplate?: string | null;
  reminderSentLog?: Record<string, Record<string, string>> | null;
  updatedAt?: string;
}

export interface DashboardData {
  students: StudentRecord[];
  teachers: StaffRecord[];
  examResults: ExamResultRecord[];
  attendanceMap: Record<string, Record<string, string>>;
  feePayments: FeePaymentRecord[];
  setting?: SchoolSettingRecord | null;
}

export interface InitResponse {
  ok: boolean;
  hasDbData: boolean;
  attendanceScope?: "today" | "all";
  data: DashboardData;
}

/**
 * Supported module names for the ?module= param on /api/init.
 * Pass the active tab name to fetch only what that module needs.
 * Omit (or use "all") to fetch everything.
 */
export type InitModule =
  | "all"
  | "dashboard"
  | "students"
  | "fees"
  | "attendance"
  | "results"
  | "staff"
  | "idcards"
  | "slc"
  | "excelhub";

export interface GetDashboardDataOptions {
  skipStudents?: boolean;
  skipTeachers?: boolean;
  skipFeeSummary?: boolean;
  withSetting?: boolean;
  attendanceScope?: "today" | "all";
}

export interface DashboardFeeStudent {
  id: number;
  fee: number;
  adj: number;
  paid: number;
  advanceBalance: number;
}

export interface DashboardFeeSummary {
  id: number;
  monthlyFees: MonthlyFeeRecord[];
  feeSummary: StudentFeeSummary;
}

/**
 * Fetch application data for the given module from the database.
 * Passing module="all" (the default) returns every collection.
 */
export async function getDashboardData(
  module: InitModule = "all",
  options?: GetDashboardDataOptions
): Promise<DashboardData & { attendanceScope?: "today" | "all" }> {
  const params = new URLSearchParams();
  if (module && module !== "all") {
    params.set("module", module);
  }
  if (options?.skipStudents) params.set("skipStudents", "1");
  if (options?.skipTeachers) params.set("skipTeachers", "1");
  if (options?.skipFeeSummary) params.set("skipFeeSummary", "1");
  if (options?.withSetting !== undefined) {
    params.set("withSetting", options.withSetting ? "1" : "0");
  }
  if (options?.attendanceScope) {
    params.set("attendanceScope", options.attendanceScope);
  }
  const qs = params.toString();
  const url = qs ? `/api/init?${qs}` : "/api/init";
  const res = await api.get<InitResponse>(url);
  const data = res.data || {
    students: [],
    teachers: [],
    examResults: [],
    attendanceMap: {},
    feePayments: [],
    setting: null,
  };
  return { ...data, attendanceScope: res.attendanceScope };
}

export async function getDashboardFeeSummaries(
  students: DashboardFeeStudent[]
): Promise<DashboardFeeSummary[]> {
  const res = await api.post<{ ok: boolean; feeSummaries: DashboardFeeSummary[] }>(
    "/api/dashboard/fee-summary",
    { students }
  );
  return res.feeSummaries || [];
}
