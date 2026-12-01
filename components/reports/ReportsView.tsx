"use client";

import React, { useRef } from "react";
import Icon from "@/components/ui/Icon";

interface ReportsViewProps {
  onExportExcel: () => void;
  onExportJSON: () => void;
  onImportJSON: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onPrintStudentRegister: () => void;
  onPrintFeeRegister: () => void;
  onPrintAttendanceSheet: () => void;
  onPrintResultGazette: () => void;
  onPrintPayrollRegister: () => void;
  onPrintExecutiveSummary: () => void;
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  onExportExcel,
  onExportJSON,
  onImportJSON,
  onPrintStudentRegister,
  onPrintFeeRegister,
  onPrintAttendanceSheet,
  onPrintResultGazette,
  onPrintPayrollRegister,
  onPrintExecutiveSummary,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const masterRegisters = [
    {
      title: "1. Student Admission Register",
      desc: "All students with Admission No, Father CNIC, B-Form, DOB, Age & Class",
      onClick: onPrintStudentRegister,
    },
    {
      title: "2. Monthly Fee & Dues Register",
      desc: "Tuition fees, discounts/fines, paid amounts & balances across all 14 classes",
      onClick: onPrintFeeRegister,
    },
    {
      title: "3. Daily Attendance Register",
      desc: "Date-wise Present, Absent & Leave status for active students",
      onClick: onPrintAttendanceSheet,
    },
    {
      title: "4. Exam Result Gazette",
      desc: "Consolidated marks, percentages, grades & class positions",
      onClick: onPrintResultGazette,
    },
    {
      title: "5. Faculty Payroll Register",
      desc: "Teachers roster, designations, deductions & net monthly salaries",
      onClick: onPrintPayrollRegister,
    },
    {
      title: "6. Monthly Executive Summary",
      desc: "Overall strength, attendance %, fee collections & net payroll summary",
      onClick: onPrintExecutiveSummary,
    },
  ];

  return (
    <section className="tab-panel p-3.5 sm:p-6 lg:p-8 space-y-4 sm:space-y-5 max-w-[1600px] mx-auto w-full min-w-0">
      {/* Backup & Restore Bar */}
      <div className="bg-white rounded-xl p-4 sm:p-6 shadow-xs border border-[#E2E8F0]">
        <h3 className="text-sm sm:text-base font-semibold text-[#0F172A] mb-1">
          Export &amp; Restore School Data (.xlsx / .csv / .json)
        </h3>
        <p className="text-xs text-[#64748B] mb-4 sm:mb-5">
          Download complete school records with 7 dedicated Excel sheets or create portable JSON snapshots.
        </p>
        <div className="grid grid-cols-1 sm:flex sm:flex-wrap gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={onExportExcel}
            className="w-full sm:w-auto px-4 h-10 rounded-lg bg-[#16A34A] hover:bg-green-700 text-white font-medium text-xs sm:text-sm shadow-xs transition flex items-center justify-center gap-2 touch-manipulation"
          >
            <Icon name="excel" className="w-4 h-4" />
            <span>Download 7-Sheet Excel (.xlsx)</span>
          </button>
          <button
            type="button"
            onClick={onExportJSON}
            className="w-full sm:w-auto px-4 h-10 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white font-medium text-xs sm:text-sm shadow-xs transition flex items-center justify-center gap-2 touch-manipulation"
          >
            <Icon name="download" className="w-4 h-4" />
            <span>Download JSON Backup</span>
          </button>
          <label className="cursor-pointer w-full sm:w-auto px-4 h-10 rounded-lg border border-dashed border-[#CBD5E1] hover:border-[#2563EB] bg-[#F8FAFC] hover:bg-[#EFF6FF] text-[#0F172A] font-medium text-xs sm:text-sm transition flex items-center justify-center gap-2 touch-manipulation">
            <Icon name="upload" className="w-4 h-4 text-[#64748B]" />
            <span>Restore JSON Backup</span>
            <input
              type="file"
              ref={fileInputRef}
              accept=".json"
              onChange={onImportJSON}
              className="hidden"
            />
          </label>
        </div>
      </div>

      {/* 6 Master Registers */}
      <div className="bg-white rounded-xl p-4 sm:p-6 shadow-xs border border-[#E2E8F0]">
        <h3 className="text-sm sm:text-base font-semibold text-[#0F172A] mb-1">
          One-Click Printable A4 Master Registers
        </h3>
        <p className="text-xs text-[#64748B] mb-4 sm:mb-5">
          Pre-formatted institutional reports conforming to official board and school filing standards.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5">
          {masterRegisters.map((reg, i) => (
            <button
              key={i}
              type="button"
              onClick={reg.onClick}
              className="p-4 sm:p-5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] hover:bg-[#EFF6FF] hover:border-blue-200 text-left transition flex flex-col justify-between space-y-2.5 touch-manipulation group"
            >
              <div>
                <h4 className="font-semibold text-xs sm:text-sm text-[#0F172A]">{reg.title}</h4>
                <p className="text-[11px] sm:text-xs text-[#64748B] mt-1 leading-snug">{reg.desc}</p>
              </div>
              <div className="text-[11px] font-medium text-[#2563EB] pt-1 inline-flex items-center gap-1.5">
                <Icon name="print" className="w-3.5 h-3.5" />
                <span>Click to Print A4</span>
                <Icon name="arrow-right" className="w-3 h-3 transition-transform group-hover:translate-x-0.5" />
              </div>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
};

export default ReportsView;
