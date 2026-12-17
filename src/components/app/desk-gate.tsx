"use client";

import type { ReactNode } from "react";
import { REAL_SOURCES, SOURCE_INFO } from "@/lib/real/types";
import { useDesk } from "./desk-store";
import { RestaurantFinder } from "./restaurant-finder";
import { Dots } from "./review-bits";

/** Waits for the saved desk to load. */
export function DeskGate({ children }: { children: ReactNode }) {
  const { ready, loadError, retryLoad } = useDesk();
  if (loadError) {
    return (
      <div className="grid min-h-dvh place-items-center bg-night px-5">
        <div className="max-w-[380px] text-center">
          <p className="text-[15px] text-linen">{loadError}</p>
          <button
            type="button"
            onClick={retryLoad}
            className="mt-5 rounded-lg bg-linen px-4 py-2 text-[14px] font-medium text-night hover:bg-white"
          >
            Try again
          </button>
        </div>
      </div>
    );
  }
  if (!ready) {
    return (
      <div className="grid min-h-dvh place-items-center bg-night" role="status">
        <Dots />
        <span className="sr-only">Opening your inbox</span>
      </div>
    );
  }
  return <>{children}</>;
}

/** For the pages about one restaurant: choose it first, then wait for its real reviews. */
export function NeedsRestaurant({ children }: { children: ReactNode }) {
  const desk = useDesk();

  if (!desk.hasRestaurant) {
    return (
      <div className="mx-auto max-w-[720px] px-5 py-14 lg:px-10">
        <h1 className="font-serif text-[30px] leading-tight tracking-[-0.025em]">Which restaurant is yours?</h1>
        <p className="mb-7 mt-3 max-w-[56ch] text-[14.5px] text-smoke">
          Find it on Google Maps or Tripadvisor. Its real reviews open in your inbox, with a reply drafted for each one.
        </p>
        <RestaurantFinder sources={desk.sources} onPick={desk.chooseRestaurant} action="This one" />
      </div>
    );
  }
  if (desk.restaurant) return <>{children}</>;

  const failed = REAL_SOURCES.flatMap((s) => {
    const l = desk.listings[s];
    return l?.status === "error" ? [{ source: s, error: l.error }] : [];
  });
  const waiting = REAL_SOURCES.some((s) => desk.listings[s]?.status === "loading");
  if (failed.length > 0 && !waiting) {
    return (
      <div className="grid min-h-[70dvh] place-items-center px-5">
        <div className="max-w-[440px] text-center">
          <p className="font-serif text-[22px] tracking-[-0.01em]">The reviews didn&rsquo;t load</p>
          {failed.map((f) => (
            <p key={f.source} className="mt-2 text-[14px] text-smoke">
              {f.error}
            </p>
          ))}
          <button
            type="button"
            onClick={() => failed.forEach((f) => desk.retryListing(f.source))}
            className="mt-5 rounded-lg bg-linen px-4 py-2 text-[14px] font-medium text-night hover:bg-white"
          >
            Try again
          </button>
        </div>
      </div>
    );
  }
  return (
    <div className="grid min-h-[70dvh] place-items-center px-5" role="status">
      <p className="flex items-center gap-2.5 text-[14.5px] text-smoke">
        Getting the latest reviews from{" "}
        {desk.sources.length ? desk.sources.map((s) => SOURCE_INFO[s].label).join(" and ") : "the review sites"} <Dots />
      </p>
    </div>
  );
}
