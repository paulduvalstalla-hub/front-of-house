"use client";

import { Chat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIDataTypes, type UIMessage } from "ai";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { withEdits } from "@/lib/knowledge";
import { post } from "@/lib/real/client";
import { DEMO_LISTINGS, REAL_SOURCES, listingProfile, type RealRestaurant, type RealSource } from "@/lib/real/types";
import type { ReplyDraft } from "@/lib/reply-tool";
import { fingerprint, reviewPrompt, type Review } from "@/lib/reviews";
import type { Account } from "@/lib/session";
import { agentBody } from "@/lib/workspace";

/*
 * The desk: one real restaurant, its reviews from Google and Tripadvisor, and the agent's drafts.
 * What the sites send lives in this page's memory only and is fetched again on every visit (their
 * terms). What is saved is the restaurant's listing IDs and the person's own work: brand voice
 * edits, pasted reviews, and which reviews are marked as replied.
 */

export type DeskTools = { fileReply: { input: ReplyDraft; output: { status: string } } };
export type DeskMessage = UIMessage<never, UIDataTypes, DeskTools>;

export type ReviewRecord = {
  status: "new" | "drafted" | "replied";
  draft?: ReplyDraft;
  /** A plain-text answer from the agent (e.g. a refusal or a question). */
  note?: string;
  /** The reply as the person left it when they marked the review as replied. */
  reply?: string;
  repliedAt?: number;
  error?: string;
  /** How long the first draft took. */
  draftMs?: number;
};

export type Listings = Partial<Record<RealSource, string>>;

export type ListingState =
  | { status: "loading" }
  | { status: "ready"; restaurant: RealRestaurant; at: number }
  | { status: "error"; error: string };

type DeskState = {
  v: 3;
  /** The restaurant's page on each site, by ID. Empty until one is chosen. */
  listings: Listings;
  /** Sections of the knowledge file the person rewrote, by title. */
  voice: Record<string, string>;
  /** Reviews pasted by hand. */
  pasted: Review[];
  /** One record per review. Only the pasted ones are saved. */
  records: Record<string, ReviewRecord>;
  /** Reviews from the sites marked as replied: a one-way code and the time, never the review. */
  replied: Record<string, number>;
  drafts: number;
  trialStartedAt: number;
};

/** Each demo visit keeps its own work in the browser under this prefix. */
const DEMO_KEY_PREFIX = "foh-demo-";
/** How long the desk waits after a change before saving it to the account. */
const SAVE_DELAY_MS = 1_200;
const TRIAL_DAYS = 14;
const CONCURRENCY = 3;

/** `now` is 0 on the server's first render; the browser passes the real clock. */
function emptyState(now = 0, listings: Listings = {}): DeskState {
  return { v: 3, listings: { ...listings }, voice: {}, pasted: [], records: {}, replied: {}, drafts: 0, trialStartedAt: now };
}

/** Saved state over the defaults. Anything saved before real restaurants (v1, v2) starts afresh. */
function revive(saved: unknown, base: DeskState): DeskState {
  const s = saved as Partial<DeskState> | null;
  return s && s.v === 3 ? { ...base, ...s } : base;
}

/** What may be kept: everything except the reviews and drafts that came from the sites. */
function toSave(s: DeskState) {
  const records = Object.fromEntries(s.pasted.flatMap((r) => (s.records[r.id] ? [[r.id, s.records[r.id]]] : [])));
  return JSON.stringify({ ...s, records });
}

function loadDemo(key: string, now: number): DeskState {
  const base = emptyState(now, DEMO_LISTINGS);
  try {
    // Older demo visits are left over: clear them.
    for (let i = window.localStorage.length - 1; i >= 0; i--) {
      const k = window.localStorage.key(i);
      if (k?.startsWith(DEMO_KEY_PREFIX) && k !== key) window.localStorage.removeItem(k);
    }
    const raw = window.localStorage.getItem(key);
    return raw ? revive(JSON.parse(raw), base) : base;
  } catch {
    return base;
  }
}

