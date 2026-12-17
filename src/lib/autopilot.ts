import type { ReplyDraft } from "./reply-tool";

// Autopilot's rule: which replies are safe to post with nobody reading them first.
// Posting needs the restaurant owner's access on Google or Tripadvisor, so here the app only
// says what Autopilot would do. The rule itself is the one tested in test-runs/v4-*.txt.

/** At least this many stars… */
export const AUTO_POST_MIN_STARS = 4;
/**
 * …and the agent itself read the guest's mood as positive. Added on 27 Nov 2026 after the
 * hidden-risk test: a sarcastic "5-star" complaint was marked Ready 4 of 5 times, though the
 * agent rated its sentiment negative every time (test-runs/v3-autopilot-risk-x5.txt).
 */
export const AUTO_POST_SENTIMENT = "positive";

export function autopilotMayPost(draft: { risk?: ReplyDraft["risk"]; sentiment?: ReplyDraft["sentiment"] }, stars: number) {
  return draft.risk === "ready" && draft.sentiment === AUTO_POST_SENTIMENT && stars >= AUTO_POST_MIN_STARS;
}
