"use client";

import React, { useState, useMemo } from "react";
import Icon from "@/components/ui/Icon";
import PhotoAvatar from "@/components/ui/PhotoAvatar";
import ActionsDropdown from "@/components/ui/ActionsDropdown";
import { SCHOOL_CLASSES } from "@/lib/constants";
import {
  formatClassLabel,
  calculateAge,
  getFeeStatus,
  getStudentFeeOverview,
  buildWhatsAppURL,
  buildStudentIDCardWhatsAppMsg,
} from "@/lib/utils";
import { SCHOOL_INFO } from "@/lib/constants";

interface StudentsViewProps {
  students: any[];
  onAdmitClick: () => void;
  onEditStudent: (student: any) => void;
  onDeleteStudent: (id: number) => void;
  onViewIDCard: (student: any) => void;
  onViewResult: (student: any) => void;
  onViewSLC: (student: any) => void;
  initialClassFilter?: string;
}

export const StudentsView: React.FC<StudentsViewProps> = ({
  students,
  onAdmitClick,
  onEditStudent,
  onDeleteStudent,
  onViewIDCard,
  onViewResult,
  onViewSLC,
  initialClassFilter = "",
}) => {
  const [search, setSearch] = useState("");
  const [classFilter, setClassFilter] = useState(initialClassFilter);
  const [statusFilter, setStatusFilter] = useState("");
  const [groupByClass, setGroupByClass] = useState(false);

  const filteredStudents = useMemo(() => {
    const q = search.toLowerCase().trim();
    return students.filter((s) => {
      const matchSearch =
        !q ||
        (s.name && s.name.toLowerCase().includes(q)) ||
        (s.admNo && String(s.admNo).toLowerCase().includes(q)) ||
        (s.father && s.father.toLowerCase().includes(q)) ||
        (s.phone && String(s.phone).includes(q)) ||
        (s.bform && String(s.bform).includes(q));

      const matchClass = !classFilter || s.class === classFilter;
      const matchStatus = !statusFilter || s.status === statusFilter;

      return matchSearch && matchClass && matchStatus;
    });
  }, [students, search, classFilter, statusFilter]);

  const renderStudentRow = (s: any) => {
    const ageObj = calculateAge(s.dob);
    const feeSt = getFeeStatus(s);
    const { summary } = getStudentFeeOverview(s);
    const monthlyBaseFee = Number(s.fee || 0);
    const due = summary.totalOutstanding;
    const clsLabel = formatClassLabel(s.class);

    const waMsg = `Assalam-o-Alaikum Respected ${s.father}, this is a message from ${SCHOOL_INFO.name} (EMIS: ${SCHOOL_INFO.emis}), Muzaffargarh regarding your child ${s.name} (${clsLabel}, Adm #${s.admNo}).`;
    const waURL = buildWhatsAppURL(s.phone, waMsg);

    const statusBadge =
      s.status === "Active" ? (
        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-green-50 text-[#16A34A] border border-green-200 font-medium text-[11px]">
          Active
        </span>
      ) : (
        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-amber-50 text-[#D97706] border border-amber-200 font-medium text-[11px]">
          Left
        </span>
      );

    const feeBadge =
      feeSt === "Paid" ? (
        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-green-50 text-[#16A34A] border border-green-200 font-medium text-[11px]">
          Paid
        </span>
      ) : feeSt === "Partial" ? (
        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-amber-50 text-[#D97706] border border-amber-200 font-medium text-[11px] tabular-nums">
          Due Rs.{due}
        </span>
      ) : (
        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-red-50 text-[#DC2626] border border-red-200 font-medium text-[11px] tabular-nums">
          Unpaid Rs.{due}
        </span>
      );

    return (
      <tr key={s.id} className="hover:bg-[#F8FAFC] transition align-middle">
        <td className="px-3.5 py-3">
          <div className="flex items-center gap-3">
            <PhotoAvatar photoUrl={s.photoUrl} photo={s.photo} name={s.name} />
            <div>
              <div className="font-semibold text-[#0F172A]">{s.name}</div>
              <div className="text-[11px] font-mono text-[#64748B]">
                Adm #: {s.admNo} • {s.gender}
              </div>
            </div>
          </div>
        </td>

        <td className="px-3.5 py-3">
          <div className="text-[11px] text-[#64748B]">
            DOB: <strong className="text-[#0F172A] font-medium">{s.dob}</strong>
          </div>
          <span className="inline-block my-0.5 px-2 py-0.5 rounded-md bg-[#EFF6FF] text-[#2563EB] border border-blue-200 font-medium text-[10px]">
            Age: {ageObj.text}
          </span>
          <div className="font-mono text-[11px] text-[#64748B]">
            B-Form: {s.bform}
          </div>
        </td>

        <td className="px-3.5 py-3">
          <div className="font-medium text-[#0F172A]">{s.father}</div>
          {s.fatherCnic && (
            <div className="font-mono text-[11px] text-[#64748B]">
              CNIC: {s.fatherCnic}
            </div>
          )}
          <div
            className="text-[11px] text-[#64748B] max-w-[200px] whitespace-normal break-words leading-snug"
            title={s.address}
          >
            {s.address}
          </div>
        </td>

        <td className="px-3.5 py-3">
          <div className="font-semibold text-[#0F172A]">{clsLabel}</div>
          <div className="mt-1">{statusBadge}</div>
          {s.admDate && (
            <div className="text-[10px] text-[#64748B] mt-0.5">
              Adm: {formatClassLabel(s.admClass || s.class)} ({s.admDate})
            </div>
          )}
          {(s.leaveClass || s.leaveDate) && (
            <div className="text-[10px] text-[#D97706] font-medium">
              Withdrawn: {formatClassLabel(s.leaveClass || s.class)}{" "}
              {s.leaveDate ? `(${s.leaveDate})` : ""}
            </div>
          )}
        </td>

        <td className="px-3.5 py-3">
          <div className="font-mono text-xs text-[#0F172A]">
            {s.phone}
          </div>
          <a
            href={waURL}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-1 inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-green-50 hover:bg-green-100 text-[#16A34A] border border-green-200 font-medium text-[11px] transition"
          >
            <Icon name="whatsapp" className="w-3 h-3" />
            <span>WhatsApp</span>
          </a>
        </td>

        <td className="px-3.5 py-3">
          <div className="font-semibold text-[#0F172A] tabular-nums">
            Rs. {monthlyBaseFee.toLocaleString()}/mo
          </div>
          <div className="mt-1">{feeBadge}</div>
          {summary.advanceBalance > 0 && (
            <div className="text-[10px] font-medium text-[#2563EB] mt-0.5 tabular-nums">
              Advance Rs. {summary.advanceBalance.toLocaleString()}
            </div>
          )}
        </td>

        <td className="px-3.5 py-3 text-right">
          <ActionsDropdown
            items={[
              {
                label: "Edit Student",
                icon: <Icon name="edit" className="w-3.5 h-3.5 text-slate-500" />,
                onClick: () => onEditStudent(s),
              },
              {
                label: "View ID Card",
                icon: <Icon name="idcard" className="w-3.5 h-3.5 text-royal-600" />,
                onClick: () => onViewIDCard(s),
              },
              {
                label: "WhatsApp ID Card",
                icon: <Icon name="whatsapp" className="w-3.5 h-3.5 text-emerald-600" />,
                href: buildWhatsAppURL(s.phone, buildStudentIDCardWhatsAppMsg(s)),
              },
              {
                label: "Exam Result (DMC)",
                icon: <Icon name="results" className="w-3.5 h-3.5 text-amber-600" />,
                onClick: () => onViewResult(s),
              },
              {
                label: "Leaving Certificate",
                icon: <Icon name="cert" className="w-3.5 h-3.5 text-amber-700" />,
                onClick: () => onViewSLC(s),
              },
              {
                label: "WhatsApp Message",
                icon: <Icon name="whatsapp" className="w-3.5 h-3.5 text-emerald-600" />,
                href: waURL,
              },
              {
                label: "Delete Student",
                icon: <Icon name="trash" className="w-3.5 h-3.5 text-rose-600" />,
                danger: true,
                confirmMessage: `Are you sure you want to delete student "${s.name}" (Adm #${s.admNo})? All associated records will be removed.`,
                onClick: () => onDeleteStudent(s.id),
              },
            ]}
          />
        </td>
      </tr>
    );
  };

  const renderStudentMobileCard = (s: any) => {
    const ageObj = calculateAge(s.dob);
    const feeSt = getFeeStatus(s);
    const { summary } = getStudentFeeOverview(s);
    const monthlyBaseFee = Number(s.fee || 0);
    const due = summary.totalOutstanding;
    const clsLabel = formatClassLabel(s.class);

    const waMsg = `Assalam-o-Alaikum Respected ${s.father}, this is a message from ${SCHOOL_INFO.name} (EMIS: ${SCHOOL_INFO.emis}), Muzaffargarh regarding your child ${s.name} (${clsLabel}, Adm #${s.admNo}).`;
    const waURL = buildWhatsAppURL(s.phone, waMsg);

    const statusBadge =
      s.status === "Active" ? (
        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-green-50 text-[#16A34A] border border-green-200 font-medium text-[11px]">
          Active
        </span>
      ) : (
        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-amber-50 text-[#D97706] border border-amber-200 font-medium text-[11px]">
          Left
        </span>
      );

    const feeBadge =
      feeSt === "Paid" ? (
        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-green-50 text-[#16A34A] border border-green-200 font-medium text-[11px]">
          Paid
        </span>
      ) : feeSt === "Partial" ? (
        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-amber-50 text-[#D97706] border border-amber-200 font-medium text-[11px] tabular-nums">
          Due Rs.{due}
        </span>
      ) : (
        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-red-50 text-[#DC2626] border border-red-200 font-medium text-[11px] tabular-nums">
          Unpaid Rs.{due}
        </span>
      );

    return (
      <div key={`mobile-${s.id}`} className="p-3.5 space-y-2.5 bg-white rounded-lg border border-[#E2E8F0] shadow-xs flex flex-col justify-between">
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <PhotoAvatar photoUrl={s.photoUrl} photo={s.photo} name={s.name} />
            <div className="min-w-0">
              <div className="font-semibold text-sm text-[#0F172A] truncate">{s.name}</div>
              <div className="text-[11px] font-mono text-[#64748B]">
                Adm #: {s.admNo} • {s.gender}
              </div>
            </div>
          </div>
          <ActionsDropdown
            items={[
              {
                label: "Edit Student",
                icon: <Icon name="edit" className="w-3.5 h-3.5 text-slate-500" />,
                onClick: () => onEditStudent(s),
              },
              {
                label: "View ID Card",
                icon: <Icon name="idcard" className="w-3.5 h-3.5 text-royal-600" />,
                onClick: () => onViewIDCard(s),
              },
              {
                label: "WhatsApp ID Card",
                icon: <Icon name="whatsapp" className="w-3.5 h-3.5 text-emerald-600" />,
                href: buildWhatsAppURL(s.phone, buildStudentIDCardWhatsAppMsg(s)),
              },
              {
                label: "Exam Result (DMC)",
                icon: <Icon name="results" className="w-3.5 h-3.5 text-amber-600" />,
                onClick: () => onViewResult(s),
              },
              {
                label: "Leaving Certificate",
                icon: <Icon name="cert" className="w-3.5 h-3.5 text-amber-700" />,
                onClick: () => onViewSLC(s),
              },
              {
                label: "WhatsApp Message",
                icon: <Icon name="whatsapp" className="w-3.5 h-3.5 text-emerald-600" />,
                href: waURL,
              },
              {
                label: "Delete Student",
                icon: <Icon name="trash" className="w-3.5 h-3.5 text-rose-600" />,
                danger: true,
                confirmMessage: `Are you sure you want to delete student "${s.name}" (Adm #${s.admNo})? All associated records will be removed.`,
                onClick: () => onDeleteStudent(s.id),
              },
            ]}
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#EFF6FF] text-[#2563EB] border border-blue-200 font-medium text-[11px]">
            {clsLabel}
          </span>
          {statusBadge}
          {feeBadge}
          <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#F8FAFC] text-[#334155] border border-[#E2E8F0] font-medium text-[11px] tabular-nums">
            Rs. {monthlyBaseFee.toLocaleString()}/mo
          </span>
        </div>

        <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] bg-[#F8FAFC] p-2.5 rounded-lg border border-[#E2E8F0]">
          <div className="truncate text-[#64748B]">
            Father: <strong className="font-medium text-[#0F172A]">{s.father}</strong>
          </div>
          <div className="truncate text-[#64748B]">
            DOB: <strong className="font-medium text-[#0F172A]">{s.dob}</strong> ({ageObj.text})
          </div>
          <div className="truncate font-mono text-[#64748B]">
            B-Form: {s.bform}
          </div>
          <div className="truncate font-mono text-[#0F172A]">
            {s.phone}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 pt-0.5">
          <span className="text-[11px] text-[#64748B] truncate">{s.address}</span>
          <a
            href={waURL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-green-50 hover:bg-green-100 text-[#16A34A] border border-green-200 font-medium text-[11px] flex-shrink-0 transition"
          >
            <Icon name="whatsapp" className="w-3 h-3" />
            <span>WhatsApp</span>
          </a>
        </div>
      </div>
    );
  };

  return (
    <section className="tab-panel p-3.5 sm:p-6 lg:p-8 flex flex-col gap-4 sm:gap-5 max-w-[1600px] mx-auto w-full min-w-0 lg:flex-1 lg:min-h-0">
      {/* Top Filter & Search Bar */}
      <div className="bg-white p-3.5 sm:p-5 rounded-xl shadow-xs border border-[#E2E8F0] flex-shrink-0">
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full">
          <div className="relative col-span-2 sm:w-60 lg:w-64">
            <Icon
              name="search"
              className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            />
            <input
              type="text"
              placeholder="Search by Name, Adm #, Phone..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 pr-3 h-10 sm:h-9 rounded-lg border border-[#E2E8F0] text-xs w-full text-[#0F172A] placeholder:text-[#64748B] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
            />
          </div>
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
            <option value="Active">Active Only</option>
            <option value="Left">Left / Withdrawn</option>
          </select>
          <button
            type="button"
            aria-pressed={groupByClass}
            onClick={() => setGroupByClass((prev) => !prev)}
            className={`h-10 sm:h-9 px-3 rounded-lg text-xs font-medium border transition touch-manipulation whitespace-nowrap flex items-center justify-center gap-1.5 w-full sm:w-auto ${groupByClass
              ? "bg-[#172554] text-white border-[#172554]"
              : "bg-white hover:bg-[#F8FAFC] text-[#0F172A] border-[#E2E8F0]"
              }`}
          >
            <Icon
              name="layers"
              className={`w-3.5 h-3.5 ${groupByClass ? "text-white" : "text-[#64748B]"}`}
            />
            <span>Group by Class</span>
          </button>
          <button
            type="button"
            onClick={onAdmitClick}
            className="bg-[#2563EB] hover:bg-blue-700 text-white font-medium text-xs h-10 sm:h-9 px-3.5 rounded-lg shadow-xs transition touch-manipulation whitespace-nowrap inline-flex items-center justify-center gap-1.5 w-full sm:w-auto"
          >
            <Icon name="plus" className="w-3.5 h-3.5" />
            <span>Admit Student</span>
          </button>
        </div>
      </div>

      {/* Class Pills Navigation */}
      <div className="flex items-center gap-1.5 pb-1 overflow-x-auto no-scrollbar max-w-full flex-shrink-0">
        <button
          type="button"
          onClick={() => setClassFilter("")}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition flex-shrink-0 touch-manipulation ${!classFilter
            ? "bg-[#2563EB] text-white shadow-xs"
            : "bg-white text-[#64748B] hover:text-[#0F172A] hover:bg-slate-50 border border-[#E2E8F0]"
            }`}
        >
          All Classes ({students.length})
        </button>
        {SCHOOL_CLASSES.map((c) => {
          const count = students.filter((s) => s.class === c).length;
          const isActive = classFilter === c;
          return (
            <button
              key={c}
              type="button"
              onClick={() => setClassFilter(c)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition flex-shrink-0 touch-manipulation ${isActive
                ? "bg-[#2563EB] text-white shadow-xs"
                : "bg-white text-[#64748B] hover:text-[#0F172A] hover:bg-slate-50 border border-[#E2E8F0]"
                }`}
            >
              {formatClassLabel(c)} ({count})
            </button>
          );
        })}
      </div>

      {/* Students Data Container */}
      <div className="bg-white rounded-xl shadow-xs border border-[#E2E8F0] overflow-hidden flex flex-col max-h-[64dvh] md:max-h-[68dvh] lg:max-h-none min-h-[16rem] lg:flex-1 lg:min-h-[14rem]">
        {/* Mobile & Small Tablet Card View (< 768px) */}
        <div className="md:hidden flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain p-2.5 sm:p-3 bg-[#F8FAFC]/60">
          {filteredStudents.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#64748B] bg-white rounded-lg border border-[#E2E8F0]">
              {students.length === 0
                ? "No students found. Click '+ Admit Student' to add the first student record."
                : "No students found matching your search and filter criteria."}
            </div>
          ) : groupByClass ? (
            <div className="space-y-3">
              {SCHOOL_CLASSES.map((c) => {
                const clsList = filteredStudents.filter((s) => s.class === c);
                if (clsList.length === 0) return null;
                return (
                  <div key={`m-group-${c}`} className="space-y-2">
                    <div className="sticky top-0 z-10 bg-[#172554] text-white px-3.5 py-2 rounded-lg text-xs font-semibold uppercase tracking-wider shadow-xs">
                      {formatClassLabel(c)} — Total Students: {clsList.length}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
                      {clsList.map((s) => renderStudentMobileCard(s))}
                    </div>
                  </div>
                );
              })}
              {(() => {
                const known = new Set<string>(SCHOOL_CLASSES);
                const otherList = filteredStudents.filter((s) => !known.has(s.class));
                if (otherList.length === 0) return null;
                return (
                  <div key="m-group-other" className="space-y-2">
                    <div className="sticky top-0 z-10 bg-[#172554] text-white px-3.5 py-2 rounded-lg text-xs font-semibold uppercase tracking-wider shadow-xs">
                      Other Classes — Total Students: {otherList.length}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
                      {otherList.map((s) => renderStudentMobileCard(s))}
                    </div>
                  </div>
                );
              })()}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
              {filteredStudents.map((s) => renderStudentMobileCard(s))}
            </div>
          )}
        </div>

        {/* Tablet & Desktop Table (>= 768px) */}
        <div className="hidden md:block overflow-x-auto overflow-y-auto overscroll-contain flex-1 min-h-0">
          <table className="w-full text-left border-collapse text-xs min-w-[700px]">
            <thead className="sticky top-0 z-10 bg-[#F8FAFC]">
              <tr className="bg-[#F8FAFC] text-[#64748B] uppercase text-[11px] border-b border-[#E2E8F0]">
                <th className="px-3.5 py-2.5 font-semibold bg-[#F8FAFC]">Student &amp; Adm No</th>
                <th className="px-3.5 py-2.5 font-semibold bg-[#F8FAFC]">DOB, Age &amp; B-Form</th>
                <th className="px-3.5 py-2.5 font-semibold bg-[#F8FAFC]">Father Name &amp; CNIC</th>
                <th className="px-3.5 py-2.5 font-semibold bg-[#F8FAFC]">Class &amp; Status</th>
                <th className="px-3.5 py-2.5 font-semibold bg-[#F8FAFC]">Phone / WhatsApp</th>
                <th className="px-3.5 py-2.5 font-semibold bg-[#F8FAFC]">Monthly Fee</th>
                <th className="px-3.5 py-2.5 font-semibold bg-[#F8FAFC] text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-[#64748B]">
                    {students.length === 0
                      ? "No students found. Click '+ Admit Student' to add the first student record."
                      : "No students found matching your search and filter criteria."}
                  </td>
                </tr>
              ) : groupByClass ? (
                <>
                  {SCHOOL_CLASSES.map((c) => {
                    const clsList = filteredStudents.filter((s) => s.class === c);
                    if (clsList.length === 0) return null;
                    return (
                      <React.Fragment key={`group-${c}`}>
                        <tr className="bg-[#172554] text-white">
                          <td
                            colSpan={7}
                            className="px-4 py-2 text-xs font-semibold uppercase tracking-wider"
                          >
                            {formatClassLabel(c)} — Total Students: {clsList.length}
                          </td>
                        </tr>
                        {clsList.map((s) => renderStudentRow(s))}
                      </React.Fragment>
                    );
                  })}
                  {(() => {
                    const known = new Set<string>(SCHOOL_CLASSES);
                    const otherList = filteredStudents.filter((s) => !known.has(s.class));
                    if (otherList.length === 0) return null;
                    return (
                      <React.Fragment key="group-other">
                        <tr className="bg-[#172554] text-white">
                          <td
                            colSpan={7}
                            className="px-4 py-2 text-xs font-semibold uppercase tracking-wider"
                          >
                            Other Classes — Total Students: {otherList.length}
                          </td>
                        </tr>
                        {otherList.map((s) => renderStudentRow(s))}
                      </React.Fragment>
                    );
                  })()}
                </>
              ) : (
                filteredStudents.map((s) => renderStudentRow(s))
              )}
            </tbody>
          </table>
        </div>
        <div className="px-4 py-2.5 bg-[#F8FAFC] border-t border-[#E2E8F0] text-xs text-[#64748B] font-medium flex flex-wrap justify-between items-center gap-2 flex-shrink-0">
          <span>Showing {filteredStudents.length} of {students.length} students</span>
        </div>
      </div>
    </section>
  );
};

export default StudentsView;
