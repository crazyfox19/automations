import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { gmailAccount, gmailComposeUrl, mailtoUrl, plainEmail } from "@/lib/apply-email";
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
      // Set when n8n marks the search done; the application emails are written in the seconds after.
      updatedAt: true,
      // Never sent to the page: only used to open the drafts in the person's own Gmail account.
      email: true,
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
          // The application email n8n wrote, for jobs that take applications by email.
          applications: {
            orderBy: { createdAt: "desc" },
            take: 1,
            select: { toEmail: true, subject: true, body: true },
          },
        },
      },
    },
  });

  if (!search) {
    return NextResponse.json({ error: "Search not found." }, { status: 404 });
  }

  const { jobs, _count, email, ...meta } = search;
  const account = gmailAccount(email);
  return NextResponse.json(
    {
      search: meta,
      jobs: jobs.map(({ applyEmail, applications, ...job }) => {
        const draft = applications[0];
        const to = plainEmail(draft?.toEmail) ?? plainEmail(applyEmail);
        const letter = to && draft?.subject && draft.body ? { to, subject: draft.subject, body: draft.body } : null;
        return {
          ...job,
          applyEmail: to,
          application: letter && { ...letter, gmailUrl: gmailComposeUrl(letter, account), mailtoUrl: mailtoUrl(letter) },
        };
      }),
      total: _count.jobs,
      fetchedAt: new Date().toISOString(),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
