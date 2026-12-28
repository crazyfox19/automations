import { NextResponse, type NextRequest } from "next/server";
import { suggestPlaces, warmPlaces } from "@/lib/places";

// Suggestions for "Add a country or city": /api/places?q=dela&tz=Africa/Lagos
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const query = (params.get("q") ?? "").slice(0, 80);
  const timeZone = (params.get("tz") ?? "").slice(0, 64) || undefined;
  if (!query) {
    // Sent when the place box opens, so the list is ready by the time someone has typed two letters.
    warmPlaces();
    return NextResponse.json({ places: [] }, { headers: { "Cache-Control": "no-store" } });
  }
  return NextResponse.json(
    { places: suggestPlaces(query, timeZone) },
    // The same query always gives the same places, so browsers may reuse an answer for a day.
    { headers: { "Cache-Control": "public, max-age=86400" } },
  );
}
