# Front of House

The review reply desk for independent restaurants. Front of House reads a restaurant's real reviews from Google Maps and Tripadvisor, drafts a reply to each one in the restaurant's voice, and holds the risky ones (illness, allergies, discrimination, legal threats) until the owner has seen them.

Built as a prototype for a Hult International Business School assignment on AI agents.

**Live:** https://front-of-house-one.vercel.app

## The job it does

> When a new review lands on Google or Tripadvisor, I want a reply drafted in my restaurant's voice that follows our policy, so I can answer every guest within a day without losing an hour to it, and never post something risky by accident.

## What works and what doesn't yet

| Part | Status |
| --- | --- |
| The AI agent: reading reviews, risk triage, drafting, revisions, refusals | **Live** (Claude Haiku 5.5) |
| Reviews, ratings and restaurant details from Google Maps and Tripadvisor | **Live, real APIs.** Each site switches on when the server has its key (see [below](#connect-the-review-sites)) |
| Live demo | **Live**, no account needed. It opens on a real restaurant with about 49,000 reviews, Ellen's Stardust Diner in New York |
| Accounts: sign up, sign in, sign out | **Live** (Neon Postgres, scrypt-hashed passwords, signed session cookie). No password reset or email verification yet. |
| Posting replies to the review sites | **Not built.** Both sites only let a restaurant's owner reply, with their approval. A person copies the reply and the app opens the review. |
| Autopilot (posting safe replies on its own) | The decision runs on every draft and is shown as *Safe for Autopilot* or *Not for Autopilot*. Nothing is posted. |
| OpenTable and TheFork | Not connected: their APIs are for approved partners only |
| Payments | Not enabled (pricing page and trial only) |

How many reviews: Google shares up to 5 per restaurant (the ones it ranks as most relevant) and Tripadvisor the most recent ones (3 per restaurant in our tests). That is the sites' limit, not the app's.

## The product

- **Live demo (`/demo`):** opens the inbox on Ellen's Stardust Diner's real reviews. `/demo?go=any` opens *Try any restaurant*.
- **Inbox:** the restaurant's reviews from both sites in one list. The agent drafts every one as soon as it arrives and sorts it into *Ready to post*, *Post it, then tell the owner* and *Hold for the owner*.
- **Try any restaurant:** search for any restaurant on Google Maps or Tripadvisor, read its real reviews, and get a draft for each one.
- **Draft panel:** edit the reply, ask for changes (shorter, warmer, in French, or anything typed), copy it, open the review on its site, and mark it as replied.
- **Quick reply:** paste a review from anywhere, such as an email.
- **Brand voice:** the restaurant's knowledge file. It is built from the public listing and can be edited section by section. The agent may only use these facts and the review itself.
- **Accounts (`/sign-up`, `/sign-in`):** a new account finds its own restaurant, and its reviews open in the inbox.
- **Integrations, Analytics, Billing.**

### What is kept

Google and Tripadvisor don't allow keeping their content, so reviews are fetched on every visit and only held in the open page. The app saves the listing IDs, brand voice edits, pasted reviews, and a one-way code for each review marked as replied: in Postgres for an account (`users` and `workspaces` tables, see [`scripts/db-setup.mjs`](scripts/db-setup.mjs)), in the browser for a demo visit.

## How the agent works

| Piece | Where |
| --- | --- |
| System prompt | [`src/lib/system-prompt.ts`](src/lib/system-prompt.ts) |
| Knowledge file (facts, voice, reply policy, escalation rules) | `listingProfile` in [`src/lib/real/types.ts`](src/lib/real/types.ts) |
| Autopilot's rule | [`src/lib/autopilot.ts`](src/lib/autopilot.ts) |
| Structured output tool (`fileReply`) | [`src/lib/reply-tool.ts`](src/lib/reply-tool.ts) |
| Server route that calls the model | [`src/app/api/chat/route.ts`](src/app/api/chat/route.ts) |
| Review sites: Google, Tripadvisor, spending limits | [`src/lib/real/`](src/lib/real/), [`src/app/api/real/`](src/app/api/real/) |
| Dashboard | [`src/components/app/`](src/components/app/) |
| Landing page, sign-in and sign-up | [`src/components/marketing/`](src/components/marketing/) |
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

The inbox needs at least one of them. Put the key in `.env.local` (and in Vercel for the live site), then restart or redeploy.

| Variable | Where the key comes from | What it returns |
| --- | --- | --- |
| `GOOGLE_MAPS_API_KEY` | [Google Cloud](https://console.cloud.google.com/), with billing on and **Places API (New)** enabled | Up to 5 reviews, the ones Google ranks as most relevant |
| `TRIPADVISOR_API_KEY` | [Tripadvisor developers](https://www.tripadvisor.com/developers) (Terra API) | The most recent reviews (3 per restaurant in our tests) |

Calls are counted in the `api_usage` table and stop before each site's free allowance runs out (the limits are in [`src/lib/real/http.ts`](src/lib/real/http.ts)).

To replay the test conversations against a running copy:

```bash
node scripts/ask.mjs http://localhost:3000 scripts/scenarios.json
```

The first versions of the app worked on a fictional restaurant, Petit Comptoir. The app no longer contains it, but the tests in `test-runs/` v1 to v4 were run with it, so its knowledge file is kept in [`scripts/test-restaurant.json`](scripts/test-restaurant.json) to make them repeatable. The system prompt has not changed since v2.
