import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { handlePrismaError, logApiError } from "@/lib/prismaError";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const date = searchParams.get("date");
    const from = searchParams.get("from");
    const to = searchParams.get("to");
    const studentIdParam = searchParams.get("studentId");
    const pageParam = searchParams.get("page");
    const limitParam = searchParams.get("limit");
    const hasPagination = pageParam !== null || limitParam !== null;
    const page = Math.max(1, Number(pageParam || 1) || 1);
    const limit = hasPagination
      ? Math.min(500, Math.max(1, Number(limitParam || 100) || 100))
      : undefined;

    const where: any = {};
    if (date) {
      where.date = date;
    } else if (from || to) {
      where.date = {
        ...(from ? { gte: from } : {}),
        ...(to ? { lte: to } : {}),
      };
    }
    if (studentIdParam && Number(studentIdParam) > 0) {
      where.studentId = Number(studentIdParam);
    }

    const [records, total] = await Promise.all([
      prisma.studentAttendance.findMany({
        where,
        orderBy: [{ date: "desc" }, { studentId: "asc" }],
        select: { id: true, date: true, studentId: true, status: true },
        ...(limit ? { skip: (page - 1) * limit, take: limit } : {}),
      }),
      hasPagination ? prisma.studentAttendance.count({ where }) : Promise.resolve(0),
    ]);

    return NextResponse.json({
      ok: true,
      records,
      ...(hasPagination && limit
        ? {
            pagination: {
              page,
              limit,
              total,
              totalPages: Math.max(1, Math.ceil(total / limit)),
              hasMore: page * limit < total,
            },
          }
        : {}),
    });
  } catch (err: any) {
    logApiError("GET /api/attendance", err);
    const { message, status } = handlePrismaError(err, "fetch attendance");
    return NextResponse.json({ ok: false, error: message }, { status });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { date, records } = body;

    if (!date || typeof date !== "string") {
      return NextResponse.json({ ok: false, error: "A valid attendance date is required." }, { status: 400 });
    }
    if (!records || typeof records !== "object") {
      return NextResponse.json({ ok: false, error: "Attendance records are required." }, { status: 400 });
    }

    const entries = Object.entries(records as Record<string, string>);
    if (entries.length === 0) {
      return NextResponse.json({ ok: false, error: "No attendance records to save." }, { status: 400 });
    }

    const rows = entries.map(([studentId, status]) => ({
      studentId: Number(studentId), status: String(status),
    }));
    if (rows.some(row => !Number.isSafeInteger(row.studentId))) {
      return NextResponse.json({ ok: false, error: "Invalid student ID." }, { status: 400 });
    }

    // Batch the upserts while keeping the entire attendance save atomic.
    await prisma.$transaction(async tx => {
      for (let offset = 0; offset < rows.length; offset += 1000) {
        const values = rows.slice(offset, offset + 1000).map(row =>
          Prisma.sql`(${row.studentId}, ${date}, ${row.status})`
        );
        await tx.$executeRaw(Prisma.sql`
          INSERT INTO "StudentAttendance" ("studentId", "date", "status")
          VALUES ${Prisma.join(values)}
          ON CONFLICT ("studentId", "date") DO UPDATE SET "status" = EXCLUDED."status"
        `);
      }
    });
    return NextResponse.json({ ok: true, count: rows.length });
  } catch (err: any) {
    logApiError("POST /api/attendance", err);
    const { message, status } = handlePrismaError(err, "save attendance");
    return NextResponse.json({ ok: false, error: message }, { status });
  }
}
