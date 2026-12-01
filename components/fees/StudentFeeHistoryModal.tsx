"use client";

import React, { useEffect, useState } from "react";
import { getStudentFeeHistory } from "@/lib/api";
import { formatClassLabel, getStudentFeeOverview } from "@/lib/utils";
import type { MonthlyFeeRecord, StudentFeeSummary } from "@/lib/fee-calc";
import Icon from "@/components/ui/Icon";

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
        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-green-50 text-[#16A34A] border border-green-200 font-medium text-[10px]">
          PAID
        </span>
      );
    }
    if (up === "PARTIAL") {
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-amber-50 text-[#D97706] border border-amber-200 font-medium text-[10px]">
          PARTIAL
        </span>
      );
    }
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-red-50 text-[#DC2626] border border-red-200 font-medium text-[10px]">
        UNPAID
      </span>
    );
  };

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-[2px] z-50 flex items-center justify-center p-2.5 sm:p-5 overflow-y-auto">
      <div className="bg-white rounded-xl max-w-4xl w-full p-4 sm:p-6 shadow-xl border border-[#E2E8F0] my-auto sm:my-6 max-h-[92dvh] flex flex-col">
        {/* Header */}
        <div className="flex justify-between items-start gap-3 pb-3 border-b border-[#E2E8F0]">
          <div className="min-w-0">
            <h3 className="text-base font-semibold text-[#0F172A]">
              Student Fee History &amp; Month-Wise Ledger
            </h3>
            <p className="text-xs text-[#64748B] mt-0.5 break-words">
              <strong className="text-[#0F172A] font-medium">{student.name}</strong> •{" "}
              {formatClassLabel(student.class)} • Adm #{student.admNo} • Father:{" "}
              {student.father} • Monthly Fee: Rs. {Number(student.fee || 0).toLocaleString()}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Modal"
            className="text-[#64748B] hover:text-[#0F172A] p-1.5 rounded-lg hover:bg-slate-100 transition inline-flex items-center justify-center flex-shrink-0"
          >
            <Icon name="close" className="w-4 h-4" />
          </button>
        </div>

        {/* Summary KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3 my-3.5 sm:my-4">
          <div className="p-2.5 sm:p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] min-w-0">
            <div className="text-[11px] font-medium text-[#64748B]">
              Total Fees Charged
            </div>
            <div className="text-sm sm:text-lg font-semibold text-[#0F172A] mt-0.5 tabular-nums truncate">
              Rs. {summary.totalCharged.toLocaleString()}
            </div>
            <div className="text-[10px] text-[#64748B]">
              Across {monthlyFees.length} {monthlyFees.length === 1 ? "month" : "months"}
            </div>
          </div>

          <div className="p-2.5 sm:p-3 rounded-lg bg-green-50/70 border border-green-200 min-w-0">
            <div className="text-[11px] font-medium text-[#16A34A]">
              Total Amount Paid
            </div>
            <div className="text-sm sm:text-lg font-semibold text-[#16A34A] mt-0.5 tabular-nums truncate">
              Rs. {summary.totalPaid.toLocaleString()}
            </div>
            <div className="text-[10px] text-[#16A34A]">
              {activePayments.length} {activePayments.length === 1 ? "payment" : "payments"}
            </div>
          </div>

          <div className="p-2.5 sm:p-3 rounded-lg bg-red-50/70 border border-red-200 min-w-0">
            <div className="text-[11px] font-medium text-[#DC2626]">
              Total Outstanding
            </div>
            <div className="text-sm sm:text-lg font-semibold text-[#DC2626] mt-0.5 tabular-nums truncate">
              Rs. {summary.totalOutstanding.toLocaleString()}
            </div>
            <div className="text-[10px] text-[#DC2626]">
              {summary.unpaidMonthsCount} pending{" "}
              {summary.unpaidMonthsCount === 1 ? "month" : "months"}
            </div>
          </div>

          <div className="p-2.5 sm:p-3 rounded-lg bg-[#EFF6FF] border border-blue-200 min-w-0">
            <div className="text-[11px] font-medium text-[#2563EB]">
              Advance / Credit
            </div>
            <div className="text-sm sm:text-lg font-semibold text-[#2563EB] mt-0.5 tabular-nums truncate">
              Rs. {summary.advanceBalance.toLocaleString()}
            </div>
            <div className="text-[10px] text-[#2563EB]">
              {summary.advanceBalance > 0 ? "Applies to next month" : "No advance credit"}
            </div>
          </div>
        </div>

        {loadError && (
          <div className="mb-3 px-3.5 py-2 rounded-lg bg-amber-50 border border-amber-200 text-[#D97706] text-xs font-medium">
            {loadError}
          </div>
        )}

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden min-w-0 space-y-5 pr-0.5">
          {/* Month-wise Fee Breakdown */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-xs font-semibold text-[#0F172A] uppercase tracking-wider">
                Month-Wise Fee History
              </h4>
              {isLoading && (
                <span className="text-[11px] text-[#64748B] font-medium">Refreshing…</span>
              )}
            </div>

            {/* Month-Wise Mobile Cards (< 640px) */}
            <div className="sm:hidden max-h-[42dvh] overflow-y-auto overflow-x-hidden overscroll-contain space-y-2 pr-0.5">
              {monthlyFees.length === 0 ? (
                <div className="p-6 text-center text-xs text-[#64748B] bg-[#F8FAFC] rounded-lg border border-[#E2E8F0]">
                  No monthly fee records generated yet for this student.
                </div>
              ) : (
                monthlyFees.map((mf) => (
                  <div key={`m-hist-${mf.id}`} className="p-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC]/60 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-xs text-[#0F172A]">{mf.billingMonth}</span>
                      {statusBadge(mf.status)}
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-[11px] tabular-nums bg-white p-2 rounded-md border border-[#E2E8F0]">
                      <div>
                        <span className="text-[#64748B] block text-[10px]">Fee</span>
                        <strong className="font-medium text-[#0F172A]">Rs. {Number(mf.netAmount).toLocaleString()}</strong>
                      </div>
                      <div>
                        <span className="text-[#64748B] block text-[10px]">Paid</span>
                        <strong className="font-medium text-[#16A34A]">Rs. {Number(mf.paidAmount).toLocaleString()}</strong>
                      </div>
                      <div>
                        <span className="text-[#64748B] block text-[10px]">Remaining</span>
                        <strong className={`font-medium ${Number(mf.remainingAmount) > 0 ? "text-[#DC2626]" : "text-[#64748B]"}`}>
                          Rs. {Number(mf.remainingAmount).toLocaleString()}
                        </strong>
                      </div>
                    </div>
                    {mf.paymentDates && mf.paymentDates.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {mf.paymentDates.map((dt) => (
                          <span
                            key={dt}
                            className="px-1.5 py-0.5 rounded bg-white border border-[#E2E8F0] font-mono text-[10px] text-[#0F172A]"
                          >
                            {dt}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>

            {/* Tablet & Desktop Table (>= 640px) */}
            <div className="hidden sm:block border border-[#E2E8F0] rounded-lg overflow-hidden">
              <div className="max-h-[36dvh] overflow-x-auto overflow-y-auto overscroll-contain">
                <table className="w-full text-left border-collapse text-xs min-w-[600px]">
                  <thead className="sticky top-0 z-10 bg-[#F8FAFC]">
                    <tr className="bg-[#F8FAFC] text-[#64748B] uppercase text-[11px] border-b border-[#E2E8F0]">
                      <th className="px-3 py-2 font-semibold bg-[#F8FAFC]">Month &amp; Year</th>
                      <th className="px-3 py-2 font-semibold text-right bg-[#F8FAFC]">Monthly Fee</th>
                      <th className="px-3 py-2 font-semibold text-right bg-[#F8FAFC]">Paid</th>
                      <th className="px-3 py-2 font-semibold text-right bg-[#F8FAFC]">Remaining</th>
                      <th className="px-3 py-2 font-semibold bg-[#F8FAFC]">Payment Date(s)</th>
                      <th className="px-3 py-2 font-semibold text-center bg-[#F8FAFC]">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {monthlyFees.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="p-6 text-center text-[#64748B]">
                          No monthly fee records generated yet for this student.
                        </td>
                      </tr>
                    ) : (
                      monthlyFees.map((mf) => (
                        <tr key={mf.id} className="hover:bg-[#F8FAFC]">
                          <td className="px-3 py-2.5 font-medium text-[#0F172A]">
                            {mf.billingMonth}
                          </td>
                          <td className="px-3 py-2.5 text-right font-medium text-[#0F172A] tabular-nums">
                            Rs. {Number(mf.netAmount).toLocaleString()}
                            {Number(mf.adj || 0) !== 0 && (
                              <span className="block text-[10px] text-[#64748B]">
                                Base {Number(mf.baseFee).toLocaleString()} (
                                {Number(mf.adj) > 0 ? `+${mf.adj}` : mf.adj})
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-right font-medium text-[#16A34A] tabular-nums">
                            Rs. {Number(mf.paidAmount).toLocaleString()}
                          </td>
                          <td
                            className={`px-3 py-2.5 text-right font-medium tabular-nums ${Number(mf.remainingAmount) > 0 ? "text-[#DC2626]" : "text-[#64748B]"
                              }`}
                          >
                            Rs. {Number(mf.remainingAmount).toLocaleString()}
                          </td>
                          <td className="px-3 py-2.5 text-[#64748B]">
                            {mf.paymentDates && mf.paymentDates.length > 0 ? (
                              <div className="flex flex-wrap gap-1">
                                {mf.paymentDates.map((dt) => (
                                  <span
                                    key={dt}
                                    className="px-1.5 py-0.5 rounded bg-[#F8FAFC] border border-[#E2E8F0] font-mono text-[10px] text-[#0F172A]"
                                  >
                                    {dt}
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <span className="text-[#64748B]">—</span>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-center">{statusBadge(mf.status)}</td>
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
            <h4 className="text-xs font-semibold text-[#0F172A] uppercase tracking-wider mb-2">
              Payment Transactions &amp; Month-Wise Allocations
            </h4>

            {/* Mobile Payment Cards (< 640px) */}
            <div className="sm:hidden max-h-[42dvh] overflow-y-auto overflow-x-hidden overscroll-contain space-y-2 pr-0.5">
              {activePayments.length === 0 ? (
                <div className="p-6 text-center text-xs text-[#64748B] bg-[#F8FAFC] rounded-lg border border-[#E2E8F0]">
                  No fee payments recorded yet.
                </div>
              ) : (
                activePayments.map((p) => (
                  <div key={`m-pay-${p.id}`} className="p-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC]/60 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-mono font-medium text-xs text-[#0F172A]">{p.payDate} • {p.payMethod}</div>
                        <div className="text-[10px] font-mono text-[#64748B]">{p.receiptNo}</div>
                      </div>
                      <span className="font-semibold text-xs text-[#16A34A] tabular-nums flex-shrink-0">
                        Rs. {Number(p.amount).toLocaleString()}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {(p.allocations || []).map((a: any) => (
                        <span
                          key={a.id || `${p.id}-${a.monthlyFeeId}`}
                          className="px-2 py-0.5 rounded-md bg-green-50 border border-green-200 text-[#16A34A] text-[10px] font-medium tabular-nums"
                        >
                          {a.monthlyFee?.billingMonth || a.billingMonth}: Rs. {Number(a.amount).toLocaleString()}
                        </span>
                      ))}
                      {Number(p.creditAmount || 0) > 0 && (
                        <span className="px-2 py-0.5 rounded-md bg-[#EFF6FF] border border-blue-200 text-[#2563EB] text-[10px] font-medium tabular-nums">
                          Advance Credit: Rs. {Number(p.creditAmount).toLocaleString()}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <span className="text-[11px] text-[#64748B] truncate">{p.payRemarks || "—"}</span>
                      <button
                        type="button"
                        onClick={() =>
                          onViewPaymentReceipt(
                            { ...student, monthlyFees, feePayments: payments, feeSummary: summary },
                            p
                          )
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#EFF6FF] hover:bg-blue-100 text-[#2563EB] font-medium text-[11px] flex-shrink-0 transition"
                      >
                        <Icon name="print" className="w-3 h-3" />
                        <span>Receipt</span>
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Tablet & Desktop Table (>= 640px) */}
            <div className="hidden sm:block border border-[#E2E8F0] rounded-lg overflow-hidden">
              <div className="max-h-[36dvh] overflow-x-auto overflow-y-auto overscroll-contain">
                <table className="w-full text-left border-collapse text-xs min-w-[640px]">
                  <thead className="sticky top-0 z-10 bg-[#F8FAFC]">
                    <tr className="bg-[#F8FAFC] text-[#64748B] uppercase text-[11px] border-b border-[#E2E8F0]">
                      <th className="px-3 py-2 font-semibold bg-[#F8FAFC]">Date &amp; Receipt</th>
                      <th className="px-3 py-2 font-semibold bg-[#F8FAFC]">Method</th>
                      <th className="px-3 py-2 font-semibold text-right bg-[#F8FAFC]">Amount Paid</th>
                      <th className="px-3 py-2 font-semibold bg-[#F8FAFC]">Month-Wise Allocation</th>
                      <th className="px-3 py-2 font-semibold bg-[#F8FAFC]">Remarks</th>
                      <th className="px-3 py-2 font-semibold text-right bg-[#F8FAFC]">Receipt</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {activePayments.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="p-6 text-center text-[#64748B]">
                          No fee payments recorded yet.
                        </td>
                      </tr>
                    ) : (
                      activePayments.map((p) => (
                        <tr key={p.id} className="hover:bg-[#F8FAFC] align-top">
                          <td className="px-3 py-2.5">
                            <div className="font-mono font-medium text-[#0F172A]">{p.payDate}</div>
                            <div className="text-[10px] font-mono text-[#64748B]">
                              {p.receiptNo}
                            </div>
                          </td>
                          <td className="px-3 py-2.5 font-medium text-[#0F172A]">{p.payMethod}</td>
                          <td className="px-3 py-2.5 text-right font-semibold text-[#16A34A] tabular-nums">
                            Rs. {Number(p.amount).toLocaleString()}
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="flex flex-wrap gap-1">
                              {(p.allocations || []).map((a: any) => (
                                <span
                                  key={a.id || `${p.id}-${a.monthlyFeeId}`}
                                  className="px-2 py-0.5 rounded-md bg-green-50 border border-green-200 text-[#16A34A] text-[10px] font-medium tabular-nums"
                                >
                                  {a.monthlyFee?.billingMonth || a.billingMonth}: Rs.{" "}
                                  {Number(a.amount).toLocaleString()}
                                </span>
                              ))}
                              {Number(p.creditAmount || 0) > 0 && (
                                <span className="px-2 py-0.5 rounded-md bg-[#EFF6FF] border border-blue-200 text-[#2563EB] text-[10px] font-medium tabular-nums">
                                  Advance Credit: Rs. {Number(p.creditAmount).toLocaleString()}
                                </span>
                              )}
                              {(p.allocations || []).length === 0 &&
                                Number(p.creditAmount || 0) <= 0 && (
                                  <span className="text-[#64748B] text-[10px]">
                                    {p.billingMonth}
                                  </span>
                                )}
                            </div>
                          </td>
                          <td className="px-3 py-2.5 text-[#64748B] text-[11px]">
                            {p.payRemarks || "—"}
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                onViewPaymentReceipt(
                                  { ...student, monthlyFees, feePayments: payments, feeSummary: summary },
                                  p
                                )
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#EFF6FF] hover:bg-blue-100 text-[#2563EB] font-medium text-[11px] transition"
                            >
                              <Icon name="print" className="w-3 h-3" />
                              <span>Receipt</span>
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

                {showLegacyEntries && (
                  <div className="mt-2 border border-[#E2E8F0] rounded-lg p-2.5 bg-[#F8FAFC] text-[11px] text-[#64748B] space-y-1">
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
        <div className="pt-3 mt-3 border-t border-[#E2E8F0] flex flex-col-reverse sm:flex-row justify-between items-stretch sm:items-center gap-2">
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
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 h-10 sm:h-9 px-4 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white font-medium text-xs shadow-xs transition touch-manipulation"
          >
            <Icon name="plus" className="w-3.5 h-3.5" />
            <span>Record Fee Payment</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto h-10 sm:h-9 px-4 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-[#0F172A] font-medium text-xs touch-manipulation"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

export default StudentFeeHistoryModal;
