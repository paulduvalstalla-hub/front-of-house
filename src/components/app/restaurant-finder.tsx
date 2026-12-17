"use client";

import { useState, type FormEvent } from "react";
import { post } from "@/lib/real/client";
import { SOURCE_INFO, type PlaceHit, type RealSource } from "@/lib/real/types";
import { SearchIcon } from "./icons";
import { Site } from "./review-bits";

/** Finds a real restaurant on Google Maps or Tripadvisor by name and city. */
export function RestaurantFinder({
  sources,
  onPick,
  onSearch,
  action,
  picking = null,
  showResults = true,
}: {
  /** The sites to offer. With only one, there is nothing to choose. */
  sources: RealSource[];
  onPick: (source: RealSource, id: string) => void;
  /** A new search or another site: whatever was open from the last one no longer applies. */
  onSearch?: () => void;
  /** What picking a result does, e.g. "Get reviews". */
  action: string;
  /** The result being opened, if any. */
  picking?: string | null;
  showResults?: boolean;
}) {
  const [source, setSource] = useState<RealSource>(sources[0] ?? "Google");
  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [hits, setHits] = useState<PlaceHit[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const busy = searching || picking !== null;
  const filled = name.trim().length > 1 && city.trim().length > 1;

  function reset() {
    setHits(null);
    setProblem(null);
    onSearch?.();
  }

  async function search(e: FormEvent) {
    e.preventDefault();
    if (!filled || busy) return;
    reset();
    setSearching(true);
    try {
      setHits((await post<{ places: PlaceHit[] }>("/api/real/search", { source, name, city })).places);
    } catch (err) {
      setProblem((err as Error).message);
    } finally {
      setSearching(false);
    }
  }

  if (sources.length === 0) {
    return (
      <p className="rounded-[var(--radius-window)] border border-line px-5 py-4 text-[15px] text-smoke">
        No review site is connected yet. The server needs an API key from Google Maps or Tripadvisor.
      </p>
    );
  }

  return (
    <div>
      {sources.length > 1 && (
        <div role="group" aria-label="Where to look" className="mb-4 flex flex-wrap gap-2">
          {sources.map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={s === source}
              disabled={busy}
              onClick={() => {
                if (s === source) return;
                reset();
                setSource(s);
              }}
              className={`rounded-lg border px-3.5 py-1.5 ${
                s === source ? "border-linen/60 bg-night-3" : "border-line hover:border-line-strong"
              }`}
            >
              <Site platform={s} />
            </button>
          ))}
        </div>
      )}

      <form onSubmit={search} className="flex flex-wrap gap-2">
        <input
          aria-label="Restaurant name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={100}
          autoComplete="off"
          placeholder="Restaurant name"
          className="min-w-[200px] flex-[2] rounded-lg border border-line-strong bg-night-2 px-4 py-2.5 text-[15px] outline-none placeholder:text-smoke-2 focus:border-lamp/50"
        />
        <input
          aria-label="City"
          value={city}
          onChange={(e) => setCity(e.target.value)}
          maxLength={80}
          autoComplete="off"
          placeholder="City"
          className="min-w-[120px] flex-1 rounded-lg border border-line-strong bg-night-2 px-4 py-2.5 text-[15px] outline-none placeholder:text-smoke-2 focus:border-lamp/50"
        />
        <button
          type="submit"
          disabled={!filled || busy}
          className="flex items-center gap-2 rounded-lg bg-linen px-5 py-2.5 text-[14px] font-medium text-night hover:bg-white disabled:bg-night-4 disabled:text-smoke-2"
        >
          <SearchIcon />
          {searching ? "Searching…" : "Search"}
        </button>
      </form>

      {problem && (
        <p role="alert" className="mt-5 rounded-xl bg-wine/[0.12] px-4 py-3 text-[14px]">
          {problem}
        </p>
      )}

      {hits && showResults && (
        <section aria-label="Search results" className="mt-6">
          {hits.length === 0 ? (
            <p className="text-[14.5px] text-smoke">
              No restaurant found on {SOURCE_INFO[source].label}. Check the spelling and the city.
            </p>
          ) : (
            <>
              <div className="mb-2 flex items-center justify-between text-[13px] text-smoke-2">
                <span>Choose a restaurant</span>
                <Site platform={source} />
              </div>
              <ul className="divide-y divide-line overflow-hidden rounded-[var(--radius-window)] border border-line">
                {hits.map((h) => (
                  <li key={h.id}>
                    <button
                      type="button"
                      onClick={() => onPick(source, h.id)}
                      disabled={busy}
                      className="flex w-full items-center gap-4 px-5 py-3.5 text-left hover:bg-night-2 disabled:opacity-60"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block text-[15px] font-medium">{h.name}</span>
                        <span className="block truncate text-[13px] text-smoke-2">{h.address}</span>
                      </span>
                      <span className="shrink-0 text-[13px] text-smoke">{picking === h.id ? "Getting reviews…" : action}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}
    </div>
  );
}
