"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useDesk } from "./desk-store";
import { CheckIcon } from "./icons";

const PLANS = [
  {
    name: "Starter",
    price: "$29",
    features: ["1 location", "Google and Tripadvisor", "150 AI drafts a month", "Risky reviews held for the owner"],
  },
  {
    name: "Pro",
    price: "$79",
    features: ["Up to 3 locations", "Unlimited drafts", "Analytics and themes", "Replies in any language"],
    current: true,
  },
  {
    name: "Group",
    price: "Let's talk",
    features: ["4+ locations", "Roles and permissions", "Single sign-on", "Priority support"],
  },
];

export function Billing() {
  const desk = useDesk();
  const router = useRouter();
  const demo = desk.account.kind === "demo";
  return (
    <div className="mx-auto max-w-[960px] px-5 py-8 lg:px-10">
      <h1 className="font-serif text-[30px] leading-none tracking-[-0.025em]">Billing</h1>

      <section className="mt-8 grid gap-px overflow-hidden rounded-[var(--radius-window)] border border-line bg-line md:grid-cols-[1.3fr_1fr]">
        <div className="bg-night-2 p-6">
          <p className="text-[13px] text-smoke">Current plan</p>
          <p className="mt-1 font-serif text-[28px] tracking-[-0.02em]">Pro, free trial</p>
          <p className="mt-2 text-[14px] text-smoke">
            {desk.trialDaysLeft} days left. After the trial, Pro is $79 a month per restaurant group, billed monthly.
          </p>
          <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-night-4">
            <div className="h-full rounded-full bg-linen/70" style={{ width: `${(desk.trialDaysLeft / 14) * 100}%` }} />
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled
              aria-describedby="payments-note"
              className="cursor-not-allowed rounded-lg bg-night-4 px-4 py-2 text-[14px] text-smoke"
            >
              Add a payment method
            </button>
            <span id="payments-note" className="text-[13px] text-smoke-2">
              Payments aren&rsquo;t enabled in this prototype.
            </span>
          </div>
        </div>
        <div className="bg-night-2 p-6">
          <p className="text-[13px] text-smoke">Usage this month</p>
          <p className="mt-1 font-serif text-[28px] tabular-nums tracking-[-0.02em]">{desk.drafts} drafts</p>
          <p className="mt-2 text-[14px] text-smoke">Unlimited on Pro. Starter includes 150 a month.</p>
          <p className="mt-4 text-[13px] text-smoke-2">
            Each draft costs about $0.0005 in AI usage with Claude Haiku 5.5.
          </p>
        </div>
      </section>

      <h2 className="mt-12 font-serif text-[21px] tracking-[-0.015em]">Plans</h2>
      <div className="mt-4 grid gap-4 md:grid-cols-3">
        {PLANS.map((p) => (
          <div
            key={p.name}
            className={`rounded-[var(--radius-window)] p-5 ${
              p.current ? "border border-lamp/50 bg-lamp/[0.05]" : "border border-line"
            }`}
          >
            <div className="flex items-baseline justify-between">
              <p className="text-[15px] font-medium">{p.name}</p>
              {p.current && <span className="text-[12.5px] text-lamp">Your trial</span>}
            </div>
            <p className="mt-2 font-serif text-[26px] tracking-[-0.02em]">
              {p.price}
              {p.price.startsWith("$") && <span className="font-sans text-[13px] text-smoke"> a month</span>}
            </p>
            <ul className="mt-4 space-y-2 text-[13.5px] text-smoke">
              {p.features.map((f) => (
                <li key={f} className="flex gap-2">
                  <CheckIcon className="mt-0.5 shrink-0 text-smoke-2" /> {f}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      {demo ? (
        <>
          <section className="mt-12 border-t border-line pt-6">
            <h2 className="text-[15px] font-medium">Restaurant</h2>
            <p className="mt-1 max-w-[64ch] text-[13.5px] text-smoke">
              The demo works on the real reviews of one well-known restaurant. To work on your own, create an account and
              find it on Google Maps or Tripadvisor.
            </p>
            <Link
              href="/sign-up"
              className="mt-3 inline-block rounded-lg bg-linen px-4 py-1.5 text-[13.5px] font-medium text-night hover:bg-white"
            >
              Create an account
            </Link>
          </section>

          <section className="mt-10 border-t border-line pt-6">
            <h2 className="text-[15px] font-medium">Restart the demo</h2>
            <p className="mt-1 text-[13.5px] text-smoke">
              Clears your edits and pasted reviews, gets the latest reviews again and drafts new replies.
            </p>
            <button
              type="button"
              onClick={desk.startOver}
              className="mt-3 rounded-lg border border-line px-4 py-1.5 text-[13.5px] text-smoke hover:border-line-strong hover:text-linen"
            >
              Restart the demo
            </button>
          </section>
        </>
      ) : (
        desk.hasRestaurant && (
          <section className="mt-12 border-t border-line pt-6">
            <h2 className="text-[15px] font-medium">Restaurant</h2>
            <p className="mt-1 max-w-[64ch] text-[13.5px] text-smoke">
              You&rsquo;re working as {desk.restaurant?.name ?? "your restaurant"}. Choosing another one deletes your brand
              voice edits and pasted reviews. Your account stays.
            </p>
            <button
              type="button"
              onClick={() => {
                if (window.confirm("Choose another restaurant? Your brand voice edits and pasted reviews will be deleted.")) {
                  desk.startOver();
                  router.push("/dashboard");
                }
              }}
              className="mt-3 rounded-lg border border-wine/40 px-4 py-1.5 text-[13.5px] text-wine hover:border-wine/70"
            >
              Choose another restaurant
            </button>
          </section>
        )
      )}
    </div>
  );
}
