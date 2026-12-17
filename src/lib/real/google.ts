import "server-only";
import { keyFor, monthLabel, request, spend, stars, timestamp, web } from "./http";
import type { PlaceHit, RealRestaurant } from "./types";

// Google Places API (New): https://developers.google.com/maps/documentation/places/web-service/op-overview
// The field list decides the price of a call, so it asks only for what the page shows.

const BASE = "https://places.googleapis.com/v1";

type Text = { text?: string };
type Place = {
  id?: string;
  displayName?: Text;
  formattedAddress?: string;
  primaryTypeDisplayName?: Text;
  rating?: number;
  userRatingCount?: number;
  googleMapsUri?: string;
  nationalPhoneNumber?: string;
  websiteUri?: string;
  regularOpeningHours?: { weekdayDescriptions?: string[] };
  reviews?: {
    name?: string;
    publishTime?: string;
    text?: Text;
    originalText?: Text;
    rating?: number;
    authorAttribution?: { displayName?: string; uri?: string; photoUri?: string };
    googleMapsUri?: string;
    visitDate?: { year?: number; month?: number };
  }[];
};

const headers = (fields: string) => ({ "X-Goog-Api-Key": keyFor("Google"), "X-Goog-FieldMask": fields });

export async function search(name: string, city: string): Promise<PlaceHit[]> {
  const h = headers("places.id,places.displayName,places.formattedAddress");
  await spend("Google", "google-search");
  const { places = [] } = await request<{ places?: Place[] }>("Google", `${BASE}/places:searchText`, {
    headers: h,
    body: { textQuery: `${name}, ${city}`, includedType: "restaurant", pageSize: 5, languageCode: "en" },
  });
  return places.flatMap((p) =>
    p.id && p.displayName?.text ? [{ id: p.id, name: p.displayName.text, address: p.formattedAddress ?? "" }] : [],
  );
}

export async function place(id: string): Promise<RealRestaurant> {
  const h = headers(
    "id,displayName,formattedAddress,primaryTypeDisplayName,rating,userRatingCount,googleMapsUri,nationalPhoneNumber,websiteUri,regularOpeningHours.weekdayDescriptions,reviews",
  );
  await spend("Google", "google-place");
  const p = await request<Place>("Google", `${BASE}/places/${encodeURIComponent(id)}?languageCode=en`, { headers: h });
  const url = web(p.googleMapsUri);
  return {
    source: "Google",
    id,
    name: p.displayName?.text ?? "This restaurant",
    address: p.formattedAddress ?? "",
    kind: p.primaryTypeDisplayName?.text ?? "Restaurant",
    rating: p.rating ?? null,
    ratingCount: p.userRatingCount ?? 0,
    url,
    phone: p.nationalPhoneNumber ?? "",
    website: web(p.websiteUri),
    hours: p.regularOpeningHours?.weekdayDescriptions ?? [],
    reviews: (p.reviews ?? []).map((r, i) => ({
      id: r.name ?? `${id}-${i}`,
      platform: "Google" as const,
      author: r.authorAttribution?.displayName?.trim() || "A Google user",
      authorUrl: web(r.authorAttribution?.uri),
      authorPhoto: web(r.authorAttribution?.photoUri),
      stars: stars(r.rating),
      at: timestamp(r.publishTime),
      visited: r.visitDate?.year && r.visitDate.month ? monthLabel(`${r.visitDate.year}-${String(r.visitDate.month).padStart(2, "0")}-01`) : "",
      title: "",
      text: (r.originalText?.text ?? r.text?.text ?? "").trim().slice(0, 5_000),
      url: web(r.googleMapsUri) || url,
    })),
  };
}
