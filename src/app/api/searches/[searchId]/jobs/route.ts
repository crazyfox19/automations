import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { plainEmail } from "@/lib/apply-email";
import { db } from "@/lib/db";
import { getAccount } from "@/lib/session";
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
      userId: true,
      cvKey: true,
      _count: { select: { jobs: { where: shown } } },
      jobs: {
        where: shown,
        // The titles the person chose first, then the ones n8n added from the CV, highest score first in each.
        // id breaks ties, so rows with the same score keep their places between refreshes.
        orderBy: [{ fromCv: "asc" }, { score: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }, { id: "asc" }],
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
          fromCv: true,
          applyEmail: true,
          postedAt: true,
          // Whether an application was written: by the person's tap, or by n8n before letters existed.
          _count: { select: { letters: { where: { body: { not: null } } }, applications: { where: { body: { not: null } } } } },
        },
      },
    },
  });

  if (!search) {
    return NextResponse.json({ error: "Search not found." }, { status: 404 });
  }

  const { jobs, _count, userId, cvKey, ...meta } = search;
  // Results links are public, so what was written from the CV is only mentioned to the search's owner.
  const owner = userId !== null && (await getAccount())?.id === userId;
  return NextResponse.json(
    {
      search: { ...meta, hasCv: cvKey !== null },
      jobs: jobs.map(({ applyEmail, _count: written, ...job }) => ({
        ...job,
        applyEmail: plainEmail(applyEmail),
        written: owner && written.letters + written.applications > 0,
      })),
      total: _count.jobs,
      fetchedAt: new Date().toISOString(),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
