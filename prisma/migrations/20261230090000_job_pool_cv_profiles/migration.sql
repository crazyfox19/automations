-- Titles the AI added from the CV.
ALTER TABLE "searches" ADD COLUMN "extra_roles" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

-- What was read from each CV (text, level, country, fitting titles).
CREATE TABLE "cv_profiles" (
    "cv_key" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'reading',
    "cv_text" TEXT,
    "level" TEXT,
    "years" INTEGER,
    "country" TEXT,
    "roles" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cv_profiles_pkey" PRIMARY KEY ("cv_key")
);

-- Job ads collected ahead of time from the boards.
CREATE TABLE "job_pool" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "source" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "title_words" TEXT NOT NULL,
    "company" TEXT NOT NULL,
    "location" TEXT,
    "description" TEXT,
    "apply_email" TEXT,
    "company_domain" TEXT,
    "is_remote" BOOLEAN NOT NULL DEFAULT false,
    "level" TEXT NOT NULL DEFAULT 'any',
    "only_countries" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "country" TEXT,
    "query" TEXT,
    "posted_at" TIMESTAMPTZ(6),
    "first_seen_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_seen_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "job_pool_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "job_pool_url_key" ON "job_pool"("url");
CREATE INDEX "job_pool_posted_at_idx" ON "job_pool"("posted_at" DESC);
