"use client";

import React, { useState, useEffect } from "react";
import Sidebar from "@/components/layout/Sidebar";
import Header from "@/components/layout/Header";
import DashboardView from "@/components/dashboard/DashboardView";
import StudentsView from "@/components/students/StudentsView";
import AttendanceView from "@/components/attendance/AttendanceView";
import FeesView from "@/components/fees/FeesView";
import ExamsView from "@/components/exams/ExamsView";
import IDCardStudioView from "@/components/idcards/IDCardStudioView";
import SLCView from "@/components/slc/SLCView";
import StaffView from "@/components/staff/StaffView";
import ReportsView from "@/components/reports/ReportsView";

import StudentModal from "@/components/students/StudentModal";
import PaymentModal from "@/components/fees/PaymentModal";
import StudentFeeHistoryModal from "@/components/fees/StudentFeeHistoryModal";
import ResultModal from "@/components/exams/ResultModal";
import StaffModal from "@/components/staff/StaffModal";
import DocModal from "@/components/modals/DocModal";
import Toast from "@/components/ui/Toast";
import Icon from "@/components/ui/Icon";
import PageLoadingSkeleton from "@/components/ui/PageLoadingSkeleton";

import TwinFeeReceipt from "@/components/docs/TwinFeeReceipt";
import ResultCardDMC from "@/components/docs/ResultCardDMC";
import TeacherPaySlip from "@/components/docs/TeacherPaySlip";

import {
  DEFAULT_FEE_REMINDER_TEMPLATE,
  SCHOOL_INFO,
  VALID_TABS,
  type ValidTab,
} from "@/lib/constants";
import {
  formatClassLabel,
  buildWhatsAppURL,
  buildFeeReceiptWhatsAppMsg,
  buildResultCardWhatsAppMsg,
} from "@/lib/utils";
import { export7SheetExcel } from "@/lib/excelExport";
import { printOrSavePdf } from "@/lib/exportPdf";
import {
  triggerA4Print,
  buildStudentRegisterHTML,
  buildFeeRegisterHTML,
  buildAttendanceSheetHTML,
  buildResultGazetteHTML,
  buildPayrollRegisterHTML,
  buildExecutiveSummaryHTML,
} from "@/components/docs/MasterRegisters";
import {
  getDashboardData,
  ensureCurrentFees,
  getAttendance,
  saveStudent,
  deleteStudent,
  saveAttendance,
  recordFeePayment,
  generateMonthlyFees,
  saveExamResult,
  deleteExamResult,
  saveStaff,
  deleteStaff,
  cycleStaffAttendance,
  togglePayrollStatus,
  saveStudentSLC,
  updateLogo,
  updateSignature,
  updateFeeReminderTemplate,
  updateReminderSentLog,
  StudentRecord,
  StaffRecord,
  ExamResultRecord,
  type InitModule,
} from "@/lib/api";

export interface SMSAppProps {
  initialTab?: string;
  initialSearchParams?: { [key: string]: string | string[] | undefined };
}

