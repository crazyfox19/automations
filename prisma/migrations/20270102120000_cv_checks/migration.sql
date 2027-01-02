-- CreateTable
CREATE TABLE "cv_checks" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "cv_key" TEXT,
    "points" JSONB,
    "ads" INTEGER,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "done_at" TIMESTAMPTZ(6),

    CONSTRAINT "cv_checks_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "cv_checks_user_id_created_at_idx" ON "cv_checks"("user_id", "created_at" DESC);

-- AddForeignKey
ALTER TABLE "cv_checks" ADD CONSTRAINT "cv_checks_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
