import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { JOBS_PAGE, MIN_SCORE, jobsLimitSchema } from "@/lib/validation";

export async function GET(
  request: NextRequest,
  { params }: RouteContext<"/api/searches/[searchId]/jobs">,
) {
  const { searchId } = await params;
  if (!z.uuid().safeParse(searchId).success) {
    return NextResponse.json({ error: "Search not found." }, { status: 404 });
  }

  const limit = jobsLimitSchema.parse(request.nextUrl.searchParams.get("limit") ?? JOBS_PAGE);
  // Weaker fits stay in the table for the record; the page and the emails only show these.
  const shown = { score: { gte: MIN_SCORE } };

  const search = await db().search.findUnique({
    where: { id: searchId },
    select: {
      status: true,
      roles: true,
      extraRoles: true,
      locations: true,
      remoteOnly: true,
      createdAt: true,
      _count: { select: { jobs: { where: shown } } },
      jobs: {
        where: shown,
        // id breaks ties, so rows with the same score keep their places between refreshes.
        orderBy: [{ score: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }, { id: "asc" }],
        take: limit,
        select: {
          id: true,
          title: true,
          company: true,
          location: true,
          score: true,
          reason: true,
          url: true,
          source: true,
          status: true,
        },
      },
    },
  });

  if (!search) {
    return NextResponse.json({ error: "Search not found." }, { status: 404 });
  }

  const { jobs, _count, ...meta } = search;
  return NextResponse.json(
    { search: meta, jobs, total: _count.jobs, fetchedAt: new Date().toISOString() },
    { headers: { "Cache-Control": "no-store" } },
  );
}