export default function SMSApp({ initialTab, initialSearchParams }: SMSAppProps) {
  // Determine initial active tab: prioritize initialTab prop, then fallback to dashboard
  const [activeTab, setActiveTab] = useState<string>(() => {
    if (initialTab && VALID_TABS.includes(initialTab.toLowerCase() as ValidTab)) {
      return initialTab.toLowerCase();
    }
    return "dashboard";
  });
  const [loadingModules, setLoadingModules] = useState<Record<string, boolean>>(() => ({
    [initialTab && VALID_TABS.includes(initialTab.toLowerCase() as ValidTab)
      ? initialTab.toLowerCase()
      : "dashboard"]: true,
  }));

  const [students, setStudents] = useState<any[]>([]);
  const [teachers, setTeachers] = useState<any[]>([]);
  const [examResults, setExamResults] = useState<any[]>([]);
  const [attendanceMap, setAttendanceMap] = useState<Record<string, Record<string, string>>>({});
  const [customLogo, setCustomLogo] = useState<string>("");
  const [customSign, setCustomSign] = useState<string>("");
  const [feeReminderTemplate, setFeeReminderTemplate] = useState<string>(
    DEFAULT_FEE_REMINDER_TEMPLATE
  );
  const [monthlyReminderSentLog, setMonthlyReminderSentLog] = useState<
    Record<string, Record<string, string>>
  >({});

  // Mobile drawer state
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  // Modals state
  const [isStudentModalOpen, setIsStudentModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<any>(null);

  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [payingStudent, setPayingStudent] = useState<any>(null);
  const [paymentBillingMonth, setPaymentBillingMonth] = useState<string | undefined>(undefined);

  const [isFeeHistoryModalOpen, setIsFeeHistoryModalOpen] = useState(false);
  const [historyStudent, setHistoryStudent] = useState<any>(null);

  const [isResultModalOpen, setIsResultModalOpen] = useState(false);
  const [editingResult, setEditingResult] = useState<any>(null);

  const [isStaffModalOpen, setIsStaffModalOpen] = useState(false);
  const [editingTeacher, setEditingTeacher] = useState<any>(null);
  const [slcStudentId, setSlcStudentId] = useState<number | null>(null);
  const [slcSelectKey, setSlcSelectKey] = useState(0);

  // Document modal preview state
  const [isDocModalOpen, setIsDocModalOpen] = useState(false);
  const [docModalTitle, setDocModalTitle] = useState("");
  const [docModalContent, setDocModalContent] = useState<React.ReactNode>(null);
  const [docModalExtraButton, setDocModalExtraButton] = useState<React.ReactNode>(null);

  // Toast state
  const [toastMessage, setToastMessage] = useState("");
  const [isToastVisible, setIsToastVisible] = useState(false);
  const [toastType, setToastType] = useState<"success" | "error" | "warning" | "info">("success");

  // Class filter passed across tabs (e.g. clicking class on dashboard or from URL ?class=...)
  const [studentsClassFilter, setStudentsClassFilter] = useState<string>(() => {
    if (initialSearchParams?.class && typeof initialSearchParams.class === "string") {
      return initialSearchParams.class;
    }
    return "";
  });

  const [isDbConnected, setIsDbConnected] = useState(false);
  const [isDashboardLoading, setIsDashboardLoading] = useState(true);
  const [dashboardFeeSummaryStatus, setDashboardFeeSummaryStatus] = useState<
    "loading" | "ready" | "error"
  >("loading");

  // Track loaded collections & in-flight requests to avoid redundant fetches / duplicate calls
  type LoadedCollection =
    | "studentsBasic"
    | "studentsDashboard"
    | "studentsSummary"
    | "studentsFull"
    | "teachersDashboard"
    | "teachers"
    | "exams"
    | "attendanceToday"
    | "attendanceFull"
    | "setting";
  const loadedCollections = React.useRef<Set<LoadedCollection>>(new Set());
  const inFlightLoads = React.useRef<Map<string, Promise<void>>>(new Map());
  const ensuredMonth = React.useRef("");
  const ensuringMonth = React.useRef<{ key: string; promise: Promise<void> } | null>(null);
  const attendanceLoads = React.useRef(new Map<string, Promise<Record<string, string>>>());
  const latestDataRef = React.useRef({
    students,
    teachers,
    examResults,
    attendanceMap,
  });
  latestDataRef.current = { students, teachers, examResults, attendanceMap };

  const showToast = (msg: string, type: "success" | "error" | "warning" | "info" = "success") => {
    setToastMessage(msg);
    setToastType(type);
    setIsToastVisible(true);
    setTimeout(() => {
      setIsToastVisible(false);
    }, type === "error" ? 5000 : 3200);
  };

  // Map a tab name to the module param /api/init understands
  const tabToModule = (tab: string): InitModule => {
    const map: Record<string, InitModule> = {
      dashboard: "dashboard",
      students: "students",
      attendance: "attendance",
      fees: "fees",
      results: "results",
      idcards: "idcards",
      slc: "slc",
      staff: "staff",
      excelhub: "excelhub",
    };
    return map[tab] || "dashboard";
  };

  /**
   * Merge new data returned from /api/init into React state and mark covered collections.
   */
  const mergeData = (data: any, module: InitModule) => {
    if (data.students !== undefined) {
      const previous = new Map(latestDataRef.current.students.map((s: any) => [s.id, s]));
      const nextStudents = Array.isArray(data.students)
        ? data.students.map((s: any) => ({ ...previous.get(s.id), ...s }))
        : [];
      latestDataRef.current.students = nextStudents;
      setStudents(nextStudents);
      if (module === "dashboard") {
        loadedCollections.current.add("studentsDashboard");
      } else {
        loadedCollections.current.add("studentsBasic");
      }
      if (["students", "fees", "excelhub", "all"].includes(module)) {
        loadedCollections.current.add("studentsSummary");
        loadedCollections.current.add("studentsDashboard");
      }
      if (module === "all") {
        loadedCollections.current.add("studentsFull");
      }
    }
    if (data.teachers !== undefined) {
      const previous = new Map(latestDataRef.current.teachers.map((t: any) => [t.id, t]));
      const nextTeachers = Array.isArray(data.teachers)
        ? data.teachers.map((t: any) => module === "dashboard" ? { ...previous.get(t.id), ...t } : t)
        : [];
      latestDataRef.current.teachers = nextTeachers;
      setTeachers(nextTeachers);
      loadedCollections.current.add(
        module === "dashboard" ? "teachersDashboard" : "teachers"
      );
    }
    if (data.examResults !== undefined) {
      const nextResults = Array.isArray(data.examResults) ? data.examResults : [];
      latestDataRef.current.examResults = nextResults;
      setExamResults(nextResults);
      loadedCollections.current.add("exams");
    }
    if (data.attendanceMap !== undefined && typeof data.attendanceMap === "object") {
      if (data.attendanceScope === "today") {
        const today = new Date().toISOString().slice(0, 10);
        const mergedAtt = {
          ...latestDataRef.current.attendanceMap,
          [today]: data.attendanceMap[today] || {},
          ...data.attendanceMap,
        };
        latestDataRef.current.attendanceMap = mergedAtt;
        setAttendanceMap(mergedAtt);
        loadedCollections.current.add("attendanceToday");
      } else {
        latestDataRef.current.attendanceMap = data.attendanceMap;
        setAttendanceMap(data.attendanceMap);
        loadedCollections.current.add("attendanceToday");
        loadedCollections.current.add("attendanceFull");
      }
    }
    if (data.setting !== undefined) {
      loadedCollections.current.add("setting");
      if (data.setting) {
        if (data.setting.logo) setCustomLogo(data.setting.logo);
        if (data.setting.sign) setCustomSign(data.setting.sign);
        if (data.setting.feeReminderTemplate) setFeeReminderTemplate(data.setting.feeReminderTemplate);
        if (data.setting.reminderSentLog) setMonthlyReminderSentLog(data.setting.reminderSentLog);
      }
    }
  };

  const ensureFeesForMonth = () => {
    const now = new Date();
    const key = now.getFullYear() + "-" + (now.getMonth() + 1);
    if (ensuredMonth.current === key) return Promise.resolve();
    if (ensuringMonth.current?.key === key) return ensuringMonth.current.promise;
    const promise = ensureCurrentFees().then(() => {
      ensuredMonth.current = key;
    }).finally(() => {
      if (ensuringMonth.current?.key === key) ensuringMonth.current = null;
    });
    ensuringMonth.current = { key, promise };
    return promise;
  };

  const loadAttendanceDate = (date: string): Promise<Record<string, string>> => {
    if (Object.prototype.hasOwnProperty.call(latestDataRef.current.attendanceMap, date)) {
      return Promise.resolve(latestDataRef.current.attendanceMap[date]);
    }
    if (loadedCollections.current.has("attendanceFull")) return Promise.resolve({});
    const pending = attendanceLoads.current.get(date);
    if (pending) return pending;
    const request = getAttendance(date).then((records) => {
      const map: Record<string, string> = {};
      for (const record of records) map[String(record.studentId)] = record.status;
      latestDataRef.current.attendanceMap = { ...latestDataRef.current.attendanceMap, [date]: map };
      setAttendanceMap(prev => ({ ...prev, [date]: map }));
      return map;
    }).finally(() => attendanceLoads.current.delete(date));
    attendanceLoads.current.set(date, request);
    return request;
  };

  /**
   * Compute missing collections for a module and fetch ONLY what is not yet loaded.
   * Deduplicates concurrent identical requests (e.g. React StrictMode double mount / fast tab clicks).
   */
  const loadModule = async (module: InitModule, force = false, showErrorToast = true) => {
    const loaded = loadedCollections.current;
    const needsStudentsFull = module === "all";
    const needsStudentsSummary = ["dashboard", "students", "fees", "excelhub"].includes(module);
    const needsStudentsAny =
      needsStudentsFull ||
      needsStudentsSummary ||
      ["attendance", "results", "idcards", "slc"].includes(module);
    const needsTeachers = ["dashboard", "staff", "idcards", "excelhub", "all"].includes(module);
    const needsExams = ["results", "excelhub", "all"].includes(module);
    const needsAttFull = ["excelhub", "all"].includes(module);
    const needsAttToday = module === "dashboard" || module === "attendance";
    const needsSetting = !loaded.has("setting");

    const hasRequiredStudents = !needsStudentsAny
      ? true
      : needsStudentsFull
        ? loaded.has("studentsFull")
        : needsStudentsSummary
          ? module === "dashboard"
            ? loaded.has("studentsDashboard") || loaded.has("studentsSummary")
            : loaded.has("studentsSummary")
          : loaded.has("studentsBasic");
    const hasRequiredTeachers =
      !needsTeachers ||
      (module === "dashboard"
        ? loaded.has("teachersDashboard") || loaded.has("teachers")
        : loaded.has("teachers"));
    const hasRequiredExams = !needsExams || loaded.has("exams");
    const hasRequiredAtt = needsAttFull
      ? loaded.has("attendanceFull")
      : needsAttToday
        ? loaded.has("attendanceToday")
        : true;

    const now = new Date();
    const monthKey = now.getFullYear() + "-" + (now.getMonth() + 1);
    const needsMonthRefresh = (module === "dashboard" || module === "fees" || module === "all") &&
      ensuredMonth.current !== monthKey;

    if (!force && !needsMonthRefresh && hasRequiredStudents && hasRequiredTeachers && hasRequiredExams && hasRequiredAtt && !needsSetting) {
      setLoadingModules((current) => ({ ...current, [module]: false }));
      if (module === "dashboard") {
        setIsDashboardLoading(false);
        setDashboardFeeSummaryStatus("ready");
      }
      return;
    }

    setLoadingModules((current) => ({ ...current, [module]: true }));
    const skipStudents = !force && !needsMonthRefresh && hasRequiredStudents;
    const skipTeachers = !force && hasRequiredTeachers;
    const withSetting = force ? module === "all" || needsSetting : needsSetting;
    const dedupKey = `${module}|${skipStudents ? 1 : 0}|${skipTeachers ? 1 : 0}|${withSetting ? 1 : 0}|${force ? 1 : 0}`;

    const existingPromise = inFlightLoads.current.get(dedupKey);
    if (existingPromise) {
      return existingPromise;
    }

    const reqPromise = (async () => {
      if (module === "dashboard") {
        if (!skipStudents) setIsDashboardLoading(true);
        if (!skipStudents) {
          setDashboardFeeSummaryStatus("loading");
        }
      }
      try {
        let feeCheckFailed = false;
        if (module === "dashboard" || module === "fees" || module === "all") {
          try {
            await ensureFeesForMonth();
          } catch (err) {
            if (module !== "dashboard") throw err;
            feeCheckFailed = true;
          }
        }
        const data = await getDashboardData(module, {
          skipStudents,
          skipTeachers,
          skipFeeSummary: false,
          withSetting,
          attendanceScope: module === "dashboard" || module === "attendance" ? "today" : "all",
        });
        setIsDbConnected(true);
        mergeData(data, module);
        if (module === "dashboard") {
          setIsDashboardLoading(false);
          setDashboardFeeSummaryStatus(feeCheckFailed ? "error" : "ready");
        }
      } catch (err: any) {
        setIsDbConnected(false);
        if (module === "dashboard") {
          setIsDashboardLoading(false);
          setDashboardFeeSummaryStatus("error");
        }
        const errorMsg = err.message || "Could not connect to PostgreSQL database.";
        if (showErrorToast) showToast(`Database error: ${errorMsg}`, "error");
      } finally {
        setLoadingModules((current) => ({ ...current, [module]: false }));
        inFlightLoads.current.delete(dedupKey);
      }
    })();

    inFlightLoads.current.set(dedupKey, reqPromise);
    return reqPromise;
  };

  // Initial mount: resolve actual starting tab synchronously (URL -> ?tab -> localStorage)
  // before making ONE single /api/init call, and listen to browser back/forward history.
  useEffect(() => {
    const resolveTabFromLocation = () => {
      if (typeof window === "undefined") return activeTab;
      const pathSegment = window.location.pathname.replace(/^\//, "").split("/")[0].toLowerCase();
      const params = new URLSearchParams(window.location.search);
      const tabParam = params.get("tab")?.toLowerCase();
      const classParam = params.get("class");

      let resolvedTab = "";
      if (pathSegment && VALID_TABS.includes(pathSegment as ValidTab)) {
        resolvedTab = pathSegment;
      } else if (tabParam && VALID_TABS.includes(tabParam as ValidTab)) {
        resolvedTab = tabParam;
      } else {
        const savedTab = localStorage.getItem("bs_sms_active_tab");
        if (savedTab && VALID_TABS.includes(savedTab as ValidTab)) {
          resolvedTab = savedTab;
        }
      }

      if (classParam) {
        setStudentsClassFilter(classParam);
      }
      return resolvedTab || activeTab;
    };

    const startingTab = resolveTabFromLocation();
    if (startingTab !== activeTab) {
      setActiveTab(startingTab);
    }
    loadModule(tabToModule(startingTab), false, true);

    const handlePopState = () => {
      const nextTab = resolveTabFromLocation();
      setActiveTab(nextTab);
      loadModule(tabToModule(nextTab), false, false);
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Universal tab switcher that preserves URL routing and browser history
  const switchTab = (tab: string, extraFilter?: string) => {
    const normalizedTab = VALID_TABS.includes(tab.toLowerCase() as ValidTab)
      ? tab.toLowerCase()
      : "dashboard";

    setActiveTab(normalizedTab);
    localStorage.setItem("bs_sms_active_tab", normalizedTab);

    if (extraFilter !== undefined) {
      setStudentsClassFilter(extraFilter);
    } else if (normalizedTab !== "students") {
      setStudentsClassFilter("");
    }
    setIsMobileSidebarOpen(false);

    // Update browser URL without full reload, preserving search params where applicable
    if (typeof window !== "undefined") {
      const targetPath = normalizedTab === "dashboard" ? "/" : `/${normalizedTab}`;
      const url = new URL(window.location.origin + targetPath);
      if (extraFilter) {
        url.searchParams.set("class", extraFilter);
      }
      window.history.pushState(null, "", url.pathname + url.search);
    }

    // Lazy-load only the missing collections for this tab
    const module = tabToModule(normalizedTab);
    loadModule(module, false, false);
  };

  // Tab titles
  const tabTitles: Record<string, string> = {
    dashboard: "Dashboard & Class-Wise Summary",
    students: "Students Directory",
    attendance: "Daily Student Attendance",
    fees: "Fee Ledger & Twin-Copy Receipts",
    results: "Exams & DMC Result Cards",
    idcards: "Student & Faculty ID Card Studio",
    slc: "School Leaving Certificate Studio",
    staff: "Faculty & Staff Payroll",
    excelhub: "Excel & Master Registers Hub",
  };

  const handleStudentPhotoRemoved = (studentId: number) => {
    setStudents((prev) =>
      prev.map((s) => (s.id === studentId ? { ...s, photo: null, photoUrl: null } : s))
    );
    setEditingStudent((prev: any) =>
      prev && prev.id === studentId ? { ...prev, photo: null, photoUrl: null } : prev
    );
  };

  const handleTeacherPhotoRemoved = (teacherId: number) => {
    setTeachers((prev) =>
      prev.map((t) => (t.id === teacherId ? { ...t, photo: null, photoUrl: null } : t))
    );
    setEditingTeacher((prev: any) =>
      prev && prev.id === teacherId ? { ...prev, photo: null, photoUrl: null } : prev
    );
  };

  // Student CRUD handlers
  const handleSaveStudent = async (data: any) => {
    try {
      const saved = await saveStudent(data);
      // Update state directly from the mutation response — no full re-fetch needed
      setStudents((prev) => {
        const idx = prev.findIndex((s) => s.id === saved.id);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = saved;
          return next;
        }
        return [saved, ...prev];
      });
      showToast(data.id ? "Student updated successfully." : "New student admitted and saved to database!", "success");
    } catch (err: any) {
      if (!err.message?.includes("Failed to save student record.") && !err.message?.includes("exists")) {
        showToast(`Error saving student: ${err.message || "Could not reach the database."}`, "error");
      }
      throw err;
    }
  };

  const handleDeleteStudent = async (id: number) => {
    try {
      await deleteStudent(id);
      setStudents((prev) => prev.filter((s) => s.id !== id));
      showToast("Student deleted from database.", "success");
    } catch (err: any) {
      showToast(`Error deleting student: ${err.message || "Could not reach the database."}`, "error");
    }
  };

  // Attendance handler
  const handleSaveAttendance = async (date: string, mapForDate: Record<string, string>) => {
    try {
      await saveAttendance(date, mapForDate);
      // Merge only the saved date into the existing attendance map
      setAttendanceMap((prev) => ({ ...prev, [date]: { ...(prev[date] || {}), ...mapForDate } }));
      showToast(`Attendance saved for ${date} in database.`, "success");
    } catch (err: any) {
      showToast(`Attendance save failed: ${err.message || "Could not reach the database."}`, "error");
    }
  };

  // Payment handler
  const handleSavePayment = async (data: any) => {
    const s = students.find((item) => item.id === data.studentId);
    if (!s) {
      showToast("Selected student not found in database.", "error");
      return;
    }

    try {
      const res = await recordFeePayment({
        studentId: data.studentId,
        billingMonth: data.billingMonth,
        amount: data.amount,
        adj: data.adj,
        payDate: data.date,
        payMethod: data.method,
        payRemarks: data.remarks,
      });

      // Update the affected student in state directly from the response
      const updatedStudent = {
        ...s,
        ...(res.student || {}),
        monthlyFees: res.monthlyFees || s.monthlyFees,
        feeSummary: res.feeSummary || s.feeSummary,
        feePayments: res.payment
          ? [res.payment, ...(Array.isArray(s.feePayments) ? s.feePayments : [])]
          : s.feePayments,
      };
      setStudents((prev) =>
        prev.map((item) => (item.id === data.studentId ? updatedStudent : item))
      );

      showToast(
        res.payment
          ? "Payment recorded and allocated oldest-first!"
          : "Fee adjustment applied successfully!",
        "success"
      );
      handleViewFeeReceipt(updatedStudent, res.payment || undefined, data.billingMonth);
    } catch (err: any) {
      if (!err.message?.includes("Failed to record fee payment.")) {
        showToast(`Fee payment failed: ${err.message || "Could not reach the database."}`, "error");
      }
      throw err;
    }
  };

  // Monthly fee generation handler
  const handleGenerateMonthFees = async (billingMonth: string) => {
    try {
      const res = await generateMonthlyFees({ billingMonth });
      // After bulk fee generation, refresh the fees module to get updated monthlyFees/feeSummary
      await loadModule("fees", true, false);
      if (res.generatedCount > 0 || res.settledFromAdvanceCount > 0) {
        showToast(
          `Generated ${res.generatedCount} fee record(s) for ${res.billingMonth}${res.settledFromAdvanceCount > 0
            ? ` (${res.settledFromAdvanceCount} settled from advance credit)`
            : ""
          }.`,
          "success"
        );
      } else {
        showToast(`All active student fees for ${res.billingMonth} are already generated.`, "info");
      }
    } catch (err: any) {
      showToast(`Monthly fee generation failed: ${err?.message || "Database error."}`, "error");
    }
  };

  // Fee receipt preview handler
  const handleViewFeeReceipt = (student: any, payment?: any, billingMonth?: string) => {
    setDocModalTitle(`Fee Receipt — ${student.name} (Adm #${student.admNo})`);
    setDocModalContent(
      <TwinFeeReceipt
        student={student}
        payment={payment}
        billingMonth={billingMonth}
        customLogo={customLogo}
        customSign={customSign}
      />
    );
    setDocModalExtraButton(
      <a
        href={buildWhatsAppURL(
          student.phone,
          buildFeeReceiptWhatsAppMsg(student, payment, billingMonth)
        )}
        target="_blank"
        rel="noopener noreferrer"
        className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs inline-flex items-center gap-1.5 shadow-sm transition"
      >
        <Icon name="whatsapp" className="w-3.5 h-3.5" />
        <span>WhatsApp Fee Receipt</span>
      </a>
    );
    setIsDocModalOpen(true);
  };

  // Result CRUD handlers
  const handleSaveResult = async (data: any) => {
    try {
      const saved = await saveExamResult(data);
      setExamResults((prev) => {
        const idx = prev.findIndex((r) => r.id === saved.id);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = saved;
          return next;
        }
        return [saved, ...prev];
      });
      showToast(data.id ? "Exam result updated in database." : "Exam marks saved to database!", "success");
      if (saved) {
        handleViewDMC(saved);
      }
    } catch (err: any) {
      if (!err.message?.includes("Failed to save exam result.")) {
        showToast(`Error saving result: ${err.message || "Could not reach the database."}`, "error");
      }
      throw err;
    }
  };

  const handleDeleteResult = async (id: number) => {
    try {
      await deleteExamResult(id);
      setExamResults((prev) => prev.filter((r) => r.id !== id));
      showToast("Exam record deleted from database.", "success");
    } catch (err: any) {
      showToast(`Error deleting result: ${err.message || "Could not reach the database."}`, "error");
    }
  };

  const handleViewDMC = (result: any) => {
    const s = students.find((item) => item.id === result.studentId);
    if (!s) return;
    setDocModalTitle(`Result Card (DMC) — ${s.name} (${result.term})`);
    setDocModalContent(
      <ResultCardDMC
        result={result}
        student={s}
        customLogo={customLogo}
        customSign={customSign}
      />
    );
    setDocModalExtraButton(
      <a
        href={buildWhatsAppURL(
          s.phone,
          buildResultCardWhatsAppMsg(s, result)
        )}
        target="_blank"
        rel="noopener noreferrer"
        className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs inline-flex items-center gap-1.5 shadow-sm transition"
      >
        <Icon name="whatsapp" className="w-3.5 h-3.5" />
        <span>WhatsApp DMC Result</span>
      </a>
    );
    setIsDocModalOpen(true);
  };

  // Staff CRUD handlers
  const handleSaveTeacher = async (data: any) => {
    try {
      const saved = await saveStaff(data);
      setTeachers((prev) => {
        const idx = prev.findIndex((t) => t.id === saved.id);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = saved;
          return next;
        }
        return [...prev, saved];
      });
      showToast(data.id ? "Faculty profile updated in database." : "New faculty member saved to database!", "success");
    } catch (err: any) {
      if (!err.message?.includes("Failed to save faculty record.")) {
        showToast(`Error saving faculty: ${err.message || "Could not reach the database."}`, "error");
      }
      throw err;
    }
  };

  const handleDeleteStaff = async (id: number) => {
    try {
      await deleteStaff(id);
      setTeachers((prev) => prev.filter((t) => t.id !== id));
      showToast("Faculty member removed from database.", "success");
    } catch (err: any) {
      showToast(`Error removing faculty: ${err.message || "Could not reach the database."}`, "error");
    }
  };

  const handleCycleAttendance = async (id: number) => {
    const t = teachers.find((item) => item.id === id);
    if (!t) return;
    try {
      const saved = await cycleStaffAttendance(t);
      setTeachers((prev) => prev.map((item) => (item.id === id ? saved : item)));
      showToast(`Attendance updated for ${t.name}.`, "success");
    } catch (err: any) {
      showToast(`Attendance update failed: ${err.message || "Could not reach the database."}`, "error");
    }
  };

  const handleTogglePayStatus = async (id: number) => {
    const t = teachers.find((item) => item.id === id);
    if (!t) return;
    try {
      const saved = await togglePayrollStatus(t);
      setTeachers((prev) => prev.map((item) => (item.id === id ? saved : item)));
      showToast(`Salary payment status updated for ${t.name}.`, "success");
    } catch (err: any) {
      showToast(`Pay status update failed: ${err.message || "Could not reach the database."}`, "error");
    }
  };

  const handleViewPaySlip = (teacher: any) => {
    setDocModalTitle(`Salary Pay Slip — ${teacher.name} (${teacher.empId})`);
    setDocModalContent(
      <TeacherPaySlip teacher={teacher} customLogo={customLogo} customSign={customSign} />
    );
    setDocModalExtraButton(
      <a
        href={buildWhatsAppURL(
          teacher.phone,
          `Assalam-o-Alaikum ${teacher.name}, your monthly salary slip from ${SCHOOL_INFO.name} has been processed.`
        )}
        target="_blank"
        rel="noopener noreferrer"
        className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs inline-block"
      >
        WhatsApp Slip
      </a>
    );
    setIsDocModalOpen(true);
  };

  // School Leaving Certificate (SLC) save handler
  const handleSaveSLC = async (studentId: number, slcData: any) => {
    const s = students.find((item) => item.id === studentId);
    if (!s) {
      showToast("Selected student not found in database.", "error");
      return;
    }
    try {
      const saved = await saveStudentSLC(s, slcData);
      setStudents((prev) =>
        prev.map((item) => (item.id === studentId ? { ...item, ...saved } : item))
      );
      showToast("SLC details saved to database.", "success");
    } catch (err: any) {
      showToast(`SLC save failed: ${err.message || "Could not reach the database."}`, "error");
    }
  };

  // Document modal print & PDF save handler
  const handlePrintModalDoc = () => {
    const el = document.querySelector(".doc-modal-body");
    const filename = `${docModalTitle.replace(/[^a-zA-Z0-9_-]/g, "_")}.pdf`;
    if (el) {
      printOrSavePdf(el.innerHTML, filename);
    } else {
      window.print();
    }
  };

  const handleSaveModalDocPdf = () => {
    handlePrintModalDoc();
  };

  // Master Registers printing handlers
  const handlePrintStudentRegister = async () => {
    await loadModule("students");
    triggerA4Print(buildStudentRegisterHTML(latestDataRef.current.students));
  };

  const handlePrintFeeRegister = async (filters?: {
    billingMonth?: string;
    classFilter?: string;
    statusFilter?: string;
  }) => {
    await loadModule("fees");
    triggerA4Print(buildFeeRegisterHTML(latestDataRef.current.students, filters));
  };

  const handlePrintAttendanceSheet = (filters?: { date?: string; classFilter?: string }) => {
    triggerA4Print(
      buildAttendanceSheetHTML(students, attendanceMap, filters?.date, filters?.classFilter)
    );
  };

  const handlePrintResultGazette = (filters?: { classFilter?: string; termFilter?: string }) => {
    triggerA4Print(buildResultGazetteHTML(examResults, students, filters));
  };

  const handlePrintPayrollRegister = () => {
    triggerA4Print(buildPayrollRegisterHTML(teachers));
  };

  const handlePrintExecutiveSummary = async () => {
    await loadModule("students");
    await loadModule("staff");
    triggerA4Print(buildExecutiveSummaryHTML(latestDataRef.current.students, latestDataRef.current.teachers));
  };

  // Excel and JSON backup (ensure all collections are loaded if invoked before visiting every tab)
  const handleExportExcel = async () => {
    await loadModule("excelhub", false, false);
    const cur = latestDataRef.current;
    export7SheetExcel(cur.students, cur.attendanceMap, cur.examResults, cur.teachers);
    showToast("7-Sheet Excel workbook downloaded!");
  };

  const handleExportJSON = async () => {
    await loadModule("all", false, false);
    const cur = latestDataRef.current;
    const data = {
      version: 8,
      exportedAt: new Date().toISOString(),
      school: SCHOOL_INFO,
      students: cur.students,
      teachers: cur.teachers,
      examResults: cur.examResults,
      attendanceMap: cur.attendanceMap,
      feeReminderTemplate,
      monthlyReminderSentLog,
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `BrightStars_Backup_${new Date().toISOString().split("T")[0]}.json`;
    a.click();
    showToast("JSON backup downloaded!");
  };

  const handleImportJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const data = JSON.parse(ev.target?.result as string);
        if (data.students) setStudents(data.students);
        if (data.teachers) setTeachers(data.teachers);
        if (data.examResults) setExamResults(data.examResults);
        if (data.attendanceMap) setAttendanceMap(data.attendanceMap);
        showToast("Backup restored successfully!");
      } catch (err) {
        showToast("Invalid backup file format.", "error");
      }
    };
    reader.readAsText(file);
  };

  const isActivePageLoading = loadingModules[tabToModule(activeTab)] || false;

  return (
    <div className="min-h-dvh lg:h-dvh w-full flex flex-col lg:flex-row bg-[#F8FAFC] text-[#0F172A] antialiased overflow-x-hidden lg:overflow-hidden">
      {/* Sidebar Navigation - Fixed height on desktop */}
      <Sidebar
        activeTab={activeTab}
        onTabChange={(tab) => switchTab(tab)}
        onAdmitClick={() => {
          setEditingStudent(null);
          setIsStudentModalOpen(true);
        }}
        onBackupClick={handleExportExcel}
        customLogo={customLogo}
        customSign={customSign}
        onLogoUpload={(url) => {
          setCustomLogo(url);
          showToast("Logo updated!");
          updateLogo(url).catch(console.error);
        }}
        onSignUpload={(url) => {
          setCustomSign(url);
          showToast("Principal Signature updated!");
          updateSignature(url).catch(console.error);
        }}
        isSaved={isDbConnected}
        isOpenOnMobile={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
      />

      {/* Main Workspace - Scrollable content area with sticky header */}
      <main className="flex-1 flex flex-col w-full min-w-0 overflow-x-hidden min-h-dvh lg:h-full lg:overflow-hidden">
        <Header
          pageTitle={tabTitles[activeTab] || "School Management System"}
          onExportExcel={handleExportExcel}
          onPrintRegisters={() => switchTab("excelhub")}
          onAdmitStudent={() => {
            setEditingStudent(null);
            setIsStudentModalOpen(true);
          }}
          onToggleMobileMenu={() => setIsMobileSidebarOpen(!isMobileSidebarOpen)}
          customLogo={customLogo}
        />

        {/* Viewport Content Panel */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden w-full min-w-0 min-h-0 flex flex-col">
          {activeTab !== "dashboard" && isActivePageLoading ? (
            <PageLoadingSkeleton />
          ) : (
            <>
          {/* Tab 1: Dashboard */}
          {activeTab === "dashboard" && (
            <DashboardView
              students={students}
              teachers={teachers}
              attendanceMap={attendanceMap}
              isLoading={isDashboardLoading}
              feeSummaryStatus={dashboardFeeSummaryStatus}
              onAdmitClick={() => {
                setEditingStudent(null);
                setIsStudentModalOpen(true);
              }}
              onEnterMarksClick={() => {
                setEditingResult(null);
                setIsResultModalOpen(true);
              }}
              onPrintSummary={handlePrintExecutiveSummary}
              onPrintStudentRegister={handlePrintStudentRegister}
              onPrintFeeRegister={() => handlePrintFeeRegister()}
              onTabSwitch={(tab, filterClass) => {
                switchTab(tab, filterClass);
              }}

              customLogo={customLogo}
            />
          )}

          {/* Tab 2: Students */}
          {activeTab === "students" && (
            <StudentsView
              students={students}
              onAdmitClick={() => {
                setEditingStudent(null);
                setIsStudentModalOpen(true);
              }}
              onEditStudent={(s) => {
                setEditingStudent(s);
                setIsStudentModalOpen(true);
              }}
              onDeleteStudent={handleDeleteStudent}
              onViewIDCard={() => switchTab("idcards")}
              onViewResult={async (s) => {
                await loadModule("results", false, false);
                const res = latestDataRef.current.examResults.find((r) => r.studentId === s.id);
                if (res) handleViewDMC(res);
                else {
                  setEditingResult({ studentId: s.id });
                  setIsResultModalOpen(true);
                }
              }}
              onViewSLC={(s) => {
                setSlcStudentId(s.id);
                setSlcSelectKey((k) => k + 1);
                switchTab("slc");
              }}
              initialClassFilter={studentsClassFilter}
            />
          )}

          {/* Tab 3: Attendance */}
          {activeTab === "attendance" && (
            <AttendanceView
              students={students}
              attendanceMap={attendanceMap}
              onSaveAttendance={handleSaveAttendance}
              onLoadDate={loadAttendanceDate}
              onPrintSheet={handlePrintAttendanceSheet}
              onShowToast={showToast}
            />
          )}

          {/* Tab 4: Fees */}
          {activeTab === "fees" && (
            <FeesView
              students={students}
              onOpenPaymentModal={(s, billingMonth) => {
                setPayingStudent(s);
                setPaymentBillingMonth(billingMonth);
                setIsPaymentModalOpen(true);
              }}
              onOpenFeeHistoryModal={(s) => {
                setHistoryStudent(s);
                setIsFeeHistoryModalOpen(true);
              }}
              onViewFeeReceipt={handleViewFeeReceipt}
              onGenerateMonthFees={handleGenerateMonthFees}
              onPrintFeeRegister={handlePrintFeeRegister}
              onShowToast={showToast}
              feeReminderTemplate={feeReminderTemplate}
              onUpdateTemplate={(tpl) => {
                setFeeReminderTemplate(tpl);
                updateFeeReminderTemplate(tpl).catch(console.error);
              }}
              monthlyReminderSentLog={monthlyReminderSentLog}
              onMarkReminderSent={(month, stuId) => {
                const updatedLog = {
                  ...monthlyReminderSentLog,
                  [month]: { ...(monthlyReminderSentLog[month] || {}), [stuId]: new Date().toISOString() },
                };
                setMonthlyReminderSentLog(updatedLog);
                updateReminderSentLog(updatedLog).catch(console.error);
              }}
              onResetMonthSentLog={(month) => {
                const updatedLog = { ...monthlyReminderSentLog };
                delete updatedLog[month];
                setMonthlyReminderSentLog(updatedLog);
                updateReminderSentLog(updatedLog).catch(console.error);
              }}
            />
          )}

          {/* Tab 5: Results */}
          {activeTab === "results" && (
            <ExamsView
              examResults={examResults}
              students={students}
              onOpenResultModal={(editRes) => {
                setEditingResult(editRes);
                setIsResultModalOpen(true);
              }}
              onViewDMC={handleViewDMC}
              onDeleteResult={handleDeleteResult}
              onPrintGazette={handlePrintResultGazette}
            />
          )}

          {/* Tab 6: ID Cards */}
          {activeTab === "idcards" && (
            <IDCardStudioView
              students={students}
              teachers={teachers}
              onPrintBatch={() => {
                window.print();
              }}
              customLogo={customLogo}
              customSign={customSign}
            />
          )}

          {/* Tab 7: SLC */}
          {activeTab === "slc" && (
            <SLCView
              students={students}
              initialStudentId={slcStudentId}
              initialSelectKey={slcSelectKey}
              onSaveSLC={handleSaveSLC}
              onShowToast={showToast}
              customLogo={customLogo}
              customSign={customSign}
            />
          )}

          {/* Tab 8: Staff */}
          {activeTab === "staff" && (
            <StaffView
              teachers={teachers}
              onOpenStaffModal={(t) => {
                setEditingTeacher(t);
                setIsStaffModalOpen(true);
              }}
              onDeleteStaff={handleDeleteStaff}
              onCycleAttendance={handleCycleAttendance}
              onTogglePayStatus={handleTogglePayStatus}
              onViewIDCard={() => switchTab("idcards")}
              onViewPaySlip={handleViewPaySlip}
              onPrintPayrollSheet={handlePrintPayrollRegister}
            />
          )}

          {/* Tab 9: Excel Hub */}
          {activeTab === "excelhub" && (
            <ReportsView
              onExportExcel={handleExportExcel}
              onExportJSON={handleExportJSON}
              onImportJSON={handleImportJSON}
              onPrintStudentRegister={handlePrintStudentRegister}
              onPrintFeeRegister={() => handlePrintFeeRegister()}
              onPrintAttendanceSheet={() => handlePrintAttendanceSheet()}
              onPrintResultGazette={() => handlePrintResultGazette()}
              onPrintPayrollRegister={handlePrintPayrollRegister}
              onPrintExecutiveSummary={handlePrintExecutiveSummary}
            />
          )}
            </>
          )}
        </div>
      </main>

      {/* Student Admission & Edit Modal */}
      <StudentModal
        isOpen={isStudentModalOpen}
        onClose={() => setIsStudentModalOpen(false)}
        onSave={handleSaveStudent}
        onPhotoRemoved={handleStudentPhotoRemoved}
        editStudent={editingStudent}
        allStudents={students}
      />

      {/* Record Fee Payment Modal */}
      <PaymentModal
        isOpen={isPaymentModalOpen}
        onClose={() => setIsPaymentModalOpen(false)}
        onSavePayment={handleSavePayment}
        student={payingStudent}
        selectedBillingMonth={paymentBillingMonth}
      />

      {/* Student Fee History & Ledger Modal */}
      <StudentFeeHistoryModal
        isOpen={isFeeHistoryModalOpen}
        onClose={() => setIsFeeHistoryModalOpen(false)}
        student={historyStudent}
        onOpenPaymentModal={(s) => {
          setPayingStudent(s);
          setPaymentBillingMonth(undefined);
          setIsPaymentModalOpen(true);
        }}
        onViewPaymentReceipt={(s, payment) => handleViewFeeReceipt(s, payment)}
      />

      {/* Exam Marks Entry Modal */}
      <ResultModal
        isOpen={isResultModalOpen}
        onClose={() => setIsResultModalOpen(false)}
        onSaveResult={handleSaveResult}
        editResult={editingResult}
        students={students}
      />

      {/* Faculty Add & Edit Modal */}
      <StaffModal
        isOpen={isStaffModalOpen}
        onClose={() => setIsStaffModalOpen(false)}
        onSaveTeacher={handleSaveTeacher}
        onPhotoRemoved={handleTeacherPhotoRemoved}
        editTeacher={editingTeacher}
        allTeachers={teachers}
      />

      {/* Universal Document Preview Modal */}
      <DocModal
        isOpen={isDocModalOpen}
        onClose={() => setIsDocModalOpen(false)}
        title={docModalTitle}
        onPrint={handlePrintModalDoc}
        onSavePdf={handleSaveModalDocPdf}
        extraLeftButton={docModalExtraButton}
      >
        <div className="doc-modal-body">{docModalContent}</div>
      </DocModal>

      {/* Operational Toast */}
      <Toast message={toastMessage} isVisible={isToastVisible} type={toastType} />
    </div>
  );
}
