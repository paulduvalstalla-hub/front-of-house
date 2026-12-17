"use client";

import { Chat, useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { useRef, useState, type FormEvent } from "react";
import { Stars } from "@/components/brand";
import { PlatformLogo } from "@/components/platform-logo";
import { StatusIcon } from "@/components/status";
import { reviewPrompt } from "@/lib/demo-reviews";
import {
  SOURCE_INFO,
  listingProfile,
  type PlaceHit,
  type RealRestaurant,
  type RealReview,
  type RealSource,
} from "@/lib/real/types";
import type { DeskMessage } from "./desk-store";
import { latest } from "./draft-panel";
import { CheckIcon, SearchIcon } from "./icons";
import { riskMeta } from "./risk";

/*
 * Real restaurants, straight from Google Maps or Tripadvisor: search for one, read its real
 * reviews, and the agent drafts each reply. Kept apart from the inbox on purpose. Only a listing's
 * owner may post replies, so there is no Autopilot here: a person copies the reply and opens the
 * site. Nothing from the sites is saved; it lives in this page's memory only (their terms).
 */

const CONCURRENCY = 3;

type Open = { restaurant: RealRestaurant; chats: Map<string, Chat<DeskMessage>> };

function promptFor(r: RealReview, source: RealSource) {
  const words = [r.title, r.text].filter(Boolean).join(". ");
  return reviewPrompt({
    id: r.id,
    platform: source,
    // Tripadvisor only gives usernames ("Companion4398"), which read oddly in a greeting.
    author: source === "TripAdvisor" ? `${r.author} (a username, not a name: don't use it in the reply)` : r.author,
    stars: r.stars,
    hoursAgo: 0,
    text: words || "(The guest left a star rating with no text.)",
  });
}

function chatFor(review: RealReview, restaurant: RealRestaurant) {
  return new Chat<DeskMessage>({
    id: review.id,
    transport: new DefaultChatTransport({
      api: "/api/chat",
      body: {
        profile: listingProfile(restaurant),
        workspace: { manager: "the management team", role: "Managers", restaurant: restaurant.name },
      },
    }),
  });
}

async function post<T>(url: string, body: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error("You seem to be offline. Check your connection and try again.");
  }
  const data = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!res.ok || !data) throw new Error(data?.error ?? "Something went wrong. Try again.");
  return data;
}

/** The sites ask for their name and logo next to their content, never translated. */
function From({ source }: { source: RealSource }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap font-sans text-[14px] font-normal text-linen">
      <PlatformLogo platform={source} size={16} />
      <span translate="no">{SOURCE_INFO[source].label}</span>
    </span>
  );
}

function Dots() {
  return (
    <span className="dot-pulse inline-flex gap-1" aria-hidden>
      <span className="size-1 rounded-full bg-smoke" />
      <span className="size-1 rounded-full bg-smoke" />
      <span className="size-1 rounded-full bg-smoke" />
    </span>
  );
}

