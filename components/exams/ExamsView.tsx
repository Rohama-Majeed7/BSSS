"use client";

import React, { useState } from "react";
import Icon from "@/components/ui/Icon";
import ActionsDropdown from "@/components/ui/ActionsDropdown";
import { SCHOOL_CLASSES, SCHOOL_INFO } from "@/lib/constants";
import { formatClassLabel, calcExamStats, buildWhatsAppURL, getNameInitials, buildResultCardWhatsAppMsg } from "@/lib/utils";

interface ExamsViewProps {
  examResults: any[];
  students: any[];
  onOpenResultModal: (editResult?: any) => void;
  onViewDMC: (result: any) => void;
  onDeleteResult: (id: number) => void;
  onPrintGazette: (filters?: { classFilter?: string; termFilter?: string }) => void;
}

export const ExamsView: React.FC<ExamsViewProps> = ({
  examResults,
  students,
  onOpenResultModal,
  onViewDMC,
  onDeleteResult,
  onPrintGazette,
}) => {
  const [classFilter, setClassFilter] = useState("");
  const [termFilter, setTermFilter] = useState("");

  const filteredResults = examResults.filter((r) => {
    const s = students.find((st) => String(st.id) === String(r.studentId));
    if (!s) return false;
    if (classFilter && s.class !== classFilter) return false;
    if (termFilter && r.term !== termFilter) return false;
    return true;
  });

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
            value={termFilter}
            onChange={(e) => setTermFilter(e.target.value)}
            className="h-10 sm:h-9 px-3 rounded-lg border border-[#E2E8F0] text-xs bg-white text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] w-full sm:w-auto"
          >
            <option value="">All Exam Terms</option>
            <option value="1st Term">1st Term</option>
            <option value="Mid Term">Mid Term</option>
            <option value="Final Term">Final Term</option>
            <option value="Monthly Test">Monthly Test</option>
          </select>
          <button
            type="button"
            onClick={() => onPrintGazette({ classFilter, termFilter })}
            className="inline-flex items-center justify-center gap-1.5 h-10 sm:h-9 px-3.5 rounded-lg bg-white border border-[#E2E8F0] hover:bg-[#F8FAFC] text-[#0F172A] font-medium text-xs transition whitespace-nowrap w-full sm:w-auto touch-manipulation"
          >
            <Icon name="print" className="w-3.5 h-3.5 text-[#64748B]" />
            <span>Print Gazette</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenResultModal(null)}
            className="inline-flex items-center justify-center gap-1.5 h-10 sm:h-9 px-3.5 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white font-medium text-xs shadow-xs transition whitespace-nowrap w-full sm:w-auto touch-manipulation"
          >
            <Icon name="plus" className="w-3.5 h-3.5" />
            <span>Enter Exam Marks</span>
          </button>
        </div>
      </div>

      {/* Results Container */}
      <div className="bg-white rounded-xl shadow-xs border border-[#E2E8F0] overflow-hidden flex flex-col max-h-[66dvh] md:max-h-[68dvh] lg:max-h-none min-h-[16rem] lg:flex-1 lg:min-h-[14rem]">
        {/* Mobile & Small Tablet Card View (< 768px) */}
        <div className="md:hidden flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain p-2.5 sm:p-3 bg-[#F8FAFC]/60">
          {filteredResults.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#64748B] bg-white rounded-lg border border-[#E2E8F0]">
              {examResults.length === 0
                ? "No exam records available. Click '+ Enter Exam Marks' to add."
                : "No exam records found matching your filter criteria."}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
              {filteredResults.map((r) => {
                const s = students.find((st) => String(st.id) === String(r.studentId));
                if (!s) return null;
                const stats = calcExamStats(r.subjects);
                const clsLabel = formatClassLabel(s.class);

                const gradeBadge =
                  stats.grade === "A+" || stats.grade === "A"
                    ? "bg-green-50 text-[#16A34A] border-green-200"
                    : stats.grade === "B" || stats.grade === "C"
                      ? "bg-[#EFF6FF] text-[#2563EB] border-blue-200"
                      : "bg-red-50 text-[#DC2626] border-red-200";

                const waURL = buildWhatsAppURL(s.phone, buildResultCardWhatsAppMsg(s, r));

                return (
                  <div key={`m-exam-${r.id}`} className="p-3.5 space-y-2.5 bg-white rounded-lg border border-[#E2E8F0] shadow-xs flex flex-col justify-between">
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {getAvatarHTML(s.photoUrl || s.photo, s.name)}
                          <div className="min-w-0">
                            <div className="font-semibold text-sm text-[#0F172A] truncate">{s.name}</div>
                            <div className="text-[11px] font-mono text-[#64748B] truncate">
                              Adm #{s.admNo} • {clsLabel}
                            </div>
                          </div>
                        </div>
                        <ActionsDropdown
                          items={[
                            {
                              label: "View DMC Card",
                              icon: <Icon name="results" className="w-3.5 h-3.5 text-[#2563EB]" />,
                              onClick: () => onViewDMC(r),
                            },
                            {
                              label: "WhatsApp Result",
                              icon: <Icon name="whatsapp" className="w-3.5 h-3.5 text-[#16A34A]" />,
                              href: waURL,
                            },
                            {
                              label: "Edit Marks",
                              icon: <Icon name="edit" className="w-3.5 h-3.5 text-[#64748B]" />,
                              onClick: () => onOpenResultModal(r),
                            },
                            {
                              label: "Delete Result",
                              icon: <Icon name="trash" className="w-3.5 h-3.5 text-[#DC2626]" />,
                              danger: true,
                              confirmMessage: `Are you sure you want to delete the exam record for ${s.name} (${r.term})?`,
                              onClick: () => onDeleteResult(r.id),
                            },
                          ]}
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#F8FAFC] text-[#0F172A] border border-[#E2E8F0] font-medium text-[11px]">
                          {r.term} ({r.date})
                        </span>
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-md border font-medium text-[11px] ${gradeBadge}`}>
                          Grade {stats.grade}
                        </span>
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[11px] font-medium ${stats.status === "Passed"
                            ? "bg-green-50 text-[#16A34A] border-green-200"
                            : "bg-red-50 text-[#DC2626] border-red-200"
                            }`}
                        >
                          {stats.status}
                        </span>
                        {r.rank && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-amber-50 text-[#D97706] border border-amber-200 text-[11px] font-medium">
                            {r.rank}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 bg-[#F8FAFC] p-2.5 rounded-lg border border-[#E2E8F0] text-xs tabular-nums">
                      <span className="text-[#64748B]">
                        Marks: <strong className="font-semibold text-[#0F172A]">{stats.obtained} / {stats.total}</strong>
                      </span>
                      <span className="font-semibold text-[#2563EB]">{stats.pct}%</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Tablet & Desktop Table (>= 768px) */}
        <div className="hidden md:block overflow-x-auto overflow-y-auto overscroll-contain flex-1 min-h-0">
          <table className="w-full text-left border-collapse text-xs min-w-[660px]">
            <thead className="sticky top-0 z-10 bg-[#F8FAFC]">
              <tr className="bg-[#F8FAFC] text-[#64748B] uppercase text-[11px] border-b border-[#E2E8F0]">
                <th className="px-3.5 py-2.5 font-semibold bg-[#F8FAFC]">Student Name &amp; Adm No</th>
                <th className="px-3.5 py-2.5 font-semibold bg-[#F8FAFC]">Class</th>
                <th className="px-3.5 py-2.5 font-semibold bg-[#F8FAFC]">Term &amp; Date</th>
                <th className="px-3.5 py-2.5 font-semibold bg-[#F8FAFC] text-center">Marks &amp; %</th>
                <th className="px-3.5 py-2.5 font-semibold bg-[#F8FAFC] text-center">Grade &amp; Rank</th>
                <th className="px-3.5 py-2.5 font-semibold bg-[#F8FAFC] text-center">Status</th>
                <th className="px-3.5 py-2.5 font-semibold bg-[#F8FAFC] text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {filteredResults.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-[#64748B]">
                    {examResults.length === 0
                      ? "No exam records available. Click '+ Enter Exam Marks' to add."
                      : "No exam records found matching your filter criteria."}
                  </td>
                </tr>
              ) : (
                filteredResults.map((r) => {
                  const s = students.find((st) => String(st.id) === String(r.studentId));
                  if (!s) return null;
                  const stats = calcExamStats(r.subjects);
                  const clsLabel = formatClassLabel(s.class);

                  const gradeBadge =
                    stats.grade === "A+" || stats.grade === "A"
                      ? "bg-green-50 text-[#16A34A] border-green-200"
                      : stats.grade === "B" || stats.grade === "C"
                        ? "bg-[#EFF6FF] text-[#2563EB] border-blue-200"
                        : "bg-red-50 text-[#DC2626] border-red-200";

                  const waURL = buildWhatsAppURL(s.phone, buildResultCardWhatsAppMsg(s, r));

                  return (
                    <tr key={r.id} className="hover:bg-[#F8FAFC] transition">
                      <td className="px-3.5 py-3">
                        <div className="flex items-center gap-3">
                          {getAvatarHTML(s.photoUrl || s.photo, s.name)}
                          <div>
                            <div className="font-semibold text-[#0F172A]">{s.name}</div>
                            <div className="text-[11px] font-mono text-[#64748B]">
                              Adm #{s.admNo} • Father: {s.father}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="px-3.5 py-3 font-medium text-[#0F172A]">{clsLabel}</td>

                      <td className="px-3.5 py-3">
                        <div className="font-medium text-[#0F172A]">{r.term}</div>
                        <div className="text-[10px] text-[#64748B]">{r.date}</div>
                      </td>

                      <td className="px-3.5 py-3 text-center tabular-nums">
                        <div className="font-semibold text-[#0F172A]">
                          {stats.obtained} / {stats.total}
                        </div>
                        <div className="text-[11px] font-medium text-[#2563EB]">{stats.pct}%</div>
                      </td>

                      <td className="px-3.5 py-3 text-center">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-md border font-medium text-[11px] ${gradeBadge}`}>
                          Grade {stats.grade}
                        </span>
                        {r.rank && (
                          <div className="text-[10px] font-medium text-[#D97706] mt-0.5">
                            {r.rank}
                          </div>
                        )}
                      </td>

                      <td className="px-3.5 py-3 text-center">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[11px] font-medium ${stats.status === "Passed"
                            ? "bg-green-50 text-[#16A34A] border-green-200"
                            : "bg-red-50 text-[#DC2626] border-red-200"
                            }`}
                        >
                          {stats.status}
                        </span>
                      </td>

                      <td className="px-3.5 py-3 text-right">
                        <ActionsDropdown
                          items={[
                            {
                              label: "View DMC Card",
                              icon: <Icon name="results" className="w-3.5 h-3.5 text-[#2563EB]" />,
                              onClick: () => onViewDMC(r),
                            },
                            {
                              label: "WhatsApp Result",
                              icon: <Icon name="whatsapp" className="w-3.5 h-3.5 text-[#16A34A]" />,
                              href: waURL,
                            },
                            {
                              label: "Edit Marks",
                              icon: <Icon name="edit" className="w-3.5 h-3.5 text-[#64748B]" />,
                              onClick: () => onOpenResultModal(r),
                            },
                            {
                              label: "Delete Result",
                              icon: <Icon name="trash" className="w-3.5 h-3.5 text-[#DC2626]" />,
                              danger: true,
                              confirmMessage: `Are you sure you want to delete the exam record for ${s.name} (${r.term})?`,
                              onClick: () => onDeleteResult(r.id),
                            },
                          ]}
                        />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <div className="px-4 py-2.5 bg-[#F8FAFC] border-t border-[#E2E8F0] text-xs text-[#64748B] font-medium flex flex-wrap justify-between items-center gap-2 flex-shrink-0">
          <span>Showing {filteredResults.length} exam result records</span>
        </div>
      </div>
    </section>
  );
};

export default ExamsView;
