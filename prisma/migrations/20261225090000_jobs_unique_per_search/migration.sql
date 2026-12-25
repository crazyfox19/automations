-- The 07:00 run now runs every person's newest search.
-- Two searches can find the same job, so a link is unique per search, not overall.

-- DropIndex
DROP INDEX "jobs_url_key";

-- CreateIndex
CREATE UNIQUE INDEX "jobs_search_id_url_key" ON "jobs"("search_id", "url");
