import "server-only";
import { SourceError, keyFor, monthLabel, request, spend, stars, timestamp, web } from "./http";
import type { PlaceHit, RealRestaurant } from "./types";

// Tripadvisor's Terra API, which replaced its Content API in August 2026: https://docs.terra.tripadvisor.com

const BASE = "https://terra.tripadvisor.com/api";
const RESULTS = 5;

type Localized = { language?: string; value?: string; primary?: boolean }[];
type Location = {
  id?: number;
  names?: Localized;
  addresses?: { formatted?: string; language?: string }[];
  categories?: { display_name?: string }[];
  traveler_ratings?: { overall?: { rating?: number; count?: number } };
  urls?: { official?: string; tripadvisor?: { main?: string } };
  phone_numbers?: { value?: string }[];
  opening_hours?: { formatted?: unknown[] };
};
type Review = {
  id?: number;
  publish_ts?: string;
  travel_date?: string;
  rating?: number;
  title?: Localized;
  text?: Localized;
  url?: string;
  user?: { username?: string; avatar_url?: { url?: string } };
};

const headers = () => ({ "X-API-Key": keyFor("TripAdvisor") });
/** The version the author wrote; otherwise English; otherwise whatever there is. */
const pick = (l: Localized | undefined) =>
  (l?.find((t) => t.primary) ?? l?.find((t) => t.language?.startsWith("en")) ?? l?.[0])?.value?.trim() ?? "";
const addressOf = (l: Location) =>
  (l.addresses?.find((a) => a.language?.startsWith("en")) ?? l.addresses?.[0])?.formatted ?? "";

export async function search(name: string, city: string): Promise<PlaceHit[]> {
  const h = headers();
  await spend("TripAdvisor", "tripadvisor", RESULTS);
  const q = new URLSearchParams({
    version: "1",
    query: name,
    geo_name: city,
    category: "RESTAURANT",
    locale: "en-US",
    size: String(RESULTS),
  });
  const { data = [] } = await request<{ data?: { location?: Location }[] }>(
    "TripAdvisor",
    `${BASE}/catalog/locations/search?${q}`,
    { headers: h },
  );
  return data.flatMap(({ location: l }) =>
    l?.id && pick(l.names) ? [{ id: String(l.id), name: pick(l.names), address: addressOf(l) }] : [],
  );
}

export async function place(id: string): Promise<RealRestaurant> {
  const h = headers();
  const load = () =>
    Promise.all([
      request<Location>("TripAdvisor", `${BASE}/locations/${id}?version=1&locale=en-US`, { headers: h }),
      // "primary" returns reviews as the guest wrote them, never machine-translated.
      request<{ data?: Review[] }>("TripAdvisor", `${BASE}/locations/${id}/reviews?version=1&language=primary&size=5`, {
        headers: h,
      }),
    ]);
  await spend("TripAdvisor", "tripadvisor", 2);
  const [l, { data: reviews = [] }] = await load().catch(async (e) => {
    // Some accounts may only read places on their own allowlist: add this one, then try once more.
    if (!(e instanceof SourceError) || e.problem !== "not-found") throw e;
    await request("TripAdvisor", `${BASE}/allowlist`, { headers: h, body: { operation_type: "APPEND", allowlist: [Number(id)] } });
    return load();
  });
  const url = web(l.urls?.tripadvisor?.main);
  return {
    source: "TripAdvisor",
    id,
    name: pick(l.names) || "This restaurant",
    address: addressOf(l),
    kind: l.categories?.[0]?.display_name ?? "Restaurant",
    rating: l.traveler_ratings?.overall?.rating ?? null,
    ratingCount: l.traveler_ratings?.overall?.count ?? 0,
    url,
    phone: l.phone_numbers?.[0]?.value ?? "",
    website: web(l.urls?.official),
    hours: (l.opening_hours?.formatted ?? []).filter((x): x is string => typeof x === "string"),
    reviews: reviews.map((r, i) => ({
      id: String(r.id ?? `${id}-${i}`),
      platform: "TripAdvisor" as const,
      author: r.user?.username?.trim() || "A Tripadvisor member",
      authorUrl: "",
      authorPhoto: web(r.user?.avatar_url?.url),
      stars: stars(r.rating),
      at: timestamp(r.publish_ts),
      visited: monthLabel(r.travel_date),
      title: pick(r.title),
      text: pick(r.text).slice(0, 5_000),
      url: web(r.url) || url,
    })),
  };
}
