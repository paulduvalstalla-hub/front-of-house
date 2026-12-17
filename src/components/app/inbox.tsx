"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Stars } from "@/components/brand";
import { PlatformLogo } from "@/components/platform-logo";
import { StatusLabel } from "@/components/status";
import { REAL_SOURCES, SOURCE_INFO } from "@/lib/real/types";
import { platformName, reviewAge, type Platform, type Review } from "@/lib/reviews";
import { OWNER } from "@/lib/workspace";
import { AddReviewDialog } from "./add-review";
import { useDesk, type ReviewRecord } from "./desk-store";
import { DraftPanel } from "./draft-panel";
import { CheckIcon } from "./icons";
import { Avatar, Dots, Site } from "./review-bits";
import { riskMeta } from "./risk";
import { useNow } from "./use-now";

type Tab = "reply" | "hold" | "replied" | "all";

function tabOf(rec: ReviewRecord | undefined): Exclude<Tab, "all"> {
  if (rec?.status === "replied") return "replied";
  return rec?.draft?.risk === "escalate" ? "hold" : "reply";
}

const TABS: { id: Tab; label: string }[] = [
  { id: "all", label: "All" },
  { id: "reply", label: "To reply" },
  { id: "hold", label: `Held for ${OWNER}` },
  { id: "replied", label: "Replied" },
];

function RowStatus({ rec }: { rec?: ReviewRecord }) {
  if (rec?.status === "replied")
    return (
      <span className="flex items-center gap-1 text-[12px] text-smoke-2">
        <CheckIcon width={13} height={13} className="text-sage" /> Replied
      </span>
    );
  if (rec?.draft) {
    const m = riskMeta(rec.draft.risk, OWNER);
    return (
      <StatusLabel level={m.level} size={13} className="text-[12px] text-smoke">
        {m.short}
      </StatusLabel>
    );
  }
  return <span className="text-[12px] text-smoke-2">New</span>;
}

