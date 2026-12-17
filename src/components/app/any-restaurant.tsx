"use client";

import { Chat, useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { useRef, useState } from "react";
import { Stars } from "@/components/brand";
import { StatusIcon } from "@/components/status";
import { post } from "@/lib/real/client";
import { SOURCE_INFO, listingProfile, type RealRestaurant, type RealSource } from "@/lib/real/types";
import { platformName, reviewAge, reviewPrompt, type Review } from "@/lib/reviews";
import { OWNER, agentBody } from "@/lib/workspace";
import { useDesk, type DeskMessage } from "./desk-store";
import { AutopilotNote, CopyReply, latest } from "./draft-panel";
import { RestaurantFinder } from "./restaurant-finder";
import { Avatar, Dots, Site } from "./review-bits";
import { riskMeta } from "./risk";
import { useNow } from "./use-now";

/*
 * Try any restaurant: search for one, read its real reviews, and the agent drafts each reply.
 * It doesn't touch the inbox. Nothing is posted, and nothing from the sites is saved: it lives
 * in this page's memory only (their terms).
 */

const CONCURRENCY = 3;

type Open = { restaurant: RealRestaurant; chats: Map<string, Chat<DeskMessage>> };

function chatFor(review: Review, restaurant: RealRestaurant) {
  return new Chat<DeskMessage>({
    id: `any-${review.id}`,
    transport: new DefaultChatTransport({
      api: "/api/chat",
      body: agentBody(listingProfile(restaurant), restaurant.name),
    }),
  });
}

function Draft({ review, chat }: { review: Review; chat: Chat<DeskMessage> }) {
  const { messages, status, error, regenerate } = useChat({ chat });
  const [edited, setEdited] = useState<{ base: string; text: string } | null>(null);
  const busy = status === "submitted" || status === "streaming";
  const { draft, text } = latest(messages);
  const risk = draft?.risk ? riskMeta(draft.risk, OWNER) : null;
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
        <label htmlFor={`any-${review.id}`} className="mb-1.5 block text-[12.5px] text-smoke-2">
          Reply written by Front of House
        </label>
        <textarea
          id={`any-${review.id}`}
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
        <>
          <AutopilotNote draft={draft} review={review} />
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <CopyReply key={reply} review={review} reply={reply} held={draft.risk === "escalate"} />
          </div>
        </>
      )}
    </div>
  );
}

function ReviewCard({ review, chat, now }: { review: Review; chat: Chat<DeskMessage>; now: number }) {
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
              <span>{reviewAge(review, now)}</span>
              {review.visited && <span>Visited {review.visited}</span>}
            </p>
          </div>
          {review.url && (
            <a
              href={review.url}
              target="_blank"
              rel="noreferrer"
              className="shrink-0 text-[12.5px] text-smoke underline-offset-2 hover:text-linen hover:underline"
            >
              See it on {platformName(review.platform)}
            </a>
          )}
        </div>
        {review.title && <p className="mt-3 text-[15px] font-medium">{review.title}</p>}
        <p className={`${review.title ? "mt-1" : "mt-3"} whitespace-pre-wrap text-[15px] leading-relaxed text-linen/90`}>
          {review.text || <span className="text-smoke-2">Star rating only, no text.</span>}
        </p>
      </div>
      <Draft review={review} chat={chat} />
    </li>
  );
}

export function AnyRestaurant() {
  const desk = useDesk();
  const [open, setOpen] = useState<Open | null>(null);
  const [picking, setPicking] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const now = useNow(60_000);
  // Counts restaurant choices, so drafts queued for one that was closed never start.
  const turn = useRef(0);

  function close() {
    turn.current += 1;
    open?.chats.forEach((c) => void c.stop());
    setOpen(null);
    setProblem(null);
  }

  async function choose(source: RealSource, id: string) {
    close();
    const mine = turn.current;
    setPicking(id);
    try {
      const { restaurant } = await post<{ restaurant: RealRestaurant }>("/api/real/place", { source, id });
      const chats = new Map(restaurant.reviews.map((r) => [r.id, chatFor(r, restaurant)]));
      setOpen({ restaurant, chats });
      setPicking(null);
      const queue = [...restaurant.reviews];
      const worker = async () => {
        for (let r = queue.shift(); r && turn.current === mine; r = queue.shift()) {
          await chats.get(r.id)?.sendMessage({ text: reviewPrompt(r) });
        }
      };
      await Promise.all(Array.from({ length: CONCURRENCY }, worker));
    } catch (err) {
      setProblem((err as Error).message);
      setPicking(null);
    }
  }

  const r = open?.restaurant;

  return (
    <div className="mx-auto max-w-[820px] px-5 py-8 lg:px-10">
      <h1 className="font-serif text-[30px] leading-none tracking-[-0.025em]">Try any restaurant</h1>
      <p className="mb-6 mt-3 max-w-[60ch] text-[14.5px] text-smoke">
        Search for any restaurant in the world. Front of House gets its real reviews and drafts a reply to each one, live.
      </p>

      <RestaurantFinder
        sources={desk.sources}
        onPick={(source, id) => void choose(source, id)}
        onSearch={close}
        action="Get reviews"
        picking={picking}
        showResults={!open}
      />

      {problem && (
        <p role="alert" className="mt-5 rounded-xl bg-wine/[0.12] px-4 py-3 text-[14px]">
          {problem}
        </p>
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
                    <Site platform={r.source} />
                  </a>
                ) : (
                  <Site platform={r.source} />
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={close}
              className="rounded-lg border border-line px-3.5 py-1.5 text-[13.5px] text-smoke hover:border-line-strong hover:text-linen"
            >
              Back to results
            </button>
          </div>

          {r.reviews.length === 0 ? (
            <p className="mt-6 text-[14.5px] text-smoke">
              {SOURCE_INFO[r.source].label} has no reviews to show for this restaurant.
            </p>
          ) : (
            <>
              <p className="mt-4 text-[13px] text-smoke-2">
                {SOURCE_INFO[r.source].shares(r.reviews.length)} Only the restaurant&rsquo;s owner can post replies, so
                nothing is posted from here.
              </p>
              <ul className="mt-4 space-y-5">
                {r.reviews.map((rev) => (
                  <ReviewCard key={rev.id} review={rev} chat={open.chats.get(rev.id)!} now={now} />
                ))}
              </ul>
            </>
          )}
        </section>
      )}
    </div>
  );
}
