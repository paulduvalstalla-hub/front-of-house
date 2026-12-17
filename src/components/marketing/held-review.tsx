import { Stars } from "@/components/brand";
import { PlatformLogo } from "@/components/platform-logo";
import { StatusIcon } from "@/components/status";
import { HELD } from "./examples";

/** The words the stars hide, and the rule in the knowledge file they set off. */
const CAUGHT = "lips went a bit puffy";
const RULE = "An allergic reaction goes to the owner before anything is posted.";

function MarkedText({ text }: { text: string }) {
  // Set straight apostrophes as typographic ones for the display quote (the data keeps the guest's text).
  const [before, after] = text.replace(/'/g, "’").split(CAUGHT);
  return (
    <>
      {before}
      <mark className="bg-transparent text-linen underline decoration-wine underline-offset-[0.16em] [text-decoration-thickness:max(2px,0.06em)]">
        {CAUGHT}
      </mark>
      {after}
    </>
  );
}

/** Hero artefact: a 5-star review that isn't safe, and what the agent did with it. */
export function HeldReview() {
  return (
    <figure className="text-left">
      <div className="overflow-hidden rounded-window border border-line-strong bg-night/95 shadow-[0_40px_120px_-30px_rgb(0_0_0/0.8)]">
        <div className="grid lg:grid-cols-2">
          {/* the guest */}
          <div className="px-5 py-7 sm:px-8 sm:py-9">
            <div className="flex items-center gap-3">
              <PlatformLogo platform={HELD.platform} size={36} tile />
              <p className="text-small font-medium text-linen">{HELD.author}</p>
              <Stars value={HELD.stars} className="ml-auto text-small" />
            </div>
            <blockquote className="mt-6 font-serif text-display-3 text-linen">
              &ldquo;
              <MarkedText text={HELD.text} />
              &rdquo;
            </blockquote>
            <div className="mt-8 border-t border-line pt-5 text-small">
              <p className="text-micro text-smoke-2">What five stars were hiding</p>
              <p className="mt-2 text-linen">{RULE}</p>
            </div>
          </div>

          {/* the agent */}
          <div className="border-t border-line bg-night-2 px-5 py-7 sm:px-8 sm:py-9 lg:border-l lg:border-t-0">
            <p className="flex items-center gap-2.5 text-title font-semibold text-linen">
              <StatusIcon level="hold" size={20} />
              Hold for the owner
            </p>
            <p className="mt-2.5 max-w-[56ch] text-small text-smoke">{HELD.reason}</p>

            <div className="mt-7 border-t border-line pt-6">
              <p className="text-micro text-smoke-2">Holding reply, waiting for the owner</p>
              <p className="mt-3 font-serif text-body text-linen">{HELD.reply}</p>
              <p className="mt-3 font-serif text-body text-linen">&mdash; The team at Your Restaurant</p>
            </div>

            <p className="mt-7 border-t border-line pt-6 text-small text-smoke">
              <span className="font-medium text-linen">Private note:</span> {HELD.note}
            </p>
          </div>
        </div>
      </div>
      <figcaption className="mx-auto mt-4 max-w-[60ch] text-center text-micro text-smoke-2">
        A test review. The decision, the reply and the note are the live agent&rsquo;s own words.
      </figcaption>
    </figure>
  );
}
