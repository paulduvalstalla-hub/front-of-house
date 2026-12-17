import "server-only";
import * as google from "./google";
import { hasKey } from "./http";
import * as tripadvisor from "./tripadvisor";
import { REAL_SOURCES, type PlaceHit, type RealRestaurant, type RealSource } from "./types";

type Site = {
  search: (name: string, city: string) => Promise<PlaceHit[]>;
  place: (id: string) => Promise<RealRestaurant>;
  id: RegExp;
};

export const SITES: Record<RealSource, Site> = {
  Google: { ...google, id: /^[\w-]{10,300}$/ },
  TripAdvisor: { ...tripadvisor, id: /^\d{1,12}$/ },
};

export function sourceFrom(value: unknown): RealSource | null {
  return REAL_SOURCES.find((s) => s === value) ?? null;
}

/** The sites this server has a key for. */
export function connectedSources() {
  return REAL_SOURCES.filter(hasKey);
}