function Draft({ review, source, chat }: { review: RealReview; source: RealSource; chat: Chat<DeskMessage> }) {
  const { messages, status, error, regenerate } = useChat({ chat });
  const [edited, setEdited] = useState<{ base: string; text: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const busy = status === "submitted" || status === "streaming";
  const { draft, text } = latest(messages);
  const risk = draft?.risk ? riskMeta(draft.risk, "the owner") : null;
  const held = draft?.risk === "escalate";
  const site = SOURCE_INFO[source].label;
  const reply = edited && edited.base === draft?.reply ? edited.text : (draft?.reply ?? "");

  if (error) {
    return (
      <p className="flex flex-wrap items-center gap-3 px-5 py-4 text-[14px]">
        Front of House couldn&rsquo;t reach the model.
        <button
          type="button"
          onClick={() => void regenerate()}
          className="rounded-lg bg-linen px-3 py-1 text-[13px] font-medium text-night hover:bg-white"
        >
          Try again
        </button>
      </p>
    );
  }
  if (!draft && text && !busy) {
    return <p className="px-5 py-4 font-serif text-[17px] leading-[1.55]">{text}</p>;
  }
  if (!draft?.reply) {
    return (
      <div className="px-5 py-4" aria-live="polite">
        <p className="flex items-center gap-2 text-[14px]">
          {risk ? risk.label : busy ? "Front of House is reading this review" : "Next in line"} <Dots />
        </p>
        <div className="mt-3 space-y-2.5 rounded-xl bg-night px-4 py-4">
          <span className="skeleton block h-3 w-[94%] rounded-full" />
          <span className="skeleton block h-3 w-[82%] rounded-full" />
          <span className="skeleton block h-3 w-[46%] rounded-full" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 px-5 py-4">
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="flex items-center gap-2 text-[14px] font-medium">
          {risk && <StatusIcon level={risk.level} size={15} />}
          {risk?.label ?? "Drafting"}
          {busy && <Dots />}
        </span>
        {draft.riskReason && <span className="text-[13px] text-smoke">{draft.riskReason}</span>}
      </p>
      <div>
        <label htmlFor={`real-${review.id}`} className="mb-1.5 block text-[12.5px] text-smoke-2">
          Reply written by Front of House
        </label>
        <textarea
          id={`real-${review.id}`}
          value={reply}
          readOnly={busy}
          onChange={(e) => setEdited({ base: draft.reply ?? "", text: e.target.value })}
          rows={Math.min(14, Math.max(5, Math.ceil(reply.length / 76) + reply.split("\n").length))}
          className="block w-full resize-y rounded-xl border border-transparent bg-night px-4 py-3 font-serif text-[17px] leading-[1.6] text-linen outline-none transition focus:border-line-strong"
        />
      </div>
      {draft.managerNote && (
        <aside className="rounded-xl border border-lamp/20 bg-lamp/[0.06] px-4 py-3">
          <p className="text-[12.5px] text-lamp">Private note, never posted</p>
          <p className="mt-1 text-[14px] leading-relaxed text-linen/90">{draft.managerNote}</p>
        </aside>
      )}
      {!busy && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <a
            href={review.url || undefined}
            target="_blank"
            rel="noreferrer"
            onClick={() => {
              navigator.clipboard
                ?.writeText(reply)
                .then(() => setCopied(true))
                .catch(() => setCopied(false));
            }}
            className={
              held
                ? "rounded-lg border border-line-strong px-4 py-2 text-[14px] text-smoke hover:text-linen"
                : "flex items-center gap-2 rounded-lg bg-linen px-4 py-2 text-[14px] font-medium text-night hover:bg-white"
            }
          >
            {!held && <CheckIcon />}
            {held ? `The owner approved: copy and open ${site}` : `Copy reply and open ${site}`}
          </a>
          <span className="text-[13px] text-smoke-2" aria-live="polite">
            {copied ? `Copied. Only the restaurant’s owner can post it on ${site}.` : ""}
          </span>
        </div>
      )}
    </div>
  );
}

/** The guest's photo, or their initial when there is none or its link is dead (common on Tripadvisor). */
function Avatar({ review }: { review: RealReview }) {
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

function ReviewCard({ review, source, chat }: { review: RealReview; source: RealSource; chat: Chat<DeskMessage> }) {
  return (
    <li className="overflow-hidden rounded-[var(--radius-window)] border border-line bg-night-2">
      <div className="border-b border-line px-5 py-4">
        <div className="flex items-start gap-3">
          <Avatar review={review} />
          <div className="min-w-0 flex-1">
            <p className="text-[14.5px] font-medium">
              {review.authorUrl ? (
                <a href={review.authorUrl} target="_blank" rel="noreferrer" className="hover:underline">
                  {review.author}
                </a>
              ) : (
                review.author
              )}
            </p>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-2.5 text-[12.5px] text-smoke-2">
              <Stars value={review.stars} className="text-[13px]" />
              {review.when && <span>{review.when}</span>}
              {review.visited && <span>Visited {review.visited}</span>}
            </p>
          </div>
          {review.url && (
            <a href={review.url} target="_blank" rel="noreferrer" className="shrink-0 text-[12.5px] text-smoke underline-offset-2 hover:text-linen hover:underline">
              See it on {SOURCE_INFO[source].label}
            </a>
          )}
        </div>
        {review.title && <p className="mt-3 text-[15px] font-medium">{review.title}</p>}
        <p className={`${review.title ? "mt-1" : "mt-3"} whitespace-pre-wrap text-[15px] leading-relaxed text-linen/90`}>
          {review.text || <span className="text-smoke-2">Star rating only, no text.</span>}
        </p>
      </div>
      <Draft review={review} source={source} chat={chat} />
    </li>
  );
}

export function RealReviews({ sources }: { sources: RealSource[] }) {
  const [source, setSource] = useState<RealSource>(sources[0] ?? "Google");
  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [hits, setHits] = useState<PlaceHit[] | null>(null);
  const [open, setOpen] = useState<Open | null>(null);
  const [loading, setLoading] = useState<"search" | string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  // Counts restaurant choices, so drafts queued for one that was closed never start.
  const turn = useRef(0);

  function close() {
    turn.current += 1;
    open?.chats.forEach((c) => void c.stop());
    setOpen(null);
  }

  const ready = name.trim().length > 1 && city.trim().length > 1;

  function switchTo(s: RealSource) {
    if (s === source || loading) return;
    close();
    setHits(null);
    setProblem(null);
    setSource(s);
  }

  async function search(e: FormEvent) {
    e.preventDefault();
    if (!ready || loading) return;
    close();
    setProblem(null);
    setHits(null);
    setLoading("search");
    try {
      setHits((await post<{ places: PlaceHit[] }>("/api/real/search", { source, name, city })).places);
    } catch (err) {
      setProblem((err as Error).message);
    } finally {
      setLoading(null);
    }
  }

  async function choose(id: string) {
    if (loading) return;
    close();
    const mine = turn.current;
    setProblem(null);
    setLoading(id);
    try {
      const { restaurant } = await post<{ restaurant: RealRestaurant }>("/api/real/place", { source, id });
      const chats = new Map(restaurant.reviews.map((r) => [r.id, chatFor(r, restaurant)]));
      setOpen({ restaurant, chats });
      setLoading(null);
      const queue = [...restaurant.reviews];
      const worker = async () => {
        for (let r = queue.shift(); r && turn.current === mine; r = queue.shift()) {
          await chats.get(r.id)?.sendMessage({ text: promptFor(r, restaurant.source) });
        }
      };
      await Promise.all(Array.from({ length: CONCURRENCY }, worker));
    } catch (err) {
      setProblem((err as Error).message);
      setLoading(null);
    }
  }

  const r = open?.restaurant;

  return (
    <div className="mx-auto max-w-[820px] px-5 py-8 lg:px-10">
      <h1 className="font-serif text-[30px] leading-none tracking-[-0.025em]">Real reviews</h1>
      <p className="mt-3 max-w-[60ch] text-[14.5px] text-smoke">
        Search for any restaurant. Front of House gets its real reviews and drafts a reply to each one, live.
      </p>

      {sources.length > 1 && (
        <div role="group" aria-label="Where to look" className="mt-6 flex flex-wrap gap-2">
          {sources.map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={s === source}
              disabled={loading !== null}
              onClick={() => switchTo(s)}
              className={`rounded-lg border px-3.5 py-1.5 ${
                s === source ? "border-linen/60 bg-night-3" : "border-line hover:border-line-strong"
              }`}
            >
              <From source={s} />
            </button>
          ))}
        </div>
      )}

      {sources.length === 0 ? (
        <p className="mt-6 rounded-[var(--radius-window)] border border-line px-5 py-4 text-[15px] text-smoke">
          No review site is connected yet. The server needs an API key from Google Maps or Tripadvisor.
        </p>
      ) : (
        <form onSubmit={search} className="mt-4 flex flex-wrap gap-2">
          <label htmlFor="real-name" className="sr-only">
            Restaurant name
          </label>
          <input
            id="real-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={100}
            autoComplete="off"
            placeholder="Restaurant name"
            className="min-w-[200px] flex-[2] rounded-lg border border-line-strong bg-night-2 px-4 py-2.5 text-[15px] outline-none placeholder:text-smoke-2 focus:border-lamp/50"
          />
          <label htmlFor="real-city" className="sr-only">
            City
          </label>
          <input
            id="real-city"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            maxLength={80}
            autoComplete="off"
            placeholder="City"
            className="min-w-[120px] flex-1 rounded-lg border border-line-strong bg-night-2 px-4 py-2.5 text-[15px] outline-none placeholder:text-smoke-2 focus:border-lamp/50"
          />
          <button
            type="submit"
            disabled={!ready || loading !== null}
            className="flex items-center gap-2 rounded-lg bg-linen px-5 py-2.5 text-[14px] font-medium text-night hover:bg-white disabled:bg-night-4 disabled:text-smoke-2"
          >
            <SearchIcon />
            {loading === "search" ? "Searching…" : "Search"}
          </button>
        </form>
      )}

      {problem && (
        <p role="alert" className="mt-5 rounded-xl bg-wine/[0.12] px-4 py-3 text-[14px]">
          {problem}
        </p>
      )}

      {hits && !open && (
        <section aria-label="Search results" className="mt-6">
          {hits.length === 0 ? (
            <p className="text-[14.5px] text-smoke">No restaurant found on {SOURCE_INFO[source].label}. Check the spelling and the city.</p>
          ) : (
            <>
              <div className="mb-2 flex items-center justify-between text-[13px] text-smoke-2">
                <span>Choose a restaurant</span>
                <From source={source} />
              </div>
              <ul className="divide-y divide-line overflow-hidden rounded-[var(--radius-window)] border border-line">
                {hits.map((h) => (
                  <li key={h.id}>
                    <button
                      type="button"
                      onClick={() => void choose(h.id)}
                      disabled={loading !== null}
                      className="flex w-full items-center gap-4 px-5 py-3.5 text-left hover:bg-night-2 disabled:opacity-60"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block text-[15px] font-medium">{h.name}</span>
                        <span className="block truncate text-[13px] text-smoke-2">
                          {h.address}
                        </span>
                      </span>
                      <span className="shrink-0 text-[13px] text-smoke">{loading === h.id ? "Getting reviews…" : "Get reviews"}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}

      {r && open && (
        <section aria-label={r.name} className="mt-7">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-5">
            <div className="min-w-0">
              <h2 className="font-serif text-[26px] leading-tight tracking-[-0.02em]">{r.name}</h2>
              <p className="mt-1 text-[13.5px] text-smoke">
                {r.kind} · {r.address}
              </p>
              <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[14px]">
                {r.rating !== null && (
                  <span>
                    <span className="text-lamp">★</span> {r.rating.toFixed(1)} from{" "}
                    {r.ratingCount.toLocaleString("en-US")} reviews
                  </span>
                )}
                {r.url ? (
                  <a href={r.url} target="_blank" rel="noreferrer" className="underline-offset-2 hover:underline">
                    <From source={r.source} />
                  </a>
                ) : (
                  <From source={r.source} />
                )}
              </p>
            </div>
            {hits && hits.length > 1 && (
              <button
                type="button"
                onClick={close}
                className="rounded-lg border border-line px-3.5 py-1.5 text-[13.5px] text-smoke hover:border-line-strong hover:text-linen"
              >
                Back to results
              </button>
            )}
          </div>

          {r.reviews.length === 0 ? (
            <p className="mt-6 text-[14.5px] text-smoke">{SOURCE_INFO[r.source].label} has no reviews to show for this restaurant.</p>
          ) : (
            <>
              <p className="mt-4 text-[13px] text-smoke-2">
                {SOURCE_INFO[r.source].shares(r.reviews.length)} Only the restaurant&rsquo;s owner can post replies, so nothing
                is posted from here.
              </p>
              <ul className="mt-4 space-y-5">
                {r.reviews.map((rev) => (
                  <ReviewCard key={rev.id} review={rev} source={r.source} chat={open.chats.get(rev.id)!} />
                ))}
              </ul>
            </>
          )}
        </section>
      )}
    </div>
  );
}
