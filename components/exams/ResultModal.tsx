"use client";

import React, { useState, useEffect } from "react";
import { formatClassLabel, calcExamStats } from "@/lib/utils";
import Icon from "@/components/ui/Icon";

interface ResultModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaveResult: (resultData: any) => Promise<void> | void;
  editResult?: any;
  students: any[];
}

export const ResultModal: React.FC<ResultModalProps> = ({
  isOpen,
  onClose,
  onSaveResult,
  editResult,
  students,
}) => {
  const [studentId, setStudentId] = useState<number | "">("");
  const [term, setTerm] = useState("Final Term");
  const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
  const [rank, setRank] = useState("");
  const [remarks, setRemarks] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [subjects, setSubjects] = useState<Array<{ name: string; total: number; obtained: number }>>([
    { name: "English", total: 75, obtained: 0 },
    { name: "Urdu", total: 75, obtained: 0 },
    { name: "Mathematics", total: 75, obtained: 0 },
    { name: "Science / Physics", total: 60, obtained: 0 },
    { name: "Islamiat / Pak Studies", total: 100, obtained: 0 },
    { name: "Computer / Bio", total: 60, obtained: 0 },
  ]);

  useEffect(() => {
    if (editResult) {
      setStudentId(editResult.studentId);
      setTerm(editResult.term || "Final Term");
      setDate(editResult.date || new Date().toISOString().split("T")[0]);
      setRank(editResult.rank || "");
      setRemarks(editResult.remarks || "");
      setSubjects(
        editResult.subjects && editResult.subjects.length > 0
          ? editResult.subjects
          : [
            { name: "English", total: 75, obtained: 0 },
            { name: "Urdu", total: 75, obtained: 0 },
            { name: "Mathematics", total: 75, obtained: 0 },
            { name: "Science / Physics", total: 60, obtained: 0 },
          ]
      );
    } else {
      setStudentId(students[0]?.id || "");
      setTerm("Final Term");
      setDate(new Date().toISOString().split("T")[0]);
      setRank("");
      setRemarks("");
      setSubjects([
        { name: "English", total: 75, obtained: 0 },
        { name: "Urdu", total: 75, obtained: 0 },
        { name: "Mathematics", total: 75, obtained: 0 },
        { name: "Science / Physics", total: 60, obtained: 0 },
        { name: "Islamiat / Pak Studies", total: 100, obtained: 0 },
        { name: "Computer / Bio", total: 60, obtained: 0 },
      ]);
    }
    setSubmitError("");
  }, [editResult, isOpen, students]);

  if (!isOpen) return null;

  const handleSubjectChange = (
    index: number,
    field: "name" | "total" | "obtained",
    value: string | number
  ) => {
    const next = [...subjects];
    if (field === "name") {
      next[index].name = String(value);
    } else {
      next[index][field] = Number(value || 0);
    }
    setSubjects(next);
  };

  const handleAddSubject = () => {
    setSubjects([...subjects, { name: "New Subject", total: 75, obtained: 0 }]);
  };

  const handleRemoveSubject = (index: number) => {
    if (subjects.length <= 1) return;
    setSubjects(subjects.filter((_, i) => i !== index));
  };

  const stats = calcExamStats(subjects);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentId || isSubmitting) return;
    setSubmitError("");
    setIsSubmitting(true);
    try {
      await onSaveResult({
        id: editResult?.id,
        studentId: Number(studentId),
        term,
        date,
        rank,
        remarks,
        subjects,
      });
      onClose();
    } catch (err: any) {
      setSubmitError(err?.message || "Failed to save exam result. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-[2px] z-50 flex items-center justify-center p-2.5 sm:p-5 overflow-y-auto">
      <div className="bg-white rounded-xl max-w-2xl w-full p-4 sm:p-6 shadow-xl border border-[#E2E8F0] my-auto sm:my-8 max-h-[92dvh] overflow-y-auto">
        <div className="flex justify-between items-center mb-4 border-b border-[#E2E8F0] pb-3.5 gap-2">
          <h3 className="text-base font-semibold text-[#0F172A] tracking-tight truncate">
            {editResult ? "Edit Exam Record" : "Enter Student Exam Marks"}
          </h3>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close Modal"
            className="text-[#64748B] hover:text-[#0F172A] p-1.5 rounded-lg hover:bg-[#F8FAFC] transition disabled:opacity-40 inline-flex items-center justify-center flex-shrink-0"
          >
            <Icon name="close" className="w-4 h-4" />
          </button>
        </div>

        {submitError && (
          <div className="mb-4 px-3.5 py-2.5 rounded-lg bg-rose-50 border border-rose-200 text-[#DC2626] text-xs font-medium flex items-start gap-2">
            <Icon name="alert" className="w-4 h-4 text-[#DC2626] mt-0.5 flex-shrink-0" />
            <span>{submitError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 text-xs sm:text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Select Student *</label>
              <select
                required
                value={studentId}
                onChange={(e) => setStudentId(Number(e.target.value))}
                className="w-full h-10 sm:h-9 px-3 rounded-lg border border-[#E2E8F0] bg-white text-sm text-[#0F172A] font-medium focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
              >
                <option value="">-- Choose Student --</option>
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({formatClassLabel(s.class)}, Adm #{s.admNo})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Exam Term *</label>
              <select
                required
                value={term}
                onChange={(e) => setTerm(e.target.value)}
                className="w-full h-10 sm:h-9 px-3 rounded-lg border border-[#E2E8F0] bg-white text-sm text-[#0F172A] font-medium focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
              >
                <option value="1st Term">1st Term Examination</option>
                <option value="Mid Term">Mid Term Examination</option>
                <option value="Final Term">Final Term Examination</option>
                <option value="Monthly Test">Monthly Assessment Test</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Exam Date *</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full h-10 sm:h-9 px-3 rounded-lg border border-[#E2E8F0] bg-white text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Class Position / Rank</label>
              <input
                type="text"
                value={rank}
                onChange={(e) => setRank(e.target.value)}
                placeholder="e.g. 1st in Class"
                className="w-full h-10 sm:h-9 px-3 rounded-lg border border-[#E2E8F0] bg-white text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Teacher Remarks</label>
              <input
                type="text"
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="e.g. Outstanding performance!"
                className="w-full h-10 sm:h-9 px-3 rounded-lg border border-[#E2E8F0] bg-white text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
              />
            </div>
          </div>

          {/* Dynamic Subject Marks */}
          <div className="p-3 sm:p-4 bg-[#F8FAFC] rounded-lg border border-[#E2E8F0] space-y-3">
            <div className="flex flex-wrap justify-between items-center gap-2">
              <span className="font-semibold text-[#0F172A] text-xs">
                Subject-Wise Marks Breakdown
              </span>
              <button
                type="button"
                onClick={handleAddSubject}
                className="inline-flex items-center gap-1 h-8 sm:h-7 px-2.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-medium text-xs transition touch-manipulation"
              >
                <Icon name="plus" className="w-3.5 h-3.5" />
                <span>Add Subject</span>
              </button>
            </div>

            <div className="space-y-2 max-h-[32dvh] overflow-y-auto pr-0.5">
              {subjects.map((sub, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-[1fr_1fr_auto] sm:flex sm:items-center gap-2 bg-white sm:bg-transparent p-2 sm:p-0 rounded-lg sm:rounded-none border border-[#E2E8F0] sm:border-0"
                >
                  <input
                    type="text"
                    required
                    value={sub.name}
                    onChange={(e) => handleSubjectChange(idx, "name", e.target.value)}
                    placeholder="Subject Name"
                    className="col-span-3 sm:flex-1 h-9 px-3 rounded-lg border border-[#E2E8F0] bg-white text-xs text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
                  />
                  <div className="w-full sm:w-24">
                    <input
                      type="number"
                      required
                      min={1}
                      value={sub.total}
                      onChange={(e) => handleSubjectChange(idx, "total", e.target.value)}
                      placeholder="Total"
                      className="w-full h-9 px-2.5 rounded-lg border border-[#E2E8F0] bg-white text-xs text-center font-medium text-[#0F172A] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
                    />
                  </div>
                  <div className="w-full sm:w-24">
                    <input
                      type="number"
                      required
                      min={0}
                      max={sub.total}
                      value={sub.obtained}
                      onChange={(e) => handleSubjectChange(idx, "obtained", e.target.value)}
                      placeholder="Obt"
                      className="w-full h-9 px-2.5 rounded-lg border border-[#E2E8F0] bg-white text-xs text-center font-semibold text-[#0F172A] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveSubject(idx)}
                    aria-label="Remove Subject"
                    className="w-9 h-9 text-[#DC2626] hover:text-red-700 rounded-lg hover:bg-rose-50 transition inline-flex items-center justify-center flex-shrink-0 touch-manipulation"
                  >
                    <Icon name="close" className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            {/* Live Calculation Chips */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-3 border-t border-[#E2E8F0] text-center text-xs">
              <div className="p-2 rounded-lg bg-white border border-[#E2E8F0]">
                <span className="block text-[10px] text-[#64748B] font-medium uppercase">Total Marks</span>
                <span className="text-[#0F172A] font-semibold tabular-nums">{stats.total}</span>
              </div>
              <div className="p-2 rounded-lg bg-white border border-[#E2E8F0]">
                <span className="block text-[10px] text-[#64748B] font-medium uppercase">Obtained</span>
                <span className="text-[#16A34A] font-semibold tabular-nums">{stats.obtained}</span>
              </div>
              <div className="p-2 rounded-lg bg-white border border-[#E2E8F0]">
                <span className="block text-[10px] text-[#64748B] font-medium uppercase">Percentage</span>
                <span className="text-[#2563EB] font-semibold tabular-nums">{stats.pct}%</span>
              </div>
              <div className="p-2 rounded-lg bg-white border border-[#E2E8F0]">
                <span className="block text-[10px] text-[#64748B] font-medium uppercase">Grade &amp; Result</span>
                <span
                  className={`font-semibold ${stats.status === "Passed" ? "text-[#16A34A]" : "text-[#DC2626]"
                    }`}
                >
                  {stats.grade} ({stats.status})
                </span>
              </div>
            </div>
          </div>

          <div className="pt-4 flex flex-col-reverse sm:flex-row justify-end gap-2 border-t border-[#E2E8F0]">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="w-full sm:w-auto h-10 sm:h-9 px-4 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-xs font-medium text-[#334155] transition disabled:opacity-40 touch-manipulation"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full sm:w-auto h-10 sm:h-9 px-4 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-medium transition disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-1.5 touch-manipulation"
            >
              {isSubmitting ? (
                <Icon name="loader" className="animate-spin w-4 h-4 text-white" />
              ) : (
                <Icon name="save" className="w-4 h-4 text-white" />
              )}
              {isSubmitting ? "Saving Marks…" : "Save Exam Result"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ResultModal;
