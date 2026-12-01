import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { handlePrismaError, logApiError } from "@/lib/prismaError";
import { getStudentPhotoUrl, getTeacherPhotoUrl } from "@/lib/storage";
import { attachFeeLedgersToStudents, ensureCurrentMonthFees } from "@/lib/fees";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json(
        { ok: false, error: "Unauthorized", hasDbData: false },
        { status: 401 }
      );
    }

    // Automatically and idempotently ensure monthly fee records exist up to the current month
    const feeGeneration = await ensureCurrentMonthFees();

    const [students, teachers, examResults, attendanceRecords, feePayments, setting] =
      await Promise.all([
        prisma.student.findMany({ orderBy: { id: "desc" } }),
        prisma.teacher.findMany({ orderBy: { id: "asc" } }),
        prisma.examResult.findMany({
          orderBy: { id: "desc" },
          include: { student: { select: { name: true, admNo: true, class: true, father: true } } },
        }),
        prisma.studentAttendance.findMany(),
        prisma.feePayment.findMany({
          where: { isLegacySuperseded: false },
          orderBy: [{ payDate: "desc" }, { id: "desc" }],
          take: 200,
          include: {
            allocations: {
              include: {
                monthlyFee: {
                  select: { id: true, year: true, month: true, billingMonth: true, status: true },
                },
              },
              orderBy: { id: "asc" },
            },
          },
        }),
        prisma.schoolSetting.findFirst(),
      ]);

    const [studentsWithPhotos, teachersWithPhotos] = await Promise.all([
      Promise.all(students.map(async (s) => ({ ...s, photoUrl: await getStudentPhotoUrl(s.photo) }))),
      Promise.all(teachers.map(async (t) => ({ ...t, photoUrl: await getTeacherPhotoUrl(t.photo) }))),
    ]);

    const enrichedStudents = await attachFeeLedgersToStudents(studentsWithPhotos);

    const attendanceMap: Record<string, Record<string, string>> = {};
    for (const att of attendanceRecords) {
      if (!attendanceMap[att.date]) attendanceMap[att.date] = {};
      attendanceMap[att.date][String(att.studentId)] = att.status;
    }

    return NextResponse.json({
      ok: true,
      hasDbData: students.length > 0 || teachers.length > 0,
      feeGeneration,
      data: {
        students: enrichedStudents,
        teachers: teachersWithPhotos,
        examResults,
        attendanceMap,
        feePayments,
        setting,
      },
    });
  } catch (err: any) {
    logApiError("GET /api/init", err);
    const { message, status } = handlePrismaError(err, "load application data");
    return NextResponse.json({ ok: false, error: message, hasDbData: false }, { status });
  }
}
