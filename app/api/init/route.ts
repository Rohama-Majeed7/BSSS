import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { handlePrismaError, logApiError } from "@/lib/prismaError";
import { getStudentPhotoUrl, getTeacherPhotoUrl } from "@/lib/storage";
import { getCachedSchoolSetting } from "@/lib/settings-cache";
import {
  fetchFlatFeeLedgers,
  fetchFlatFeeSummaries,
  mergeFeeLedgersOntoStudents,
  mergeFeeSummariesOntoStudents,
} from "@/lib/fees";

export const dynamic = "force-dynamic";

// Fields shared across all modules — selective projection
const STUDENT_LIST_SELECT = {
  id: true,
  admNo: true,
  receiptNo: true,
  name: true,
  father: true,
  fatherCnic: true,
  class: true,
  gender: true,
  dob: true,
  bform: true,
  phone: true,
  fee: true,
  adj: true,
  paid: true,
  advanceBalance: true,
  payDate: true,
  payMethod: true,
  payRemarks: true,
  address: true,
  status: true,
  admClass: true,
  admDate: true,
  leaveClass: true,
  leaveDate: true,
  conduct: true,
  leaveReason: true,
  photo: true,
  createdAt: true,
  updatedAt: true,
} as const;

const DASHBOARD_STUDENT_SELECT = {
  id: true, admNo: true, name: true, class: true, dob: true, status: true,
  fee: true, adj: true, paid: true, advanceBalance: true,
} as const;

const TEACHER_LIST_SELECT = {
  id: true,
  empId: true,
  name: true,
  role: true,
  cnic: true,
  phone: true,
  address: true,
  basic: true,
  allowance: true,
  deduction: true,
  att: true,
  payStatus: true,
  photo: true,
  createdAt: true,
  updatedAt: true,
} as const;

const DASHBOARD_TEACHER_SELECT = {
  id: true, att: true, basic: true, allowance: true, deduction: true,
} as const;

