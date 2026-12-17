"use client";

import { useChat } from "@ai-sdk/react";
import { useState, type FormEvent } from "react";
import { StatusIcon } from "@/components/status";
import { AUTO_POST_MIN_STARS, AUTO_POST_SENTIMENT, autopilotMayPost } from "@/lib/autopilot";
import type { ReplyDraft } from "@/lib/reply-tool";
import { platformName, type Review } from "@/lib/reviews";
import { OWNER } from "@/lib/workspace";
import { useDesk, type DeskMessage } from "./desk-store";
import { CheckIcon } from "./icons";
import { Dots } from "./review-bits";
import { riskMeta } from "./risk";

const REVISIONS = [
  { label: "Shorter", prompt: "Make the reply shorter." },
  { label: "Warmer", prompt: "Make the reply a little warmer and more personal." },
  { label: "More formal", prompt: "Make the reply more formal." },
  { label: "In French", prompt: "Rewrite the reply in French." },
];

type LooseDraft = Partial<Omit<ReplyDraft, "praised" | "problems">> & {
  praised?: (string | undefined)[];
  problems?: (string | undefined)[];
};

/** The newest draft or answer in a conversation, including one still being written. */
export function latest(messages: DeskMessage[]) {
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    if (m.role !== "assistant") continue;
    let draft: LooseDraft | undefined;
    let text = "";
    for (const part of m.parts) {
      if (part.type === "tool-fileReply" && part.state !== "output-error") draft = (part.input ?? {}) as LooseDraft;
      if (part.type === "text") text += part.text;
    }
    return { draft, text: text.trim() };
  }
  return { draft: undefined, text: "" };
}

function lastInstruction(messages: DeskMessage[]) {
  const users = messages.filter((m) => m.role === "user");
  if (users.length < 2) return null;
  const last = users[users.length - 1];
  return last.parts.map((p) => (p.type === "text" ? p.text : "")).join("");
}

function Skeleton({ w }: { w: string }) {
  return <span className="skeleton block h-3 rounded-full" style={{ width: w }} />;
}

/** What Autopilot would do with this reply. It needs the owner's access, so here it only says so. */
export function AutopilotNote({ draft, review }: { draft: LooseDraft; review: Review }) {
  if (autopilotMayPost(draft, review.stars)) {
    return (
      <p className="text-[13px] text-smoke">
        <span className="text-sage">Safe for Autopilot.</span> A happy guest, {review.stars} stars, nothing risky. With the
        owner&rsquo;s access, this reply could post on its own.
      </p>
    );
  }
  if (
    draft.risk === "ready" &&
    draft.sentiment &&
    draft.sentiment !== AUTO_POST_SENTIMENT &&
    review.stars >= AUTO_POST_MIN_STARS
  ) {
    return (
      <p className="text-[13px] text-smoke">
        <span className="text-lamp">Not for Autopilot.</span> It has {review.stars} stars, but the agent reads the
        guest&rsquo;s mood as {draft.sentiment}, so a person should check it.
      </p>
    );
  }
  return null;
}

