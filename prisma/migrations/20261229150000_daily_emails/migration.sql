-- "Stop daily emails": the 07:00 run skips a person whose newest search has this off.
-- AlterTable
ALTER TABLE "searches" ADD COLUMN "daily_emails" BOOLEAN NOT NULL DEFAULT true;
