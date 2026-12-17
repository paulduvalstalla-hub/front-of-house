"use client";

import Link from "next/link";
import { useState } from "react";
import { PlatformLogo } from "@/components/platform-logo";
import { REAL_SOURCES, SOURCE_INFO, type RealSource } from "@/lib/real/types";
import { useDesk } from "./desk-store";
import { RestaurantFinder } from "./restaurant-finder";
import { Dots } from "./review-bits";

const button = "rounded-lg border border-line px-3.5 py-1.5 text-[13.5px] text-smoke hover:border-line-strong hover:text-linen";

/** One site: what it is sending right now, and (for an account) the button to connect or disconnect it. */
function SiteRow({ source }: { source: RealSource }) {
  const desk = useDesk();
  const [finding, setFinding] = useState(false);
  const { label } = SOURCE_INFO[source];
  const available = desk.sources.includes(source);
  const listing = desk.listings[source];
  const mine = desk.account.kind === "user";

  let detail;
  if (!available) detail = "Needs an API key on the server.";
  else if (!listing) detail = "Not connected.";
  else if (listing.status === "loading")
    detail = (
      <>
        Getting reviews <Dots />
      </>
    );
  else if (listing.status === "error") detail = listing.error;
  else {
    const r = listing.restaurant;
    detail = `${r.name}: ${r.rating?.toFixed(1) ?? "no"} stars from ${r.ratingCount.toLocaleString("en-US")} reviews, ${r.reviews.length} in your inbox.`;
  }

  return (
    <li className="px-5 py-4">
      <div className="flex flex-wrap items-center gap-4">
        <PlatformLogo platform={source} size={40} tile />
        <div className="min-w-[200px] flex-1">
          <p className="flex items-center gap-2.5 text-[15px] font-medium">
            {label}
            {listing?.status === "ready" && (
              <span className="flex items-center gap-1.5 text-[13px] font-normal text-sage">
                <span className="size-1.5 rounded-full bg-sage" /> Live
              </span>
            )}
          </p>
          <p className="mt-0.5 text-[13px] text-smoke">{detail}</p>
        </div>
        {listing?.status === "error" && (
          <button type="button" onClick={() => desk.retryListing(source)} className={button}>
            Try again
          </button>
        )}
        {mine && available && (
          <button
            type="button"
            onClick={() => {
              if (listing) desk.disconnect(source);
              else setFinding((f) => !f);
            }}
            className={button}
          >
            {listing ? "Disconnect" : finding ? "Cancel" : "Connect"}
          </button>
        )}
      </div>
      {finding && !listing && (
        <div className="mt-5">
          <RestaurantFinder
            sources={[source]}
            action="Connect"
            onPick={(s, id) => {
              setFinding(false);
              if (desk.hasRestaurant) desk.connect(s, id);
              else desk.chooseRestaurant(s, id);
            }}
          />
        </div>
      )}
    </li>
  );
}

export function Integrations() {
  const desk = useDesk();
  return (
    <div className="mx-auto max-w-[880px] px-5 py-8 lg:px-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-serif text-[30px] leading-none tracking-[-0.025em]">Integrations</h1>
        <Link
          href="/dashboard/any-restaurant"
          className="rounded-lg bg-linen px-4 py-2 text-[14px] font-medium text-night hover:bg-white"
        >
          Try any restaurant
        </Link>
      </div>
      <p className="mt-3 max-w-[60ch] text-[14.5px] text-smoke">
        Real reviews, straight from each site&rsquo;s official API. They are fetched every time you open the app and never
        saved.
      </p>

      <ul className="mt-8 divide-y divide-line rounded-[var(--radius-window)] border border-line">
        {REAL_SOURCES.map((s) => (
          <SiteRow key={s} source={s} />
        ))}
        <li className="flex flex-wrap items-center gap-4 px-5 py-4">
          <PlatformLogo platform="OpenTable" size={40} tile />
          <div className="min-w-[200px] flex-1">
            <p className="text-[15px] font-medium">OpenTable</p>
            <p className="mt-0.5 text-[13px] text-smoke">Only approved partners can connect.</p>
          </div>
        </li>
      </ul>

      <h2 className="mt-12 font-serif text-[21px] tracking-[-0.015em]">Posting replies</h2>
      <p className="mt-2 max-w-[62ch] text-[14px] leading-relaxed text-smoke">
        Both sites only let a restaurant&rsquo;s owner reply. With the owner&rsquo;s access, and each site&rsquo;s approval,
        replies could be posted from here. For now you copy the reply and the app opens the review for you.
      </p>

      <h2 className="mt-12 font-serif text-[21px] tracking-[-0.015em]">Not in this prototype yet</h2>
      <ul className="mt-3 space-y-2 text-[14px] text-smoke">
        <li>Slack: a message to the owner whenever a review is held for them.</li>
        <li>Weekly email digest: ratings and what guests mention most.</li>
      </ul>
      {desk.account.kind === "demo" && (
        <p className="mt-10 text-[13px] text-smoke-2">
          In the demo the restaurant is set.{" "}
          <Link href="/sign-up" className="text-linen underline decoration-line-strong underline-offset-4">
            Create an account
          </Link>{" "}
          to connect your own.
        </p>
      )}
    </div>
  );
}