export async function GET(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json(
        { ok: false, error: "Unauthorized", hasDbData: false },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(req.url);
    const module = (searchParams.get("module") || "dashboard").toLowerCase().trim();
    const skipStudents = searchParams.get("skipStudents") === "1";
    const skipTeachers = searchParams.get("skipTeachers") === "1";
    const skipFeeSummary = searchParams.get("skipFeeSummary") === "1";
    const withSettingParam = searchParams.get("withSetting");
    const attendanceScopeParam = searchParams.get("attendanceScope");

    // Init is read-only. Fee generation uses the dedicated endpoint.
    const feeGeneration = { generatedCount: 0, currentBillingMonth: "" };

    const needsStudents =
      !skipStudents &&
      (module === "all" ||
        ["dashboard", "students", "fees", "attendance", "results", "idcards", "slc", "excelhub"].includes(module));
    const needsTeachers =
      !skipTeachers &&
      (module === "all" || ["dashboard", "staff", "idcards", "excelhub"].includes(module));
    const needsExams =
      module === "all" || ["results", "excelhub"].includes(module);
    const needsAttendance =
      module === "all" || ["attendance", "dashboard", "excelhub"].includes(module);
    const attendanceScope =
      attendanceScopeParam || (module === "dashboard" || module === "attendance" ? "today" : "all");
    const todayISO = new Date().toISOString().split("T")[0];

    const needsSetting =
      withSettingParam === "1"
        ? true
        : withSettingParam === "0"
          ? false
          : module === "all" || module === "dashboard";

    const feeDepth: "full" | "summary" | "none" = !needsStudents || skipFeeSummary
      ? "none"
      : module === "all"
        ? "full"
        : ["dashboard", "students", "fees", "excelhub"].includes(module)
          ? "summary"
          : "none";

    // ── Single-roundtrip parallel DB fetch — zero nested N+1s ──────────────
    const [
      rawStudents,
      rawTeachers,
      examResults,
      attendanceRecords,
      setting,
      flatFullLedgers,
      flatFeeSummaries,
    ] = await Promise.all([
      needsStudents
        ? prisma.student.findMany({
            select: module === "dashboard" ? DASHBOARD_STUDENT_SELECT : STUDENT_LIST_SELECT,
            orderBy: { id: "desc" },
          })
        : Promise.resolve([] as any[]),
      needsTeachers
        ? prisma.teacher.findMany({
            select: module === "dashboard" ? DASHBOARD_TEACHER_SELECT : TEACHER_LIST_SELECT,
            orderBy: { id: "asc" },
          })
        : Promise.resolve([] as any[]),
      needsExams
        ? prisma.examResult.findMany({
            orderBy: { id: "desc" },
            select: {
              id: true,
              studentId: true,
              term: true,
              date: true,
              rank: true,
              remarks: true,
              subjects: true,
              createdAt: true,
              student: { select: { name: true, admNo: true, class: true, father: true } },
            },
          })
        : Promise.resolve([] as any[]),
      needsAttendance
        ? prisma.studentAttendance.findMany({
            where: attendanceScope === "today" ? { date: todayISO } : undefined,
            select: { date: true, studentId: true, status: true },
          })
        : Promise.resolve([] as any[]),
      needsSetting
        ? getCachedSchoolSetting()
        : Promise.resolve(null),
      feeDepth === "full" ? fetchFlatFeeLedgers() : Promise.resolve(null),
      feeDepth === "summary" ? fetchFlatFeeSummaries() : Promise.resolve(null),
    ]);

    // ── Resolve photo URLs using in-memory signed URL cache ────────────────
    const needsStudentPhotos = needsStudents && module !== "dashboard";
    const needsTeacherPhotos = needsTeachers && module !== "dashboard";
    const [studentsWithPhotos, teachersWithPhotos] = await Promise.all([
      needsStudentPhotos && rawStudents.length > 0
        ? Promise.all(
            rawStudents.map(async (s: any) => ({ ...s, photoUrl: await getStudentPhotoUrl(s.photo) }))
          )
        : Promise.resolve(rawStudents),
      needsTeacherPhotos && rawTeachers.length > 0
        ? Promise.all(
            rawTeachers.map(async (t: any) => ({ ...t, photoUrl: await getTeacherPhotoUrl(t.photo) }))
          )
        : Promise.resolve(rawTeachers),
    ]);

    // ── Attach fee data in memory (zero duplicate DB queries) ──────────────
    let enrichedStudents = studentsWithPhotos;
    let derivedFeePayments: any[] | undefined = undefined;

    if (feeDepth === "full" && flatFullLedgers) {
      const merged = mergeFeeLedgersOntoStudents(
        studentsWithPhotos,
        flatFullLedgers.allMonthlyFees,
        flatFullLedgers.allPayments,
        flatFullLedgers.allAllocations
      );
      enrichedStudents = merged.enrichedStudents;

      if (module === "all") {
        const studentById = new Map(
          studentsWithPhotos.map((s: any) => [
            s.id,
            { name: s.name, admNo: s.admNo, class: s.class, father: s.father },
          ])
        );
        derivedFeePayments = merged.enrichedPayments
          .filter((p) => !p.isLegacySuperseded)
          .slice(0, 250)
          .map((p) => ({
            ...p,
            student: studentById.get(p.studentId) || null,
          }));
      }
    } else if (feeDepth === "summary" && flatFeeSummaries) {
      enrichedStudents = mergeFeeSummariesOntoStudents(
        studentsWithPhotos,
        flatFeeSummaries.allMonthlyFees,
        flatFeeSummaries.paymentAggs
      );
    }

    // ── Build attendance map ───────────────────────────────────────────────
    // The dashboard uses totals only. Detailed months load in the fee modules.
    if (module === "dashboard") {
      enrichedStudents = enrichedStudents.map(({ monthlyFees, feePayments, ...student }: any) => student);
    }

    let attendanceMap: Record<string, Record<string, string>> | undefined = undefined;
    if (needsAttendance) {
      attendanceMap = {};
      for (const att of attendanceRecords) {
        if (!attendanceMap[att.date]) attendanceMap[att.date] = {};
        attendanceMap[att.date][String(att.studentId)] = att.status;
      }
    }

    return NextResponse.json({
      ok: true,
      hasDbData: rawStudents.length > 0 || rawTeachers.length > 0,
      feeGeneration,
      attendanceScope: needsAttendance ? attendanceScope : undefined,
      data: {
        students: needsStudents ? enrichedStudents : undefined,
        teachers: needsTeachers ? teachersWithPhotos : undefined,
        examResults: needsExams ? examResults : undefined,
        attendanceMap,
        feePayments: derivedFeePayments,
        setting: needsSetting ? setting : undefined,
      },
    });
  } catch (err: any) {
    logApiError("GET /api/init", err);
    const { message, status } = handlePrismaError(err, "load application data");
    return NextResponse.json({ ok: false, error: message, hasDbData: false }, { status });
  }
}
