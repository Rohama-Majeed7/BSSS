import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { handlePrismaError, logApiError } from "@/lib/prismaError";
import { getStudentPhotoUrl } from "@/lib/storage";
import {
  attachFeeLedgersToStudents,
  fetchFlatFeeLedgers,
  fetchFlatFeeSummaries,
  mergeFeeSummariesOntoStudents,
  maybeEnsureCurrentMonthFees,
  mergeFeeLedgersOntoStudents,
  getStudentFeeLedger,
  recordFeePaymentWithAllocation,
} from "@/lib/fees";

export const dynamic = "force-dynamic";

const STUDENT_FEE_LIST_SELECT = {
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
        student: {
          ...ledger.student,
          photoUrl: await getStudentPhotoUrl(ledger.student.photo),
        },
        monthlyFees: ledger.monthlyFees,
        payments: ledger.payments,
        feeSummary: ledger.feeSummary,
      });
    }

    const pageParam = searchParams.get("page");
    const limitParam = searchParams.get("limit");
    const classFilter = searchParams.get("class")?.trim() || "";
    const statusFilter = searchParams.get("status")?.trim() || "";
    const hasPagination = pageParam !== null || limitParam !== null;
    const page = Math.max(1, Number(pageParam || 1) || 1);
    const limit = Math.min(250, Math.max(1, Number(limitParam || 250) || 250));

    const feeGeneration = await maybeEnsureCurrentMonthFees();

    // Pagination applies to payments. Only load students represented on this page.
    if (hasPagination) {
      const where = {
        isLegacySuperseded: false,
        ...(classFilter || statusFilter ? {
          student: {
            ...(classFilter ? { class: classFilter } : {}),
            ...(statusFilter ? { status: statusFilter } : {}),
          },
        } : {}),
      };
      const [payments, total] = await Promise.all([
        prisma.feePayment.findMany({
          where,
          orderBy: [{ payDate: "desc" }, { id: "desc" }],
          skip: (page - 1) * limit,
          take: limit,
          include: {
            student: { select: { name: true, admNo: true, class: true, father: true } },
            allocations: {
              orderBy: { id: "asc" },
              include: { monthlyFee: { select: {
                id: true, year: true, month: true, billingMonth: true, status: true,
              } } },
            },
          },
        }),
        prisma.feePayment.count({ where }),
      ]);
      const ids = Array.from(new Set(payments.map(p => p.studentId)));
      const students = ids.length ? await prisma.student.findMany({
        where: { id: { in: ids } }, select: STUDENT_FEE_LIST_SELECT, orderBy: { id: "desc" },
      }) : [];
      const summaries = await fetchFlatFeeSummaries(ids);
      const withPhotos = await Promise.all(students.map(async s => ({
        ...s, photoUrl: await getStudentPhotoUrl(s.photo),
      })));
      const enriched = mergeFeeSummariesOntoStudents(
        withPhotos, summaries.allMonthlyFees, summaries.paymentAggs
      );
      const byStudent = new Map<number, typeof payments>();
      for (const payment of payments) {
        const list = byStudent.get(payment.studentId) || [];
        list.push(payment);
        byStudent.set(payment.studentId, list);
      }
      return NextResponse.json({
        ok: true, feeGeneration, payments,
        students: enriched.map(s => ({ ...s, feePayments: byStudent.get(s.id) || [] })),
        pagination: {
          page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)),
          hasMore: page * limit < total,
        },
      });
    }

    // Filtered student subset vs full batch (single parallel roundtrip, zero duplicate queries)
    const studentWhere: any = {};
    if (classFilter) studentWhere.class = classFilter;
    if (statusFilter) studentWhere.status = statusFilter;
    const hasStudentFilter = Boolean(classFilter || statusFilter);

    let enrichedStudents: any[];
    let enrichedPayments: any[];

    if (!hasStudentFilter) {
      const [students, flatLedgers] = await Promise.all([
        prisma.student.findMany({
          orderBy: { id: "desc" },
          select: STUDENT_FEE_LIST_SELECT,
        }),
        fetchFlatFeeLedgers(),
      ]);

      const studentsWithPhotos = await Promise.all(
        students.map(async (s) => ({ ...s, photoUrl: await getStudentPhotoUrl(s.photo) }))
      );

      const merged = mergeFeeLedgersOntoStudents(
        studentsWithPhotos,
        flatLedgers.allMonthlyFees,
        flatLedgers.allPayments,
        flatLedgers.allAllocations
      );
      enrichedStudents = merged.enrichedStudents;
      enrichedPayments = merged.enrichedPayments;
    } else {
      const students = await prisma.student.findMany({
        where: studentWhere,
        orderBy: { id: "desc" },
        select: STUDENT_FEE_LIST_SELECT,
      });
      const studentsWithPhotos = await Promise.all(
        students.map(async (s) => ({ ...s, photoUrl: await getStudentPhotoUrl(s.photo) }))
      );
      enrichedStudents = await attachFeeLedgersToStudents(studentsWithPhotos);
      enrichedPayments = enrichedStudents
        .flatMap((s) => s.feePayments || [])
        .sort((a, b) => {
          const d = String(b.payDate || "").localeCompare(String(a.payDate || ""));
          return d !== 0 ? d : b.id - a.id;
        });
    }

    const studentById = new Map(
      enrichedStudents.map((s) => [
        s.id,
        { name: s.name, admNo: s.admNo, class: s.class, father: s.father },
      ])
    );

    const activePayments = enrichedPayments.filter((p) => !p.isLegacySuperseded);
    const totalPayments = activePayments.length;
    const offset = hasPagination ? (page - 1) * limit : 0;
    const pagedPayments = activePayments.slice(offset, offset + limit).map((p) => ({
      ...p,
      student: studentById.get(p.studentId) || null,
    }));

    return NextResponse.json({
      ok: true,
      feeGeneration,
      payments: pagedPayments,
      students: enrichedStudents,
      ...(hasPagination
        ? {
            pagination: {
              page,
              limit,
              total: totalPayments,
              totalPages: Math.max(1, Math.ceil(totalPayments / limit)),
              hasMore: page * limit < totalPayments,
            },
          }
        : {}),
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
