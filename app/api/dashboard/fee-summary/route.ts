import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { handlePrismaError, logApiError } from "@/lib/prismaError";
import {
  fetchFlatFeeSummaries,
  maybeEnsureCurrentMonthFees,
  mergeFeeSummariesOntoStudents,
} from "@/lib/fees";
import type { DashboardFeeStudent } from "@/lib/api/dashboard";

export const dynamic = "force-dynamic";

function isDashboardFeeStudent(value: unknown): value is DashboardFeeStudent {
  if (!value || typeof value !== "object") return false;
  const student = value as Record<string, unknown>;
  return (
    Number.isInteger(student.id) &&
    Number(student.id) > 0 &&
    ["fee", "adj", "paid", "advanceBalance"].every(
      (field) => typeof student[field] === "number" && Number.isFinite(student[field])
    )
  );
}

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    if (
      !Array.isArray(body?.students) ||
      body.students.length > 10000 ||
      !body.students.every(isDashboardFeeStudent)
    ) {
      return NextResponse.json(
        { ok: false, error: "Invalid dashboard fee summary request." },
        { status: 400 }
      );
    }

    const students = body.students as DashboardFeeStudent[];
    const studentIds = Array.from(new Set(students.map((student) => student.id)));
    if (studentIds.length === 0) {
      return NextResponse.json({ ok: true, feeSummaries: [] });
    }

    await maybeEnsureCurrentMonthFees();
    const { allMonthlyFees, paymentAggs } = await fetchFlatFeeSummaries(studentIds);
    const enrichedStudents = mergeFeeSummariesOntoStudents(
      students,
      allMonthlyFees,
      paymentAggs
    );

    return NextResponse.json({
      ok: true,
      feeSummaries: enrichedStudents.map(({ id, monthlyFees, feeSummary }) => ({
        id,
        monthlyFees,
        feeSummary,
      })),
    });
  } catch (err: any) {
    logApiError("POST /api/dashboard/fee-summary", err);
    const { message, status } = handlePrismaError(err, "load dashboard fee summaries");
    return NextResponse.json({ ok: false, error: message }, { status });
  }
}
