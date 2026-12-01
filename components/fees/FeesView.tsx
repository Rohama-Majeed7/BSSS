"use client";

import React, { useMemo, useState } from "react";
import Icon from "@/components/ui/Icon";
import ActionsDropdown from "@/components/ui/ActionsDropdown";
import { SCHOOL_CLASSES, DEFAULT_FEE_REMINDER_TEMPLATE, SCHOOL_INFO } from "@/lib/constants";
import {
  formatClassLabel,
  buildWhatsAppURL,
  getNameInitials,
  buildFeeReceiptWhatsAppMsg,
  getStudentFeeOverview,
  normalizeFeeStatusLabel,
} from "@/lib/utils";
import {
  MONTH_NAMES,
  formatBillingMonth,
  getCurrentYearMonth,
  parseBillingMonth,
} from "@/lib/fee-calc";

interface FeesViewProps {
  students: any[];
  onOpenPaymentModal: (student: any, billingMonth: string) => void;
  onOpenFeeHistoryModal: (student: any) => void;
  onViewFeeReceipt: (student: any, payment?: any, billingMonth?: string) => void;
  onGenerateMonthFees: (billingMonth: string) => Promise<void> | void;
  onPrintFeeRegister: (filters?: {
    billingMonth?: string;
    classFilter?: string;
    statusFilter?: string;
  }) => void;
  onShowToast: (msg: string) => void;
  feeReminderTemplate: string;
  onUpdateTemplate: (tpl: string) => void;
  monthlyReminderSentLog: Record<string, Record<string, string>>;
  onMarkReminderSent: (billingMonth: string, stuId: number) => void;
  onResetMonthSentLog: (billingMonth: string) => void;
}

