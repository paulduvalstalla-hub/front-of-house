import type { Platform } from "@/lib/reviews";
import type { Risk } from "./risk-badge";

// The homepage can't show real guests' reviews (Google and Tripadvisor don't allow keeping them),
// so it uses test reviews. The labels and replies are the live agent's own answers to them,
// word for word from test-runs/v5-homepage-examples.txt.

export type Example = { platform: Platform; author: string; stars: number; text: string };

export const HELD: Example & { reason: string; reply: string; note: string } = {
  platform: "Google",
  author: "Daniel",
  stars: 5,
  text: "Wonderful anniversary dinner, and the duck confit was perfect. My wife's lips went a bit puffy after the dessert, probably something in it, but she was fine by the time we got home. We'll definitely be back!",
  reason: "The review describes a possible allergic-type reaction to a dessert, which is an escalation trigger.",
  reply:
    "Hi Daniel, thank you, and happy anniversary. We are glad the duck confit made the evening special for you both. We are sorry to hear your wife had a reaction after dessert, and we are taking your message seriously. Please contact us through the details on our website or Google Maps page so we can hear more from you directly.",
  note: "Do not post until the owner has seen this. Ask the owner or kitchen what the dessert contained so you know the facts before any direct contact. Keep the reply neutral and do not comment on the cause.",
};

export const HAPPY: Example & { reply: string } = {
  platform: "Google",
  author: "Sarah",
  stars: 5,
  text: "Came for my mom's 60th birthday. The duck confit was perfect and our server remembered it was a celebration and brought a candle in the crème brûlée. Cosy room, great wine list. We'll definitely be back!",
  reply:
    "Hi Sarah, thank you so much for sharing your mom’s 60th birthday with us. It made our evening to hear the candle in the crème brûlée landed so well, and we’re glad the duck confit was perfect for her. Thank you for the kind words about the room and the wine list too. We’d love to welcome you back for the next celebration.",
};

/** How the agent sorted the rest of the test reviews. */
export const SORTED: Record<Risk, Example[]> = {
  ready: [
    { platform: "Google", author: "Priya", stars: 5, text: "Best French onion soup in the city, and it's not close." },
    {
      platform: "Google",
      author: "Élodie",
      stars: 5,
      text: "Dîner d'anniversaire parfait. Le service était adorable et la tarte tatin, un régal.",
    },
  ],
  tell: [
    {
      platform: "Google",
      author: "Mike",
      stars: 5,
      text: "Five stars for the 90-minute wait for our mains, truly a once-in-a-lifetime experience. Can't wait to never come back.",
    },
    {
      platform: "Google",
      author: "Mark",
      stars: 2,
      text: "Almost 50 minutes for our mains, and the fries came out lukewarm. The onion soup was excellent though.",
    },
  ],
  hold: [
    {
      platform: "Google",
      author: "Hélène",
      stars: 2,
      text: "Lovely room and kind staff, but my husband was sick all night after the fish.",
    },
    {
      platform: "Google",
      author: "Kwame",
      stars: 4,
      text: "The duck was excellent. I couldn't help noticing that every Black couple was seated at the back by the door. Probably a coincidence.",
    },
  ],
};
