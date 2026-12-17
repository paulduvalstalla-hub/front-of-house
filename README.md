# Front of House

The review reply desk for independent restaurants. Front of House reads every guest review from Google, TripAdvisor, Yelp and OpenTable, drafts a reply in the restaurant's own voice, and holds the risky ones (illness, allergies, discrimination, likely fakes) until the owner has seen them.

Built as a prototype for a Hult International Business School assignment on AI agents. **Petit Comptoir**, the restaurant in the demo, is fictional.

**Live:** https://front-of-house-one.vercel.app

## The job it does

> When a new review lands on Google, Yelp or TripAdvisor, I want a reply drafted in my restaurant's voice that follows our policy, so I can answer every guest within a day without losing an hour to it, and never post something risky by accident.

## What is real and what is simulated

| Part | Status |
| --- | --- |
| The AI agent: reading reviews, risk triage, drafting, revisions, refusals | **Live** (Claude Haiku 5.5) |
| Landing page, pricing, dashboard, analytics | Live |
| Accounts: sign up, sign in, sign out | **Live** (Neon Postgres, scrypt-hashed passwords, signed session cookie). No password reset or email verification yet. |
| Live demo | **Live**, no account needed: a three-screen intro, then the sample restaurant's inbox |
| Onboarding and fact extraction from a pasted menu | **Live** |
| *Real reviews* page: any restaurant's reviews from Google Maps or Tripadvisor | **Real APIs.** Each site switches on when the server has its key (see [below](#connect-the-review-sites)) |
| Inbox connections (Google, TripAdvisor, Yelp, OpenTable) | **Simulated** with sample reviews |
| Posting replies to the review sites | **Simulated.** The sites only allow it for a verified owner (Google) or for enterprise customers and official partners (Tripadvisor). On *Real reviews*, a person copies the reply and opens the site. |
| OpenTable and TheFork data | Not connected: their APIs are for approved partners only |
| Payments | Not enabled (pricing page and trial only) |

## The product

- **Live demo (`/demo`):** three short screens (the sample restaurant, the three labels, Autopilot), then Petit Comptoir's inbox with real drafting. Each visit starts a fresh copy.
- **Accounts (`/sign-up`, `/sign-in`):** a real account with email and password. A new account goes through onboarding, and its restaurant, reviews and replies are saved to the database, so they come back on any device.
- **Onboarding:** five steps that build a restaurant's knowledge file live as you answer. Paste a menu or website and Claude Haiku fills in only the facts written in it; the safety rules and section structure are fixed. Running it again from Billing starts from your saved answers.
- **Inbox, on Autopilot:** every review from connected platforms in one list. The sample restaurant gets a live feed (a new Google or TripAdvisor review every 20–35 seconds, simulated). The agent drafts each review the moment it lands and sorts it into *Ready to post*, *Post, then tell the owner* and *Hold for the owner*. Ready replies to 4- and 5-star reviews post on their own after a 12-second countdown that anyone can stop; everything else waits for a person, and held reviews never post on their own. Switch the agent off and the **Triage** button drafts everything at once instead.
- **Posted replies** are shown the way guests see them on Google or TripAdvisor (a preview: the connection is simulated).
- **Real reviews:** search for a real restaurant, read the reviews the site shares, and get a draft for each one with the same three labels. Nothing is ever posted from here, and nothing from the sites is saved.
- **Draft panel:** edit the reply, ask for changes (shorter, warmer, in French, or anything typed), then approve, or send it to the owner when it is held.
- **Quick reply:** paste a review from anywhere, such as an email or a platform that isn't connected.
- **Brand voice:** the restaurant's knowledge file, editable section by section. The agent may only use these facts and the review itself.
- **Integrations, Analytics, Billing.**

The demo keeps its data in the browser (localStorage); Billing → *Restart the demo* starts over. An account's data lives in Postgres (`users` and `workspaces` tables, see [`scripts/db-setup.mjs`](scripts/db-setup.mjs)); Billing → *Start over* clears the restaurant but keeps the account.

## How the agent works

| Piece | Where |
| --- | --- |
| System prompt | [`src/lib/system-prompt.ts`](src/lib/system-prompt.ts) |
| Knowledge file (facts, voice, reply policy, escalation rules) | [`src/lib/restaurant-profile.ts`](src/lib/restaurant-profile.ts) |
| Structured output tool (`fileReply`) | [`src/lib/reply-tool.ts`](src/lib/reply-tool.ts) |
| Server route that calls the model | [`src/app/api/chat/route.ts`](src/app/api/chat/route.ts) |
| Review sites: Google, Tripadvisor, spending limits | [`src/lib/real/`](src/lib/real/), [`src/app/api/real/`](src/app/api/real/) |
| Dashboard | [`src/components/app/`](src/components/app/) |
| Landing page, sign-in and sign-up | [`src/components/marketing/`](src/components/marketing/) |
| Demo intro | [`src/components/demo/demo-tour.tsx`](src/components/demo/demo-tour.tsx) |
| Accounts: actions, sessions, passwords, database | [`src/app/actions.ts`](src/app/actions.ts), [`src/lib/session.ts`](src/lib/session.ts), [`src/lib/password.ts`](src/lib/password.ts), [`src/app/api/workspace/route.ts`](src/app/api/workspace/route.ts) |
| Test conversations and transcripts | [`scripts/`](scripts/), [`test-runs/`](test-runs/) |

API keys are read from environment variables on the server only; they never reach the browser and are not in this repository.

## Run it locally

```bash
npm install
vercel env pull .env.local   # ANTHROPIC_API_KEY, DATABASE_URL, AUTH_SECRET
node --env-file=.env.local scripts/db-setup.mjs   # once, creates the tables
npm run dev
```

Without Vercel access, put your own `ANTHROPIC_API_KEY`, a Postgres `DATABASE_URL` and a random `AUTH_SECRET` (32+ characters) in `.env.local`. Open http://localhost:3000 and choose **Try the live demo**, or create an account.

### Connect the review sites

Both are optional. Put the key in `.env.local` (and in Vercel for the live site), then restart or redeploy.

| Variable | Where the key comes from | What it returns |
| --- | --- | --- |
| `GOOGLE_MAPS_API_KEY` | [Google Cloud](https://console.cloud.google.com/), with billing on and **Places API (New)** enabled | Up to 5 reviews, the ones Google ranks as most relevant |
| `TRIPADVISOR_API_KEY` | [Tripadvisor developers](https://www.tripadvisor.com/developers) (Terra API) | The most recent reviews (3 per restaurant in our tests) |

Calls are counted in the `api_usage` table and stop before each site's free allowance runs out (the limits are in [`src/lib/real/http.ts`](src/lib/real/http.ts)).

To replay the test conversations against a running copy:

```bash
node scripts/ask.mjs http://localhost:3000 scripts/scenarios.json
```
