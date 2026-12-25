import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";

export async function GET(
  _request: Request,
  { params }: RouteContext<"/api/searches/[searchId]/jobs">,
) {
  const { searchId } = await params;
  if (!z.uuid().safeParse(searchId).success) {
    return NextResponse.json({ error: "Search not found." }, { status: 404 });
  }

  const search = await prisma.search.findUnique({
    where: { id: searchId },
    select: {
      status: true,
      roles: true,
      locations: true,
      remoteOnly: true,
      createdAt: true,
      jobs: {
        orderBy: [{ score: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }],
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

  const { jobs, ...meta } = search;
  return NextResponse.json(
    { search: meta, jobs, fetchedAt: new Date().toISOString() },
    { headers: { "Cache-Control": "no-store" } },
  );
}