/** Copies the reply and, for a review that came from a site, opens it there. */
export function CopyReply({
  review,
  reply,
  held,
}: {
  review: Review;
  reply: string;
  held: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const site = platformName(review.platform);
  const label = review.url
    ? held
      ? `The owner approved: copy and open ${site}`
      : `Copy reply and open ${site}`
    : held
      ? "The owner approved: copy reply"
      : "Copy reply";
  const className = held
    ? "rounded-lg border border-line-strong px-4 py-2 text-[14px] text-smoke hover:text-linen"
    : "flex items-center gap-2 rounded-lg bg-linen px-4 py-2 text-[14px] font-medium text-night hover:bg-white";
  function copy() {
    navigator.clipboard
      ?.writeText(reply)
      .then(() => setCopied(true))
      .catch(() => setCopied(false));
  }
  return (
    <>
      {review.url ? (
        <a href={review.url} target="_blank" rel="noreferrer" onClick={copy} className={className}>
          {!held && <CheckIcon />}
          {label}
        </a>
      ) : (
        <button type="button" onClick={copy} className={className}>
          {!held && <CheckIcon />}
          {label}
        </button>
      )}
      {copied && (
        <span className="text-[13px] text-smoke-2" role="status">
          Copied.
        </span>
      )}
    </>
  );
}

export function DraftPanel({ review }: { review: Review }) {
  const desk = useDesk();
  const chat = desk.getChat(review.id);
  const { messages, status, sendMessage, stop } = useChat({ chat });
  const record = desk.records[review.id] ?? { status: "new" as const };
  const busy = status === "submitted" || status === "streaming";
  const site = platformName(review.platform);

  const live = latest(messages);
  const draft: LooseDraft | undefined = live.draft ?? record.draft;
  const note = live.text || record.note;
  const [edited, setEdited] = useState<{ base: string; text: string } | null>(null);
  const [ask, setAsk] = useState("");
  // An edit only applies to the draft it was made on; a new draft resets it.
  const replyText = edited && edited.base === draft?.reply ? edited.text : (draft?.reply ?? "");
  const words = replyText.trim() ? replyText.trim().split(/\s+/).length : 0;
  const instruction = lastInstruction(messages);

  function revise(text: string) {
    if (busy || !text.trim()) return;
    sendMessage({ text: text.trim() });
    setAsk("");
  }
  function onAsk(e: FormEvent) {
    e.preventDefault();
    revise(ask);
  }

  if (record.status === "replied") {
    return (
      <section aria-label="Your reply" className="rounded-[var(--radius-window)] border border-line bg-night-2">
        <header className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-line px-5 py-3 text-[13.5px]">
          <CheckIcon className="text-sage" />
          <span className="text-linen">Marked as replied</span>
          {record.repliedAt && (
            <span className="text-smoke-2">
              {new Date(record.repliedAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}
            </span>
          )}
        </header>
        {record.reply && <p className="whitespace-pre-wrap px-5 py-5 font-serif text-[17px] leading-[1.6]">{record.reply}</p>}
        <div className="border-t border-line px-5 py-3">
          <button
            type="button"
            onClick={() => desk.reopen(review.id)}
            className="rounded-lg px-3 py-1.5 text-[13.5px] text-smoke hover:bg-night-3 hover:text-linen"
          >
            Undo
          </button>
        </div>
      </section>
    );
  }

  if (!draft && !busy && record.error) {
    return (
      <section className="flex flex-wrap items-center gap-3 rounded-[var(--radius-window)] border border-line bg-night-2 px-5 py-4 text-[14px]">
        {record.error}
        <button
          type="button"
          onClick={() => void desk.draftReview(review.id)}
          className="rounded-lg bg-linen px-3 py-1 text-[13px] font-medium text-night hover:bg-white"
        >
          Try again
        </button>
      </section>
    );
  }

  // Nothing written yet: it is next in the queue.
  if (!draft && !busy && !note) {
    return (
      <section className="rounded-[var(--radius-window)] border border-line bg-night-2 px-5 py-4">
        <p className="flex items-center gap-2 text-[14px] text-linen">
          Front of House is reading this review <Dots />
        </p>
        <div className="mt-4 space-y-2.5 rounded-xl bg-night px-4 py-4">
          <Skeleton w="94%" />
          <Skeleton w="88%" />
          <Skeleton w="60%" />
        </div>
      </section>
    );
  }

  // The agent answered in words (e.g. it declined) and there is no draft.
  if (!draft && !busy && note) {
    return (
      <section className="rounded-[var(--radius-window)] border border-line bg-night-2 px-5 py-4">
        <p className="text-[13px] text-smoke-2">Front of House</p>
        <p className="mt-1 font-serif text-[17px] leading-[1.55]">{note}</p>
      </section>
    );
  }

  const risk = draft?.risk ? riskMeta(draft.risk, OWNER) : null;
  const praised = (draft?.praised ?? []).filter(Boolean).slice(0, 4) as string[];
  const problems = (draft?.problems ?? []).filter(Boolean).slice(0, 4) as string[];
  const held = draft?.risk === "escalate";

  return (
    <section aria-label="Draft reply" className="overflow-hidden rounded-[var(--radius-window)] border border-line bg-night-2">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line px-5 py-3">
        <span className="flex items-center gap-2 text-[14px] font-medium">
          {risk ? <StatusIcon level={risk.level} size={15} /> : <span className="size-2 rounded-full bg-smoke-2" />}
          {risk ? risk.label : "Drafting"}
          {busy && <Dots />}
        </span>
        {draft?.riskReason && <span className="text-[13px] text-smoke">{draft.riskReason}</span>}
      </header>

      <div className="space-y-5 px-5 py-4">
        {(praised.length > 0 || problems.length > 0) && (
          <dl aria-label="What the guest mentioned" className="space-y-1 text-[13px] leading-snug">
            {praised.length > 0 && (
              <div className="flex gap-2">
                <dt className="w-[78px] shrink-0 text-smoke-2">Praised</dt>
                <dd className="text-smoke">{praised.join(" · ")}</dd>
              </div>
            )}
            {problems.length > 0 && (
              <div className="flex gap-2">
                <dt className="w-[78px] shrink-0 text-smoke-2">Went wrong</dt>
                <dd className="text-linen">{problems.join(" · ")}</dd>
              </div>
            )}
          </dl>
        )}

        <div>
          <div className="mb-1.5 flex items-baseline justify-between gap-3 text-[12.5px] text-smoke-2">
            <label htmlFor={`reply-${review.id}`}>
              {instruction ? `Reply (after "${instruction}")` : "Reply written by Front of House"}
              {!instruction && record.draftMs ? ` in ${(record.draftMs / 1000).toFixed(1)} s` : ""}
            </label>
            {words > 0 && <span className="shrink-0 tabular-nums">{words} words</span>}
          </div>
          {draft?.reply ? (
            <textarea
              id={`reply-${review.id}`}
              value={replyText}
              onChange={(e) => setEdited({ base: draft.reply ?? "", text: e.target.value })}
              readOnly={busy}
              rows={Math.min(14, Math.max(6, Math.ceil(replyText.length / 72) + replyText.split("\n").length))}
              className="block w-full resize-y rounded-xl border border-transparent bg-night px-4 py-3 font-serif text-[17px] leading-[1.6] text-linen outline-none transition focus:border-line-strong"
            />
          ) : (
            <div className="space-y-2.5 rounded-xl bg-night px-4 py-4">
              <Skeleton w="94%" />
              <Skeleton w="88%" />
              <Skeleton w="72%" />
              <Skeleton w="40%" />
            </div>
          )}
        </div>

        {live.text && !busy && (
          <p className="rounded-xl bg-night px-4 py-3 text-[14px] leading-relaxed text-linen/90">
            <span className="text-smoke-2">Front of House: </span>
            {live.text}
          </p>
        )}

        {draft?.managerNote && (
          <aside className="rounded-xl border border-lamp/20 bg-lamp/[0.06] px-4 py-3">
            <p className="text-[12.5px] text-lamp">Private note, never posted</p>
            <p className="mt-1 text-[14px] leading-relaxed text-linen/90">{draft.managerNote}</p>
          </aside>
        )}
        {record.error && !busy && <p className="text-[13.5px] text-wine">{record.error}</p>}
        {draft && !busy && <AutopilotNote draft={draft} review={review} />}
      </div>

      {!busy && draft?.reply && (
        <footer className="space-y-3 border-t border-line px-5 py-4">
          <div className="flex flex-wrap items-center gap-2">
            <CopyReply key={replyText} review={review} reply={replyText} held={held} />
            <button
              type="button"
              onClick={() => desk.markReplied(review.id, replyText)}
              className="rounded-lg px-3 py-2 text-[13.5px] text-smoke hover:bg-night-3 hover:text-linen"
            >
              Mark as replied
            </button>
            <button
              type="button"
              onClick={() => void desk.draftReview(review.id)}
              className="rounded-lg px-3 py-2 text-[13.5px] text-smoke hover:bg-night-3 hover:text-linen"
            >
              Redraft
            </button>
          </div>
          {review.url && (
            <p className="text-[12.5px] text-smoke-2">
              Only the restaurant&rsquo;s owner can post on {site}. With the owner&rsquo;s access, the reply could go out
              straight from here.
            </p>
          )}

          <form onSubmit={onAsk} className="flex flex-wrap items-center gap-1.5">
            {REVISIONS.map((r) => (
              <button
                key={r.label}
                type="button"
                onClick={() => revise(r.prompt)}
                className="rounded-lg border border-line px-3 py-1 text-[13px] text-smoke hover:border-line-strong hover:text-linen"
              >
                {r.label}
              </button>
            ))}
            <input
              aria-label="Ask for a change"
              value={ask}
              onChange={(e) => setAsk(e.target.value)}
              placeholder="Ask for a change, e.g. mention the dining room"
              className="min-w-[220px] flex-1 rounded-lg border border-line bg-night px-3.5 py-1.5 text-[13.5px] outline-none placeholder:text-smoke-2 focus:border-line-strong"
            />
          </form>
        </footer>
      )}

      {busy && (
        <footer className="border-t border-line px-5 py-3">
          <button type="button" onClick={() => stop()} className="text-[13.5px] text-smoke hover:text-linen">
            Stop
          </button>
        </footer>
      )}
    </section>
  );
}
