import { getSession } from "@/lib/auth";
import { SITES, sourceFrom } from "@/lib/real";
import { problemResponse } from "@/lib/real/http";

// One real restaurant with the reviews the site shares (up to five).
export async function POST(req: Request) {
  if (!(await getSession())) return Response.json({ error: "Open the demo or sign in first." }, { status: 401 });
  const body = ((await req.json().catch(() => null)) ?? {}) as { source?: unknown; id?: unknown };
  const source = sourceFrom(body.source);
  if (!source || typeof body.id !== "string" || !SITES[source].id.test(body.id)) {
    return Response.json({ error: "Choose a restaurant from the list." }, { status: 400 });
  }
  try {
    return Response.json({ restaurant: await SITES[source].place(body.id) });
  } catch (e) {
    return problemResponse(e, source);
  }
}
