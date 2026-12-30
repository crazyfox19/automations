-- Jobs found for a title n8n added from the CV, so the person's own titles can be listed first.
-- AlterTable
ALTER TABLE "jobs" ADD COLUMN "from_cv" BOOLEAN NOT NULL DEFAULT false;
