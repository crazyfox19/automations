-- Places are picked from suggestions and stored in full, so n8n knows each place's country code.
-- AlterTable
ALTER TABLE "searches" ADD COLUMN "places" JSONB NOT NULL DEFAULT '[]';