export function Inbox() {
  const desk = useDesk();
  const [tab, setTab] = useState<Tab>("all");
  const [platform, setPlatform] = useState<Platform | "all">("all");
  const [selected, setSelected] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const now = useNow(30_000);

  const counts = useMemo(() => {
    const c: Record<Tab, number> = { all: desk.reviews.length, reply: 0, hold: 0, replied: 0 };
    for (const r of desk.reviews) c[tabOf(desk.records[r.id])]++;
    return c;
  }, [desk.reviews, desk.records]);

  const platforms = [...new Set(desk.reviews.map((r) => r.platform))];
  const visible = desk.reviews.filter(
    (r) => (tab === "all" || tabOf(desk.records[r.id]) === tab) && (platform === "all" || r.platform === platform),
  );
  const current: Review | undefined = desk.reviews.find((r) => r.id === selected) ?? visible[0];

  // Once every site has answered, keep the open review in place when the list changes around it.
  const waiting = REAL_SOURCES.some((s) => desk.listings[s]?.status === "loading");
  const firstVisible = waiting ? undefined : visible[0]?.id;
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- pin the review shown by default once there is one
    if (!selected && firstVisible) setSelected(firstVisible);
  }, [selected, firstVisible]);

  // J / K to move through the list, like an email client.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      if (e.key !== "j" && e.key !== "k") return;
      const i = visible.findIndex((r) => r.id === current?.id);
      const next = visible[Math.min(visible.length - 1, Math.max(0, i + (e.key === "j" ? 1 : -1)))];
      if (next) setSelected(next.id);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [visible, current?.id]);

  return (
    <div className="flex h-dvh flex-col max-lg:h-auto">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line px-5 pb-4 pt-6 lg:px-8">
        <div className="min-w-0">
          <h1 className="font-serif text-[30px] leading-none tracking-[-0.025em]">{desk.restaurant?.name ?? "Inbox"}</h1>
          <ul aria-label="On each site" className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[13.5px]">
            {REAL_SOURCES.map((s) => {
              const l = desk.listings[s];
              if (l?.status === "loading")
                return (
                  <li key={s} className="flex items-center gap-2 text-smoke">
                    <PlatformLogo platform={s} size={16} /> Getting reviews <Dots />
                  </li>
                );
              if (l?.status === "error")
                return (
                  <li key={s} className="flex items-center gap-2 text-smoke">
                    <PlatformLogo platform={s} size={16} /> {l.error}
                    <button
                      type="button"
                      onClick={() => desk.retryListing(s)}
                      className="text-linen underline decoration-line-strong underline-offset-4 hover:decoration-linen"
                    >
                      Try again
                    </button>
                  </li>
                );
              if (l?.status !== "ready") return null;
              const r = l.restaurant;
              return (
                <li key={s}>
                  <a
                    href={r.url || undefined}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-2 underline-offset-4 hover:underline"
                  >
                    <Site platform={s} />
                    {r.rating !== null && (
                      <span className="tabular-nums text-linen">
                        {r.rating.toFixed(1)} <span className="text-lamp">★</span>
                      </span>
                    )}
                    <span className="tabular-nums text-smoke">{r.ratingCount.toLocaleString("en-US")} reviews</span>
                  </a>
                </li>
              );
            })}
          </ul>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="rounded-lg border border-line-strong px-4 py-2 text-[14px] text-linen hover:bg-night-2"
          >
            Paste a review
          </button>
          <Link
            href="/dashboard/any-restaurant"
            className="rounded-lg bg-linen px-4 py-2 text-[14px] font-medium text-night hover:bg-white"
          >
            Try any restaurant
          </Link>
        </div>
      </div>

      <AgentBar />

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-2.5 lg:px-8">
        <div role="tablist" aria-label="Filter reviews" className="flex gap-1 overflow-x-auto">
          {TABS.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              type="button"
              onClick={() => {
                setTab(t.id);
                setSelected(null);
              }}
              className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-[13.5px] transition-colors ${
                tab === t.id ? "bg-night-3 text-linen" : "text-smoke hover:text-linen"
              }`}
            >
              {t.label} <span className="tabular-nums text-smoke-2">{counts[t.id]}</span>
            </button>
          ))}
        </div>
        {platforms.length > 1 && (
          <div role="group" className="flex items-center gap-1" aria-label="Filter by site">
            <button
              type="button"
              onClick={() => setPlatform("all")}
              aria-pressed={platform === "all"}
              className={`rounded-lg px-2.5 py-1 text-[13px] ${platform === "all" ? "bg-night-3 text-linen" : "text-smoke hover:text-linen"}`}
            >
              All sites
            </button>
            {platforms.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => {
                  setPlatform(p);
                  setSelected(null);
                }}
                aria-pressed={platform === p}
                aria-label={platformName(p)}
                title={platformName(p)}
                className={`rounded-lg p-1 ${platform === p ? "bg-night-3" : "opacity-70 hover:opacity-100"}`}
              >
                <PlatformLogo platform={p} size={18} />
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="flex min-h-0 flex-1 max-lg:flex-col">
        <div className="pane-scroll w-full shrink-0 overflow-y-auto border-line lg:w-[380px] lg:border-r max-lg:max-h-[46dvh] max-lg:border-b">
          <ul aria-label="Reviews">
            {visible.length === 0 ? (
              <li className="px-6 py-10 text-center text-[14px] text-smoke">
                {tab === "reply" && counts.all > 0 ? "Every review has a reply. Nice work." : "Nothing here right now."}
              </li>
            ) : (
              visible.map((r) => {
                const active = r.id === current?.id;
                return (
                  <li key={r.id}>
                    <button
                      type="button"
                      onClick={() => setSelected(r.id)}
                      aria-current={active ? "true" : undefined}
                      className={`relative block w-full border-b border-line px-5 py-3.5 text-left transition-colors ${
                        active ? "bg-night-3" : "hover:bg-night-2"
                      }`}
                    >
                      {active && <span className="absolute inset-y-2 left-0 w-[2px] rounded-full bg-linen" />}
                      <span className="flex items-center gap-2.5">
                        <PlatformLogo platform={r.platform} size={16} />
                        <span className="min-w-0 flex-1 truncate text-[14px] font-medium">{r.author}</span>
                        <span className="text-[12px] tabular-nums text-smoke-2">{reviewAge(r, now)}</span>
                      </span>
                      <span className="mt-1.5 flex items-center justify-between gap-3">
                        <Stars value={r.stars} className="text-[12px]" />
                        {desk.drafting[r.id] ? <Dots /> : <RowStatus rec={desk.records[r.id]} />}
                      </span>
                      <span className="mt-1.5 line-clamp-2 text-[13px] leading-snug text-smoke">
                        {r.text || "Star rating only, no text."}
                      </span>
                    </button>
                  </li>
                );
              })
            )}
          </ul>
          <Shares />
        </div>

        <div className="pane-scroll min-w-0 flex-1 overflow-y-auto">
          {current ? (
            <article className="mx-auto max-w-[760px] px-5 py-7 lg:px-10">
              <header className="flex items-start gap-3">
                <Avatar key={current.id} review={current} />
                <div className="min-w-0 flex-1">
                  <h2 className="font-serif text-[24px] leading-tight tracking-[-0.015em]">
                    {current.authorUrl ? (
                      <a href={current.authorUrl} target="_blank" rel="noreferrer" className="hover:underline">
                        {current.author}
                      </a>
                    ) : (
                      current.author
                    )}
                  </h2>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[13px] text-smoke">
                    <Stars value={current.stars} />
                    <Site platform={current.platform} />
                    <span>{reviewAge(current, now)}</span>
                    {current.visited && <span>Visited {current.visited}</span>}
                  </p>
                </div>
                {current.url && (
                  <a
                    href={current.url}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1.5 shrink-0 text-[12.5px] text-smoke underline-offset-2 hover:text-linen hover:underline"
                  >
                    See it on {platformName(current.platform)}
                  </a>
                )}
              </header>
              {current.title && (
                <p className="mt-5 font-serif text-[21px] font-medium leading-snug tracking-[-0.01em]">{current.title}</p>
              )}
              <blockquote
                className={`${current.title ? "mt-2" : "mt-5"} max-w-[64ch] whitespace-pre-wrap border-l-2 border-line-strong pl-5 font-serif text-[18px] leading-[1.6] text-linen/90`}
              >
                {current.text || <span className="text-smoke-2">Star rating only, no text.</span>}
              </blockquote>
              <div className="mt-8">
                <DraftPanel key={current.id} review={current} />
              </div>
              <p className="mt-6 text-[12.5px] text-smoke-2 max-lg:hidden">Press J and K to move between reviews.</p>
            </article>
          ) : (
            <div className="grid h-full place-items-center px-6 py-16 text-center text-[14px] text-smoke">
              No reviews to show.
            </div>
          )}
        </div>
      </div>

      {adding && (
        <AddReviewDialog
          onClose={() => setAdding(false)}
          onAdded={(id) => {
            setTab("all");
            setPlatform("all");
            setSelected(id);
          }}
        />
      )}
    </div>
  );
}

/** Says plainly which of the restaurant's thousands of reviews are in the list. */
function Shares() {
  const desk = useDesk();
  const lines = REAL_SOURCES.flatMap((s) => {
    const l = desk.listings[s];
    if (l?.status !== "ready") return [];
    const n = l.restaurant.reviews.length;
    return [{ s, text: n ? SOURCE_INFO[s].shares(n) : `${SOURCE_INFO[s].label} has no reviews to show.` }];
  });
  if (lines.length === 0) return null;
  return (
    <ul className="space-y-1.5 px-5 py-4 text-[12.5px] leading-snug text-smoke-2">
      {lines.map((l) => (
        <li key={l.s} className="flex gap-2">
          <PlatformLogo platform={l.s} size={14} /> {l.text}
        </li>
      ))}
    </ul>
  );
}

/** What the agent is doing right now, and when the sites were last asked. */
function AgentBar() {
  const desk = useDesk();
  const drafting = Object.values(desk.drafting).filter(Boolean).length;
  const read = desk.reviews.flatMap((r) => desk.records[r.id]?.draft ?? []);
  const of = (risk: string) => read.filter((d) => d.risk === risk).length;
  const ready = REAL_SOURCES.flatMap((s) => {
    const l = desk.listings[s];
    return l?.status === "ready" ? [{ s, at: l.at }] : [];
  });
  const waiting = REAL_SOURCES.some((s) => desk.listings[s]?.status === "loading");

  const activity = waiting
    ? "Getting the latest reviews…"
    : drafting > 0
      ? `Reading ${drafting} ${drafting === 1 ? "review" : "reviews"}…`
      : read.length > 0
        ? `${read.length} read: ${of("ready")} ready, ${of("flag")} to tell ${OWNER} about, ${of("escalate")} held.`
        : "Waiting for reviews.";

  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 border-b border-line bg-night-2/60 px-5 py-2.5 text-[13.5px] lg:px-8">
      <p className="flex min-w-0 items-center gap-2.5">
        <span className="relative flex size-2 shrink-0">
          <span className="live-ping absolute inline-flex size-full rounded-full bg-sage" />
          <span className="relative inline-flex size-2 rounded-full bg-sage" />
        </span>
        <span className="whitespace-nowrap font-medium text-linen">Agent on</span>
        <span className="text-smoke" aria-live="polite">
          {activity}
        </span>
      </p>
      {ready.length > 0 && (
        <p className="text-[12.5px] text-smoke-2">
          Live from {ready.map((r) => SOURCE_INFO[r.s].label).join(" and ")},{" "}
          <span className="tabular-nums">
            {new Date(Math.max(...ready.map((r) => r.at))).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}
          </span>
        </p>
      )}
    </div>
  );
}
