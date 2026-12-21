"use client";

import React from "react";
import Icon from "../ui/Icon";
import { SCHOOL_INFO, SCHOOL_CLASSES } from "@/lib/constants";
import { formatClassLabel, calculateAge, getStudentFeeOverview } from "@/lib/utils";

interface DashboardViewProps {
  students: any[];
  teachers: any[];
  attendanceMap: Record<string, Record<string, string>>;
  isLoading?: boolean;
  feeSummaryStatus?: "loading" | "ready" | "error";
  onAdmitClick: () => void;
  onEnterMarksClick?: () => void;
  onPrintSummary: () => void;
  onPrintStudentRegister: () => void;
  onPrintFeeRegister: () => void;
  onTabSwitch: (tab: string, filterClass?: string) => void;
  customLogo?: string;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  students,
  teachers,
  attendanceMap,
  isLoading = false,
  feeSummaryStatus = "ready",
  onAdmitClick,
  onEnterMarksClick,
  onPrintSummary,
  onPrintStudentRegister,
  onPrintFeeRegister,
  onTabSwitch,
}) => {
  const activeStudents = students.filter((s) => s.status === "Active");
  const leftStudents = students.filter((s) => s.status === "Left");

  const todayISO = new Date().toISOString().split("T")[0];
  const todayAtt = attendanceMap[todayISO] || {};

  let presentCount = 0;
  let absentCount = 0;
  activeStudents.forEach((s) => {
    const st = todayAtt[s.id] || "Present";
    if (st === "Present") presentCount++;
    else if (st === "Absent") absentCount++;
  });

  const attPct =
    activeStudents.length > 0
      ? Math.round((presentCount / activeStudents.length) * 100)
      : 0;

  const totalFeeExpected =
    feeSummaryStatus === "ready"
      ? activeStudents.reduce(
          (sum, s) => sum + getStudentFeeOverview(s).summary.totalCharged,
          0
        )
      : 0;
  const totalFeeCollected =
    feeSummaryStatus === "ready"
      ? activeStudents.reduce(
          (sum, s) => sum + getStudentFeeOverview(s).summary.totalPaid,
          0
        )
      : 0;
  const totalFeePending =
    feeSummaryStatus === "ready"
      ? activeStudents.reduce(
          (sum, s) => sum + getStudentFeeOverview(s).summary.totalOutstanding,
          0
        )
      : 0;
  const feeRate =
    totalFeeExpected > 0
      ? Math.round((totalFeeCollected / totalFeeExpected) * 100)
      : 0;

  const totalNetPayroll = teachers.reduce((sum, t) => {
    const net = Math.max(
      0,
      Number(t.basic || 0) + Number(t.allowance || 0) - Number(t.deduction || 0)
    );
    return sum + net;
  }, 0);

  const staffPresentCount = teachers.filter(
    (t) => (t.att || "Present") === "Present"
  ).length;

  const avgStudentAge = activeStudents.length
    ? (
      activeStudents.reduce((acc, s) => acc + calculateAge(s.dob).years, 0) /
      activeStudents.length
    ).toFixed(1)
    : "0";

  const feeValue = (value: React.ReactNode, width = "w-20") => {
    if (feeSummaryStatus === "loading") {
      return (
        <span
          aria-label="Loading fee summary"
          className={`inline-block h-4 ${width} rounded bg-slate-200 animate-pulse align-middle`}
        />
      );
    }
    return feeSummaryStatus === "error" ? "Unavailable" : value;
  };

  if (isLoading) {
    return (
      <section
        className="tab-panel p-3.5 sm:p-6 lg:p-8 space-y-4 sm:space-y-5 max-w-[1600px] mx-auto w-full min-w-0"
        aria-label="Loading dashboard"
        aria-busy="true"
      >
        <div className="h-36 rounded-xl bg-[#172554] animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5 sm:gap-4">
          {Array.from({ length: 6 }, (_, index) => (
            <div
              key={index}
              className="h-28 rounded-xl border border-[#E2E8F0] bg-white animate-pulse"
            />
          ))}
        </div>
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 sm:gap-5">
          <div className="xl:col-span-2 h-96 rounded-xl border border-[#E2E8F0] bg-white animate-pulse" />
          <div className="h-96 rounded-xl border border-[#E2E8F0] bg-white animate-pulse" />
        </div>
      </section>
    );
  }

  return (
    <section className="tab-panel p-3.5 sm:p-6 lg:p-8 space-y-4 sm:space-y-5 max-w-[1600px] mx-auto w-full min-w-0">
      {/* Institutional Banner */}
      <div className="bg-[#172554] text-white rounded-xl p-4 sm:p-6 shadow-sm border border-[#172554] flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 sm:gap-5">
        <div className="max-w-2xl min-w-0 w-full">
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span className="px-2.5 py-0.5 rounded-md bg-white/15 text-white border border-white/20 font-medium text-[11px] uppercase tracking-wide">
              EMIS: {SCHOOL_INFO.emis}
            </span>
            <span className="px-2.5 py-0.5 rounded-md bg-white/10 text-slate-200 font-medium text-[11px]">
              Principal: {SCHOOL_INFO.principal}
            </span>
          </div>
          <h3 className="text-base sm:text-xl lg:text-2xl font-semibold tracking-tight leading-snug text-white">
            {SCHOOL_INFO.name}
          </h3>
          <p className="font-urdu text-sm sm:text-base text-slate-300 mt-1">
            {SCHOOL_INFO.urduName} — {SCHOOL_INFO.urduAddress}
          </p>
        </div>
        <div className="grid grid-cols-1 sm:flex sm:flex-wrap gap-2.5 w-full lg:w-auto flex-shrink-0">
          <button
            type="button"
            onClick={onAdmitClick}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 bg-[#2563EB] hover:bg-blue-700 text-white px-4 h-10 sm:h-9 rounded-lg text-xs sm:text-sm font-medium shadow-xs transition touch-manipulation"
          >
            <Icon name="plus" className="w-4 h-4" />
            <span>New Admission</span>
          </button>
          <button
            type="button"
            onClick={onPrintSummary}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 bg-white/10 hover:bg-white/15 border border-white/20 text-white px-4 h-10 sm:h-9 rounded-lg text-xs sm:text-sm font-medium transition touch-manipulation"
          >
            <Icon name="print" className="w-4 h-4" />
            <span>Print Monthly Summary</span>
          </button>
        </div>
      </div>

      {/* 6 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5 sm:gap-4">
        {/* Active Students */}
        <div className="bg-white p-4 sm:p-5 rounded-xl shadow-xs border border-[#E2E8F0] flex items-center justify-between gap-4 min-w-0">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#64748B]">
              Total Active Students
            </p>
            <h4 className="text-xl sm:text-2xl font-semibold text-[#0F172A] tracking-tight tabular-nums mt-1 truncate">
              {activeStudents.length}
            </h4>
            <p className="text-xs text-[#64748B] mt-1">
              <span className="text-[#16A34A] font-medium">{leftStudents.length} Left</span> • Avg Age: {avgStudentAge} Yrs
            </p>
          </div>
          <div className="w-10 h-10 rounded-lg bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center flex-shrink-0">
            <Icon name="students" className="w-5 h-5" />
          </div>
        </div>

        {/* Today's Attendance % */}
        <div className="bg-white p-4 sm:p-5 rounded-xl shadow-xs border border-[#E2E8F0] flex items-center justify-between gap-4 min-w-0">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#64748B]">
              Today&apos;s Attendance %
            </p>
            <h4 className="text-xl sm:text-2xl font-semibold text-[#0F172A] tracking-tight tabular-nums mt-1 truncate">
              {attPct}%
            </h4>
            <p className="text-xs text-[#64748B] mt-1">
              {presentCount} Present • {absentCount} Absent
            </p>
          </div>
          <div className="w-10 h-10 rounded-lg bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center flex-shrink-0">
            <Icon name="attendance" className="w-5 h-5" />
          </div>
        </div>

        {/* Monthly Fee Collected */}
        <div className="bg-white p-4 sm:p-5 rounded-xl shadow-xs border border-[#E2E8F0] flex items-center justify-between gap-4 min-w-0">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#64748B]">
              Monthly Fee Collected
            </p>
            <h4 className="text-xl sm:text-2xl font-semibold text-[#16A34A] tracking-tight tabular-nums mt-1 truncate">
              {feeValue(`Rs. ${totalFeeCollected.toLocaleString()}`)}
            </h4>
            <p className="text-xs text-[#64748B] mt-1 tabular-nums">
              {feeValue(`${feeRate}% of Rs. ${totalFeeExpected.toLocaleString()}`, "w-28")}
            </p>
          </div>
          <div className="w-10 h-10 rounded-lg bg-green-50 text-[#16A34A] flex items-center justify-center flex-shrink-0">
            <Icon name="fees" className="w-5 h-5" />
          </div>
        </div>

        {/* Pending Fee Balance */}
        <div className="bg-white p-4 sm:p-5 rounded-xl shadow-xs border border-[#E2E8F0] flex items-center justify-between gap-4 min-w-0">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#64748B]">
              Pending Fee Balance
            </p>
            <h4 className="text-xl sm:text-2xl font-semibold text-[#DC2626] tracking-tight tabular-nums mt-1 truncate">
              {feeValue(`Rs. ${totalFeePending.toLocaleString()}`)}
            </h4>
            <p className="text-xs text-[#64748B] mt-1">
              Send WhatsApp reminders in Fees
            </p>
          </div>
          <div className="w-10 h-10 rounded-lg bg-red-50 text-[#DC2626] flex items-center justify-center flex-shrink-0">
            <Icon name="alert" className="w-5 h-5" />
          </div>
        </div>

        {/* Total Faculty & Staff */}
        <div className="bg-white p-4 sm:p-5 rounded-xl shadow-xs border border-[#E2E8F0] flex items-center justify-between gap-4 min-w-0">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#64748B]">
              Total Faculty &amp; Staff
            </p>
            <h4 className="text-xl sm:text-2xl font-semibold text-[#0F172A] tracking-tight tabular-nums mt-1 truncate">
              {teachers.length}
            </h4>
            <p className="text-xs text-[#64748B] mt-1 tabular-nums">
              {staffPresentCount} / {teachers.length} Present Today
            </p>
          </div>
          <div className="w-10 h-10 rounded-lg bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center flex-shrink-0">
            <Icon name="staff" className="w-5 h-5" />
          </div>
        </div>

        {/* Monthly Payroll */}
        <div className="bg-white p-4 sm:p-5 rounded-xl shadow-xs border border-[#E2E8F0] flex items-center justify-between gap-4 min-w-0">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#64748B]">
              Monthly Payroll
            </p>
            <h4 className="text-xl sm:text-2xl font-semibold text-[#0F172A] tracking-tight tabular-nums mt-1 truncate">
              Rs. {totalNetPayroll.toLocaleString()}
            </h4>
            <p className="text-xs text-[#64748B] mt-1">
              Net payable after leave deductions
            </p>
          </div>
          <div className="w-10 h-10 rounded-lg bg-amber-50 text-[#D97706] flex items-center justify-center flex-shrink-0">
            <Icon name="payroll" className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Quick Actions Bar */}
      <div className="bg-white p-3.5 sm:px-4 sm:py-3 rounded-xl shadow-xs border border-[#E2E8F0]">
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2 w-full">
          <button
            type="button"
            onClick={onAdmitClick}
            className="inline-flex items-center justify-center sm:justify-start gap-1.5 px-2.5 sm:px-3.5 h-10 sm:h-9 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white font-medium text-xs transition touch-manipulation"
          >
            <Icon name="plus" className="w-3.5 h-3.5 flex-shrink-0" />
            <span className="truncate">Admit Student</span>
          </button>
          <button
            type="button"
            onClick={() => onTabSwitch("attendance")}
            className="inline-flex items-center justify-center sm:justify-start gap-1.5 px-2.5 sm:px-3.5 h-10 sm:h-9 rounded-lg bg-[#F8FAFC] hover:bg-[#EFF6FF] border border-[#E2E8F0] text-[#0F172A] font-medium text-xs transition touch-manipulation"
          >
            <Icon name="attendance" className="w-3.5 h-3.5 text-[#2563EB] flex-shrink-0" />
            <span className="truncate">Daily Attendance</span>
          </button>
          <button
            type="button"
            onClick={() => onTabSwitch("fees")}
            className="inline-flex items-center justify-center sm:justify-start gap-1.5 px-2.5 sm:px-3.5 h-10 sm:h-9 rounded-lg bg-[#F8FAFC] hover:bg-[#EFF6FF] border border-[#E2E8F0] text-[#0F172A] font-medium text-xs transition touch-manipulation"
          >
            <Icon name="fees" className="w-3.5 h-3.5 text-[#16A34A] flex-shrink-0" />
            <span className="truncate">Fee Ledger &amp; Receipts</span>
          </button>
          <button
            type="button"
            onClick={() =>
              onEnterMarksClick ? onEnterMarksClick() : onTabSwitch("results")
            }
            className="inline-flex items-center justify-center sm:justify-start gap-1.5 px-2.5 sm:px-3.5 h-10 sm:h-9 rounded-lg bg-[#F8FAFC] hover:bg-[#EFF6FF] border border-[#E2E8F0] text-[#0F172A] font-medium text-xs transition touch-manipulation"
          >
            <Icon name="results" className="w-3.5 h-3.5 text-[#2563EB] flex-shrink-0" />
            <span className="truncate">Enter Exam Marks</span>
          </button>
          <button
            type="button"
            onClick={() => onTabSwitch("idcards")}
            className="inline-flex items-center justify-center sm:justify-start gap-1.5 px-2.5 sm:px-3.5 h-10 sm:h-9 rounded-lg bg-[#F8FAFC] hover:bg-[#EFF6FF] border border-[#E2E8F0] text-[#0F172A] font-medium text-xs transition touch-manipulation"
          >
            <Icon name="idcard" className="w-3.5 h-3.5 text-[#64748B] flex-shrink-0" />
            <span className="truncate">ID Card Studio</span>
          </button>
          <button
            type="button"
            onClick={() => onTabSwitch("slc")}
            className="inline-flex items-center justify-center sm:justify-start gap-1.5 px-2.5 sm:px-3.5 h-10 sm:h-9 rounded-lg bg-[#F8FAFC] hover:bg-[#EFF6FF] border border-[#E2E8F0] text-[#0F172A] font-medium text-xs transition touch-manipulation"
          >
            <Icon name="cert" className="w-3.5 h-3.5 text-[#D97706] flex-shrink-0" />
            <span className="truncate">Leaving Cert (SLC)</span>
          </button>
        </div>
      </div>

      {/* 14 Separate Classes Breakdown & Monthly Fee Overview */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 sm:gap-5">
        <div className="xl:col-span-2 bg-white rounded-xl p-4 sm:p-5 shadow-xs border border-[#E2E8F0] min-w-0">
          <div className="flex flex-wrap justify-between items-center gap-2 mb-4">
            <div className="min-w-0">
              <h4 className="text-sm sm:text-base font-semibold text-[#0F172A]">
                Complete 14-Class Breakdown (Nursery to Class 12)
              </h4>
              <p className="text-xs text-[#64748B] mt-0.5">
                Click any class row to open Students filtered directly to that
                class.
              </p>
            </div>
            <button
              type="button"
              onClick={onPrintStudentRegister}
              className="text-xs font-medium text-[#2563EB] hover:underline inline-flex items-center gap-1.5 flex-shrink-0"
            >
              <Icon name="print" className="w-3.5 h-3.5" />
              <span>Print Register</span>
            </button>
          </div>

          {/* Mobile Compact Class Cards (< 640px) */}
          <div className="sm:hidden max-h-[54dvh] overflow-y-auto overflow-x-hidden overscroll-contain divide-y divide-[#E2E8F0] border border-[#E2E8F0] rounded-lg">
            {SCHOOL_CLASSES.map((cls) => {
              const list = students.filter((s) => s.class === cls);
              const act = list.filter((s) => s.status === "Active");
              const left = list.filter((s) => s.status === "Left");
              const collected =
                feeSummaryStatus === "ready"
                  ? act.reduce(
                      (sum, s) => sum + getStudentFeeOverview(s).summary.totalPaid,
                      0
                    )
                  : 0;
              const due =
                feeSummaryStatus === "ready"
                  ? act.reduce(
                      (sum, s) => sum + getStudentFeeOverview(s).summary.totalOutstanding,
                      0
                    )
                  : 0;
              let pres = 0;
              let abs = 0;
              act.forEach((s) => {
                const st = todayAtt[s.id] || "Present";
                if (st === "Present") pres++;
                else if (st === "Absent") abs++;
              });
              const avgAge = act.length
                ? (
                  act.reduce(
                    (acc, s) => acc + calculateAge(s.dob).years,
                    0
                  ) / act.length
                ).toFixed(1) + " Yrs"
                : "—";

              return (
                <button
                  key={`mobile-${cls}`}
                  type="button"
                  onClick={() => onTabSwitch("students", cls)}
                  className="w-full text-left p-3 hover:bg-[#EFF6FF]/60 transition space-y-1.5 touch-manipulation"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-xs text-[#0F172A]">
                      {formatClassLabel(cls)}
                    </span>
                    <div className="flex items-center gap-2 text-[11px] tabular-nums">
                      <span className="font-medium text-[#16A34A]">Active: {act.length}</span>
                      <span className="text-[#64748B]">•</span>
                      <span className="font-medium text-[#2563EB]">
                        {pres}P / <span className="text-[#DC2626]">{abs}A</span>
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[11px] tabular-nums text-[#64748B]">
                    <span>
                      Collected: <strong className="font-medium text-[#16A34A]">{feeValue(`Rs. ${collected.toLocaleString()}`, "w-14")}</strong>
                    </span>
                    <span>
                      Due:{" "}
                      <strong className={`font-medium ${due > 0 ? "text-[#DC2626]" : "text-[#64748B]"}`}>
                        {feeValue(`Rs. ${due.toLocaleString()}`, "w-14")}
                      </strong>
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[10px] text-[#64748B] tabular-nums">
                    <span>Avg. Age: {avgAge}</span>
                    <span>Left: <strong className="font-medium text-[#D97706]">{left.length}</strong></span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Tablet & Desktop Table (>= 640px) */}
          <div className="hidden sm:block overflow-x-auto overflow-y-auto overscroll-contain max-h-[54dvh] sm:max-h-[58dvh] lg:max-h-[60dvh] border border-[#E2E8F0] rounded-lg">
            <table className="w-full text-left border-collapse text-xs min-w-[580px]">
              <thead className="sticky top-0 z-10 bg-[#F8FAFC]">
                <tr className="bg-[#F8FAFC] text-[#64748B] uppercase text-[11px] border-b border-[#E2E8F0]">
                  <th className="px-3 py-2.5 font-semibold bg-[#F8FAFC]">Class</th>
                  <th className="px-3 py-2.5 font-semibold text-center bg-[#F8FAFC]">Active</th>
                  <th className="px-3 py-2.5 font-semibold text-center bg-[#F8FAFC]">
                    Present / Absent
                  </th>
                  <th className="px-3 py-2.5 font-semibold text-right bg-[#F8FAFC]">Fee Collected</th>
                  <th className="px-3 py-2.5 font-semibold text-right bg-[#F8FAFC]">Fee Due</th>
                  <th className="px-3 py-2.5 font-semibold text-center bg-[#F8FAFC]">Avg. Age</th>
                  <th className="px-3 py-2.5 font-semibold text-center bg-[#F8FAFC]">Left</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {SCHOOL_CLASSES.map((cls) => {
                  const list = students.filter((s) => s.class === cls);
                  const act = list.filter((s) => s.status === "Active");
                  const left = list.filter((s) => s.status === "Left");
                  const collected =
                    feeSummaryStatus === "ready"
                      ? act.reduce(
                          (sum, s) => sum + getStudentFeeOverview(s).summary.totalPaid,
                          0
                        )
                      : 0;
                  const due =
                    feeSummaryStatus === "ready"
                      ? act.reduce(
                          (sum, s) => sum + getStudentFeeOverview(s).summary.totalOutstanding,
                          0
                        )
                      : 0;
                  let pres = 0;
                  let abs = 0;
                  act.forEach((s) => {
                    const st = todayAtt[s.id] || "Present";
                    if (st === "Present") pres++;
                    else if (st === "Absent") abs++;
                  });
                  const avgAge = act.length
                    ? (
                      act.reduce(
                        (acc, s) => acc + calculateAge(s.dob).years,
                        0
                      ) / act.length
                    ).toFixed(1) + " Yrs"
                    : "—";

                  return (
                    <tr
                      key={cls}
                      onClick={() => onTabSwitch("students", cls)}
                      className="hover:bg-[#EFF6FF]/60 cursor-pointer transition"
                    >
                      <td className="px-3 py-2.5 font-semibold text-[#0F172A] whitespace-nowrap">
                        {formatClassLabel(cls)}
                      </td>
                      <td className="px-3 py-2.5 text-center font-medium text-[#16A34A] tabular-nums">
                        {act.length}
                      </td>
                      <td className="px-3 py-2.5 text-center font-medium text-[#2563EB] tabular-nums whitespace-nowrap">
                        {pres} P / <span className="text-[#DC2626]">{abs} A</span>
                      </td>
                      <td className="px-3 py-2.5 text-right font-medium text-[#16A34A] tabular-nums whitespace-nowrap">
                        {feeValue(`Rs. ${collected.toLocaleString()}`, "w-14")}
                      </td>
                      <td
                        className={`px-3 py-2.5 text-right font-medium tabular-nums whitespace-nowrap ${due > 0 ? "text-[#DC2626]" : "text-[#64748B]"
                          }`}
                      >
                        {feeValue(`Rs. ${due.toLocaleString()}`, "w-14")}
                      </td>
                      <td className="px-3 py-2.5 text-center text-[#64748B] tabular-nums whitespace-nowrap">
                        {avgAge}
                      </td>
                      <td className="px-3 py-2.5 text-center font-medium text-[#D97706] tabular-nums">
                        {left.length}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Monthly Fee Progress */}
        <div className="bg-white rounded-xl p-4 sm:p-5 shadow-xs border border-[#E2E8F0] flex flex-col justify-between min-w-0">
          <div>
            <div className="flex flex-wrap justify-between items-center gap-2 mb-1">
              <h4 className="text-sm sm:text-base font-semibold text-[#0F172A]">
                Monthly Fee Progress
              </h4>
              <button
                type="button"
                onClick={onPrintFeeRegister}
                className="text-xs font-medium text-[#2563EB] hover:underline inline-flex items-center gap-1"
              >
                <Icon name="print" className="w-3.5 h-3.5" />
                <span>Print Fee Sheet</span>
              </button>
            </div>
            <p className="text-xs text-[#64748B] mb-5">
              Expected billing, collected fees &amp; remaining dues across all
              14 classes
            </p>
            <div className="space-y-4">
              <div className="space-y-2.5">
                <div className="p-3.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] flex justify-between items-center gap-3">
                  <span className="text-xs font-medium text-[#64748B]">
                    Total Expected Billing
                  </span>
                  <strong className="text-sm font-semibold text-[#0F172A] tabular-nums whitespace-nowrap">
                    {feeValue(`Rs. ${totalFeeExpected.toLocaleString()}`)}
                  </strong>
                </div>
                <div className="p-3.5 rounded-lg bg-green-50/70 border border-green-200 flex justify-between items-center gap-3">
                  <span className="text-xs font-medium text-[#16A34A]">
                    Total Fee Collected
                  </span>
                  <strong className="text-sm font-semibold text-[#16A34A] tabular-nums whitespace-nowrap">
                    {feeValue(`Rs. ${totalFeeCollected.toLocaleString()}`)}
                  </strong>
                </div>
                <div className="p-3.5 rounded-lg bg-red-50/70 border border-red-200 flex justify-between items-center gap-3">
                  <span className="text-xs font-medium text-[#DC2626]">
                    Pending Fee Balance
                  </span>
                  <strong className="text-sm font-semibold text-[#DC2626] tabular-nums whitespace-nowrap">
                    {feeValue(`Rs. ${totalFeePending.toLocaleString()}`)}
                  </strong>
                </div>
              </div>
              <div className="pt-2">
                <div className="flex justify-between text-xs font-medium mb-1.5">
                  <span className="text-[#64748B]">Collection Rate</span>
                  <span className="text-[#16A34A] tabular-nums">{feeValue(`${feeRate}% Collected`)}</span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
                  {feeSummaryStatus === "loading" ? (
                    <div className="h-full w-1/3 bg-slate-300 rounded-full animate-pulse" />
                  ) : feeSummaryStatus === "ready" ? (
                    <div
                      className="h-full bg-[#16A34A] rounded-full transition-all"
                      style={{ width: `${Math.min(100, feeRate)}%` }}
                    />
                  ) : null}
                </div>
              </div>
            </div>
          </div>
          <div className="mt-6 pt-4 border-t border-[#E2E8F0] flex flex-wrap justify-between items-center gap-2 text-xs">
            <span className="text-[#64748B]">Send WhatsApp reminders:</span>
            <button
              type="button"
              onClick={() => onTabSwitch("fees")}
              className="font-medium text-[#2563EB] hover:underline inline-flex items-center gap-1"
            >
              <span>Open Fee Ledger</span>
              <Icon name="arrow-right" className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};

export default DashboardView;
