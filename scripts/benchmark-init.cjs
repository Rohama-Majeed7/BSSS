const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");
const { execFileSync } = require("node:child_process");
const assert = require("node:assert/strict");

// Read-only synthetic benchmark. Counts Prisma operations, not engine SQL statements.
const base = process.argv[2] || "HEAD";
const delay = Number(process.env.BENCH_DELAY_MS || 2);
const read = (path, old) => old
  ? execFileSync("git", ["show", base + ":" + path], { encoding: "utf8" })
  : fs.readFileSync(path, "utf8");

function compile(source, imports) {
  const module = { exports: {} };
  const code = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 }
  }).outputText;
  vm.runInNewContext("(function(require,module,exports){" + code + "\n})", {
    Date, Map, Set, Promise, URL, console, Number, Math
  })(name => {
    if (!(name in imports)) throw Error("Unexpected import " + name);
    return imports[name];
  }, module, module.exports);
  return module.exports;
}

const students = Array.from({ length: 100 }, (_, i) => ({
  id: i + 1, name: "Student " + i, admNo: String(i), father: "Parent",
  class: "1", status: "Active", fee: 100, adj: 0, paid: 50,
  advanceBalance: 0, admDate: "2020-01-01"
}));
const months = students.flatMap(s => Array.from({ length: 12 }, (_, i) => ({
  id: (s.id - 1) * 12 + i + 1, studentId: s.id, year: 2026, month: i + 1,
  billingMonth: "Month " + i, baseFee: 100, adj: 0, netAmount: 100,
  paidAmount: 50, remainingAmount: 50, status: "PARTIAL"
})));
const payments = months.map(m => ({
  id: m.id, studentId: m.studentId, amount: 50, creditAmount: 0,
  isLegacySuperseded: false, payDate: "2026-01-01"
}));
const allocations = months.map(m => ({
  id: m.id, studentId: m.studentId, paymentId: m.id, monthlyFeeId: m.id, amount: 50
}));

async function run(moduleName, old) {
  const calls = [];
  const query = (name, value) => async (args = {}) => {
    calls.push(name);
    await new Promise(resolve => setTimeout(resolve, delay));
    if (name === "feePayment.groupBy") {
      return students.map(s => ({
        studentId: s.id, _sum: { amount: 600, creditAmount: 0 }, _count: { _all: 12 }
      }));
    }
    return value;
  };
  const prisma = {
    student: { findMany: query("student.findMany", students) },
    teacher: { findMany: query("teacher.findMany", []) },
    examResult: { findMany: query("examResult.findMany", []) },
    studentAttendance: { findMany: query("studentAttendance.findMany", []) },
    monthlyFee: { findMany: query("monthlyFee.findMany", months) },
    feePayment: { findMany: query("feePayment.findMany", payments),
      groupBy: query("feePayment.groupBy", []) },
    feePaymentAllocation: { findMany: query("feePaymentAllocation.findMany", allocations) },
    $queryRaw: query("$queryRaw", [])
  };
  const calc = compile(read("lib/fee-calc.ts", old), {});
  const fees = compile(read("lib/fees.ts", old), {
    "@/lib/prisma": { prisma }, "@/lib/fee-calc": calc
  });
  const route = compile(read("app/api/init/route.ts", old), {
    "next/server": { NextResponse: { json: body => body } },
    "next-auth": { getServerSession: async () => ({ user: { name: "Test" } }) },
    "@/lib/auth": { authOptions: {} }, "@/lib/prisma": { prisma },
    "@/lib/prismaError": { logApiError: (_, err) => { throw err; },
      handlePrismaError: () => ({ message: "Error", status: 500 }) },
    "@/lib/storage": { getStudentPhotoUrl: async () => null, getTeacherPhotoUrl: async () => null },
    "@/lib/settings-cache": { getCachedSchoolSetting: async () => {
      calls.push("schoolSetting.findFirst"); return null;
    } },
    "@/lib/fees": fees
  });
  const start = performance.now();
  const result = await route.GET({ url: "http://localhost/api/init?module=" + moduleName });
  const ms = performance.now() - start;
  assert.equal(result.ok, true);
  if (!old) {
    assert(!calls.includes("$queryRaw"), "Init must not generate fees");
    if (moduleName !== "all") assert(!calls.includes("feePaymentAllocation.findMany"));
    if (moduleName === "fees") assert.equal(result.data.students[0].feeSummary.totalOutstanding, 600);
  }
  return { ms: +ms.toFixed(1), operations: calls.length, calls };
}

(async () => {
  console.log("Synthetic init benchmark; simulated query latency " + delay + "ms. Base: " + base);
  for (const moduleName of ["dashboard", "fees", "attendance", "staff", "all"]) {
    const before = await run(moduleName, true);
    const after = await run(moduleName, false);
    console.log(JSON.stringify({ module: moduleName, before, after }));
  }
})().catch(err => { console.error(err); process.exitCode = 1; });
