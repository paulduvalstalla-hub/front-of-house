import "server-only";
import { sql } from "../db";
import { SOURCE_INFO, type RealSource } from "./types";

// Shared by the review sites: the spending guard, the request itself, and one set of errors.

const TIMEOUT_MS = 10_000;

/**
 * Spending guard, for every visitor of the site together. Each total stays below what the site
 * gives for free (checked Dec 2026), so the demo can't run up a bill:
 *   Google       5,000 text searches and 1,000 place details with reviews a month
 *   Tripadvisor  1,000 "billable entities" once per account (each search result counts as one).
 *                Opening the demo uses 2, so the daily cap keeps one busy day from using them all.
 */
const CAPS = {
  "google-search": { day: 300, total: 4_500, ever: false },
  "google-place": { day: 100, total: 900, ever: false },
  tripadvisor: { day: 100, total: 950, ever: true },
} as const;

type Problem = "not-configured" | "limit" | "key" | "not-found" | "unavailable";

export class SourceError extends Error {
  constructor(
    readonly source: RealSource,
    readonly problem: Problem,
  ) {
    super(`${source}: ${problem}`);
  }
}

/** Counts the calls, or refuses them when a cap is reached. If the count can't be kept, nothing is sent. */
export async function spend(source: RealSource, kind: keyof typeof CAPS, units = 1) {
  const cap = CAPS[kind];
  let rows;
  try {
    rows = await sql`
      INSERT INTO api_usage (day, kind, calls)
      SELECT current_date, ${kind}::text, ${units}::int
      WHERE ${units}::int + (
        SELECT coalesce(sum(calls), 0) FROM api_usage
        WHERE kind = ${kind}::text AND (${cap.ever}::boolean OR day >= date_trunc('month', current_date))
      ) <= ${cap.total}::int
      ON CONFLICT (day, kind) DO UPDATE SET calls = api_usage.calls + EXCLUDED.calls
      WHERE api_usage.calls + EXCLUDED.calls <= ${cap.day}::int
      RETURNING calls`;
  } catch (e) {
    console.error("api_usage:", e instanceof Error ? e.message : e);
    throw new SourceError(source, "unavailable");
  }
  if (rows.length === 0) throw new SourceError(source, "limit");
}

const KEYS: Record<RealSource, string> = {
  Google: "GOOGLE_MAPS_API_KEY",
  TripAdvisor: "TRIPADVISOR_API_KEY",
};

export function hasKey(source: RealSource) {
  return !!process.env[KEYS[source]]?.trim();
}

/** The site's API key. Read on the server only; it never reaches the browser. */
export function keyFor(source: RealSource) {
  const key = process.env[KEYS[source]]?.trim();
  if (!key) throw new SourceError(source, "not-configured");
  return key;
}

export async function request<T>(
  source: RealSource,
  url: string,
  init: { headers: Record<string, string>; body?: unknown },
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: init.body ? "POST" : "GET",
      headers: { accept: "application/json", ...(init.body ? { "content-type": "application/json" } : {}), ...init.headers },
      body: init.body ? JSON.stringify(init.body) : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (res.ok) return (await res.json()) as T;
  } catch {
    throw new SourceError(source, "unavailable");
  }

  // The site explains what is wrong (key, billing, plan): keep that in the server log, never in the page.
  const detail = (await res.text().catch(() => "")).slice(0, 600);
  console.error(`${source} answered ${res.status}: ${detail}`);
  if (res.status === 401 || res.status === 403 || /api[ _]key/i.test(detail)) throw new SourceError(source, "key");
  if (res.status === 404 || res.status === 400) throw new SourceError(source, "not-found");
  if (res.status === 429) throw new SourceError(source, "limit");
  throw new SourceError(source, "unavailable");
}

export function problemResponse(e: unknown, source: RealSource) {
  if (!(e instanceof SourceError)) console.error(e);
  const problem = e instanceof SourceError ? e.problem : "unavailable";
  const site = SOURCE_INFO[source].label;
  const { status, error } = {
    "not-configured": { status: 503, error: `${site} isn't connected yet: the server needs ${KEYS[source]}.` },
    limit: { status: 429, error: `This demo has used its free ${site} requests for now. Try again later.` },
    key: { status: 502, error: `${site} refused the key. Check the key, the billing and the plan on that account.` },
    "not-found": { status: 404, error: `${site} couldn't find that restaurant. Try another search.` },
    unavailable: { status: 502, error: `Couldn't reach ${site}. Try again in a moment.` },
  }[problem];
  return Response.json({ error, problem }, { status });
}

/** Links from the sites are shown as links, so only web addresses are let through. */
export const web = (u: unknown) => (typeof u === "string" && /^https?:\/\//i.test(u) ? u : "");

export const stars = (n: unknown) => Math.min(5, Math.max(1, Math.round(Number(n) || 1)));

/** When a review was written, as a timestamp. 0 when there is no usable date. */
export function timestamp(value: string | undefined) {
  const t = value ? new Date(value).getTime() : NaN;
  return Number.isNaN(t) ? 0 : t;
}

/** "October 2026". Empty when there is no usable date. */
export function monthLabel(value: string | undefined) {
  const t = timestamp(value);
  return t ? new Date(t).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }) : "";
}
