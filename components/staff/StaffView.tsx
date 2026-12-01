"use client";

import React from "react";
import Icon from "@/components/ui/Icon";
import PhotoAvatar from "@/components/ui/PhotoAvatar";
import ActionsDropdown from "@/components/ui/ActionsDropdown";
import { calcTeacherNetPay, buildWhatsAppURL, buildFacultyIDCardWhatsAppMsg } from "@/lib/utils";

interface StaffViewProps {
  teachers: any[];
  onOpenStaffModal: (editTeacher?: any) => void;
  onDeleteStaff: (id: number) => void;
  onCycleAttendance: (id: number) => void;
  onTogglePayStatus: (id: number) => void;
  onViewIDCard: (teacher: any) => void;
  onViewPaySlip: (teacher: any) => void;
  onPrintPayrollSheet: () => void;
}

export const StaffView: React.FC<StaffViewProps> = ({
  teachers,
  onOpenStaffModal,
  onDeleteStaff,
  onCycleAttendance,
  onTogglePayStatus,
  onViewIDCard,
  onViewPaySlip,
  onPrintPayrollSheet,
}) => {
  return (
    <section className="tab-panel p-3.5 sm:p-6 lg:p-8 flex flex-col gap-4 sm:gap-5 max-w-[1600px] mx-auto w-full min-w-0 lg:flex-1 lg:min-h-0">
      {/* Top Header */}
      <div className="bg-white p-3.5 sm:p-5 rounded-xl shadow-xs border border-[#E2E8F0] flex-shrink-0">
        <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2 w-full">
          <button
            type="button"
            onClick={onPrintPayrollSheet}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 h-10 sm:h-9 px-3.5 rounded-lg bg-white border border-[#E2E8F0] hover:bg-[#F8FAFC] text-[#0F172A] font-medium text-xs transition whitespace-nowrap touch-manipulation"
          >
            <Icon name="print" className="w-3.5 h-3.5 text-[#64748B]" />
            <span>Print Payroll Sheet</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenStaffModal(null)}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 h-10 sm:h-9 px-3.5 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white font-medium text-xs shadow-xs transition whitespace-nowrap touch-manipulation"
          >
            <Icon name="plus" className="w-3.5 h-3.5" />
            <span>Add Teacher / Staff</span>
          </button>
        </div>
      </div>

      {/* Staff Container */}
      <div className="bg-white rounded-xl shadow-xs border border-[#E2E8F0] overflow-hidden flex flex-col max-h-[68dvh] md:max-h-[68dvh] lg:max-h-none min-h-[16rem] lg:flex-1 lg:min-h-[14rem]">
        {/* Mobile & Small Tablet Card View (< 768px) */}
        <div className="md:hidden flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain p-2.5 sm:p-3 bg-[#F8FAFC]/60">
          {teachers.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#64748B] bg-white rounded-lg border border-[#E2E8F0]">
              No faculty records available. Click &quot;+ Add Faculty Member&quot; to register staff.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
              {teachers.map((t) => {
                const pay = calcTeacherNetPay(t);
                const attBadge =
                  t.att === "Present"
                    ? "bg-green-50 text-[#16A34A] border-green-200"
                    : t.att === "Absent"
                      ? "bg-red-50 text-[#DC2626] border-red-200"
                      : "bg-amber-50 text-[#D97706] border-amber-200";

                const payBadge =
                  t.payStatus === "Paid"
                    ? "bg-green-50 text-[#16A34A] border-green-200"
                    : "bg-red-50 text-[#DC2626] border-red-200";

                return (
                  <div key={`m-staff-${t.id}`} className="p-3.5 space-y-2.5 bg-white rounded-lg border border-[#E2E8F0] shadow-xs flex flex-col justify-between">
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <PhotoAvatar
                            photoUrl={t.photoUrl}
                            photo={t.photo}
                            name={t.name}
                            imgClassName="w-10 h-10 rounded-full object-cover border border-[#E2E8F0] shadow-xs flex-shrink-0"
                            fallbackClassName="w-10 h-10 rounded-full bg-[#EFF6FF] text-[#2563EB] border border-blue-200 font-semibold flex items-center justify-center text-xs tracking-wider shadow-xs flex-shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="font-semibold text-sm text-[#0F172A] truncate">{t.name}</div>
                            <div className="text-[11px] font-mono text-[#64748B] truncate">
                              {t.empId} • {t.phone}
                            </div>
                          </div>
                        </div>
                        <ActionsDropdown
                          items={[
                            {
                              label: "View ID Card",
                              icon: <Icon name="idcard" className="w-3.5 h-3.5 text-[#2563EB]" />,
                              onClick: () => onViewIDCard(t),
                            },
                            {
                              label: "WhatsApp ID Card",
                              icon: <Icon name="whatsapp" className="w-3.5 h-3.5 text-[#16A34A]" />,
                              href: buildWhatsAppURL(t.phone, buildFacultyIDCardWhatsAppMsg(t)),
                            },
                            {
                              label: "View Pay Slip",
                              icon: <Icon name="print" className="w-3.5 h-3.5 text-[#64748B]" />,
                              onClick: () => onViewPaySlip(t),
                            },
                            {
                              label: "Edit Profile",
                              icon: <Icon name="edit" className="w-3.5 h-3.5 text-[#64748B]" />,
                              onClick: () => onOpenStaffModal(t),
                            },
                            {
                              label: `Cycle Attendance (${t.att || "Present"})`,
                              icon: <Icon name="attendance" className="w-3.5 h-3.5 text-[#2563EB]" />,
                              onClick: () => onCycleAttendance(t.id),
                            },
                            {
                              label: `Toggle Pay (${t.payStatus || "Unpaid"})`,
                              icon: <Icon name="fees" className="w-3.5 h-3.5 text-[#16A34A]" />,
                              onClick: () => onTogglePayStatus(t.id),
                            },
                            {
                              label: "Delete Faculty",
                              icon: <Icon name="trash" className="w-3.5 h-3.5 text-[#DC2626]" />,
                              danger: true,
                              confirmMessage: `Are you sure you want to delete faculty member "${t.name}"?`,
                              onClick: () => onDeleteStaff(t.id),
                            },
                          ]}
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-[11px] bg-[#F8FAFC] p-2.5 rounded-lg border border-[#E2E8F0]">
                        <div className="truncate">
                          <span className="text-[#64748B] block text-[10px]">Designation</span>
                          <strong className="font-medium text-[#0F172A]">{t.role}</strong>
                        </div>
                        <div className="truncate tabular-nums">
                          <span className="text-[#64748B] block text-[10px]">Net Monthly Pay</span>
                          <strong className="font-semibold text-[#0F172A]">
                            Rs. {pay.net.toLocaleString()}
                          </strong>
                        </div>
                        <div className="truncate font-mono text-[#64748B]">
                          CNIC: {t.cnic}
                        </div>
                        <div className="truncate tabular-nums text-[#64748B]">
                          Ded: Rs.{pay.ded.toLocaleString()}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={() => onCycleAttendance(t.id)}
                        className={`flex-1 h-8 rounded-md border text-[11px] font-medium touch-manipulation ${attBadge}`}
                      >
                        {t.att}
                      </button>
                      <button
                        type="button"
                        onClick={() => onTogglePayStatus(t.id)}
                        className={`flex-1 h-8 rounded-md border text-[11px] font-medium touch-manipulation ${payBadge}`}
                      >
                        {t.payStatus}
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
          <table className="w-full text-left border-collapse text-xs min-w-[640px]">
            <thead className="sticky top-0 z-10 bg-[#F8FAFC]">
              <tr className="bg-[#F8FAFC] text-[#64748B] uppercase text-[11px] border-b border-[#E2E8F0]">
                <th className="px-3.5 py-2.5 font-semibold bg-[#F8FAFC]">Faculty Member</th>
                <th className="px-3.5 py-2.5 font-semibold bg-[#F8FAFC]">Designation &amp; CNIC</th>
                <th className="px-3.5 py-2.5 font-semibold bg-[#F8FAFC] text-center">Attendance</th>
                <th className="px-3.5 py-2.5 font-semibold bg-[#F8FAFC]">Net Monthly Pay</th>
                <th className="px-3.5 py-2.5 font-semibold bg-[#F8FAFC] text-center">Pay Status</th>
                <th className="px-3.5 py-2.5 font-semibold bg-[#F8FAFC] text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {teachers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-[#64748B]">
                    No faculty records available. Click &quot;+ Add Faculty Member&quot; to register staff.
                  </td>
                </tr>
              ) : (
                teachers.map((t) => {
                  const pay = calcTeacherNetPay(t);
                  const attBadge =
                    t.att === "Present"
                      ? "bg-green-50 text-[#16A34A] border-green-200"
                      : t.att === "Absent"
                        ? "bg-red-50 text-[#DC2626] border-red-200"
                        : "bg-amber-50 text-[#D97706] border-amber-200";

                  const payBadge =
                    t.payStatus === "Paid"
                      ? "bg-green-50 text-[#16A34A] border-green-200"
                      : "bg-red-50 text-[#DC2626] border-red-200";

                  return (
                    <tr key={t.id} className="hover:bg-[#F8FAFC] transition">
                      <td className="px-3.5 py-3">
                        <div className="flex items-center gap-3">
                          <PhotoAvatar
                            photoUrl={t.photoUrl}
                            photo={t.photo}
                            name={t.name}
                            imgClassName="w-10 h-10 rounded-full object-cover border border-[#E2E8F0] shadow-xs flex-shrink-0"
                            fallbackClassName="w-10 h-10 rounded-full bg-[#EFF6FF] text-[#2563EB] border border-blue-200 font-semibold flex items-center justify-center text-xs tracking-wider shadow-xs flex-shrink-0"
                          />
                          <div>
                            <div className="font-semibold text-[#0F172A]">{t.name}</div>
                            <div className="text-[11px] font-mono text-[#64748B]">
                              {t.empId} • {t.phone}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="px-3.5 py-3">
                        <div className="font-medium text-[#0F172A]">{t.role}</div>
                        <div className="text-[11px] font-mono text-[#64748B]">CNIC: {t.cnic}</div>
                        {t.address && (
                          <div className="text-[11px] text-[#64748B] max-w-[200px] whitespace-normal break-words leading-snug" title={t.address}>
                            {t.address}
                          </div>
                        )}
                      </td>

                      <td className="px-3.5 py-3 text-center">
                        <button
                          type="button"
                          onClick={() => onCycleAttendance(t.id)}
                          className={`px-2.5 py-1 rounded-md border text-[11px] font-medium ${attBadge}`}
                        >
                          {t.att}
                        </button>
                        <div className="text-[10px] text-[#64748B] mt-1 tabular-nums">
                          Deductions: Rs.{pay.ded.toLocaleString()}
                        </div>
                      </td>

                      <td className="px-3.5 py-3 tabular-nums">
                        <div className="font-semibold text-[#0F172A]">
                          Rs. {pay.net.toLocaleString()}
                        </div>
                        <div className="text-[10px] text-[#64748B]">
                          Salary: {pay.basic.toLocaleString()} + {pay.allow.toLocaleString()}
                        </div>
                      </td>

                      <td className="px-3.5 py-3 text-center">
                        <button
                          type="button"
                          onClick={() => onTogglePayStatus(t.id)}
                          className={`px-2.5 py-0.5 rounded-md border text-[11px] font-medium ${payBadge}`}
                        >
                          {t.payStatus}
                        </button>
                      </td>

                      <td className="px-3.5 py-3 text-right">
                        <ActionsDropdown
                          items={[
                            {
                              label: "View ID Card",
                              icon: <Icon name="idcard" className="w-3.5 h-3.5 text-[#2563EB]" />,
                              onClick: () => onViewIDCard(t),
                            },
                            {
                              label: "WhatsApp ID Card",
                              icon: <Icon name="whatsapp" className="w-3.5 h-3.5 text-[#16A34A]" />,
                              href: buildWhatsAppURL(t.phone, buildFacultyIDCardWhatsAppMsg(t)),
                            },
                            {
                              label: "View Pay Slip",
                              icon: <Icon name="print" className="w-3.5 h-3.5 text-[#64748B]" />,
                              onClick: () => onViewPaySlip(t),
                            },
                            {
                              label: "Edit Profile",
                              icon: <Icon name="edit" className="w-3.5 h-3.5 text-[#64748B]" />,
                              onClick: () => onOpenStaffModal(t),
                            },
                            {
                              label: `Cycle Attendance (${t.att || "Present"})`,
                              icon: <Icon name="attendance" className="w-3.5 h-3.5 text-[#2563EB]" />,
                              onClick: () => onCycleAttendance(t.id),
                            },
                            {
                              label: `Toggle Pay (${t.payStatus || "Unpaid"})`,
                              icon: <Icon name="fees" className="w-3.5 h-3.5 text-[#16A34A]" />,
                              onClick: () => onTogglePayStatus(t.id),
                            },
                            {
                              label: "Delete Faculty",
                              icon: <Icon name="trash" className="w-3.5 h-3.5 text-[#DC2626]" />,
                              danger: true,
                              confirmMessage: `Are you sure you want to delete faculty member "${t.name}"?`,
                              onClick: () => onDeleteStaff(t.id),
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
          <span>{teachers.length} faculty and staff members</span>
        </div>
      </div>
    </section>
  );
};

export default StaffView;
