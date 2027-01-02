-- AlterTable
ALTER TABLE "cv_profiles" ADD COLUMN     "reader" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "job_scores" (
    "key" TEXT NOT NULL,
    "cv_hash" TEXT,
    "score" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "used_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "job_scores_pkey" PRIMARY KEY ("key")
);

-- CreateIndex
CREATE INDEX "job_scores_cv_hash_idx" ON "job_scores"("cv_hash");
