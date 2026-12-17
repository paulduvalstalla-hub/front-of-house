"use client";

import { useMemo } from "react";
import { PlatformLogo } from "@/components/platform-logo";
import { REAL_SOURCES, SOURCE_INFO } from "@/lib/real/types";
import { useDesk } from "./desk-store";

function Tile({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="px-5 py-4">
      <p className="text-[13px] text-smoke">{label}</p>
      <p className="mt-1.5 font-serif text-[34px] leading-none tracking-[-0.02em] tabular-nums">{value}</p>
      <p className="mt-2 text-[12.5px] text-smoke-2">{detail}</p>
    </div>
  );
}

export function Analytics() {
  const desk = useDesk();
  const { reviews, records } = desk;
  const stats = useMemo(() => {
    const recs = reviews.map((r) => records[r.id]);
    const themes = (key: "praised" | "problems") => {
      const m = new Map<string, number>();
      for (const r of recs) {
        for (const t of r?.draft?.[key] ?? []) m.set(t.toLowerCase(), (m.get(t.toLowerCase()) ?? 0) + 1);
      }
      return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
    };
    return {
      drafted: recs.filter((r) => r?.draft).length,
      replied: recs.filter((r) => r?.status === "replied").length,
      held: recs.filter((r) => r?.draft?.risk === "escalate").length,
      tell: recs.filter((r) => r?.draft?.risk === "flag").length,
      ratings: [5, 4, 3, 2, 1].map((n) => ({ n, count: reviews.filter((r) => r.stars === n).length })),
      praised: themes("praised"),
      problems: themes("problems"),
    };
  }, [reviews, records]);
  const most = Math.max(1, ...stats.ratings.map((r) => r.count));
  const sites = REAL_SOURCES.flatMap((s) => {
    const l = desk.listings[s];
    return l?.status === "ready" ? [l.restaurant] : [];
  });

  return (
    <div className="mx-auto max-w-[1080px] px-5 py-8 lg:px-10">
      <h1 className="font-serif text-[30px] leading-none tracking-[-0.025em]">Analytics</h1>
      <p className="mt-3 text-[14.5px] text-smoke">What guests say about {desk.restaurant?.name}, from its real reviews.</p>

      <div className="mt-8 grid grid-cols-2 divide-line rounded-[var(--radius-window)] border border-line max-md:divide-y md:grid-cols-4 md:divide-x">
        <Tile label="Reviews in your inbox" value={String(reviews.length)} detail="The ones the sites share, plus any you pasted" />
        <Tile label="Replies drafted" value={String(stats.drafted)} detail={`${stats.replied} marked as replied`} />
        <Tile label="Tell the owner" value={String(stats.tell)} detail="Fine to post, but worth knowing" />
        <Tile label="Held for the owner" value={String(stats.held)} detail="Illness, allergies, discrimination, legal threats" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="rounded-[var(--radius-window)] border border-line bg-night-2 p-5">
          <h2 className="text-[15px] font-medium">On each site</h2>
          <p className="mt-0.5 text-[12.5px] text-smoke-2">The public rating, live</p>
          <ul className="mt-3 divide-y divide-line">
            {sites.map((r) => (
              <li key={r.source} className="flex items-center gap-3 py-3.5">
                <PlatformLogo platform={r.source} size={20} />
                <span className="flex-1 text-[14px]" translate="no">
                  {SOURCE_INFO[r.source].label}
                </span>
                <span className="text-[13px] tabular-nums text-smoke">{r.ratingCount.toLocaleString("en-US")} reviews</span>
                <span className="w-[58px] text-right font-serif text-[22px] leading-none tabular-nums">
                  {r.rating?.toFixed(1) ?? "–"}
                  <span className="ml-1 text-[14px] text-lamp">★</span>
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-[var(--radius-window)] border border-line bg-night-2 p-5">
          <h2 className="text-[15px] font-medium">Rating mix</h2>
          <p className="mt-0.5 text-[12.5px] text-smoke-2">Reviews currently in your inbox</p>
          <ul className="mt-5 space-y-3">
            {stats.ratings.map((r) => (
              <li key={r.n} className="grid grid-cols-[52px_1fr_24px] items-center gap-3 text-[13px]">
                <span className="text-smoke">
                  {r.n} star{r.n === 1 ? "" : "s"}
                </span>
                <span className="h-2.5 overflow-hidden rounded-full bg-night-4">
                  <span className="block h-full rounded-full bg-lamp" style={{ width: `${(r.count / most) * 100}%` }} />
                </span>
                <span className="text-right tabular-nums">{r.count}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="mt-6 rounded-[var(--radius-window)] border border-line bg-night-2 p-5">
        <h2 className="text-[15px] font-medium">What guests mention</h2>
        <p className="mt-0.5 text-[12.5px] text-smoke-2">Pulled from every review Front of House has read</p>
        {stats.praised.length + stats.problems.length === 0 ? (
          <p className="mt-5 text-[14px] text-smoke">The themes guests mention appear here as reviews are read.</p>
        ) : (
          <div className="mt-5 grid gap-6 md:grid-cols-2">
            {(
              [
                ["Praised", stats.praised],
                ["Went wrong", stats.problems],
              ] as const
            ).map(([title, list]) => (
              <div key={title}>
                <h3 className="flex justify-between text-[12.5px] text-smoke-2">
                  <span>{title}</span>
                  <span>Mentions</span>
                </h3>
                <ul className="mt-1.5">
                  {list.length === 0 && (
                    <li className="border-t border-line py-1.5 text-[13.5px] text-smoke">Nothing so far.</li>
                  )}
                  {list.map(([theme, n]) => (
                    <li key={theme} className="flex justify-between gap-4 border-t border-line py-1.5 text-[13.5px]">
                      <span className="text-linen">{theme}</span>
                      <span className="tabular-nums text-smoke">{n}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
