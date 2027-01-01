-- AlterTable
ALTER TABLE "users" ADD COLUMN     "cv_key" TEXT,
ADD COLUMN     "cv_name" TEXT,
ADD COLUMN     "cv_saved_at" TIMESTAMPTZ(6),
ADD COLUMN     "cv_size" INTEGER;