export const FeesView: React.FC<FeesViewProps> = ({
  students,
  onOpenPaymentModal,
  onOpenFeeHistoryModal,
  onViewFeeReceipt,
  onGenerateMonthFees,
  onPrintFeeRegister,
  onShowToast,
  feeReminderTemplate,
  onUpdateTemplate,
  monthlyReminderSentLog,
  onMarkReminderSent,
  onResetMonthSentLog,
}) => {
  const currentYm = useMemo(() => getCurrentYearMonth(), []);
  const [billingMonth, setBillingMonth] = useState(currentYm.billingMonth);
  const [classFilter, setClassFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [showAutoQueue, setShowAutoQueue] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);

  // Build chronological list of months from generated records + current year months
  const availableMonths = useMemo(() => {
    const ordMap = new Map<number, string>();
    const curYear = currentYm.year;
    for (let m = 1; m <= 12; m++) {
      ordMap.set(curYear * 12 + m, formatBillingMonth(curYear, m));
    }
    for (const s of students) {
      for (const mf of s.monthlyFees || []) {
        if (mf.year && mf.month) {
          ordMap.set(mf.year * 12 + mf.month, mf.billingMonth || formatBillingMonth(mf.year, mf.month));
        }
      }
    }
    if (billingMonth) {
      const parsed = parseBillingMonth(billingMonth);
      if (parsed) {
        ordMap.set(parsed.year * 12 + parsed.month, billingMonth);
      }
    }
    return Array.from(ordMap.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([, label]) => label);
  }, [students, currentYm.year, billingMonth]);

  const activeStudents = useMemo(
    () =>
      students.filter(
        (s) => s.status === "Active" && (!classFilter || s.class === classFilter)
      ),
    [students, classFilter]
  );

  const enrichedRows = useMemo(() => {
    return activeStudents.map((s) => {
      const overview = getStudentFeeOverview(s, billingMonth);
      const monthRec = overview.monthRecord;
      const monthStatus = monthRec
        ? normalizeFeeStatusLabel(monthRec.status)
        : "Unpaid";
      return {
        student: s,
        overview,
        monthRec,
        monthStatus,
      };
    });
  }, [activeStudents, billingMonth]);

  const filteredRows = useMemo(() => {
    return enrichedRows.filter((row) => {
      if (!statusFilter) return true;
      if (!row.monthRec) return false;
      return row.monthStatus === statusFilter;
    });
  }, [enrichedRows, statusFilter]);

  const ledgerTotals = useMemo(() => {
    let monthCharged = 0;
    let monthCollected = 0;
    let monthPending = 0;
    let combinedOutstanding = 0;
    let totalAdvance = 0;
    let paidCount = 0;
    let partialCount = 0;
    let unpaidCount = 0;
    let generatedCount = 0;

    for (const row of enrichedRows) {
      const { monthRec, overview, monthStatus } = row;
      if (monthRec) {
        generatedCount++;
        monthCharged += Number(monthRec.netAmount || 0);
        monthCollected += Number(monthRec.paidAmount || 0);
        monthPending += Number(monthRec.remainingAmount || 0);
        if (monthStatus === "Paid") paidCount++;
        else if (monthStatus === "Partial") partialCount++;
        else unpaidCount++;
      }
      combinedOutstanding += Number(overview.summary.totalOutstanding || 0);
      totalAdvance += Number(overview.summary.advanceBalance || 0);
    }

    return {
      monthCharged,
      monthCollected,
      monthPending,
      combinedOutstanding,
      totalAdvance,
      paidCount,
      partialCount,
      unpaidCount,
      generatedCount,
    };
  }, [enrichedRows]);

  const sentForMonth = monthlyReminderSentLog[billingMonth] || {};

  const reminderQueue = enrichedRows.map(({ student: s, overview, monthRec }) => {
    const monthFee = monthRec ? Number(monthRec.netAmount || 0) : Number(s.fee || 0);
    const totalFee = monthFee + overview.previousArrears;
    const paid = monthRec ? Number(monthRec.paidAmount || 0) : 0;
    const balance = overview.summary.totalOutstanding;
    const tpl = feeReminderTemplate || DEFAULT_FEE_REMINDER_TEMPLATE;
    const msg = tpl
      .replace(/\{school\}/g, SCHOOL_INFO.name)
      .replace(/\{emis\}/g, SCHOOL_INFO.emis)
      .replace(/\{father\}/g, s.father || "Parent")
      .replace(/\{student\}/g, s.name || "Student")
      .replace(/\{admNo\}/g, s.admNo || "")
      .replace(/\{class\}/g, formatClassLabel(s.class))
      .replace(/\{month\}/g, billingMonth)
      .replace(/\{totalFee\}/g, totalFee.toLocaleString())
      .replace(/\{paid\}/g, paid.toLocaleString())
      .replace(/\{balance\}/g, balance.toLocaleString());

    return {
      student: s,
      balance,
      sentDate: sentForMonth[s.id] || null,
      waUrl: buildWhatsAppURL(s.phone, msg),
      msg,
    };
  });

  const pendingReminders = reminderQueue.filter((item) => item.balance > 0 && !item.sentDate);

  const handleOpenNextReminder = () => {
    if (pendingReminders.length === 0) {
      onShowToast(`All ${billingMonth} fee reminders have already been sent!`);
      return;
    }
    const next = pendingReminders[0];
    onMarkReminderSent(billingMonth, next.student.id);
    window.open(next.waUrl, "_blank", "noopener,noreferrer");
  };

  const handleGenerateClick = async () => {
    if (isGenerating) return;
    setIsGenerating(true);
    try {
      await onGenerateMonthFees(billingMonth);
    } finally {
      setIsGenerating(false);
    }
  };

  const getAvatarHTML = (photo: string | undefined | null, name: string) => {
    if (photo && String(photo).trim() && (photo.startsWith("http") || photo.startsWith("data:") || photo.startsWith("/"))) {
      return (
        <img
          src={photo}
          alt={name}
          className="w-10 h-10 rounded-full object-cover border border-[#E2E8F0] flex-shrink-0"
        />
      );
    }
    return (
      <div className="w-10 h-10 rounded-full bg-[#EFF6FF] text-[#2563EB] border border-blue-200 font-semibold flex items-center justify-center text-xs tracking-wider flex-shrink-0">
        {getNameInitials(name)}
      </div>
    );
  };

  return (
    <section className="tab-panel p-3.5 sm:p-6 lg:p-8 flex flex-col gap-4 sm:gap-5 max-w-[1600px] mx-auto w-full min-w-0 lg:flex-1 lg:min-h-0">
      {/* Top Filter Bar */}
      <div className="bg-white p-3.5 sm:p-5 rounded-xl shadow-xs border border-[#E2E8F0] flex-shrink-0">
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full">
          <select
            value={billingMonth}
            onChange={(e) => setBillingMonth(e.target.value)}
            className="col-span-2 sm:col-span-1 h-10 sm:h-9 px-3 rounded-lg border border-[#E2E8F0] text-xs bg-white font-medium text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] w-full sm:w-auto"
          >
            {(availableMonths.length > 0
              ? availableMonths
              : MONTH_NAMES.map((m) => `${m} ${currentYm.year}`)
            ).map((label) => (
              <option key={label} value={label}>
                {label}
              </option>
            ))}
          </select>
          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="h-10 sm:h-9 px-3 rounded-lg border border-[#E2E8F0] text-xs bg-white text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] w-full sm:w-auto"
          >
            <option value="">All 14 Classes</option>
            {SCHOOL_CLASSES.map((c) => (
              <option key={c} value={c}>
                {formatClassLabel(c)}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-10 sm:h-9 px-3 rounded-lg border border-[#E2E8F0] text-xs bg-white text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] w-full sm:w-auto"
          >
            <option value="">All Statuses</option>
            <option value="Paid">Paid</option>
            <option value="Partial">Partial</option>
            <option value="Unpaid">Unpaid</option>
          </select>
          <button
            type="button"
            onClick={handleGenerateClick}
            disabled={isGenerating}
            className="col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-1.5 h-10 sm:h-9 px-3.5 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white font-medium text-xs transition disabled:opacity-60 shadow-xs w-full sm:w-auto touch-manipulation"
            title={`Generate or sync fee records for ${billingMonth}`}
          >
            <Icon name="refresh" className={`w-3.5 h-3.5 ${isGenerating ? "animate-spin" : ""}`} />
            <span>{isGenerating ? "Generating…" : "Generate Month Fees"}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowAutoQueue(!showAutoQueue)}
            className="inline-flex items-center justify-center gap-1.5 h-10 sm:h-9 px-3 rounded-lg bg-amber-50 hover:bg-amber-100 text-[#D97706] border border-amber-200 font-medium text-xs transition w-full sm:w-auto touch-manipulation"
          >
            <Icon name="bell" className="w-3.5 h-3.5 flex-shrink-0" />
            <span className="truncate">1st-of-Month Queue ({pendingReminders.length})</span>
          </button>
          <button
            type="button"
            onClick={() => onPrintFeeRegister({ billingMonth, classFilter, statusFilter })}
            className="inline-flex items-center justify-center gap-1.5 h-10 sm:h-9 px-3 rounded-lg bg-white border border-[#E2E8F0] hover:bg-[#F8FAFC] text-[#0F172A] font-medium text-xs transition w-full sm:w-auto touch-manipulation"
          >
            <Icon name="print" className="w-3.5 h-3.5 text-[#64748B]" />
            <span>Print Register</span>
          </button>
        </div>
      </div>

      {/* Month & Carry-Forward KPI Summary Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-3.5 flex-shrink-0">
        <div className="bg-white p-4 rounded-xl border border-[#E2E8F0] shadow-xs min-w-0">
          <div className="text-[11px] font-medium text-[#64748B]">
            {billingMonth} Charged
          </div>
          <div className="text-lg sm:text-xl font-semibold text-[#0F172A] mt-0.5 tabular-nums truncate">
            Rs. {ledgerTotals.monthCharged.toLocaleString()}
          </div>
          <div className="text-[11px] text-[#64748B] mt-0.5 tabular-nums">
            {ledgerTotals.generatedCount} / {activeStudents.length} records generated
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-[#E2E8F0] shadow-xs min-w-0">
          <div className="text-[11px] font-medium text-[#64748B]">
            {billingMonth} Collected
          </div>
          <div className="text-lg sm:text-xl font-semibold text-[#16A34A] mt-0.5 tabular-nums truncate">
            Rs. {ledgerTotals.monthCollected.toLocaleString()}
          </div>
          <div className="text-[11px] text-[#64748B] mt-0.5 tabular-nums">
            {ledgerTotals.paidCount} Paid • {ledgerTotals.partialCount} Partial •{" "}
            {ledgerTotals.unpaidCount} Unpaid
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-[#E2E8F0] shadow-xs min-w-0">
          <div className="text-[11px] font-medium text-[#64748B]">
            Total Combined Outstanding
          </div>
          <div className="text-lg sm:text-xl font-semibold text-[#DC2626] mt-0.5 tabular-nums truncate">
            Rs. {ledgerTotals.combinedOutstanding.toLocaleString()}
          </div>
          <div className="text-[11px] text-[#64748B] mt-0.5 tabular-nums">
            Includes {billingMonth} (Rs. {ledgerTotals.monthPending.toLocaleString()}) + arrears
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-[#E2E8F0] shadow-xs min-w-0">
          <div className="text-[11px] font-medium text-[#64748B]">
            Total Advance / Credit
          </div>
          <div className="text-lg sm:text-xl font-semibold text-[#2563EB] mt-0.5 tabular-nums truncate">
            Rs. {ledgerTotals.totalAdvance.toLocaleString()}
          </div>
          <div className="text-[11px] text-[#64748B] mt-0.5">
            Auto-applied to future months
          </div>
        </div>
      </div>

      {/* Collapsible 1st-of-Month Auto Reminder Queue */}
      {showAutoQueue && (
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 sm:p-5 space-y-3 shadow-xs flex-shrink-0">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <h4 className="text-sm font-semibold text-[#0F172A]">
                1st-of-Month Auto Fee Reminder Queue ({billingMonth})
              </h4>
              <p className="text-xs text-[#64748B]">
                Personalized messages with student name, Admission #, class &amp; combined balance due (including carry-forward).
              </p>
            </div>
            <div className="flex flex-wrap gap-2 w-full sm:w-auto">
              <button
                type="button"
                onClick={handleOpenNextReminder}
                className="flex-1 sm:flex-none px-3.5 h-9 sm:h-8 rounded-lg bg-[#16A34A] hover:bg-green-700 text-white font-medium text-xs transition text-center"
              >
                Open Next Pending Chat ({pendingReminders.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  onResetMonthSentLog(billingMonth);
                  onShowToast(`Reset reminder status for ${billingMonth}.`);
                }}
                className="flex-1 sm:flex-none px-3 h-9 sm:h-8 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] hover:bg-slate-100 text-[#0F172A] font-medium text-xs transition text-center"
              >
                Reset Month Log
              </button>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#334155] mb-1">
              Custom WhatsApp Template:
            </label>
            <textarea
              rows={3}
              value={feeReminderTemplate}
              onChange={(e) => onUpdateTemplate(e.target.value)}
              className="w-full p-2.5 rounded-lg border border-[#E2E8F0] text-xs bg-[#F8FAFC] text-[#0F172A] font-mono focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
            />
          </div>
        </div>
      )}

      {/* Fee Ledger Container */}
      <div className="bg-white rounded-xl shadow-xs border border-[#E2E8F0] overflow-hidden flex flex-col max-h-[68dvh] md:max-h-[68dvh] lg:max-h-none min-h-[16rem] lg:flex-1 lg:min-h-[28dvh]">
        {/* Mobile & Small Tablet Card View (< 768px) */}
        <div className="md:hidden flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain p-2.5 sm:p-3 bg-[#F8FAFC]/60">
          {filteredRows.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#64748B] bg-white rounded-lg border border-[#E2E8F0]">
              {students.length === 0
                ? "No fee records available. Admit students to begin recording payments."
                : "No fee records found matching your filter criteria."}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
              {filteredRows.map(({ student: s, overview, monthRec, monthStatus }) => {
                const clsLabel = formatClassLabel(s.class);
                const monthNet = monthRec ? Number(monthRec.netAmount || 0) : Number(s.fee || 0);
                const monthPaid = monthRec ? Number(monthRec.paidAmount || 0) : 0;
                const monthDue = monthRec ? Number(monthRec.remainingAmount || 0) : 0;
                const totalOutstanding = overview.summary.totalOutstanding;
                const advanceBalance = overview.summary.advanceBalance;
                const previousArrears = overview.previousArrears;

                const remMsg = `Assalam-o-Alaikum Respected ${s.father}, fee reminder from ${SCHOOL_INFO.name} for ${s.name} (${clsLabel}, Adm #${s.admNo}) [${billingMonth}]: Monthly fee is Rs.${monthNet.toLocaleString()}, Paid Rs.${monthPaid.toLocaleString()}${previousArrears > 0 ? `, Previous Arrears Rs.${previousArrears.toLocaleString()}` : ""}, Total Balance Due Rs.${totalOutstanding.toLocaleString()}. Kindly clear at earliest. JazakAllah!`;
                const waURL = buildWhatsAppURL(s.phone, remMsg);

                const badgeCls = !monthRec
                  ? "bg-slate-100 text-[#64748B] border-[#E2E8F0]"
                  : monthStatus === "Paid"
                    ? "bg-green-50 text-[#16A34A] border-green-200"
                    : monthStatus === "Partial"
                      ? "bg-amber-50 text-[#D97706] border-amber-200"
                      : "bg-red-50 text-[#DC2626] border-red-200";

                return (
                  <div key={`m-fee-${s.id}`} className="p-3.5 space-y-2.5 bg-white rounded-lg border border-[#E2E8F0] shadow-xs flex flex-col justify-between">
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {getAvatarHTML(s.photoUrl || s.photo, s.name)}
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() => onOpenFeeHistoryModal(s)}
                              className="font-semibold text-sm text-[#0F172A] hover:text-[#2563EB] hover:underline text-left truncate block max-w-full"
                            >
                              {s.name}
                            </button>
                            <div className="text-[11px] text-[#64748B] truncate">
                              {clsLabel} • Adm #{s.admNo} • Father: {s.father}
                            </div>
                          </div>
                        </div>
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[10px] font-medium flex-shrink-0 ${badgeCls}`}>
                          {monthRec ? monthRec.status : "NOT GENERATED"}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-[11px] bg-[#F8FAFC] p-2.5 rounded-lg border border-[#E2E8F0] tabular-nums">
                        <div>
                          <span className="text-[#64748B] block text-[10px]">{billingMonth} Fee</span>
                          <strong className="font-semibold text-[#0F172A]">
                            Rs. {monthNet.toLocaleString()}
                          </strong>
                        </div>
                        <div>
                          <span className="text-[#64748B] block text-[10px]">Month Paid</span>
                          <strong className="font-semibold text-[#16A34A]">
                            Rs. {monthPaid.toLocaleString()}
                          </strong>
                        </div>
                        <div>
                          <span className="text-[#64748B] block text-[10px]">Total Due</span>
                          <strong className={`font-semibold ${totalOutstanding > 0 ? "text-[#DC2626]" : "text-[#16A34A]"}`}>
                            Rs. {totalOutstanding.toLocaleString()}
                          </strong>
                        </div>
                        <div>
                          <span className="text-[#64748B] block text-[10px]">
                            {advanceBalance > 0 ? "Advance Credit" : previousArrears > 0 ? "Prev Arrears" : "Month Due"}
                          </span>
                          <strong className={`font-medium ${advanceBalance > 0 ? "text-[#2563EB]" : previousArrears > 0 ? "text-[#DC2626]" : "text-[#64748B]"}`}>
                            Rs. {(advanceBalance > 0 ? advanceBalance : previousArrears > 0 ? previousArrears : monthDue).toLocaleString()}
                          </strong>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <div className="flex items-center gap-1.5 flex-1">
                        <button
                          type="button"
                          onClick={() => onOpenPaymentModal(s, billingMonth)}
                          className="flex-1 inline-flex items-center justify-center gap-1 h-8 px-2.5 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white font-medium text-xs transition touch-manipulation"
                        >
                          <Icon name="fees" className="w-3.5 h-3.5" />
                          <span>Pay Fee</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenFeeHistoryModal(s)}
                          className="inline-flex items-center justify-center gap-1 h-8 px-2.5 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-[#0F172A] font-medium text-xs transition touch-manipulation"
                        >
                          <Icon name="history" className="w-3.5 h-3.5 text-[#64748B]" />
                          <span>History</span>
                        </button>
                      </div>
                      <ActionsDropdown
                        items={[
                          {
                            label: "Record Payment",
                            icon: <Icon name="fees" className="w-3.5 h-3.5 text-[#2563EB]" />,
                            onClick: () => onOpenPaymentModal(s, billingMonth),
                          },
                          {
                            label: "Fee History & Breakdown",
                            icon: <Icon name="history" className="w-3.5 h-3.5 text-[#2563EB]" />,
                            onClick: () => onOpenFeeHistoryModal(s),
                          },
                          {
                            label: "Print Fee Receipt",
                            icon: <Icon name="print" className="w-3.5 h-3.5 text-[#64748B]" />,
                            onClick: () => onViewFeeReceipt(s, undefined, billingMonth),
                          },
                          {
                            label: "WhatsApp Fee Receipt",
                            icon: <Icon name="whatsapp" className="w-3.5 h-3.5 text-[#16A34A]" />,
                            href: buildWhatsAppURL(
                              s.phone,
                              buildFeeReceiptWhatsAppMsg(s, undefined, billingMonth)
                            ),
                          },
                          {
                            label: "WhatsApp Reminder",
                            icon: <Icon name="whatsapp" className="w-3.5 h-3.5 text-[#16A34A]" />,
                            href: waURL,
                          },
                        ]}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Tablet & Desktop Table (>= 768px) */}
        <div className="hidden md:block overflow-x-auto overflow-y-auto overscroll-contain flex-1 min-h-0">
          <table className="w-full text-left border-collapse text-xs min-w-[700px]">
            <thead className="sticky top-0 z-10 bg-[#F8FAFC]">
              <tr className="bg-[#F8FAFC] text-[#64748B] uppercase text-[11px] border-b border-[#E2E8F0]">
                <th className="px-3.5 py-2.5 font-semibold bg-[#F8FAFC]">Student &amp; Admission #</th>
                <th className="px-3.5 py-2.5 font-semibold bg-[#F8FAFC]">Father Name</th>
                <th className="px-3.5 py-2.5 font-semibold bg-[#F8FAFC]">{billingMonth} Fee</th>
                <th className="px-3.5 py-2.5 font-semibold bg-[#F8FAFC]">Month &amp; Combined Balance</th>
                <th className="px-3.5 py-2.5 font-semibold bg-[#F8FAFC] text-center">Month Status</th>
                <th className="px-3.5 py-2.5 font-semibold bg-[#F8FAFC] text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-[#64748B]">
                    {students.length === 0
                      ? "No fee records available. Admit students to begin recording payments."
                      : "No fee records found matching your filter criteria."}
                  </td>
                </tr>
              ) : (
                filteredRows.map(({ student: s, overview, monthRec, monthStatus }) => {
                  const clsLabel = formatClassLabel(s.class);
                  const monthNet = monthRec
                    ? Number(monthRec.netAmount || 0)
                    : Number(s.fee || 0);
                  const monthPaid = monthRec ? Number(monthRec.paidAmount || 0) : 0;
                  const monthDue = monthRec ? Number(monthRec.remainingAmount || 0) : 0;
                  const monthAdj = monthRec ? Number(monthRec.adj || 0) : 0;
                  const totalOutstanding = overview.summary.totalOutstanding;
                  const advanceBalance = overview.summary.advanceBalance;
                  const previousArrears = overview.previousArrears;

                  const remMsg = `Assalam-o-Alaikum Respected ${s.father}, fee reminder from ${SCHOOL_INFO.name} for ${s.name} (${clsLabel}, Adm #${s.admNo}) [${billingMonth}]: Monthly fee is Rs.${monthNet.toLocaleString()}, Paid Rs.${monthPaid.toLocaleString()}${previousArrears > 0 ? `, Previous Arrears Rs.${previousArrears.toLocaleString()}` : ""}, Total Balance Due Rs.${totalOutstanding.toLocaleString()}. Kindly clear at earliest. JazakAllah!`;
                  const waURL = buildWhatsAppURL(s.phone, remMsg);

                  const badgeCls = !monthRec
                    ? "bg-slate-100 text-[#64748B] border-[#E2E8F0]"
                    : monthStatus === "Paid"
                      ? "bg-green-50 text-[#16A34A] border-green-200"
                      : monthStatus === "Partial"
                        ? "bg-amber-50 text-[#D97706] border-amber-200"
                        : "bg-red-50 text-[#DC2626] border-red-200";

                  return (
                    <tr key={s.id} className="hover:bg-[#F8FAFC] transition">
                      <td className="px-3.5 py-3">
                        <div className="flex items-center gap-3">
                          {getAvatarHTML(s.photoUrl || s.photo, s.name)}
                          <div>
                            <button
                              type="button"
                              onClick={() => onOpenFeeHistoryModal(s)}
                              className="font-semibold text-[#0F172A] hover:text-[#2563EB] hover:underline text-left"
                            >
                              {s.name}
                            </button>
                            <div className="text-[11px] text-[#64748B]">
                              {clsLabel} • Adm #{s.admNo} • {s.receiptNo || `REC-${s.id}`}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="px-3.5 py-3 font-medium text-[#0F172A]">{s.father}</td>

                      <td className="px-3.5 py-3 tabular-nums">
                        {monthRec ? (
                          <>
                            <div className="font-semibold text-[#0F172A]">
                              Rs. {monthNet.toLocaleString()}
                            </div>
                            {monthAdj !== 0 && (
                              <div
                                className={`text-[10px] font-medium ${monthAdj < 0 ? "text-[#16A34A]" : "text-[#DC2626]"
                                  }`}
                              >
                                Base {monthRec.baseFee} ({monthAdj > 0 ? `+${monthAdj}` : monthAdj})
                              </div>
                            )}
                            {previousArrears > 0 && (
                              <div className="text-[10px] font-medium text-[#DC2626] mt-0.5">
                                + Prev Arrears: Rs. {previousArrears.toLocaleString()}
                              </div>
                            )}
                          </>
                        ) : (
                          <div>
                            <span className="text-[11px] font-medium text-[#64748B]">
                              Not generated ({Number(s.fee).toLocaleString()}/mo)
                            </span>
                            {previousArrears > 0 && (
                              <div className="text-[10px] font-medium text-[#DC2626] mt-0.5">
                                Prev Arrears: Rs. {previousArrears.toLocaleString()}
                              </div>
                            )}
                          </div>
                        )}
                      </td>

                      <td className="px-3.5 py-3 text-xs tabular-nums">
                        <div className="font-medium text-[#16A34A]">
                          Month Paid: Rs. {monthPaid.toLocaleString()}
                        </div>
                        {monthRec && (
                          <div className="text-[11px] text-[#64748B]">
                            Month Due: Rs. {monthDue.toLocaleString()}
                          </div>
                        )}
                        <div
                          className={`font-semibold mt-0.5 ${totalOutstanding > 0 ? "text-[#DC2626]" : "text-[#16A34A]"
                            }`}
                        >
                          Total Due: Rs. {totalOutstanding.toLocaleString()}
                        </div>
                        {advanceBalance > 0 && (
                          <div className="text-[10px] font-medium text-[#2563EB]">
                            Advance Credit: Rs. {advanceBalance.toLocaleString()}
                          </div>
                        )}
                      </td>

                      <td className="px-3.5 py-3 text-center">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[11px] font-medium ${badgeCls}`}>
                          {monthRec ? monthRec.status : "NOT GENERATED"}
                        </span>
                        <div className="text-[10px] text-[#64748B] mt-1">
                          {monthRec?.lastPayDate
                            ? `Paid: ${monthRec.lastPayDate}`
                            : s.payDate
                              ? `Last: ${s.payDate}`
                              : s.payMethod || "Cash"}
                        </div>
                      </td>

                      <td className="px-3.5 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onOpenFeeHistoryModal(s)}
                            className="inline-flex items-center gap-1 px-2.5 h-8 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-[#0F172A] font-medium text-[11px] transition"
                            title="View complete month-wise fee history"
                          >
                            <Icon name="history" className="w-3.5 h-3.5 text-[#64748B]" />
                            <span>History</span>
                          </button>
                          <ActionsDropdown
                            items={[
                              {
                                label: "Record Payment",
                                icon: <Icon name="fees" className="w-3.5 h-3.5 text-[#2563EB]" />,
                                onClick: () => onOpenPaymentModal(s, billingMonth),
                              },
                              {
                                label: "Fee History & Breakdown",
                                icon: <Icon name="history" className="w-3.5 h-3.5 text-[#2563EB]" />,
                                onClick: () => onOpenFeeHistoryModal(s),
                              },
                              {
                                label: "Print Fee Receipt",
                                icon: <Icon name="print" className="w-3.5 h-3.5 text-[#64748B]" />,
                                onClick: () => onViewFeeReceipt(s, undefined, billingMonth),
                              },
                              {
                                label: "WhatsApp Fee Receipt",
                                icon: <Icon name="whatsapp" className="w-3.5 h-3.5 text-[#16A34A]" />,
                                href: buildWhatsAppURL(
                                  s.phone,
                                  buildFeeReceiptWhatsAppMsg(s, undefined, billingMonth)
                                ),
                              },
                              {
                                label: "WhatsApp Reminder",
                                icon: <Icon name="whatsapp" className="w-3.5 h-3.5 text-[#16A34A]" />,
                                href: waURL,
                              },
                            ]}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <div className="px-4 py-2.5 bg-[#F8FAFC] border-t border-[#E2E8F0] text-xs text-[#64748B] font-medium flex flex-wrap justify-between items-center gap-2 flex-shrink-0">
          <span>
            Showing {filteredRows.length} of {activeStudents.length} active students ({billingMonth})
          </span>
          <span className="text-[11px] text-[#64748B]">
            Oldest unpaid month settled first • Unpaid balances carry forward automatically
          </span>
        </div>
      </div>
    </section>
  );
};

export default FeesView;
