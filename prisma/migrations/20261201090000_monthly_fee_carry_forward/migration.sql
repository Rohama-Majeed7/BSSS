-- AlterTable
ALTER TABLE "FeePayment" ADD COLUMN     "allocatedAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "creditAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "isLegacySuperseded" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Student" ADD COLUMN     "advanceBalance" DOUBLE PRECISION NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "MonthlyFee" (
    "id" SERIAL NOT NULL,
    "studentId" INTEGER NOT NULL,
    "year" INTEGER NOT NULL,
    "month" INTEGER NOT NULL,
    "billingMonth" TEXT NOT NULL,
    "baseFee" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "adj" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "netAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "paidAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "remainingAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'UNPAID',
    "lastPayDate" TEXT,
    "generatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MonthlyFee_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FeePaymentAllocation" (
    "id" SERIAL NOT NULL,
    "paymentId" INTEGER NOT NULL,
    "monthlyFeeId" INTEGER NOT NULL,
    "studentId" INTEGER NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FeePaymentAllocation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MonthlyFee_year_month_idx" ON "MonthlyFee"("year", "month");

-- CreateIndex
CREATE INDEX "MonthlyFee_billingMonth_idx" ON "MonthlyFee"("billingMonth");

-- CreateIndex
CREATE INDEX "MonthlyFee_status_idx" ON "MonthlyFee"("status");

-- CreateIndex
CREATE UNIQUE INDEX "MonthlyFee_studentId_year_month_key" ON "MonthlyFee"("studentId", "year", "month");

-- CreateIndex
CREATE INDEX "FeePaymentAllocation_studentId_idx" ON "FeePaymentAllocation"("studentId");

-- CreateIndex
CREATE INDEX "FeePaymentAllocation_paymentId_idx" ON "FeePaymentAllocation"("paymentId");

-- CreateIndex
CREATE INDEX "FeePaymentAllocation_monthlyFeeId_idx" ON "FeePaymentAllocation"("monthlyFeeId");

-- CreateIndex
CREATE UNIQUE INDEX "FeePaymentAllocation_paymentId_monthlyFeeId_key" ON "FeePaymentAllocation"("paymentId", "monthlyFeeId");

-- AddForeignKey
ALTER TABLE "MonthlyFee" ADD CONSTRAINT "MonthlyFee_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FeePaymentAllocation" ADD CONSTRAINT "FeePaymentAllocation_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "FeePayment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FeePaymentAllocation" ADD CONSTRAINT "FeePaymentAllocation_monthlyFeeId_fkey" FOREIGN KEY ("monthlyFeeId") REFERENCES "MonthlyFee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FeePaymentAllocation" ADD CONSTRAINT "FeePaymentAllocation_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Safe idempotent backfill of existing Student and FeePayment records into MonthlyFee and FeePaymentAllocation
DO $$
DECLARE
  s RECORD;
  p RECORD;
  v_first_bm TEXT;
  v_month_name TEXT;
  v_yr INT;
  v_mo INT;
  v_canonical_bm TEXT;
  v_base DOUBLE PRECISION;
  v_adj DOUBLE PRECISION;
  v_net DOUBLE PRECISION;
  v_student_paid DOUBLE PRECISION;
  v_paid_for_month DOUBLE PRECISION;
  v_advance DOUBLE PRECISION;
  v_remaining DOUBLE PRECISION;
  v_status TEXT;
  v_last_pay_date TEXT;
  v_mf_id INT;
  v_pay_count INT;
  v_sum_payments DOUBLE PRECISION;
  v_remaining_to_alloc DOUBLE PRECISION;
  v_alloc DOUBLE PRECISION;
  v_credit DOUBLE PRECISION;
  v_keep_payment_id INT;
  v_new_payment_id INT;
  v_month_names TEXT[] := ARRAY[
    'January','February','March','April','May','June',
    'July','August','September','October','November','December'
  ];
BEGIN
  FOR s IN SELECT * FROM "Student" ORDER BY "id" ASC LOOP
    -- Determine baseline month from earliest FeePayment billingMonth or Student.createdAt
    SELECT "billingMonth"
      INTO v_first_bm
      FROM "FeePayment"
     WHERE "studentId" = s."id"
     ORDER BY "id" ASC
     LIMIT 1;

    v_yr := NULL;
    v_mo := NULL;

    IF v_first_bm IS NOT NULL AND trim(v_first_bm) <> '' THEN
      v_month_name := lower(split_part(trim(v_first_bm), ' ', 1));
      v_mo := CASE v_month_name
        WHEN 'january' THEN 1
        WHEN 'february' THEN 2
        WHEN 'march' THEN 3
        WHEN 'april' THEN 4
        WHEN 'may' THEN 5
        WHEN 'june' THEN 6
        WHEN 'july' THEN 7
        WHEN 'august' THEN 8
        WHEN 'september' THEN 9
        WHEN 'october' THEN 10
        WHEN 'november' THEN 11
        WHEN 'december' THEN 12
        ELSE NULL
      END;
      IF trim(v_first_bm) ~ '[0-9]{4}$' THEN
        v_yr := substring(trim(v_first_bm) FROM '([0-9]{4})$')::INT;
      END IF;
    END IF;

    IF v_yr IS NULL OR v_mo IS NULL THEN
      v_yr := EXTRACT(YEAR FROM COALESCE(s."createdAt", CURRENT_TIMESTAMP))::INT;
      v_mo := EXTRACT(MONTH FROM COALESCE(s."createdAt", CURRENT_TIMESTAMP))::INT;
    END IF;

    v_canonical_bm := v_month_names[v_mo] || ' ' || v_yr::TEXT;

    v_base := GREATEST(0, COALESCE(s."fee", 0));
    v_adj := COALESCE(s."adj", 0);
    v_net := GREATEST(0, v_base + v_adj);
    v_student_paid := GREATEST(0, COALESCE(s."paid", 0));
    v_paid_for_month := LEAST(v_student_paid, v_net);
    v_advance := GREATEST(0, v_student_paid - v_net);
    v_remaining := GREATEST(0, v_net - v_paid_for_month);
    v_status := CASE
      WHEN v_paid_for_month >= v_net AND (v_net > 0 OR v_adj < 0) THEN 'PAID'
      WHEN v_paid_for_month > 0 THEN 'PARTIAL'
      ELSE 'UNPAID'
    END;
    v_last_pay_date := NULLIF(trim(COALESCE(s."payDate", '')), '');

    INSERT INTO "MonthlyFee" (
      "studentId", "year", "month", "billingMonth",
      "baseFee", "adj", "netAmount", "paidAmount", "remainingAmount",
      "status", "lastPayDate", "generatedAt", "updatedAt"
    )
    VALUES (
      s."id", v_yr, v_mo, v_canonical_bm,
      v_base, v_adj, v_net, v_paid_for_month, v_remaining,
      v_status, CASE WHEN v_paid_for_month > 0 THEN v_last_pay_date ELSE NULL END,
      COALESCE(s."createdAt", CURRENT_TIMESTAMP), CURRENT_TIMESTAMP
    )
    ON CONFLICT ("studentId", "year", "month") DO NOTHING;

    SELECT "id" INTO v_mf_id
      FROM "MonthlyFee"
     WHERE "studentId" = s."id" AND "year" = v_yr AND "month" = v_mo;

    SELECT COUNT(*), COALESCE(SUM("amount"), 0)
      INTO v_pay_count, v_sum_payments
      FROM "FeePayment"
     WHERE "studentId" = s."id";

    v_remaining_to_alloc := v_paid_for_month;

    IF v_pay_count > 0 AND ABS(v_sum_payments - v_student_paid) < 0.001 THEN
      -- Clean history: all FeePayment rows reconcile directly with Student.paid
      FOR p IN
        SELECT * FROM "FeePayment"
         WHERE "studentId" = s."id"
         ORDER BY "payDate" ASC, "id" ASC
      LOOP
        v_alloc := LEAST(GREATEST(0, COALESCE(p."amount", 0)), v_remaining_to_alloc);
        v_credit := GREATEST(0, COALESCE(p."amount", 0) - v_alloc);

        IF v_alloc > 0 THEN
          INSERT INTO "FeePaymentAllocation" ("paymentId", "monthlyFeeId", "studentId", "amount")
          VALUES (p."id", v_mf_id, s."id", v_alloc)
          ON CONFLICT ("paymentId", "monthlyFeeId") DO NOTHING;
        END IF;

        UPDATE "FeePayment"
           SET "allocatedAmount" = v_alloc,
               "creditAmount" = v_credit,
               "isLegacySuperseded" = false
         WHERE "id" = p."id";

        v_remaining_to_alloc := GREATEST(0, v_remaining_to_alloc - v_alloc);
      END LOOP;

    ELSIF v_pay_count > 0 THEN
      -- Legacy pre-migration overwrite edits: preserve every FeePayment row,
      -- allocate only the reconciled Student.paid amount without double-counting.
      v_keep_payment_id := NULL;
      IF v_student_paid > 0 THEN
        SELECT "id" INTO v_keep_payment_id
          FROM "FeePayment"
         WHERE "studentId" = s."id" AND ABS("amount" - v_student_paid) < 0.001
         ORDER BY "id" DESC
         LIMIT 1;

        IF v_keep_payment_id IS NULL THEN
          SELECT "id" INTO v_keep_payment_id
            FROM "FeePayment"
           WHERE "studentId" = s."id" AND "amount" > 0
           ORDER BY "id" DESC
           LIMIT 1;
        END IF;
      END IF;

      FOR p IN
        SELECT * FROM "FeePayment"
         WHERE "studentId" = s."id"
         ORDER BY "id" ASC
      LOOP
        IF v_keep_payment_id IS NOT NULL AND p."id" = v_keep_payment_id THEN
          v_alloc := LEAST(v_paid_for_month, GREATEST(0, COALESCE(p."amount", 0)));
          v_credit := GREATEST(0, v_student_paid - v_alloc);
          IF v_alloc > 0 THEN
            INSERT INTO "FeePaymentAllocation" ("paymentId", "monthlyFeeId", "studentId", "amount")
            VALUES (p."id", v_mf_id, s."id", v_alloc)
            ON CONFLICT ("paymentId", "monthlyFeeId") DO NOTHING;
          END IF;
          UPDATE "FeePayment"
             SET "allocatedAmount" = v_alloc,
                 "creditAmount" = v_credit,
                 "isLegacySuperseded" = false
           WHERE "id" = p."id";
        ELSE
          UPDATE "FeePayment"
             SET "allocatedAmount" = 0,
                 "creditAmount" = 0,
                 "isLegacySuperseded" = true
           WHERE "id" = p."id";
        END IF;
      END LOOP;

    ELSIF v_student_paid > 0 THEN
      -- Student had paid > 0 without any FeePayment row: create one baseline payment record
      INSERT INTO "FeePayment" (
        "studentId", "receiptNo", "billingMonth", "amount", "adj",
        "allocatedAmount", "creditAmount", "isLegacySuperseded",
        "payDate", "payMethod", "payRemarks"
      )
      VALUES (
        s."id",
        COALESCE(NULLIF(trim(s."receiptNo"), ''), 'REC-' || s."id"::TEXT),
        v_canonical_bm,
        v_student_paid,
        v_adj,
        v_paid_for_month,
        v_advance,
        false,
        COALESCE(v_last_pay_date, to_char(CURRENT_DATE, 'YYYY-MM-DD')),
        COALESCE(NULLIF(trim(s."payMethod"), ''), 'Cash'),
        NULLIF(trim(COALESCE(s."payRemarks", '')), '')
      )
      RETURNING "id" INTO v_new_payment_id;

      IF v_paid_for_month > 0 THEN
        INSERT INTO "FeePaymentAllocation" ("paymentId", "monthlyFeeId", "studentId", "amount")
        VALUES (v_new_payment_id, v_mf_id, s."id", v_paid_for_month)
        ON CONFLICT ("paymentId", "monthlyFeeId") DO NOTHING;
      END IF;
    END IF;

    -- Re-sync MonthlyFee.paidAmount & Student.advanceBalance from actual allocations
    UPDATE "MonthlyFee" mf
       SET "paidAmount" = COALESCE((
             SELECT SUM(a."amount") FROM "FeePaymentAllocation" a WHERE a."monthlyFeeId" = mf."id"
           ), 0),
           "remainingAmount" = GREATEST(0, mf."netAmount" - COALESCE((
             SELECT SUM(a."amount") FROM "FeePaymentAllocation" a WHERE a."monthlyFeeId" = mf."id"
           ), 0)),
           "status" = CASE
             WHEN COALESCE((SELECT SUM(a."amount") FROM "FeePaymentAllocation" a WHERE a."monthlyFeeId" = mf."id"), 0) >= mf."netAmount"
                  AND (mf."netAmount" > 0 OR mf."adj" < 0) THEN 'PAID'
             WHEN COALESCE((SELECT SUM(a."amount") FROM "FeePaymentAllocation" a WHERE a."monthlyFeeId" = mf."id"), 0) > 0 THEN 'PARTIAL'
             ELSE 'UNPAID'
           END,
           "lastPayDate" = (
             SELECT MAX(fp."payDate")
               FROM "FeePaymentAllocation" a
               JOIN "FeePayment" fp ON fp."id" = a."paymentId"
              WHERE a."monthlyFeeId" = mf."id"
           )
     WHERE mf."id" = v_mf_id;

    UPDATE "Student"
       SET "advanceBalance" = COALESCE((
             SELECT SUM(fp."creditAmount")
               FROM "FeePayment" fp
              WHERE fp."studentId" = s."id" AND fp."isLegacySuperseded" = false
           ), 0)
     WHERE "id" = s."id";
  END LOOP;
END $$;
