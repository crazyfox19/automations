-- Searches now take free job titles and free locations (countries or cities).
-- An empty locations list means anywhere in the world; remote only becomes opt-in.

ALTER TABLE "searches" RENAME COLUMN "regions" TO "locations";

-- The old "International" choice meant worldwide: map it to an empty list.
UPDATE "searches"
SET "locations" = CASE
  WHEN "locations" IS NULL OR 'International' = ANY ("locations") THEN ARRAY[]::TEXT[]
  ELSE "locations"
END;

ALTER TABLE "searches" ALTER COLUMN "locations" SET DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "searches" ALTER COLUMN "remote_only" SET DEFAULT false;
