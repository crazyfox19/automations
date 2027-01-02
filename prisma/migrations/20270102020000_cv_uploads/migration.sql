-- CreateTable
CREATE TABLE "cv_uploads" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "cv_key" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "read_at" TIMESTAMPTZ(6),
    "removed_at" TIMESTAMPTZ(6),

    CONSTRAINT "cv_uploads_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "cv_uploads_cv_key_key" ON "cv_uploads"("cv_key");

-- CreateIndex
CREATE INDEX "cv_uploads_user_id_read_at_idx" ON "cv_uploads"("user_id", "read_at" DESC);

-- AddForeignKey
ALTER TABLE "cv_uploads" ADD CONSTRAINT "cv_uploads_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- CVs people already have, so they aren't counted again as added today.
INSERT INTO "cv_uploads" ("user_id", "cv_key", "created_at", "read_at")
SELECT DISTINCT ON (cv_key) user_id, cv_key, at, at
FROM (
  SELECT user_id, cv_key, created_at AS at FROM searches WHERE user_id IS NOT NULL AND cv_key IS NOT NULL
  UNION ALL
  SELECT id, cv_key, COALESCE(cv_saved_at, created_at) FROM users WHERE cv_key IS NOT NULL
) known
ORDER BY cv_key, at;
