"use client";

import { useState } from "react";
import { PlatformLogo } from "@/components/platform-logo";
import { platformName, type Platform, type Review } from "@/lib/reviews";

// Small pieces shared by the inbox and Try any restaurant.

export function Dots() {
  return (
    <span className="dot-pulse inline-flex gap-1" aria-hidden>
      <span className="size-1 rounded-full bg-smoke" />
      <span className="size-1 rounded-full bg-smoke" />
      <span className="size-1 rounded-full bg-smoke" />
    </span>
  );
}

/** The sites ask for their name and logo next to their content, never translated. */
export function Site({ platform }: { platform: Platform }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap font-sans text-[14px] font-normal text-linen">
      <PlatformLogo platform={platform} size={16} />
      <span translate="no">{platformName(platform)}</span>
    </span>
  );
}

/** The guest's photo, or their initial when there is none or its link is dead (common on Tripadvisor). */
export function Avatar({ review }: { review: Review }) {
  const [failed, setFailed] = useState(false);
  if (!review.authorPhoto || failed) {
    return (
      <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-dusk text-[14px] font-medium">
        {review.author.slice(0, 1).toUpperCase()}
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- a guest's profile photo: shown from the site, never stored or resized by us
    <img
      src={review.authorPhoto}
      alt=""
      width={36}
      height={36}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="size-9 shrink-0 rounded-full object-cover"
    />
  );
}
