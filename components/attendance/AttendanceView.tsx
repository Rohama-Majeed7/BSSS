"use client";

import React, { useState } from "react";
import Icon from "@/components/ui/Icon";
import ActionsDropdown from "@/components/ui/ActionsDropdown";
import { SCHOOL_CLASSES, SCHOOL_INFO } from "@/lib/constants";
import { formatClassLabel, buildWhatsAppURL, getNameInitials } from "@/lib/utils";

interface AttendanceViewProps {
  students: any[];
  attendanceMap: Record<string, Record<string, string>>;
  onLoadDate: (date: string) => Promise<Record<string, string>>;
  onSaveAttendance: (date: string, mapForDate: Record<string, string>) => void;
  onPrintSheet: (filters?: { date?: string; classFilter?: string }) => void;
  onShowToast: (msg: string) => void;
}

export const AttendanceView: React.FC<AttendanceViewProps> = ({
  students,
  attendanceMap,
  onLoadDate,
  onSaveAttendance,
  onPrintSheet,
  onShowToast,
}) => {
  const todayISO = new Date().toISOString().split("T")[0];
  const [date, setDate] = useState(todayISO);
  const [classFilter, setClassFilter] = useState("");
  const [localDateMap, setLocalDateMap] = useState<Record<string, string>>(
    attendanceMap[todayISO] || {}
  );

  const [readyDate, setReadyDate] = useState(todayISO);
  const dateRequest = React.useRef(0);
  const handleDateChange = async (newDate: string) => {
    const request = ++dateRequest.current;
    setDate(newDate);
    setReadyDate("");
    setLocalDateMap({});
    if (!newDate) return;
    try {
      const records = await onLoadDate(newDate);
      if (request !== dateRequest.current) return;
      setLocalDateMap(records);
      setReadyDate(newDate);
    } catch {
      if (request === dateRequest.current) onShowToast("Could not load attendance for this date.");
    }
  };

  const handleSetStatus = (stuId: number, status: string) => {
    if (readyDate !== date) return;
    const next = { ...localDateMap, [stuId]: status };
    setLocalDateMap(next);
    onSaveAttendance(date, next);
  };

  const handleMarkAll = (status: string) => {
    if (readyDate !== date) return;
    const next = { ...localDateMap };
    activeStudents.forEach((s) => {
      next[s.id] = status;
    });
    setLocalDateMap(next);
    onSaveAttendance(date, next);
    onShowToast(`Marked all visible students as ${status}!`);
  };

  const activeStudents = students.filter(
    (s) => s.status === "Active" && (!classFilter || s.class === classFilter)
  );

  const getAvatarHTML = (photo: string | undefined | null, name: string) => {
    if (photo && String(photo).trim() && (photo.startsWith("http") || photo.startsWith("data:") || photo.startsWith("/"))) {
      return (
        <img
          src={photo}
          alt={name}
          className="w-9 h-9 rounded-full object-cover border border-[#E2E8F0] flex-shrink-0"
        />
      );
    }
    return (
      <div className="w-9 h-9 rounded-full bg-[#EFF6FF] text-[#2563EB] border border-blue-200 font-semibold flex items-center justify-center text-[11px] tracking-wider flex-shrink-0">
        {getNameInitials(name)}
      </div>
    );
  };

  return (
    <section className="tab-panel p-3.5 sm:p-6 lg:p-8 flex flex-col gap-4 sm:gap-5 max-w-[1600px] mx-auto w-full min-w-0 lg:flex-1 lg:min-h-0">
      {/* Top Filter Bar */}
      <div className="bg-white p-3.5 sm:p-5 rounded-xl shadow-xs border border-[#E2E8F0] flex-shrink-0">
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full">
          <input
            type="date"
            value={date}
            onChange={(e) => handleDateChange(e.target.value)}
            className="h-10 sm:h-9 px-3 rounded-lg border border-[#E2E8F0] text-xs bg-white font-medium text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] w-full sm:w-auto"
          />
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
          <button
            type="button"
            onClick={() => handleMarkAll("Present")}
            className="inline-flex items-center justify-center gap-1.5 h-10 sm:h-9 px-3 rounded-lg bg-green-50 hover:bg-green-100 text-[#16A34A] border border-green-200 font-medium text-xs transition w-full sm:w-auto touch-manipulation"
          >
            <Icon name="check-circle" className="w-3.5 h-3.5" />
            <span>All Present</span>
          </button>
          <button
            type="button"
            onClick={() => handleMarkAll("Absent")}
            className="inline-flex items-center justify-center gap-1.5 h-10 sm:h-9 px-3 rounded-lg bg-red-50 hover:bg-red-100 text-[#DC2626] border border-red-200 font-medium text-xs transition w-full sm:w-auto touch-manipulation"
          >
            <Icon name="alert" className="w-3.5 h-3.5" />
            <span>All Absent</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (readyDate === date) onSaveAttendance(date, localDateMap);
              onShowToast("Daily attendance saved!");
            }}
            className="inline-flex items-center justify-center gap-1.5 h-10 sm:h-9 px-3.5 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white font-medium text-xs shadow-xs transition w-full sm:w-auto touch-manipulation"
          >
            <Icon name="save" className="w-3.5 h-3.5" />
            <span>Save Attendance</span>
          </button>
          <button
            type="button"
            onClick={() => onPrintSheet({ date, classFilter })}
            className="inline-flex items-center justify-center gap-1.5 h-10 sm:h-9 px-3 rounded-lg bg-white border border-[#E2E8F0] hover:bg-[#F8FAFC] text-[#0F172A] font-medium text-xs transition w-full sm:w-auto touch-manipulation"
          >
            <Icon name="print" className="w-3.5 h-3.5 text-[#64748B]" />
            <span>Print Sheet</span>
          </button>
        </div>
      </div>

      {/* Attendance Register */}
      <div className="bg-white rounded-xl shadow-xs border border-[#E2E8F0] overflow-hidden flex flex-col max-h-[66dvh] md:max-h-[68dvh] lg:max-h-none min-h-[16rem] lg:flex-1 lg:min-h-[14rem]">
        {/* Mobile & Small Tablet Card View (< 768px) */}
        <div className="md:hidden flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain p-2.5 sm:p-3 bg-[#F8FAFC]/60">
          {activeStudents.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#64748B] bg-white rounded-lg border border-[#E2E8F0]">
              No attendance records available. Please admit active students first.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
              {activeStudents.map((s) => {
                const st = localDateMap[s.id] || "Present";
                const clsLabel = formatClassLabel(s.class);
                const absentMsg = `Assalam-o-Alaikum Respected ${s.father}, urgent attendance alert from ${SCHOOL_INFO.name} (EMIS: ${SCHOOL_INFO.emis}), Muzaffargarh: Your child ${s.name} (${clsLabel}, Adm #${s.admNo}) is ABSENT from school today (${date}). Please inform the school office.`;
                const waURL = buildWhatsAppURL(s.phone, absentMsg);

                return (
                  <div key={`m-att-${s.id}`} className="p-3.5 space-y-2.5 bg-white rounded-lg border border-[#E2E8F0] shadow-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        {getAvatarHTML(s.photoUrl || s.photo, s.name)}
                        <div className="min-w-0">
                          <div className="font-semibold text-sm text-[#0F172A] truncate">
                            {s.name}{" "}
                            <span className="text-[11px] font-mono font-normal text-[#64748B]">
                              (Adm #{s.admNo})
                            </span>
                          </div>
                          <div className="text-[11px] text-[#64748B] truncate">
                            {clsLabel} • Father: {s.father}
                          </div>
                        </div>
                      </div>
                      <ActionsDropdown
                        items={[
                          {
                            label: "WhatsApp Absent Alert",
                            icon: <Icon name="whatsapp" className="w-3.5 h-3.5 text-emerald-600" />,
                            href: waURL,
                          },
                          {
                            label: "Mark as Present",
                            icon: <Icon name="check" className="w-3.5 h-3.5 text-emerald-600" />,
                            onClick: () => handleSetStatus(s.id, "Present"),
                          },
                          {
                            label: "Mark as Absent",
                            icon: <Icon name="alert" className="w-3.5 h-3.5 text-rose-600" />,
                            onClick: () => handleSetStatus(s.id, "Absent"),
                          },
                          {
                            label: "Mark as Leave",
                            icon: <Icon name="attendance" className="w-3.5 h-3.5 text-amber-600" />,
                            onClick: () => handleSetStatus(s.id, "Leave"),
                          },
                        ]}
                      />
                    </div>
                    <div className="grid grid-cols-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] p-1 gap-1">
                      <button
                        type="button"
                        onClick={() => handleSetStatus(s.id, "Present")}
                        className={`py-2 rounded-md text-xs font-medium transition touch-manipulation ${st === "Present"
                          ? "bg-[#16A34A] text-white shadow-xs"
                          : "text-[#64748B] hover:bg-white hover:text-[#0F172A]"
                          }`}
                      >
                        Present
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSetStatus(s.id, "Absent")}
                        className={`py-2 rounded-md text-xs font-medium transition touch-manipulation ${st === "Absent"
                          ? "bg-[#DC2626] text-white shadow-xs"
                          : "text-[#64748B] hover:bg-white hover:text-[#0F172A]"
                          }`}
                      >
                        Absent
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSetStatus(s.id, "Leave")}
                        className={`py-2 rounded-md text-xs font-medium transition touch-manipulation ${st === "Leave"
                          ? "bg-[#D97706] text-white shadow-xs"
                          : "text-[#64748B] hover:bg-white hover:text-[#0F172A]"
                          }`}
                      >
                        Leave
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Tablet & Desktop Table (>= 768px) */}
        <div className="hidden md:block overflow-x-auto overflow-y-auto overscroll-contain flex-1 min-h-0">
          <table className="w-full text-left border-collapse text-xs min-w-[600px]">
            <thead className="sticky top-0 z-10 bg-[#F8FAFC]">
              <tr className="bg-[#F8FAFC] text-[#64748B] uppercase text-[11px] border-b border-[#E2E8F0]">
                <th className="px-3.5 py-2.5 font-semibold bg-[#F8FAFC]">Student Name &amp; Father</th>
                <th className="px-3.5 py-2.5 font-semibold bg-[#F8FAFC]">Class</th>
                <th className="px-3.5 py-2.5 font-semibold bg-[#F8FAFC]">Parent Phone</th>
                <th className="px-3.5 py-2.5 font-semibold bg-[#F8FAFC] text-center">Attendance Status</th>
                <th className="px-3.5 py-2.5 font-semibold bg-[#F8FAFC] text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {activeStudents.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-[#64748B]">
                    No attendance records available. Please admit active students first.
                  </td>
                </tr>
              ) : (
                activeStudents.map((s) => {
                  const st = localDateMap[s.id] || "Present";
                  const clsLabel = formatClassLabel(s.class);
                  const absentMsg = `Assalam-o-Alaikum Respected ${s.father}, urgent attendance alert from ${SCHOOL_INFO.name} (EMIS: ${SCHOOL_INFO.emis}), Muzaffargarh: Your child ${s.name} (${clsLabel}, Adm #${s.admNo}) is ABSENT from school today (${date}). Please inform the school office.`;
                  const waURL = buildWhatsAppURL(s.phone, absentMsg);

                  return (
                    <tr key={s.id} className="hover:bg-[#F8FAFC] transition">
                      <td className="px-3.5 py-3">
                        <div className="flex items-center gap-3">
                          {getAvatarHTML(s.photoUrl || s.photo, s.name)}
                          <div>
                            <div className="font-semibold text-[#0F172A]">
                              {s.name}{" "}
                              <span className="text-[11px] font-mono font-normal text-[#64748B]">
                                (Adm #{s.admNo})
                              </span>
                            </div>
                            <div className="text-[11px] text-[#64748B]">Father: {s.father}</div>
                          </div>
                        </div>
                      </td>

                      <td className="px-3.5 py-3 font-medium text-[#0F172A]">{clsLabel}</td>

                      <td className="px-3.5 py-3 font-mono text-xs text-[#64748B]">{s.phone}</td>

                      <td className="px-3.5 py-3 text-center">
                        <div className="inline-flex rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] p-0.5 gap-1">
                          <button
                            type="button"
                            onClick={() => handleSetStatus(s.id, "Present")}
                            className={`px-2.5 sm:px-3 py-1 rounded-md text-xs font-medium transition ${st === "Present"
                              ? "bg-[#16A34A] text-white shadow-xs"
                              : "text-[#64748B] hover:bg-white hover:text-[#0F172A]"
                              }`}
                          >
                            Present
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSetStatus(s.id, "Absent")}
                            className={`px-2.5 sm:px-3 py-1 rounded-md text-xs font-medium transition ${st === "Absent"
                              ? "bg-[#DC2626] text-white shadow-xs"
                              : "text-[#64748B] hover:bg-white hover:text-[#0F172A]"
                              }`}
                          >
                            Absent
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSetStatus(s.id, "Leave")}
                            className={`px-2.5 sm:px-3 py-1 rounded-md text-xs font-medium transition ${st === "Leave"
                              ? "bg-[#D97706] text-white shadow-xs"
                              : "text-[#64748B] hover:bg-white hover:text-[#0F172A]"
                              }`}
                          >
                            Leave
                          </button>
                        </div>
                      </td>

                      <td className="px-3.5 py-3 text-right">
                        <ActionsDropdown
                          items={[
                            {
                              label: "WhatsApp Absent Alert",
                              icon: <Icon name="whatsapp" className="w-3.5 h-3.5 text-emerald-600" />,
                              href: waURL,
                            },
                            {
                              label: "Mark as Present",
                              icon: <Icon name="check" className="w-3.5 h-3.5 text-emerald-600" />,
                              onClick: () => handleSetStatus(s.id, "Present"),
                            },
                            {
                              label: "Mark as Absent",
                              icon: <Icon name="alert" className="w-3.5 h-3.5 text-rose-600" />,
                              onClick: () => handleSetStatus(s.id, "Absent"),
                            },
                            {
                              label: "Mark as Leave",
                              icon: <Icon name="attendance" className="w-3.5 h-3.5 text-amber-600" />,
                              onClick: () => handleSetStatus(s.id, "Leave"),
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
          <span>{activeStudents.length} active students in selected class register</span>
        </div>
      </div>
    </section>
  );
};

export default AttendanceView;
