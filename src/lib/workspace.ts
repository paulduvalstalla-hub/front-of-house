// Who the agent is told it works for.

/** Keeps names safe to place inside the system prompt: one line, short. */
export function cleanName(s: string, max = 60) {
  return s.replace(/[\r\n\t]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}

/** Public listings don't name a manager or an owner, so the app doesn't either. */
export const OWNER = "the owner";

/** What every request to /api/chat carries about the restaurant. */
export function agentBody(profile: string, restaurant: string) {
  return { profile, workspace: { manager: "the management team", role: "Managers", restaurant: cleanName(restaurant) } };
}
