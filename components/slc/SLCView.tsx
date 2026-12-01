"use client";

import React, { useState, useEffect, useRef } from "react";
import { SCHOOL_CLASSES, SCHOOL_INFO } from "@/lib/constants";
import { formatClassLabel, formatCNIC } from "@/lib/utils";
import { printOrSavePdf } from "@/lib/exportPdf";
import Icon from "@/components/ui/Icon";

const REASON_PRESETS = [
  { label: "School Change", value: "School Change" },
  { label: "Relocation / Family Shifting", value: "Relocation / Family Shifting" },
  {
    label: "Completed Session",
    value: "Completed Academic Session / Passed Examination",
  },
  { label: "Personal Reasons", value: "Personal / Domestic Reasons" },
];

interface SLCViewProps {
  students: any[];
  initialStudentId?: number | null;
  initialSelectKey?: number;
  onSaveSLC: (studentId: number, slcData: any) => Promise<void> | void;
  onPrintSLC?: (student: any, extra: any) => void;
  onShowToast: (msg: string, type?: "success" | "error" | "warning" | "info") => void;
  customLogo?: string;
  customSign?: string;
}

export const SLCView: React.FC<SLCViewProps> = ({
  students,
  initialStudentId,
  initialSelectKey,
  onSaveSLC,
  onShowToast,
  customLogo,
  customSign,
}) => {
  const [selectedStuId, setSelectedStuId] = useState<number | "">("");
  const [admClass, setAdmClass] = useState("Nursery");
  const [leaveClass, setLeaveClass] = useState("Nursery");
  const [leaveDate, setLeaveDate] = useState(
    new Date().toISOString().split("T")[0]
  );
  const [conduct, setConduct] = useState("Excellent");
  const [reasonPreset, setReasonPreset] = useState("School Change");
  const [reason, setReason] = useState("School Change");
  const [markLeft, setMarkLeft] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const previewCardRef = useRef<HTMLDivElement>(null);
  const lastAppliedKeyRef = useRef<string>("");

  const logoSrc = customLogo || "/logo.png";
  const signSrc = customSign || "/principal-sign.jpg";

  // Select requested student once per navigation trigger, or default to the first student
  useEffect(() => {
    const triggerKey = `${initialStudentId ?? ""}:${initialSelectKey ?? 0}`;
    if (
      initialStudentId &&
      lastAppliedKeyRef.current !== triggerKey &&
      students.some((s) => s.id === initialStudentId)
    ) {
      lastAppliedKeyRef.current = triggerKey;
      setSelectedStuId(initialStudentId);
      return;
    }

    if (
      (!selectedStuId || !students.some((s) => s.id === Number(selectedStuId))) &&
      students.length > 0
    ) {
      setSelectedStuId(students[0].id);
    }
  }, [initialStudentId, initialSelectKey, students, selectedStuId]);

  const selectedStudent = students.find((s) => s.id === Number(selectedStuId));

  // Sync form fields whenever the selected student changes
  useEffect(() => {
    if (!selectedStudent) return;
    setAdmClass(selectedStudent.admClass || selectedStudent.class || "Nursery");
    setLeaveClass(selectedStudent.leaveClass || selectedStudent.class || "Nursery");
    setLeaveDate(
      selectedStudent.leaveDate || new Date().toISOString().split("T")[0]
    );
    setConduct(selectedStudent.conduct || "Excellent");
    const reasonVal = selectedStudent.leaveReason || "School Change";
    setReason(reasonVal);
    const matchingPreset = REASON_PRESETS.find((p) => p.value === reasonVal);
    if (matchingPreset) {
      setReasonPreset(matchingPreset.value);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedStudent?.id]);

  const handlePresetChange = (presetVal: string) => {
    setReasonPreset(presetVal);
    setReason(presetVal);
  };

  const handleSave = async () => {
    if (!selectedStudent) {
      onShowToast("Please select a student first.", "warning");
      return;
    }
    if (isSaving) return;
    setIsSaving(true);
    try {
      await onSaveSLC(selectedStudent.id, {
        admClass,
        leaveClass,
        leaveDate,
        conduct,
        leaveReason: reason.trim() || "School Change",
        markLeft,
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handlePrint = () => {
    if (!selectedStudent || !previewCardRef.current) {
      onShowToast("Please select a student first.", "warning");
      return;
    }
    const cleanName = String(selectedStudent.name || "Student").replace(
      /[^a-zA-Z0-9_-]/g,
      "_"
    );
    const filename = `SLC_${cleanName}_${selectedStudent.admNo}.pdf`;
    printOrSavePdf(
      `<div style="display:flex;justify-content:center;padding-top:10px;">${previewCardRef.current.outerHTML}</div>`,
      filename
    );
  };

  const slcNo = selectedStudent
    ? `BS-SLC-2026-${100 + (Number(selectedStudent.id) % 899)}`
    : "";

  const displayBform = selectedStudent?.bform
    ? /^\d/.test(String(selectedStudent.bform))
      ? formatCNIC(selectedStudent.bform)
      : selectedStudent.bform
    : "—";

  return (
    <section className="tab-panel p-3.5 sm:p-6 lg:p-8 space-y-4 sm:space-y-5 max-w-[1600px] mx-auto w-full min-w-0">
      <div className="bg-white rounded-xl p-4 sm:p-6 shadow-xs border border-[#E2E8F0] space-y-4 sm:space-y-5">
        {/* 3-Column Form Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4 bg-[#F8FAFC] p-3.5 sm:p-4 rounded-xl border border-[#E2E8F0] text-xs sm:text-sm">
          <div>
            <label className="block font-medium text-[#334155] mb-1 text-xs">
              Select Student *
            </label>
            <select
              value={selectedStuId}
              onChange={(e) =>
                setSelectedStuId(e.target.value ? Number(e.target.value) : "")
              }
              className="w-full h-10 sm:h-9 px-3 rounded-lg border border-[#E2E8F0] bg-white font-medium text-[#0F172A] text-xs outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
            >
              {students.length === 0 ? (
                <option value="">-- No Students Available --</option>
              ) : (
                students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} — {formatClassLabel(s.class)} (Adm #{s.admNo})
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label className="block font-medium text-[#334155] mb-1 text-xs">
              Admission Class
            </label>
            <select
              value={admClass}
              onChange={(e) => setAdmClass(e.target.value)}
              className="w-full h-10 sm:h-9 px-3 rounded-lg border border-[#E2E8F0] bg-white text-xs text-[#0F172A] outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
            >
              {SCHOOL_CLASSES.map((c) => (
                <option key={c} value={c}>
                  {formatClassLabel(c)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-medium text-[#334155] mb-1 text-xs">
              Leaving Class
            </label>
            <select
              value={leaveClass}
              onChange={(e) => setLeaveClass(e.target.value)}
              className="w-full h-10 sm:h-9 px-3 rounded-lg border border-[#E2E8F0] bg-white text-xs text-[#0F172A] outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
            >
              {SCHOOL_CLASSES.map((c) => (
                <option key={c} value={c}>
                  {formatClassLabel(c)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-medium text-[#334155] mb-1 text-xs">
              Leaving Date
            </label>
            <input
              type="date"
              value={leaveDate}
              onChange={(e) => setLeaveDate(e.target.value)}
              className="w-full h-10 sm:h-9 px-3 rounded-lg border border-[#E2E8F0] bg-white text-xs text-[#0F172A] outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
            />
          </div>

          <div>
            <label className="block font-medium text-[#334155] mb-1 text-xs">
              Conduct &amp; Character
            </label>
            <select
              value={conduct}
              onChange={(e) => setConduct(e.target.value)}
              className="w-full h-10 sm:h-9 px-3 rounded-lg border border-[#E2E8F0] bg-white text-xs text-[#0F172A] outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
            >
              <option value="Excellent">Excellent</option>
              {conduct === "Very Good" && (
                <option value="Very Good">Very Good</option>
              )}
              <option value="Good">Good</option>
              <option value="Satisfactory">Satisfactory</option>
            </select>
          </div>

          <div>
            <div className="flex flex-wrap justify-between items-center gap-2 mb-1">
              <label className="font-medium text-[#334155] text-xs">
                Reason for Leaving
              </label>
              <select
                value={reasonPreset}
                onChange={(e) => handlePresetChange(e.target.value)}
                className="px-2 py-0.5 rounded-md border border-[#E2E8F0] bg-white text-[11px] font-medium text-[#0F172A] outline-none"
              >
                {REASON_PRESETS.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="School Change"
              className="w-full h-10 sm:h-9 px-3 rounded-lg border border-[#E2E8F0] bg-white text-xs text-[#0F172A] outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
            />
          </div>
        </div>

        {/* Action Bar */}
        <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3 bg-[#EFF6FF]/60 p-3.5 rounded-xl border border-blue-200">
          <label className="inline-flex items-start sm:items-center gap-2 text-xs font-medium text-[#0F172A] cursor-pointer">
            <input
              type="checkbox"
              checked={markLeft}
              onChange={(e) => setMarkLeft(e.target.checked)}
              className="rounded text-[#2563EB] focus:ring-[#2563EB] mt-0.5 sm:mt-0"
            />
            <span>Mark student status as &quot;Left&quot; when saving SLC record</span>
          </label>
          <div className="grid grid-cols-1 sm:flex sm:flex-wrap gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={handleSave}
              disabled={isSaving || !selectedStudent}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 h-10 sm:h-9 px-3.5 rounded-lg bg-[#16A34A] hover:bg-green-700 text-white font-medium text-xs shadow-xs transition disabled:opacity-50 touch-manipulation"
            >
              {isSaving ? (
                <Icon name="loader" className="animate-spin w-3.5 h-3.5" />
              ) : (
                <Icon name="save" className="w-3.5 h-3.5" />
              )}
              <span>{isSaving ? "Saving..." : "Save SLC to Record"}</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              disabled={!selectedStudent}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 h-10 sm:h-9 px-4 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white font-medium text-xs shadow-xs transition disabled:opacity-50 touch-manipulation"
            >
              <Icon name="print" className="w-3.5 h-3.5" />
              <span>Print Official SLC (A4)</span>
            </button>
          </div>
        </div>

        {/* Centered Live Certificate Preview */}
        <div className="flex justify-center pt-2">
          {selectedStudent ? (
            <div
              ref={previewCardRef}
              className="w-full max-w-2xl border-4 border-double border-royal-900 rounded-2xl sm:rounded-3xl p-4 sm:p-8 bg-white doc-watermark"
            >
              <img
                src={logoSrc}
                alt="Watermark"
                className="doc-watermark-bg rounded-full object-contain"
                style={{ width: "240px", height: "240px" }}
              />
              <div className="relative z-10">
                <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 sm:gap-4 pb-4 border-b-2 border-royal-800 text-center">
                  <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-white border-2 border-gold-400 p-0.5 overflow-hidden flex-shrink-0 flex items-center justify-center">
                    <img
                      src={logoSrc}
                      alt="School Crest"
                      className="w-full h-full object-cover rounded-full"
                    />
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-base sm:text-xl font-extrabold text-royal-900 leading-snug">
                      {SCHOOL_INFO.nameUpper}
                    </h4>
                    <p className="text-[11px] sm:text-xs text-slate-600 font-semibold">
                      {SCHOOL_INFO.address} • EMIS: {SCHOOL_INFO.emis}
                    </p>
                    <p className="font-urdu text-xs text-royal-800 mt-0.5">
                      {SCHOOL_INFO.urduName}، مظفرگڑھ
                    </p>
                  </div>
                </div>

                <div className="text-center my-4">
                  <span className="inline-block px-3.5 sm:px-4 py-1.5 rounded-lg bg-royal-900 text-gold-400 font-extrabold text-[11px] sm:text-xs uppercase tracking-wider sm:tracking-widest">
                    School Leaving Certificate
                  </span>
                </div>

                <div className="flex flex-wrap justify-between gap-2 text-xs font-mono text-slate-600 mb-4 pb-2 border-b border-slate-200">
                  <span>
                    Certificate No:{" "}
                    <strong className="text-royal-900">{slcNo}</strong>
                  </span>
                  <span>
                    Admission No:{" "}
                    <strong className="text-royal-900">
                      {selectedStudent.admNo}
                    </strong>
                  </span>
                  <span>
                    Date of Leaving:{" "}
                    <strong className="text-royal-900">{leaveDate}</strong>
                  </span>
                </div>

                <div className="space-y-3.5 text-xs sm:text-sm text-slate-800 leading-relaxed">
                  <p>
                    This is to certify that{" "}
                    <strong className="text-royal-900 underline">
                      {selectedStudent.name}
                    </strong>
                    , son/daughter of{" "}
                    <strong className="text-royal-900 underline">
                      {selectedStudent.father}
                    </strong>
                    , bearing Student B-Form / CNIC No.{" "}
                    <strong className="font-mono text-royal-900">
                      {displayBform}
                    </strong>
                    , has been a regular and bonafide student of{" "}
                    <strong>
                      {SCHOOL_INFO.name} (EMIS: {SCHOOL_INFO.emis})
                    </strong>
                    .
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50/90 p-3.5 sm:p-4 rounded-xl border border-slate-200 text-xs">
                    <div>
                      <span className="text-slate-500 block">
                        Date of Birth:
                      </span>
                      <strong className="text-royal-900">
                        {selectedStudent.dob || "—"}
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-500 block">
                        Admission Class:
                      </span>
                      <strong className="text-royal-900">
                        {formatClassLabel(admClass)}
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-500 block">
                        Leaving Class:
                      </span>
                      <strong className="text-royal-900">
                        {formatClassLabel(leaveClass)}
                      </strong>
                    </div>
                  </div>

                  <p>
                    <strong>Reason for Leaving:</strong>{" "}
                    {reason.trim() || "School Change"}. All school dues have
                    been cleared up to date. During their stay at this
                    institution, their character and conduct remained{" "}
                    <strong className="text-emerald-700">{conduct}</strong>.
                  </p>
                </div>

                <div className="mt-6 sm:mt-8 pt-4 border-t border-slate-300 flex flex-col sm:flex-row print:flex-row justify-between items-center sm:items-end gap-5 sm:gap-4 text-xs font-bold text-slate-700">
                  <div>
                    <span className="border-t border-slate-400 pt-1 px-3 inline-block">
                      Admission Incharge
                    </span>
                  </div>
                  <div className="text-center">
                    <div className="w-32 h-11 mx-auto flex items-center justify-center overflow-hidden">
                      <img
                        src={signSrc}
                        alt="Principal Signature"
                        className="max-h-full max-w-full object-contain"
                        style={{ mixBlendMode: "multiply" }}
                      />
                    </div>
                    <span className="border-t border-slate-400 pt-1 px-4 inline-block text-royal-900">
                      Principal Signature &amp; Official Stamp
                    </span>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-8 sm:p-12 text-center text-slate-400 text-xs sm:text-sm">
              Select a student from the dropdown to preview and print the official School Leaving Certificate.
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

export default SLCView;
