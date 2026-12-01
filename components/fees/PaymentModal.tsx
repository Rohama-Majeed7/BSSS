"use client";

import React, { useState, useEffect, useMemo } from "react";
import { formatClassLabel, getStudentFeeOverview } from "@/lib/utils";
import { previewFifoAllocation } from "@/lib/fee-calc";
import Icon from "@/components/ui/Icon";

interface PaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSavePayment: (paymentData: any) => Promise<void> | void;
  student?: any;
  selectedBillingMonth?: string;
}

export const PaymentModal: React.FC<PaymentModalProps> = ({
  isOpen,
  onClose,
  onSavePayment,
  student,
  selectedBillingMonth,
}) => {
  const [amount, setAmount] = useState<number>(0);
  const [adj, setAdj] = useState<number>(0);
  const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
  const [method, setMethod] = useState("Cash");
  const [remarks, setRemarks] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

  const overview = useMemo(
    () => (student ? getStudentFeeOverview(student, selectedBillingMonth) : null),
    [student, selectedBillingMonth]
  );

  const pendingMonths = useMemo(() => {
    if (!overview) return [];
    return overview.monthlyFees.filter((m) => Number(m.remainingAmount || 0) > 0);
  }, [overview]);

  useEffect(() => {
    if (student && isOpen) {
      const ov = getStudentFeeOverview(student, selectedBillingMonth);
      const defaultAmt =
        ov.summary.totalOutstanding > 0
          ? ov.summary.totalOutstanding
          : Number(student.fee || 0);
      setAdj(0);
      setAmount(defaultAmt);
      setDate(new Date().toISOString().split("T")[0]);
      setMethod(student.payMethod || "Cash");
      setRemarks("");
      setSubmitError("");
    }
  }, [student, isOpen, selectedBillingMonth]);

  const preview = useMemo(() => {
    if (!overview) return null;
    return previewFifoAllocation(
      overview.monthlyFees,
      amount,
      overview.summary.advanceBalance,
      adj,
      selectedBillingMonth
    );
  }, [overview, amount, adj, selectedBillingMonth]);

  if (!isOpen || !student || !overview) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setSubmitError("");
    setIsSubmitting(true);
    try {
      await onSavePayment({
        studentId: student.id,
        billingMonth: selectedBillingMonth,
        amount,
        adj,
        date,
        method,
        remarks,
      });
      onClose();
    } catch (err: any) {
      setSubmitError(err?.message || "Payment could not be recorded. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-[2px] z-50 flex items-center justify-center p-2.5 sm:p-4 overflow-y-auto">
      <div className="bg-white rounded-xl max-w-lg w-full p-4 sm:p-6 shadow-xl border border-[#E2E8F0] my-auto sm:my-6 max-h-[92dvh] overflow-y-auto">
        <div className="flex justify-between items-center mb-4 border-b border-[#E2E8F0] pb-3 gap-2">
          <h3 className="text-base font-semibold text-[#0F172A] truncate">Record Fee Collection</h3>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close Modal"
            className="text-[#64748B] hover:text-[#0F172A] p-1.5 rounded-lg hover:bg-slate-100 transition disabled:opacity-40 inline-flex items-center justify-center flex-shrink-0"
          >
            <Icon name="close" className="w-4 h-4" />
          </button>
        </div>

        {submitError && (
          <div className="mb-3 px-3.5 py-2.5 rounded-lg bg-red-50 border border-red-200 text-[#DC2626] text-xs font-medium flex items-start gap-2">
            <Icon name="alert" className="w-4 h-4 text-[#DC2626] mt-0.5 flex-shrink-0" />
            <span>{submitError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 text-xs sm:text-sm">
          {/* Student Banner */}
          <div className="p-3.5 bg-[#EFF6FF] rounded-lg border border-blue-200 space-y-1.5">
            <p className="font-semibold text-[#0F172A]">
              {student.name} ({formatClassLabel(student.class)}, Adm #{student.admNo})
            </p>
            <p className="text-xs text-[#64748B]">
              Father: {student.father} • Monthly Fee: Rs. {Number(student.fee).toLocaleString()}
            </p>
            <div className="flex flex-wrap gap-2 pt-1 text-[11px] font-medium">
              <span className="px-2 py-0.5 rounded-md bg-red-50 text-[#DC2626] border border-red-200 tabular-nums">
                Total Due: Rs. {overview.summary.totalOutstanding.toLocaleString()}
              </span>
              {overview.summary.advanceBalance > 0 && (
                <span className="px-2 py-0.5 rounded-md bg-white text-[#2563EB] border border-blue-200 tabular-nums">
                  Advance Credit: Rs. {overview.summary.advanceBalance.toLocaleString()}
                </span>
              )}
            </div>
          </div>

          {/* Pending Months List */}
          {pendingMonths.length > 0 && (
            <div className="p-3 bg-[#F8FAFC] rounded-lg border border-[#E2E8F0] space-y-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase text-[#64748B]">
                  Outstanding Months (Oldest Paid First)
                </span>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setAmount(Number(pendingMonths[0].remainingAmount || 0))}
                    className="px-2.5 py-1 rounded-md bg-white border border-[#E2E8F0] hover:bg-slate-100 text-[10px] font-medium text-[#0F172A] touch-manipulation"
                  >
                    Oldest (Rs. {Number(pendingMonths[0].remainingAmount).toLocaleString()})
                  </button>
                  {pendingMonths.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setAmount(overview.summary.totalOutstanding)}
                      className="px-2.5 py-1 rounded-md bg-white border border-[#E2E8F0] hover:bg-slate-100 text-[10px] font-medium text-[#16A34A] touch-manipulation"
                    >
                      All Due (Rs. {overview.summary.totalOutstanding.toLocaleString()})
                    </button>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {pendingMonths.map((mf) => (
                  <span
                    key={mf.id}
                    className="px-2 py-1 rounded-md bg-white border border-[#E2E8F0] text-[11px] font-medium text-[#0F172A] tabular-nums"
                  >
                    {mf.billingMonth}:{" "}
                    <strong className="text-[#DC2626]">
                      Rs. {Number(mf.remainingAmount).toLocaleString()}
                    </strong>{" "}
                    <span className="text-[10px] text-[#64748B]">({mf.status})</span>
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-[#334155] mb-1 text-xs">Amount Paid (Rs.) *</label>
              <input
                type="number"
                required
                min={0}
                step="any"
                value={amount}
                onChange={(e) => setAmount(Number(e.target.value))}
                disabled={isSubmitting}
                className="w-full h-10 sm:h-9 px-3 rounded-lg border border-[#E2E8F0] font-semibold text-[#0F172A] text-xs focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] disabled:bg-slate-50"
              />
            </div>
            <div>
              <label className="block font-medium text-[#334155] mb-1 text-xs">
                Month Adjust (+/-)
              </label>
              <input
                type="number"
                step="any"
                value={adj}
                onChange={(e) => setAdj(Number(e.target.value))}
                placeholder="Discount / Fine"
                disabled={isSubmitting}
                className="w-full h-10 sm:h-9 px-3 rounded-lg border border-[#E2E8F0] text-[#0F172A] text-xs focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] disabled:bg-slate-50"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-[#334155] mb-1 text-xs">Payment Date *</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                disabled={isSubmitting}
                className="w-full h-10 sm:h-9 px-3 rounded-lg border border-[#E2E8F0] text-[#0F172A] text-xs focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] disabled:bg-slate-50"
              />
            </div>
            <div>
              <label className="block font-medium text-[#334155] mb-1 text-xs">Payment Method *</label>
              <select
                value={method}
                onChange={(e) => setMethod(e.target.value)}
                disabled={isSubmitting}
                className="w-full h-10 sm:h-9 px-3 rounded-lg border border-[#E2E8F0] bg-white font-medium text-[#0F172A] text-xs focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] disabled:bg-slate-50"
              >
                <option value="Cash">Cash at Counter</option>
                <option value="JazzCash">JazzCash</option>
                <option value="EasyPaisa">EasyPaisa</option>
                <option value="Bank">Bank Deposit</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block font-medium text-[#334155] mb-1 text-xs">Payment Remarks</label>
            <input
              type="text"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="e.g. Monthly tuition fee received"
              disabled={isSubmitting}
              className="w-full h-10 sm:h-9 px-3 rounded-lg border border-[#E2E8F0] text-[#0F172A] text-xs focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] disabled:bg-slate-50"
            />
          </div>

          {/* Live FIFO Allocation Preview */}
          {preview && (amount > 0 || adj !== 0) && (
            <div className="p-3 rounded-lg bg-green-50/60 border border-green-200 space-y-1.5 text-xs">
              <div className="font-semibold text-[#16A34A] text-[11px] uppercase">
                Automatic Month-Wise Allocation Preview
              </div>
              {preview.items
                .filter((it) => it.allocatedNow > 0 || adj !== 0)
                .map((it) => (
                  <div
                    key={it.monthlyFeeId}
                    className="flex items-center justify-between gap-2 text-[11px] tabular-nums"
                  >
                    <span className="font-medium text-[#0F172A]">{it.billingMonth}</span>
                    <span className="font-medium text-[#16A34A] text-right">
                      +Rs. {it.allocatedNow.toLocaleString()} →{" "}
                      <span
                        className={
                          it.statusAfter === "PAID"
                            ? "text-[#16A34A]"
                            : it.statusAfter === "PARTIAL"
                              ? "text-[#D97706]"
                              : "text-[#DC2626]"
                        }
                      >
                        {it.statusAfter}
                      </span>
                      {it.remainingAfter > 0
                        ? ` (Rs. ${it.remainingAfter.toLocaleString()} left)`
                        : ""}
                    </span>
                  </div>
                ))}
              {preview.creditAdded > 0 && (
                <div className="flex items-center justify-between text-[11px] pt-1 border-t border-green-200 tabular-nums">
                  <span className="font-medium text-[#2563EB]">Advance / Credit Balance Added</span>
                  <span className="font-semibold text-[#2563EB]">
                    +Rs. {preview.creditAdded.toLocaleString()}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between text-[11px] pt-1 border-t border-green-200 font-medium text-[#0F172A] tabular-nums">
                <span>Remaining Balance After Payment:</span>
                <span className={preview.projectedTotalOutstanding > 0 ? "text-[#DC2626]" : "text-[#16A34A]"}>
                  Rs. {preview.projectedTotalOutstanding.toLocaleString()}
                </span>
              </div>
            </div>
          )}

          <div className="pt-3 flex flex-col-reverse sm:flex-row justify-end gap-2 border-t border-[#E2E8F0]">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="w-full sm:w-auto h-10 sm:h-9 px-4 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-[#0F172A] font-medium text-xs disabled:opacity-40 touch-manipulation"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full sm:w-auto h-10 sm:h-9 px-4 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white font-medium text-xs shadow-xs transition disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-1.5 touch-manipulation"
            >
              {isSubmitting ? (
                <Icon name="loader" className="animate-spin w-3.5 h-3.5" />
              ) : (
                <Icon name="save" className="w-3.5 h-3.5" />
              )}
              {isSubmitting ? "Saving…" : "Save & View Receipt"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default PaymentModal;
