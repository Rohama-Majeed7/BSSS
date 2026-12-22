const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");
const { createHash } = require("node:crypto");
const { execFileSync } = require("node:child_process");
const { PrismaClient } = require("@prisma/client");
const base = process.argv[2] || "HEAD";
const read = (path, old) => old
  ? execFileSync("git", ["show", base + ":" + path], { encoding: "utf8" })
  : fs.readFileSync(path, "utf8");

function compile(source, imports) {
  const module = { exports: {} };
  const code = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 }
  }).outputText;
  vm.runInThisContext("(function(require,module,exports){" + code + String.fromCharCode(10) + "})")(
    name => {
      if (!(name in imports)) throw Error("Unexpected import " + name);
      return imports[name];
    }, module, module.exports
  );
  return module.exports;
}

// Runs actual init handlers against the configured database. Authentication and
// photo URL resolution are stubbed. No writes are performed.
const prisma = new PrismaClient({ log: [{ emit: "event", level: "query" }] });
let sqlCount = 0;
prisma.$on("query", () => sqlCount++);

async function run(moduleName, old) {
  const calc = compile(read("lib/fee-calc.ts", old), {});
  const fees = compile(read("lib/fees.ts", old), {
    "@/lib/prisma": { prisma }, "@/lib/fee-calc": calc
  });
  if (old) {
    // Reproduce the original cold existence check without ever generating data.
    fees.maybeEnsureCurrentMonthFees = async () => {
      const { year, month, billingMonth } = calc.getCurrentYearMonth();
      const missing = await prisma.$queryRaw`SELECT s.id, s."admDate" FROM "Student" s
        WHERE s.status = 'Active' AND NOT EXISTS (
          SELECT 1 FROM "MonthlyFee" mf WHERE mf."studentId" = s.id
          AND mf.year = ${year} AND mf.month = ${month}
        )`;
      if (missing.some(s => calc.isEligibleForMonthByAdmDate(s.admDate, year, month))) {
        throw Error("Skipped baseline generation: eligible fees are missing");
      }
      return { generatedCount: 0, currentBillingMonth: billingMonth };
    };
  }
  const route = compile(read("app/api/init/route.ts", old), {
    "next/server": { NextResponse: { json: body => body } },
    "next-auth": { getServerSession: async () => ({ user: { name: "Benchmark" } }) },
    "@/lib/auth": { authOptions: {} }, "@/lib/prisma": { prisma },
    "@/lib/prismaError": { logApiError: (_, err) => { throw err; },
      handlePrismaError: () => ({ message: "Error", status: 500 }) },
    "@/lib/storage": { getStudentPhotoUrl: async () => null, getTeacherPhotoUrl: async () => null },
    "@/lib/settings-cache": { getCachedSchoolSetting: () => prisma.schoolSetting.findFirst() },
    "@/lib/fees": fees
  });
  const before = sqlCount;
  const start = performance.now();
  const result = await route.GET({ url: "http://localhost/api/init?module=" + moduleName });
  if (!result.ok) throw Error("Init failed");
  const ms = +(performance.now() - start).toFixed(1);
  const summaries = (result.data.students || []).map(s => [
    s.id, s.feeSummary?.totalCharged, s.feeSummary?.totalPaid,
    s.feeSummary?.totalAllocated, s.feeSummary?.totalOutstanding,
    s.feeSummary?.advanceBalance, s.feeSummary?.overallStatus,
    s.feeSummary?.unpaidMonthsCount
  ]).sort((a, b) => a[0] - b[0]);
  const digest = createHash("sha256").update(JSON.stringify(summaries)).digest("hex");
  return { ms, sql: sqlCount - before, digest };
}

(async () => {
  try {
    // Establish the connection before measuring either implementation.
    await prisma.$connect();
    for (const moduleName of ["dashboard", "students", "fees", "attendance", "results", "idcards", "slc", "staff", "excelhub", "all"]) {
      try {
        const before = await run(moduleName, true);
        const after = await run(moduleName, false);
        const comparable = ["students", "fees", "excelhub", "all"].includes(moduleName);
        console.log(JSON.stringify({
          module: moduleName, before: { ms: before.ms, sql: before.sql },
          after: { ms: after.ms, sql: after.sql },
          ...(comparable ? { feeSummariesMatch: before.digest === after.digest } : {})
        }));
      } catch (err) {
        console.log(JSON.stringify({ module: moduleName, error: err.message }));
      }
    }
  } finally {
    await prisma.$disconnect();
  }
})().catch(err => { console.error(err.message); process.exitCode = 1; });

