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
  onPrintFeeRegister: () => void;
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
          className="w-10 h-10 rounded-full object-cover border border-royal-200 shadow-sm flex-shrink-0"
        />
      );
    }
    return (
      <div className="w-10 h-10 rounded-full bg-royal-100 text-royal-800 border border-royal-200 font-extrabold flex items-center justify-center text-xs tracking-wider shadow-sm flex-shrink-0">
        {getNameInitials(name)}
      </div>
    );
  };

  return (
    <section className="tab-panel p-3 sm:p-6 lg:p-8 space-y-5 sm:space-y-6">
      {/* Top Filter Bar */}
      <div className="bg-white p-4 sm:p-5 rounded-3xl shadow-sm border border-slate-200 flex flex-col md:flex-row justify-between items-start md:items-center gap-3">

        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          <select
            value={billingMonth}
            onChange={(e) => setBillingMonth(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white font-bold text-royal-900 focus:outline-none focus:ring-2 focus:ring-royal-500 flex-1 sm:flex-none"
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
            className="px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-royal-500 flex-1 sm:flex-none"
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
            className="px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-royal-500 flex-1 sm:flex-none"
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
            className="px-3.5 py-2 rounded-xl bg-royal-800 hover:bg-royal-900 text-white font-bold text-xs transition disabled:opacity-60"
            title={`Generate or sync fee records for ${billingMonth}`}
          >
            {isGenerating ? "Generating…" : "Generate Month Fees"}
          </button>
          <button
            type="button"
            onClick={() => setShowAutoQueue(!showAutoQueue)}
            className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-royal-950 font-extrabold text-xs transition"
          >
            1st-of-Month Queue ({pendingReminders.length})
          </button>
          <button
            type="button"
            onClick={onPrintFeeRegister}
            className="px-3.5 py-2 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-700 font-bold text-xs transition"
          >
            Print Register
          </button>
        </div>
      </div>

      {/* Month & Carry-Forward KPI Summary Bar */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200 shadow-xs">
          <div className="text-[10px] font-bold uppercase text-slate-500">
            {billingMonth} Charged
          </div>
          <div className="text-lg sm:text-xl font-extrabold text-royal-900 mt-0.5">
            Rs. {ledgerTotals.monthCharged.toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {ledgerTotals.generatedCount} / {activeStudents.length} records generated
          </div>
        </div>

        <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-emerald-200 shadow-xs">
          <div className="text-[10px] font-bold uppercase text-emerald-700">
            {billingMonth} Collected
          </div>
          <div className="text-lg sm:text-xl font-extrabold text-emerald-700 mt-0.5">
            Rs. {ledgerTotals.monthCollected.toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {ledgerTotals.paidCount} Paid • {ledgerTotals.partialCount} Partial •{" "}
            {ledgerTotals.unpaidCount} Unpaid
          </div>
        </div>

        <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-rose-200 shadow-xs">
          <div className="text-[10px] font-bold uppercase text-rose-700">
            Total Combined Outstanding
          </div>
          <div className="text-lg sm:text-xl font-extrabold text-rose-600 mt-0.5">
            Rs. {ledgerTotals.combinedOutstanding.toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Includes {billingMonth} (Rs. {ledgerTotals.monthPending.toLocaleString()}) + arrears
          </div>
        </div>

        <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-sky-200 shadow-xs">
          <div className="text-[10px] font-bold uppercase text-sky-700">
            Total Advance / Credit
          </div>
          <div className="text-lg sm:text-xl font-extrabold text-sky-900 mt-0.5">
            Rs. {ledgerTotals.totalAdvance.toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Auto-applied to future months
          </div>
        </div>
      </div>

      {/* Collapsible 1st-of-Month Auto Reminder Queue */}
      {showAutoQueue && (
        <div className="bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200 rounded-3xl p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap justify-between items-center gap-2">
            <div>
              <h4 className="text-sm font-extrabold text-amber-950">
                1st-of-Month Auto Fee Reminder Queue ({billingMonth})
              </h4>
              <p className="text-xs text-amber-800">
                Personalized messages with student name, Admission #, class &amp; combined balance due (including carry-forward).
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleOpenNextReminder}
                className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition"
              >
                Open Next Pending Chat ({pendingReminders.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  onResetMonthSentLog(billingMonth);
                  onShowToast(`Reset reminder status for ${billingMonth}.`);
                }}
                className="px-3 py-1.5 rounded-xl border border-amber-300 bg-white hover:bg-amber-100 text-amber-900 font-bold text-xs transition"
              >
                Reset Month Log
              </button>
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-amber-950 mb-1">
              Custom WhatsApp Template:
            </label>
            <textarea
              rows={3}
              value={feeReminderTemplate}
              onChange={(e) => onUpdateTemplate(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-amber-300 text-xs bg-white text-slate-800 font-mono focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>
        </div>
      )}

      {/* Fee Ledger Table */}
      <div className="bg-white rounded-3xl shadow-sm border border-slate-200 overflow-hidden flex flex-col flex-1 min-h-[380px] max-h-[calc(100vh-340px)]">
        <div className="overflow-x-auto overflow-y-auto flex-1">
          <table className="w-full text-left border-collapse text-xs min-w-[780px]">
            <thead className="sticky top-0 z-10 bg-slate-50 shadow-xs">
              <tr className="bg-slate-50 text-slate-600 uppercase text-[10px] border-b border-slate-200">
                <th className="p-3 font-bold bg-slate-50">Student &amp; Admission #</th>
                <th className="p-3 font-bold bg-slate-50">Father Name</th>
                <th className="p-3 font-bold bg-slate-50">{billingMonth} Fee</th>
                <th className="p-3 font-bold bg-slate-50">Month &amp; Combined Balance</th>
                <th className="p-3 font-bold bg-slate-50 text-center">Month Status</th>
                <th className="p-3 font-bold bg-slate-50 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-slate-400">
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
                    ? "bg-slate-100 text-slate-600"
                    : monthStatus === "Paid"
                      ? "bg-emerald-100 text-emerald-800"
                      : monthStatus === "Partial"
                        ? "bg-amber-100 text-amber-800"
                        : "bg-rose-100 text-rose-800";

                  return (
                    <tr key={s.id} className="hover:bg-slate-50 transition">
                      <td className="p-3">
                        <div className="flex items-center gap-3">
                          {getAvatarHTML(s.photoUrl || s.photo, s.name)}
                          <div>
                            <button
                              type="button"
                              onClick={() => onOpenFeeHistoryModal(s)}
                              className="font-bold text-royal-900 hover:underline text-left"
                            >
                              {s.name}
                            </button>
                            <div className="text-[11px] text-slate-500">
                              {clsLabel} • Adm #{s.admNo} • {s.receiptNo || `REC-${s.id}`}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="p-3 font-semibold text-slate-700">{s.father}</td>

                      <td className="p-3">
                        {monthRec ? (
                          <>
                            <div className="font-extrabold text-slate-900">
                              Rs. {monthNet.toLocaleString()}
                            </div>
                            {monthAdj !== 0 && (
                              <div
                                className={`text-[10px] font-semibold ${monthAdj < 0 ? "text-emerald-700" : "text-rose-600"
                                  }`}
                              >
                                Base {monthRec.baseFee} ({monthAdj > 0 ? `+${monthAdj}` : monthAdj})
                              </div>
                            )}
                            {previousArrears > 0 && (
                              <div className="text-[10px] font-bold text-rose-600 mt-0.5">
                                + Prev Arrears: Rs. {previousArrears.toLocaleString()}
                              </div>
                            )}
                          </>
                        ) : (
                          <div>
                            <span className="text-[11px] font-semibold text-slate-400">
                              Not generated ({Number(s.fee).toLocaleString()}/mo)
                            </span>
                            {previousArrears > 0 && (
                              <div className="text-[10px] font-bold text-rose-600 mt-0.5">
                                Prev Arrears: Rs. {previousArrears.toLocaleString()}
                              </div>
                            )}
                          </div>
                        )}
                      </td>

                      <td className="p-3 text-xs">
                        <div className="font-bold text-emerald-700">
                          Month Paid: Rs. {monthPaid.toLocaleString()}
                        </div>
                        {monthRec && (
                          <div className="text-[11px] font-semibold text-slate-600">
                            Month Due: Rs. {monthDue.toLocaleString()}
                          </div>
                        )}
                        <div
                          className={`font-extrabold mt-0.5 ${totalOutstanding > 0 ? "text-rose-600" : "text-emerald-700"
                            }`}
                        >
                          Total Due: Rs. {totalOutstanding.toLocaleString()}
                        </div>
                        {advanceBalance > 0 && (
                          <div className="text-[10px] font-extrabold text-sky-700">
                            Advance Credit: Rs. {advanceBalance.toLocaleString()}
                          </div>
                        )}
                      </td>

                      <td className="p-3 text-center">
                        <span className={`px-2.5 py-1 rounded-full text-xs font-extrabold ${badgeCls}`}>
                          {monthRec ? monthRec.status : "NOT GENERATED"}
                        </span>
                        <div className="text-[10px] text-slate-500 mt-1">
                          {monthRec?.lastPayDate
                            ? `Paid: ${monthRec.lastPayDate}`
                            : s.payDate
                              ? `Last: ${s.payDate}`
                              : s.payMethod || "Cash"}
                        </div>
                      </td>

                      <td className="p-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onOpenFeeHistoryModal(s)}
                            className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-royal-800 font-bold text-[11px] transition"
                            title="View complete month-wise fee history"
                          >
                            History
                          </button>
                          <ActionsDropdown
                            items={[
                              {
                                label: "Record Payment",
                                icon: <Icon name="fees" className="w-3.5 h-3.5 text-royal-700" />,
                                onClick: () => onOpenPaymentModal(s, billingMonth),
                              },
                              {
                                label: "Fee History & Breakdown",
                                icon: <Icon name="eye" className="w-3.5 h-3.5 text-sky-700" />,
                                onClick: () => onOpenFeeHistoryModal(s),
                              },
                              {
                                label: "Print Fee Receipt",
                                icon: <Icon name="print" className="w-3.5 h-3.5 text-slate-600" />,
                                onClick: () => onViewFeeReceipt(s, undefined, billingMonth),
                              },
                              {
                                label: "WhatsApp Fee Receipt",
                                icon: <Icon name="whatsapp" className="w-3.5 h-3.5 text-emerald-600" />,
                                href: buildWhatsAppURL(
                                  s.phone,
                                  buildFeeReceiptWhatsAppMsg(s, undefined, billingMonth)
                                ),
                              },
                              {
                                label: "WhatsApp Reminder",
                                icon: <Icon name="whatsapp" className="w-3.5 h-3.5 text-emerald-600" />,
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
        <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 text-xs text-slate-500 font-semibold flex flex-wrap justify-between items-center gap-2 flex-shrink-0">
          <span>
            Showing {filteredRows.length} of {activeStudents.length} active students ({billingMonth})
          </span>
          <span className="text-[11px] text-slate-400">
            Oldest unpaid month settled first • Unpaid balances carry forward automatically
          </span>
        </div>
      </div>
    </section>
  );
};

export default FeesView;
