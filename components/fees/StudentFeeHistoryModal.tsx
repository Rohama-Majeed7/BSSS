"use client";

import React, { useEffect, useState } from "react";
import { getStudentFeeHistory } from "@/lib/api";
import { formatClassLabel, getStudentFeeOverview } from "@/lib/utils";
import type { MonthlyFeeRecord, StudentFeeSummary } from "@/lib/fee-calc";

interface StudentFeeHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  student: any;
  onOpenPaymentModal: (student: any) => void;
  onViewPaymentReceipt: (student: any, payment?: any) => void;
}

export const StudentFeeHistoryModal: React.FC<StudentFeeHistoryModalProps> = ({
  isOpen,
  onClose,
  student,
  onOpenPaymentModal,
  onViewPaymentReceipt,
}) => {
  const [monthlyFees, setMonthlyFees] = useState<MonthlyFeeRecord[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [feeSummary, setFeeSummary] = useState<StudentFeeSummary | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [showLegacyEntries, setShowLegacyEntries] = useState(false);

  useEffect(() => {
    if (!isOpen || !student?.id) return;

    // Seed immediately from already-loaded student object
    const initial = getStudentFeeOverview(student);
    setMonthlyFees(initial.monthlyFees);
    setPayments(Array.isArray(student.feePayments) ? student.feePayments : []);
    setFeeSummary(initial.summary);
    setLoadError("");
    setShowLegacyEntries(false);

    let cancelled = false;
    setIsLoading(true);
    getStudentFeeHistory(student.id)
      .then((res) => {
        if (cancelled) return;
        setMonthlyFees(res.monthlyFees || []);
        setPayments(res.payments || []);
        setFeeSummary(res.feeSummary || null);
      })
      .catch((err: any) => {
        if (cancelled) return;
        setLoadError(err?.message || "Could not refresh fee history from server.");
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, student]);

  if (!isOpen || !student) return null;

  const summary =
    feeSummary || getStudentFeeOverview({ ...student, monthlyFees, feePayments: payments }).summary;
  const activePayments = payments.filter((p) => !p.isLegacySuperseded);
  const legacyPayments = payments.filter((p) => p.isLegacySuperseded);

  const statusBadge = (st: string) => {
    const up = String(st || "UNPAID").toUpperCase();
    if (up === "PAID") {
      return (
        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-extrabold text-[10px]">
          PAID
        </span>
      );
    }
    if (up === "PARTIAL") {
      return (
        <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-extrabold text-[10px]">
          PARTIAL
        </span>
      );
    }
    return (
      <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 font-extrabold text-[10px]">
        UNPAID
      </span>
    );
  };

  return (
    <div className="fixed inset-0 bg-slate-950/75 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-4xl w-full p-5 sm:p-7 shadow-2xl border border-slate-200 my-6 max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="flex justify-between items-start gap-3 pb-3 border-b border-slate-200">
          <div>
            <h3 className="text-base sm:text-lg font-extrabold text-royal-900">
              Student Fee History &amp; Month-Wise Ledger
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              <strong className="text-royal-900">{student.name}</strong> •{" "}
              {formatClassLabel(student.class)} • Adm #{student.admNo} • Father:{" "}
              {student.father} • Monthly Fee: Rs. {Number(student.fee || 0).toLocaleString()}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 text-2xl font-bold leading-none"
          >
            &times;
          </button>
        </div>

        {/* Summary KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3 my-4">
          <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
            <div className="text-[10px] font-bold uppercase text-slate-500">
              Total Fees Charged
            </div>
            <div className="text-base sm:text-lg font-extrabold text-royal-900 mt-0.5">
              Rs. {summary.totalCharged.toLocaleString()}
            </div>
            <div className="text-[10px] text-slate-500">
              Across {monthlyFees.length} {monthlyFees.length === 1 ? "month" : "months"}
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200">
            <div className="text-[10px] font-bold uppercase text-emerald-700">
              Total Amount Paid
            </div>
            <div className="text-base sm:text-lg font-extrabold text-emerald-800 mt-0.5">
              Rs. {summary.totalPaid.toLocaleString()}
            </div>
            <div className="text-[10px] text-emerald-700">
              {activePayments.length} {activePayments.length === 1 ? "payment" : "payments"}
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200">
            <div className="text-[10px] font-bold uppercase text-rose-700">
              Total Outstanding
            </div>
            <div className="text-base sm:text-lg font-extrabold text-rose-700 mt-0.5">
              Rs. {summary.totalOutstanding.toLocaleString()}
            </div>
            <div className="text-[10px] text-rose-600">
              {summary.unpaidMonthsCount} pending{" "}
              {summary.unpaidMonthsCount === 1 ? "month" : "months"}
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-sky-50 border border-sky-200">
            <div className="text-[10px] font-bold uppercase text-sky-700">
              Advance / Credit
            </div>
            <div className="text-base sm:text-lg font-extrabold text-sky-900 mt-0.5">
              Rs. {summary.advanceBalance.toLocaleString()}
            </div>
            <div className="text-[10px] text-sky-700">
              {summary.advanceBalance > 0 ? "Applies to next month" : "No advance credit"}
            </div>
          </div>
        </div>

        {loadError && (
          <div className="mb-3 px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold">
            {loadError}
          </div>
        )}

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto space-y-5 pr-1">
          {/* Month-wise Fee Breakdown */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-xs sm:text-sm font-extrabold text-royal-900 uppercase tracking-wide">
                Month-Wise Fee History
              </h4>
              {isLoading && (
                <span className="text-[11px] text-slate-400 font-semibold">Refreshing…</span>
              )}
            </div>

            <div className="border border-slate-200 rounded-2xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs min-w-[600px]">
                  <thead>
                    <tr className="bg-slate-50 text-slate-600 uppercase text-[10px] border-b border-slate-200">
                      <th className="p-2.5 font-bold">Month &amp; Year</th>
                      <th className="p-2.5 font-bold text-right">Monthly Fee</th>
                      <th className="p-2.5 font-bold text-right">Paid</th>
                      <th className="p-2.5 font-bold text-right">Remaining</th>
                      <th className="p-2.5 font-bold">Payment Date(s)</th>
                      <th className="p-2.5 font-bold text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {monthlyFees.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="p-6 text-center text-slate-400">
                          No monthly fee records generated yet for this student.
                        </td>
                      </tr>
                    ) : (
                      monthlyFees.map((mf) => (
                        <tr key={mf.id} className="hover:bg-slate-50">
                          <td className="p-2.5 font-bold text-royal-900">
                            {mf.billingMonth}
                          </td>
                          <td className="p-2.5 text-right font-semibold text-slate-800">
                            Rs. {Number(mf.netAmount).toLocaleString()}
                            {Number(mf.adj || 0) !== 0 && (
                              <span className="block text-[10px] text-slate-500">
                                Base {Number(mf.baseFee).toLocaleString()} (
                                {Number(mf.adj) > 0 ? `+${mf.adj}` : mf.adj})
                              </span>
                            )}
                          </td>
                          <td className="p-2.5 text-right font-bold text-emerald-700">
                            Rs. {Number(mf.paidAmount).toLocaleString()}
                          </td>
                          <td
                            className={`p-2.5 text-right font-bold ${
                              Number(mf.remainingAmount) > 0 ? "text-rose-600" : "text-slate-400"
                            }`}
                          >
                            Rs. {Number(mf.remainingAmount).toLocaleString()}
                          </td>
                          <td className="p-2.5 text-slate-600">
                            {mf.paymentDates && mf.paymentDates.length > 0 ? (
                              <div className="flex flex-wrap gap-1">
                                {mf.paymentDates.map((dt) => (
                                  <span
                                    key={dt}
                                    className="px-1.5 py-0.5 rounded bg-slate-100 font-mono text-[10px] text-slate-700"
                                  >
                                    {dt}
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                          <td className="p-2.5 text-center">{statusBadge(mf.status)}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Month-wise Payment History */}
          <div>
            <h4 className="text-xs sm:text-sm font-extrabold text-royal-900 uppercase tracking-wide mb-2">
              Payment Transactions &amp; Month-Wise Allocations
            </h4>

            <div className="border border-slate-200 rounded-2xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs min-w-[640px]">
                  <thead>
                    <tr className="bg-slate-50 text-slate-600 uppercase text-[10px] border-b border-slate-200">
                      <th className="p-2.5 font-bold">Date &amp; Receipt</th>
                      <th className="p-2.5 font-bold">Method</th>
                      <th className="p-2.5 font-bold text-right">Amount Paid</th>
                      <th className="p-2.5 font-bold">Month-Wise Allocation</th>
                      <th className="p-2.5 font-bold">Remarks</th>
                      <th className="p-2.5 font-bold text-right">Receipt</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {activePayments.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="p-6 text-center text-slate-400">
                          No fee payments recorded yet.
                        </td>
                      </tr>
                    ) : (
                      activePayments.map((p) => (
                        <tr key={p.id} className="hover:bg-slate-50 align-top">
                          <td className="p-2.5">
                            <div className="font-mono font-bold text-royal-900">{p.payDate}</div>
                            <div className="text-[10px] font-mono text-slate-500">
                              {p.receiptNo}
                            </div>
                          </td>
                          <td className="p-2.5 font-semibold text-slate-700">{p.payMethod}</td>
                          <td className="p-2.5 text-right font-extrabold text-emerald-700">
                            Rs. {Number(p.amount).toLocaleString()}
                          </td>
                          <td className="p-2.5">
                            <div className="flex flex-wrap gap-1">
                              {(p.allocations || []).map((a: any) => (
                                <span
                                  key={a.id || `${p.id}-${a.monthlyFeeId}`}
                                  className="px-2 py-0.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 text-[10px] font-bold"
                                >
                                  {a.monthlyFee?.billingMonth || a.billingMonth}: Rs.{" "}
                                  {Number(a.amount).toLocaleString()}
                                </span>
                              ))}
                              {Number(p.creditAmount || 0) > 0 && (
                                <span className="px-2 py-0.5 rounded-lg bg-sky-50 border border-sky-200 text-sky-900 text-[10px] font-bold">
                                  Advance Credit: Rs. {Number(p.creditAmount).toLocaleString()}
                                </span>
                              )}
                              {(p.allocations || []).length === 0 &&
                                Number(p.creditAmount || 0) <= 0 && (
                                  <span className="text-slate-400 text-[10px]">
                                    {p.billingMonth}
                                  </span>
                                )}
                            </div>
                          </td>
                          <td className="p-2.5 text-slate-600 text-[11px]">
                            {p.payRemarks || "—"}
                          </td>
                          <td className="p-2.5 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                onViewPaymentReceipt(
                                  { ...student, monthlyFees, feePayments: payments, feeSummary: summary },
                                  p
                                )
                              }
                              className="px-2.5 py-1 rounded-lg bg-royal-50 hover:bg-royal-100 text-royal-800 font-bold text-[11px] transition"
                            >
                              Receipt
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {legacyPayments.length > 0 && (
              <div className="mt-3">
                <button
                  type="button"
                  onClick={() => setShowLegacyEntries((prev) => !prev)}
                  className="text-[11px] font-semibold text-slate-500 hover:text-slate-700 underline"
                >
                  {showLegacyEntries
                    ? `Hide ${legacyPayments.length} superseded pre-migration edit log entries`
                    : `Show ${legacyPayments.length} superseded pre-migration edit log entries`}
                </button>
                {showLegacyEntries && (
                  <div className="mt-2 border border-slate-200 rounded-xl p-2.5 bg-slate-50 text-[11px] text-slate-600 space-y-1">
                    {legacyPayments.map((lp) => (
                      <div key={lp.id} className="flex justify-between font-mono">
                        <span>
                          {lp.payDate} • {lp.receiptNo} • {lp.billingMonth}
                        </span>
                        <span>
                          Rs. {Number(lp.amount).toLocaleString()} (superseded edit)
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="pt-3 mt-3 border-t border-slate-200 flex flex-wrap justify-between items-center gap-2">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenPaymentModal({
                ...student,
                monthlyFees,
                feePayments: payments,
                feeSummary: summary,
              });
            }}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-sm transition"
          >
            + Record Fee Payment
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-700 font-bold text-xs"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

export default StudentFeeHistoryModal;
