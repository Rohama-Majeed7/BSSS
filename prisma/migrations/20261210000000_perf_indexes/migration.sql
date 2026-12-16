-- Performance indexes for hot query paths
-- MonthlyFee: studentId lookup (used in attachFeeLedgersToStudents bulk join)
CREATE INDEX IF NOT EXISTS "MonthlyFee_studentId_idx" ON "MonthlyFee"("studentId");

-- FeePayment: composite index for the most common filtered query
-- (studentId + isLegacySuperseded=false used in every fee ledger lookup)
CREATE INDEX IF NOT EXISTS "FeePayment_studentId_isLegacySuperseded_idx"
  ON "FeePayment"("studentId", "isLegacySuperseded");