/** The latest fileReply draft or plain-text answer in an assistant message. */
function readAssistant(message: DeskMessage): { draft?: ReplyDraft; text?: string } {
  let draft: ReplyDraft | undefined;
  let text = "";
  for (const part of message.parts) {
    if (part.type === "tool-fileReply" && (part.state === "output-available" || part.state === "input-available")) {
      draft = part.input;
    }
    if (part.type === "text") text += part.text;
  }
  return { draft, text: text.trim() || undefined };
}

type DeskContextValue = {
  ready: boolean;
  /** Who is signed in: a real account, or a demo visit. */
  account: Account;
  /** The review sites this server has a key for. */
  sources: RealSource[];
  /** Set when a real account's desk couldn't be loaded. */
  loadError: string | null;
  retryLoad: () => void;
  /** Saving to the account: idle until something changes. Always "idle" in the demo. */
  saveStatus: "idle" | "saving" | "saved" | "error";
  /** Saves any change still waiting on the timer (before signing out). */
  flushSave: () => Promise<void>;

  /** False until a restaurant is chosen. */
  hasRestaurant: boolean;
  /** The restaurant being worked for, once its listing has arrived. */
  restaurant: RealRestaurant | undefined;
  listings: Partial<Record<RealSource, ListingState>>;
  /** Starts the desk over with another restaurant. */
  chooseRestaurant: (source: RealSource, id: string) => void;
  /** Adds the same restaurant's page on another site. */
  connect: (source: RealSource, id: string) => void;
  disconnect: (source: RealSource) => void;
  retryListing: (source: RealSource) => void;

  reviews: Review[];
  records: Record<string, ReviewRecord>;
  drafting: Record<string, boolean>;
  getChat: (id: string) => Chat<DeskMessage>;
  draftReview: (id: string) => Promise<void>;
  markReplied: (id: string, reply: string) => void;
  reopen: (id: string) => void;
  addReview: (r: Pick<Review, "platform" | "author" | "stars" | "text">) => string;

  /** The knowledge file sent with every draft: the listing plus the person's edits. */
  profile: string;
  voice: Record<string, string>;
  setVoice: (title: string, body: string | null) => void;

  drafts: number;
  trialDaysLeft: number;
  /** The demo goes back to how it opened; an account chooses its restaurant again. */
  startOver: () => void;
};

const DeskContext = createContext<DeskContextValue | null>(null);

export function useDesk() {
  const ctx = useContext(DeskContext);
  if (!ctx) throw new Error("useDesk must be used inside <DeskProvider>");
  return ctx;
}

