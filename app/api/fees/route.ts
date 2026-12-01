import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { handlePrismaError, logApiError } from "@/lib/prismaError";
import {
  attachFeeLedgersToStudents,
  ensureCurrentMonthFees,
  getStudentFeeLedger,
  recordFeePaymentWithAllocation,
} from "@/lib/fees";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const studentIdParam = searchParams.get("studentId");

    if (studentIdParam) {
      const sId = Number(studentIdParam);
      if (!Number.isInteger(sId) || sId <= 0) {
        return NextResponse.json({ ok: false, error: "Invalid student ID." }, { status: 400 });
      }
      const ledger = await getStudentFeeLedger(sId);
      if (!ledger) {
        return NextResponse.json({ ok: false, error: "Student record not found." }, { status: 404 });
      }
      return NextResponse.json({
        ok: true,
        student: ledger.student,
        monthlyFees: ledger.monthlyFees,
        payments: ledger.payments,
        feeSummary: ledger.feeSummary,
      });
    }

    const feeGeneration = await ensureCurrentMonthFees();

    const [feePayments, students] = await Promise.all([
      prisma.feePayment.findMany({
        where: { isLegacySuperseded: false },
        orderBy: [{ payDate: "desc" }, { id: "desc" }],
        take: 250,
        include: {
          student: {
            select: { name: true, admNo: true, class: true, father: true },
          },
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
      prisma.student.findMany({ orderBy: { id: "desc" } }),
    ]);

    const enrichedStudents = await attachFeeLedgersToStudents(students);

    return NextResponse.json({
      ok: true,
      feeGeneration,
      payments: feePayments,
      students: enrichedStudents,
    });
  } catch (err: any) {
    logApiError("GET /api/fees", err);
    const { message, status } = handlePrismaError(err, "fetch fee payments");
    return NextResponse.json({ ok: false, error: message }, { status });
  }
}

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { studentId, receiptNo, billingMonth, amount, adj, payDate, payMethod, payRemarks } = body;

    if (!studentId || amount === undefined || amount === null) {
      return NextResponse.json(
        { ok: false, error: "Student ID and payment amount are required." },
        { status: 400 }
      );
    }

    const sId = Number(studentId);
    if (!Number.isInteger(sId) || sId <= 0) {
      return NextResponse.json({ ok: false, error: "Invalid student ID." }, { status: 400 });
    }

    const paidAmount = Number(amount);
    if (isNaN(paidAmount) || paidAmount < 0) {
      return NextResponse.json(
        { ok: false, error: "Payment amount must be a valid non-negative number." },
        { status: 400 }
      );
    }

    const adjAmount = Number(adj || 0);
    if (isNaN(adjAmount)) {
      return NextResponse.json(
        { ok: false, error: "Fee adjustment must be a valid number." },
        { status: 400 }
      );
    }

    if (paidAmount === 0 && adjAmount === 0) {
      return NextResponse.json(
        { ok: false, error: "Payment amount must be greater than zero unless applying a fee adjustment." },
        { status: 400 }
      );
    }

    const result = await recordFeePaymentWithAllocation({
      studentId: sId,
      receiptNo,
      billingMonth,
      amount: paidAmount,
      adj: adjAmount,
      payDate,
      payMethod,
      payRemarks,
    });

    return NextResponse.json({
      ok: true,
      payment: result.payment,
      allocations: result.allocations,
      student: result.student,
      monthlyFees: result.monthlyFees,
      feeSummary: result.feeSummary,
    });
  } catch (err: any) {
    logApiError("POST /api/fees", err);
    const { message, status } = handlePrismaError(err, "record fee payment");
    return NextResponse.json({ ok: false, error: message }, { status });
  }
}
