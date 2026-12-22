import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { handlePrismaError, logApiError } from "@/lib/prismaError";
import { getCurrentYearMonth, parseBillingMonth } from "@/lib/fee-calc";
import { ensureMonthlyFeesForMonth, maybeEnsureCurrentMonthFees } from "@/lib/fees";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    if (body?.ensureCurrent === true) {
      const result = await maybeEnsureCurrentMonthFees();
      return NextResponse.json({ ok: true, ...result });
    }
    let year: number | undefined = body?.year !== undefined ? Number(body.year) : undefined;
    let month: number | undefined = body?.month !== undefined ? Number(body.month) : undefined;

    if ((!year || !month) && body?.billingMonth) {
      const parsed = parseBillingMonth(String(body.billingMonth));
      if (!parsed) {
        return NextResponse.json(
          { ok: false, error: "Invalid billingMonth format. Expected e.g. 'December 2026'." },
          { status: 400 }
        );
      }
      year = parsed.year;
      month = parsed.month;
    }

    if (!year || !month) {
      const cur = getCurrentYearMonth();
      year = cur.year;
      month = cur.month;
    }

    if (!Number.isInteger(year) || year < 2000 || year > 2100 || !Number.isInteger(month) || month < 1 || month > 12) {
      return NextResponse.json(
        { ok: false, error: "Year must be 2000–2100 and month must be 1–12." },
        { status: 400 }
      );
    }

    const result = await ensureMonthlyFeesForMonth(year, month);

    return NextResponse.json({
      ok: true,
      ...result,
    });
  } catch (err: any) {
    logApiError("POST /api/fees/generate", err);
    const { message, status } = handlePrismaError(err, "generate monthly fees");
    return NextResponse.json({ ok: false, error: message }, { status });
  }
}