export function DeskProvider({
  children,
  account,
  sources,
}: {
  children: ReactNode;
  account: Account;
  sources: RealSource[];
}) {
  const [state, setState] = useState<DeskState>(() => emptyState());
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [saveStatus, setSaveStatus] = useState<DeskContextValue["saveStatus"]>("idle");
  const [listings, setListings] = useState<Partial<Record<RealSource, ListingState>>>({});
  const [drafting, setDrafting] = useState<Record<string, boolean>>({});
  const [now, setNow] = useState(0);
  const demoKey = account.kind === "demo" ? `${DEMO_KEY_PREFIX}${account.id}` : null;

  const lastSaved = useRef<string | null>(null);
  const pendingSave = useRef<string | null>(null);
  const startedAt = useRef(new Map<string, number>());
  const chats = useRef(new Map<string, Chat<DeskMessage>>());
  // Reviews with a draft request in flight, so one review is never sent twice at once.
  const inFlight = useRef(new Set<string>());
  // The listing last asked for on each site, so a slow answer for another one is ignored.
  const requested = useRef(new Map<RealSource, string>());

  // Load after mount, so server and client render the same first frame. The demo reads this
  // browser's copy; a real account fetches its desk from the server.
  useEffect(() => {
    const clock = Date.now();
    if (demoKey) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time hydration from localStorage
      setState(loadDemo(demoKey, clock));
      setNow(clock);
      setReady(true);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/workspace", { cache: "no-store" });
        if (res.status === 401) {
          // The session ended or the account is gone: a full page load drops everything held in memory.
          // eslint-disable-next-line @next/next/no-location-assign-relative-destination
          window.location.assign("/sign-in");
          return;
        }
        if (!res.ok) throw new Error();
        const data = (await res.json()) as { state: unknown; createdAt: number };
        if (cancelled) return;
        // A new account's trial starts the day it was created.
        const loaded = revive(data.state, emptyState(data.createdAt || clock));
        lastSaved.current = toSave(loaded);
        setState(loaded);
        setNow(clock);
        setLoadError(null);
        setReady(true);
      } catch {
        if (!cancelled) setLoadError("Front of House couldn't open your desk. Check your connection and try again.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [demoKey, loadAttempt]);

  const saveToAccount = useCallback(async (json: string) => {
    if (json === lastSaved.current) return;
    setSaveStatus("saving");
    try {
      const res = await fetch("/api/workspace", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: json,
        keepalive: json.length < 60_000,
      });
      if (!res.ok) throw new Error();
      lastSaved.current = json;
      setSaveStatus("saved");
      window.setTimeout(() => setSaveStatus((st) => (st === "saved" ? "idle" : st)), 2_500);
    } catch {
      setSaveStatus("error");
    }
  }, []);

  // Save: the demo to this browser at once; a real account to the server, a moment after the last change.
  useEffect(() => {
    if (!ready) return;
    const json = toSave(state);
    if (demoKey) {
      try {
        window.localStorage.setItem(demoKey, json);
      } catch {
        /* private mode or storage full: the demo still works for this visit */
      }
      return;
    }
    if (json === lastSaved.current) return;
    pendingSave.current = json;
    // If the page is closed before the timer fires, send the change anyway.
    const flush = () => {
      if (json === lastSaved.current || json.length >= 60_000) return;
      void fetch("/api/workspace", { method: "PUT", headers: { "content-type": "application/json" }, body: json, keepalive: true });
      lastSaved.current = json;
    };
    window.addEventListener("pagehide", flush);
    const timer = window.setTimeout(() => void saveToAccount(json), SAVE_DELAY_MS);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("pagehide", flush);
    };
  }, [state, ready, demoKey, saveToAccount]);

  // Fetch a listing and its reviews, live from the site.
  const loadListing = useCallback(async (source: RealSource, id: string) => {
    requested.current.set(source, id);
    setListings((l) => ({ ...l, [source]: { status: "loading" } }));
    let next: ListingState;
    try {
      const { restaurant } = await post<{ restaurant: RealRestaurant }>("/api/real/place", { source, id });
      next = { status: "ready", restaurant, at: Date.now() };
    } catch (e) {
      next = { status: "error", error: (e as Error).message };
    }
    if (requested.current.get(source) !== id) return;
    if (next.status === "ready") {
      const { reviews } = next.restaurant;
      setState((s) => {
        const records = { ...s.records };
        for (const r of reviews) {
          const repliedAt = s.replied[fingerprint(r.id)];
          records[r.id] ??= repliedAt ? { status: "replied", repliedAt } : { status: "new" };
        }
        return { ...s, records };
      });
    }
    setListings((l) => ({ ...l, [source]: next }));
  }, []);

  useEffect(() => {
    if (!ready) return;
    for (const source of REAL_SOURCES) {
      const id = state.listings[source];
      if (id && requested.current.get(source) !== id) void loadListing(source, id);
    }
  }, [ready, state.listings, loadListing]);

  const open = REAL_SOURCES.flatMap((s) => {
    const l = listings[s];
    return state.listings[s] && l?.status === "ready" ? [l.restaurant] : [];
  });
  // Google's listing has the hours and phone number more often, so it leads when there are both.
  const restaurant: RealRestaurant | undefined = open[0];
  const settled = REAL_SOURCES.every((s) => !state.listings[s] || ["ready", "error"].includes(listings[s]?.status ?? ""));

  const profile = useMemo(
    () => (restaurant ? withEdits(listingProfile(restaurant), state.voice) : ""),
    [restaurant, state.voice],
  );

  const reviews = useMemo(() => {
    const fromSites = REAL_SOURCES.flatMap((s) => {
      const l = listings[s];
      return state.listings[s] && l?.status === "ready" ? l.restaurant.reviews : [];
    });
    return [...state.pasted, ...fromSites].sort((a, b) => b.at - a.at);
  }, [state.pasted, state.listings, listings]);

  // The latest values, for code that runs later than the render it was made in.
  const latest = useRef({ state, reviews, profile, name: "" });
  useEffect(() => {
    latest.current = { state, reviews, profile, name: restaurant?.name ?? "" };
  }, [state, reviews, profile, restaurant]);

  const patchRecord = useCallback((id: string, patch: Partial<ReviewRecord>) => {
    setState((s) => ({ ...s, records: { ...s.records, [id]: { ...(s.records[id] ?? { status: "new" }), ...patch } } }));
  }, []);

  // Reviews pasted this render cycle, so they can be drafted before state commits.
  const justAdded = useRef(new Map<string, Review>());
  const findReview = useCallback(
    (id: string) => justAdded.current.get(id) ?? latest.current.reviews.find((r) => r.id === id),
    [],
  );

  const getChat = useCallback(
    (id: string) => {
      const existing = chats.current.get(id);
      if (existing) return existing;
      const review = findReview(id);
      const draft = latest.current.state.records[id]?.draft;
      // Rebuild the conversation from a saved draft so revisions keep their context after a reload.
      const seed: DeskMessage[] =
        review && draft
          ? [
              { id: `${id}-u0`, role: "user", parts: [{ type: "text", text: reviewPrompt(review) }] },
              {
                id: `${id}-a0`,
                role: "assistant",
                parts: [
                  {
                    type: "tool-fileReply",
                    toolCallId: `${id}-call0`,
                    state: "output-available",
                    input: draft,
                    output: { status: "Shown to the manager for review." },
                  },
                ],
              },
            ]
          : [];
      const chat = new Chat<DeskMessage>({
        id,
        messages: seed,
        transport: new DefaultChatTransport({
          api: "/api/chat",
          body: () => agentBody(latest.current.profile, latest.current.name),
        }),
        onFinish: ({ message }) => {
          // The restaurant was changed while this was being written: the draft belongs to nobody.
          if (chats.current.get(id) !== chat) return;
          const { draft, text } = readAssistant(message);
          const started = startedAt.current.get(id);
          const took = started ? Date.now() - started : undefined;
          setState((s) => {
            const prev = s.records[id] ?? { status: "new" as const };
            return {
              ...s,
              drafts: s.drafts + (draft ? 1 : 0),
              records: {
                ...s.records,
                [id]: {
                  ...prev,
                  status: prev.status === "new" && draft ? "drafted" : prev.status,
                  draft: draft ?? prev.draft,
                  note: draft ? undefined : text,
                  error: undefined,
                  draftMs: draft && !prev.draft ? took : prev.draftMs,
                },
              },
            };
          });
        },
        onError: () => {
          if (chats.current.get(id) === chat) patchRecord(id, { error: "Front of House couldn't reach the model. Try again." });
        },
      });
      chats.current.set(id, chat);
      return chat;
    },
    [patchRecord, findReview],
  );

  const draftReview = useCallback(
    async (id: string) => {
      const review = findReview(id);
      if (!review) return;
      const chat = getChat(id);
      if (inFlight.current.has(id) || chat.status === "submitted" || chat.status === "streaming") return;
      inFlight.current.add(id);
      if (!startedAt.current.has(id)) startedAt.current.set(id, Date.now());
      patchRecord(id, { error: undefined });
      setDrafting((d) => ({ ...d, [id]: true }));
      try {
        if (chat.messages.length === 0) await chat.sendMessage({ text: reviewPrompt(review) });
        else await chat.regenerate();
      } finally {
        inFlight.current.delete(id);
        setDrafting((d) => ({ ...d, [id]: false }));
      }
    },
    [getChat, patchRecord, findReview],
  );

  // The agent: every new review is drafted as soon as it is here, a few at a time. It waits for
  // every site to answer first, so all the drafts are written from the same knowledge file.
  useEffect(() => {
    if (!ready || !settled || !profile) return;
    const timer = window.setTimeout(() => {
      const recs = latest.current.state.records;
      const pending = reviews
        .filter((r) => {
          const rec = recs[r.id];
          return rec?.status === "new" && !rec.draft && !rec.error && !rec.note && !inFlight.current.has(r.id);
        })
        .slice(0, Math.max(0, CONCURRENCY - inFlight.current.size));
      for (const r of pending) void draftReview(r.id);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [ready, settled, profile, reviews, state.records, drafting, draftReview]);

  /** Forgets everything in memory about the restaurant that was open. */
  function clearDesk() {
    const open = [...chats.current.values()];
    chats.current.clear();
    open.forEach((c) => void c.stop());
    startedAt.current.clear();
    justAdded.current.clear();
    requested.current.clear();
    setListings({});
  }

  const value: DeskContextValue = {
    ready,
    account,
    sources,
    loadError,
    retryLoad: () => {
      setLoadError(null);
      setLoadAttempt((n) => n + 1);
    },
    saveStatus,
    flushSave: async () => {
      if (!demoKey && pendingSave.current) await saveToAccount(pendingSave.current);
    },

    hasRestaurant: REAL_SOURCES.some((s) => state.listings[s]),
    restaurant,
    listings,
    chooseRestaurant: (source, id) => {
      clearDesk();
      setState((s) => ({ ...emptyState(s.trialStartedAt, { [source]: id }), drafts: s.drafts }));
    },
    connect: (source, id) => setState((s) => ({ ...s, listings: { ...s.listings, [source]: id } })),
    disconnect: (source) => {
      requested.current.delete(source);
      setListings((l) => ({ ...l, [source]: undefined }));
      setState((s) => ({ ...s, listings: { ...s.listings, [source]: undefined } }));
    },
    retryListing: (source) => {
      const id = state.listings[source];
      if (id) void loadListing(source, id);
    },

    reviews,
    records: state.records,
    drafting,
    getChat,
    draftReview,
    markReplied: (id, reply) => {
      const at = Date.now();
      patchRecord(id, { status: "replied", reply, repliedAt: at });
      setState((s) =>
        s.pasted.some((r) => r.id === id) ? s : { ...s, replied: { ...s.replied, [fingerprint(id)]: at } },
      );
    },
    reopen: (id) =>
      setState((s) => {
        const replied = { ...s.replied };
        delete replied[fingerprint(id)];
        const prev = s.records[id];
        return {
          ...s,
          replied,
          records: { ...s.records, [id]: { ...prev, status: prev?.draft ? "drafted" : "new", repliedAt: undefined } },
        };
      }),
    addReview: (r) => {
      const id = `pasted-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
      const review: Review = { ...r, id, at: Date.now(), authorUrl: "", authorPhoto: "", visited: "", title: "", url: "" };
      justAdded.current.set(id, review);
      setState((s) => ({ ...s, pasted: [review, ...s.pasted], records: { ...s.records, [id]: { status: "new" } } }));
      return id;
    },

    profile,
    voice: state.voice,
    setVoice: (title, body) =>
      setState((s) => {
        const voice = { ...s.voice };
        if (body === null) delete voice[title];
        else voice[title] = body;
        return { ...s, voice };
      }),

    drafts: state.drafts,
    trialDaysLeft: now ? Math.max(0, TRIAL_DAYS - Math.floor((now - state.trialStartedAt) / 86_400_000)) : TRIAL_DAYS,
    startOver: () => {
      clearDesk();
      setState((s) => emptyState(s.trialStartedAt, demoKey ? DEMO_LISTINGS : {}));
    },
  };

  return <DeskContext.Provider value={value}>{children}</DeskContext.Provider>;
}
