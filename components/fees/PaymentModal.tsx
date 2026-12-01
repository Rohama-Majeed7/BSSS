"use client";

import React, { useState, useEffect, useMemo } from "react";
import { formatClassLabel, getStudentFeeOverview } from "@/lib/utils";
import { previewFifoAllocation } from "@/lib/fee-calc";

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
    <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-7 shadow-2xl border border-slate-200 my-6 max-h-[92vh] overflow-y-auto">
        <div className="flex justify-between items-center mb-4 border-b border-slate-100 pb-3">
          <h3 className="text-lg font-extrabold text-royal-900">Record Fee Collection</h3>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="text-slate-400 hover:text-slate-700 text-2xl font-bold leading-none disabled:opacity-40"
          >
            &times;
          </button>
        </div>

        {submitError && (
          <div className="mb-3 px-4 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-start gap-2">
            <span className="text-rose-500 mt-0.5">⚠</span>
            <span>{submitError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 text-xs sm:text-sm">
          {/* Student Banner */}
          <div className="p-3.5 bg-royal-50 rounded-2xl border border-royal-100 space-y-1.5">
            <p className="font-extrabold text-royal-900">
              {student.name} ({formatClassLabel(student.class)}, Adm #{student.admNo})
            </p>
            <p className="text-xs text-slate-600">
              Father: {student.father} • Monthly Fee: Rs. {Number(student.fee).toLocaleString()}
            </p>
            <div className="flex flex-wrap gap-2 pt-1 text-[11px] font-bold">
              <span className="px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800">
                Total Due: Rs. {overview.summary.totalOutstanding.toLocaleString()}
              </span>
              {overview.summary.advanceBalance > 0 && (
                <span className="px-2.5 py-0.5 rounded-full bg-sky-100 text-sky-800">
                  Advance Credit: Rs. {overview.summary.advanceBalance.toLocaleString()}
                </span>
              )}
            </div>
          </div>

          {/* Pending Months List */}
          {pendingMonths.length > 0 && (
            <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-extrabold uppercase text-slate-600">
                  Outstanding Months (Oldest Paid First)
                </span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setAmount(Number(pendingMonths[0].remainingAmount || 0))}
                    className="px-2 py-0.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-[10px] font-bold text-royal-800"
                  >
                    Oldest (Rs. {Number(pendingMonths[0].remainingAmount).toLocaleString()})
                  </button>
                  {pendingMonths.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setAmount(overview.summary.totalOutstanding)}
                      className="px-2 py-0.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-[10px] font-bold text-emerald-700"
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
                    className="px-2 py-1 rounded-lg bg-white border border-slate-200 text-[11px] font-semibold text-slate-700"
                  >
                    {mf.billingMonth}:{" "}
                    <strong className="text-rose-600">
                      Rs. {Number(mf.remainingAmount).toLocaleString()}
                    </strong>{" "}
                    <span className="text-[10px] text-slate-400">({mf.status})</span>
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Amount Paid (Rs.) *</label>
              <input
                type="number"
                required
                min={0}
                step="any"
                value={amount}
                onChange={(e) => setAmount(Number(e.target.value))}
                disabled={isSubmitting}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-extrabold text-royal-900 focus:outline-none focus:ring-2 focus:ring-royal-500 disabled:bg-slate-50"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Month Adjust (+/-)
              </label>
              <input
                type="number"
                step="any"
                value={adj}
                onChange={(e) => setAdj(Number(e.target.value))}
                placeholder="Discount / Fine"
                disabled={isSubmitting}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-royal-500 disabled:bg-slate-50"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Payment Date *</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                disabled={isSubmitting}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-royal-500 disabled:bg-slate-50"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Payment Method *</label>
              <select
                value={method}
                onChange={(e) => setMethod(e.target.value)}
                disabled={isSubmitting}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white font-semibold focus:outline-none focus:ring-2 focus:ring-royal-500 disabled:bg-slate-50"
              >
                <option value="Cash">Cash at Counter</option>
                <option value="JazzCash">JazzCash</option>
                <option value="EasyPaisa">EasyPaisa</option>
                <option value="Bank">Bank Deposit</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Payment Remarks</label>
            <input
              type="text"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="e.g. Monthly tuition fee received"
              disabled={isSubmitting}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-royal-500 disabled:bg-slate-50"
            />
          </div>

          {/* Live FIFO Allocation Preview */}
          {preview && (amount > 0 || adj !== 0) && (
            <div className="p-3 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-1.5 text-xs">
              <div className="font-extrabold text-emerald-900 text-[11px] uppercase">
                Automatic Month-Wise Allocation Preview
              </div>
              {preview.items
                .filter((it) => it.allocatedNow > 0 || adj !== 0)
                .map((it) => (
                  <div
                    key={it.monthlyFeeId}
                    className="flex items-center justify-between text-[11px]"
                  >
                    <span className="font-semibold text-slate-700">{it.billingMonth}</span>
                    <span className="font-bold text-emerald-800">
                      +Rs. {it.allocatedNow.toLocaleString()} →{" "}
                      <span
                        className={
                          it.statusAfter === "PAID"
                            ? "text-emerald-700"
                            : it.statusAfter === "PARTIAL"
                              ? "text-amber-700"
                              : "text-rose-700"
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
                <div className="flex items-center justify-between text-[11px] pt-1 border-t border-emerald-200">
                  <span className="font-bold text-sky-800">Advance / Credit Balance Added</span>
                  <span className="font-extrabold text-sky-900">
                    +Rs. {preview.creditAdded.toLocaleString()}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between text-[11px] pt-1 border-t border-emerald-200/80 font-bold text-slate-700">
                <span>Remaining Balance After Payment:</span>
                <span className={preview.projectedTotalOutstanding > 0 ? "text-rose-700" : "text-emerald-700"}>
                  Rs. {preview.projectedTotalOutstanding.toLocaleString()}
                </span>
              </div>
            </div>
          )}

          <div className="pt-3 flex justify-end gap-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-700 font-bold disabled:opacity-40"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-md transition disabled:opacity-60 disabled:cursor-not-allowed flex items-center gap-2"
            >
              {isSubmitting && (
                <svg className="animate-spin w-3.5 h-3.5" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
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
