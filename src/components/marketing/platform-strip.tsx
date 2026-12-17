import { PlatformLogo } from "@/components/platform-logo";
import { REAL_SOURCES, SOURCE_INFO } from "@/lib/real/types";

const DETAIL = {
  Google: "The 5 reviews Google ranks as most relevant, for any restaurant on the map",
  TripAdvisor: "The most recent reviews, in the language they were written in",
};

export function PlatformStrip() {
  return (
    <section id="integrations" className="scroll-mt-20 border-t border-line">
      <div className="mx-auto grid max-w-[1200px] items-center gap-8 px-5 py-16 sm:px-8 sm:py-20 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
        <div className="min-w-0">
          <h2 className="font-serif text-display-3 [text-wrap:balance]">Real reviews, live from Google and Tripadvisor</h2>
          <p className="mt-3 max-w-[440px] text-small leading-relaxed text-smoke-2">
            They come from each site&rsquo;s official API every time you open the app, and they are never saved. Only a
            restaurant&rsquo;s owner can post replies, so for now you copy the reply and the app opens the review for you.
          </p>
        </div>
        <ul className="grid min-w-0 gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-2">
          {REAL_SOURCES.map((s) => (
            <li key={s} className="flex items-start gap-3.5 bg-night px-5 py-5">
              <PlatformLogo platform={s} size={40} tile />
              <div className="min-w-0">
                <p className="text-body font-medium text-linen">{SOURCE_INFO[s].label}</p>
                <p className="mt-0.5 text-small text-smoke-2">{DETAIL[s]}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
