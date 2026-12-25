import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { JOBS_PAGE, jobsLimitSchema } from "@/lib/validation";

export async function GET(
  request: NextRequest,
  { params }: RouteContext<"/api/searches/[searchId]/jobs">,
) {
  const { searchId } = await params;
  if (!z.uuid().safeParse(searchId).success) {
    return NextResponse.json({ error: "Search not found." }, { status: 404 });
  }

  const limit = jobsLimitSchema.parse(request.nextUrl.searchParams.get("limit") ?? JOBS_PAGE);

  const search = await prisma.search.findUnique({
    where: { id: searchId },
    select: {
      status: true,
      roles: true,
      locations: true,
      remoteOnly: true,
      createdAt: true,
      _count: { select: { jobs: true } },
      jobs: {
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
