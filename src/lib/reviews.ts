// A guest review, in one shape for the whole app: from Google or Tripadvisor, or pasted by hand.

export type Platform = "Google" | "TripAdvisor" | "Yelp" | "OpenTable";

/** Where a pasted review can come from. Only the sites in real/types.ts are connected. */
export const PLATFORMS: { id: Platform; name: string }[] = [
  { id: "Google", name: "Google Maps" },
  { id: "TripAdvisor", name: "Tripadvisor" },
  { id: "Yelp", name: "Yelp" },
  { id: "OpenTable", name: "OpenTable" },
];

export const platformName = (p: Platform) => PLATFORMS.find((x) => x.id === p)?.name ?? p;

export type Review = {
  id: string;
  platform: Platform;
  author: string;
  authorUrl: string;
  authorPhoto: string;
  stars: number;
  /** When it was written (or pasted), as a timestamp. 0 when the site doesn't say. */
  at: number;
  /** Month of the visit, when the site gives one. */
  visited: string;
  title: string;
  /** The guest's own words, in their own language. Empty for a rating with no text. */
  text: string;
  /** The review on its site. Empty for a pasted review. */
  url: string;
};

const plural = (n: number, unit: string) => `${n} ${unit}${n === 1 ? "" : "s"} ago`;

/** "4 min ago", "2 weeks ago"… Empty until the browser's clock is known. */
export function reviewAge(r: Pick<Review, "at">, now: number) {
  if (!r.at || !now) return "";
  const min = Math.floor(Math.max(0, now - r.at) / 60_000);
  if (min < 1) return "just now";
  if (min < 60) return `${min} min ago`;
  const hours = Math.floor(min / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "yesterday";
  if (days < 14) return plural(days, "day");
  if (days < 60) return plural(Math.floor(days / 7), "week");
  if (days < 365) return plural(Math.floor(days / 30.4), "month");
  return plural(Math.floor(days / 365), "year");
}

/** The message sent to the agent for a review, in the same shape a manager would paste. */
export function reviewPrompt(r: Review) {
  // Tripadvisor only gives usernames ("Companion4398"), which read oddly in a greeting.
  const author =
    r.platform === "TripAdvisor" && r.url ? `${r.author} (a username, not a name: don't use it in the reply)` : r.author;
  const words = [r.title, r.text].filter(Boolean).join(". ") || "(The guest left a star rating with no text.)";
  return `${r.platform}, ${r.stars} stars, from ${author}: ${words}`;
}

/** A short one-way code for a review, so "replied" can be remembered without keeping anything from the site. */
export function fingerprint(id: string) {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < id.length; i++) {
    const c = id.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}
