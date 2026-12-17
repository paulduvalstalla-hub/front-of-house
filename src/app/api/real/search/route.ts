import { getSession } from "@/lib/auth";
import { SITES, sourceFrom } from "@/lib/real";
import { problemResponse } from "@/lib/real/http";

const clean = (v: unknown) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "");

// Finds real restaurants by name on Google Maps or Tripadvisor. Open to accounts and demo visits.
export async function POST(req: Request) {
  if (!(await getSession())) return Response.json({ error: "Open the demo or sign in first." }, { status: 401 });
  const body = ((await req.json().catch(() => null)) ?? {}) as { source?: unknown; name?: unknown; city?: unknown };
  const source = sourceFrom(body.source);
  const name = clean(body.name);
  const city = clean(body.city);
  if (!source) return Response.json({ error: "Choose where to look." }, { status: 400 });
  if (name.length < 2 || name.length > 100 || city.length < 2 || city.length > 80) {
    return Response.json({ error: "Type the restaurant's name and its city." }, { status: 400 });
  }
  try {
    return Response.json({ places: await SITES[source].search(name, city) });
  } catch (e) {
    return problemResponse(e, source);
  }
}
