import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { handlePrismaError, logApiError } from "@/lib/prismaError";
import {
  getStudentPhotoUrl,
  deleteStudentPhoto,
  isValidPhotoKey,
  isExternalOrDataUrl,
  validatePhotoKeyForSave,
} from "@/lib/storage";
import {
  attachFeeLedgersToStudents,
  attachFeeSummariesToStudents,
  ensureCurrentMonthFeeForStudent,
  fetchFlatFeeLedgers,
  fetchFlatFeeSummaries,
  mergeFeeLedgersOntoStudents,
  mergeFeeSummariesOntoStudents,
} from "@/lib/fees";

export const dynamic = "force-dynamic";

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

export async function GET(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const pageParam = searchParams.get("page");
    const limitParam = searchParams.get("limit");
    const classFilter = searchParams.get("class")?.trim() || "";
    const statusFilter = searchParams.get("status")?.trim() || "";
    const search = searchParams.get("search")?.trim() || "";
    const feesMode = (searchParams.get("fees") || "full").toLowerCase().trim();

    const hasPagination = pageParam !== null || limitParam !== null;
    const page = Math.max(1, Number(pageParam || 1) || 1);
    const limit = hasPagination
      ? Math.min(200, Math.max(1, Number(limitParam || 50) || 50))
      : undefined;

    const where: any = {};
    if (classFilter) where.class = classFilter;
    if (statusFilter) where.status = statusFilter;
    if (search) {
      where.OR = [
        { name: { contains: search, mode: "insensitive" } },
        { admNo: { contains: search, mode: "insensitive" } },
        { father: { contains: search, mode: "insensitive" } },
        { phone: { contains: search } },
        { bform: { contains: search } },
      ];
    }

    const hasFilters = Boolean(classFilter || statusFilter || search);

    // Fast unpaginated unfiltered path: fetch students and fees in 1 parallel DB roundtrip
    if (!hasPagination && !hasFilters) {
      const [students, fullLedgers, summaryLedgers] = await Promise.all([
        prisma.student.findMany({ select: STUDENT_LIST_SELECT, orderBy: { id: "desc" } }),
        feesMode === "full" ? fetchFlatFeeLedgers() : Promise.resolve(null),
        feesMode === "summary" ? fetchFlatFeeSummaries() : Promise.resolve(null),
      ]);

      const studentsWithPhotos = await Promise.all(
        students.map(async (student) => ({
          ...student,
          photoUrl: await getStudentPhotoUrl(student.photo),
        }))
      );

      let enrichedStudents: any[] = studentsWithPhotos;
      if (feesMode === "full" && fullLedgers) {
        enrichedStudents = mergeFeeLedgersOntoStudents(
          studentsWithPhotos,
          fullLedgers.allMonthlyFees,
          fullLedgers.allPayments,
          fullLedgers.allAllocations
        ).enrichedStudents;
      } else if (feesMode === "summary" && summaryLedgers) {
        enrichedStudents = mergeFeeSummariesOntoStudents(
          studentsWithPhotos,
          summaryLedgers.allMonthlyFees,
          summaryLedgers.paymentAggs
        );
      }

      return NextResponse.json({
        ok: true,
        students: enrichedStudents,
      });
    }

    // Filtered / paginated path
    const [students, total] = await Promise.all([
      prisma.student.findMany({
        where,
        select: STUDENT_LIST_SELECT,
        orderBy: { id: "desc" },
        ...(limit ? { skip: (page - 1) * limit, take: limit } : {}),
      }),
      hasPagination ? prisma.student.count({ where }) : Promise.resolve(0),
    ]);

    const studentsWithPhotos = await Promise.all(
      students.map(async (student) => ({
        ...student,
        photoUrl: await getStudentPhotoUrl(student.photo),
      }))
    );

    let enrichedStudents: any[] = studentsWithPhotos;
    if (feesMode === "full") {
      enrichedStudents = await attachFeeLedgersToStudents(studentsWithPhotos);
    } else if (feesMode === "summary") {
      enrichedStudents = await attachFeeSummariesToStudents(studentsWithPhotos);
    }

    return NextResponse.json({
      ok: true,
      students: enrichedStudents,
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
    logApiError("GET /api/students", err);
    const { message, status } = handlePrismaError(err, "fetch students");
    return NextResponse.json(
      { ok: false, error: message },
      { status }
    );
  }
}

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const {
      id,
      admNo,
      receiptNo,
      name,
      father,
      fatherCnic,
      class: studentClass,
      gender,
      dob,
      bform,
      phone,
      fee,
      adj,
      paid,
      payDate,
      payMethod,
      payRemarks,
      address,
      status,
      admClass,
      admDate,
      leaveClass,
      leaveDate,
      conduct,
      leaveReason,
      photo,
      photoKey,
    } = body;

    if (!admNo || !name || !father || !studentClass) {
      return NextResponse.json(
        { ok: false, error: "Admission No, Student Name, Father Name and Class are all required." },
        { status: 400 }
      );
    }

    const studentId = id && Number(id) > 0 ? Number(id) : null;
    const existingStudent = studentId
      ? await prisma.student.findUnique({
          where: { id: studentId },
          select: {
            id: true,
            photo: true,
            receiptNo: true,
            adj: true,
            paid: true,
            payDate: true,
            payMethod: true,
            payRemarks: true,
          },
        })
      : null;

    if (studentId && !existingStudent) {
      return NextResponse.json(
        { ok: false, error: "Student record not found." },
        { status: 404 }
      );
    }

    const rawPhotoInput = photoKey !== undefined ? photoKey : photo;
    const photoValidation = validatePhotoKeyForSave({
      rawPhotoInput,
      existingPhoto: existingStudent?.photo,
      expectedPrefix: "students/",
      entityLabel: "student",
    });

    if (!photoValidation.ok) {
      return NextResponse.json(
        { ok: false, error: photoValidation.error },
        { status: 400 }
      );
    }

    const normalizedPhoto = photoValidation.photo;

    const payload = {
      admNo: String(admNo).trim(),
      receiptNo:
        receiptNo !== undefined
          ? receiptNo || `REC-${String(Date.now()).slice(-4)}`
          : existingStudent?.receiptNo || `REC-${String(Date.now()).slice(-4)}`,
      name: String(name).trim(),
      father: String(father).trim(),
      fatherCnic: fatherCnic || "",
      class: String(studentClass),
      gender: gender || "Male",
      dob: dob || "",
      bform: bform || "",
      phone: phone || "",
      fee: Number(fee || 0),
      adj: adj !== undefined ? Number(adj || 0) : Number(existingStudent?.adj || 0),
      paid: paid !== undefined ? Number(paid || 0) : Number(existingStudent?.paid || 0),
      payDate: payDate !== undefined ? payDate || "" : existingStudent?.payDate || "",
      payMethod:
        payMethod !== undefined ? payMethod || "Cash" : existingStudent?.payMethod || "Cash",
      payRemarks:
        payRemarks !== undefined ? payRemarks || "" : existingStudent?.payRemarks || "",
      address: address || "",
      status: status || "Active",
      admClass: admClass || studentClass,
      admDate: admDate || new Date().toISOString().slice(0, 10),
      leaveClass: leaveClass || null,
      leaveDate: leaveDate || null,
      conduct: conduct || "Excellent",
      leaveReason: leaveReason || null,
      photo: normalizedPhoto,
    };

    const previousPhoto = existingStudent?.photo?.trim() || null;

    let student;
    if (studentId) {
      student = await prisma.student.update({
        where: { id: studentId },
        data: payload,
      });

      // If the student's stored photo was replaced or cleared via save, delete the superseded object.
      if (
        previousPhoto &&
        previousPhoto !== normalizedPhoto &&
        isValidPhotoKey(previousPhoto, "students/")
      ) {
        try {
          await deleteStudentPhoto(previousPhoto);
        } catch (cleanupErr) {
          console.warn(
            "Warning: Student updated, but superseded photo could not be deleted from storage:",
            previousPhoto,
            cleanupErr
          );
        }
      }
    } else {
      student = await prisma.student.create({ data: payload });
    }

    if (student.status === "Active") {
      await ensureCurrentMonthFeeForStudent(student.id);
    }

    const [enrichedStudent] = await attachFeeLedgersToStudents([
      {
        ...student,
        photoUrl: await getStudentPhotoUrl(student.photo),
      },
    ]);

    return NextResponse.json({
      ok: true,
      student: enrichedStudent,
    });
  } catch (err: any) {
    logApiError("POST /api/students", err);
    const { message, status } = handlePrismaError(err, "save student");
    return NextResponse.json({ ok: false, error: message }, { status });
  }
}

export async function DELETE(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const queryId = searchParams.get("id");
    let studentId = queryId ? Number(queryId) : null;

    if (!studentId) {
      const body = await req.json().catch(() => ({}));
      studentId = body.id ? Number(body.id) : null;
    }

    if (!studentId || isNaN(studentId) || !Number.isInteger(studentId) || studentId <= 0) {
      return NextResponse.json({ ok: false, error: "Missing or invalid student ID." }, { status: 400 });
    }

    const student = await prisma.student.findUnique({
      where: { id: studentId },
      select: { id: true, photo: true },
    });

    if (!student) {
      return NextResponse.json({ ok: false, error: "Student not found." }, { status: 404 });
    }

    if (student.photo && (isExternalOrDataUrl(student.photo) || isValidPhotoKey(student.photo, "students/"))) {
      await deleteStudentPhoto(student.photo);
    }

    await prisma.student.delete({ where: { id: studentId } });
    return NextResponse.json({ ok: true, deletedId: studentId });
  } catch (err: any) {
    logApiError("DELETE /api/students", err);
    const { message, status } = handlePrismaError(err, "delete student");
    return NextResponse.json({ ok: false, error: message }, { status });
  }
}
