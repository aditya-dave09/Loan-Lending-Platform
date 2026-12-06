-- Existing entries were already reflected in balances. Preserve their meaning.
CREATE TYPE "RepaymentReviewStatus" AS ENUM ('LEGACY_RECORDED', 'PENDING', 'APPROVED', 'REJECTED');
ALTER TABLE "repayment_transactions"
  ADD COLUMN "review_status" "RepaymentReviewStatus" NOT NULL DEFAULT 'LEGACY_RECORDED',
  ADD COLUMN "reviewed_at" TIMESTAMP(3),
  ADD COLUMN "reviewed_by" TEXT,
  ADD COLUMN "rejection_reason" TEXT;
CREATE INDEX "repayment_transactions_review_status_idx" ON "repayment_transactions"("review_status");
