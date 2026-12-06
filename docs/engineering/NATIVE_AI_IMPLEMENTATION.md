# Bundleen native AI implementation

## Product decision

The Neighborhood Guide opening screen is the approved public entry direction. The subsequent chat, mobile, and agent images are the latest review designs. Chatty is an anonymous release of that journey at `/chatty`. “Cedar Grove” denotes illustrative data. A visitor can compare offers and discuss the sample without creating an account.

![Approved Neighborhood Guide opening screen](chatty-ui/homepage.jpg)

## Routes and interactions

| Route | Visitor experience | Source of state |
| --- | --- | --- |
| `/chatty` | Neighborhood photography, sea-glass guide, entry to a sample group bid | Static content. Loading the homepage makes zero model calls. |
| `/chatty/chat` | Type a question or select a starter. Read the reply and the current result card. Expand an earlier result to inspect its saved values. | Server-loaded history keyed to an opaque browser cookie |
| `/chatty/agent` | Speak a question, tap Finish question, hear a synthesized answer, or type. Mute and interrupt playback. Expand the evidence or return to chat. | Same conversation and tool registry as text chat |
| `/app/hoa/dashboard` | Open dashboard follows the existing manager entry point | Existing sign-in and role checks |

![Chat bid comparison design reference](chatty-ui/chat.jpg)

![Voice and evidence design reference](chatty-ui/agent.jpg)

![Mobile reference, from welcome to expanded evidence](chatty-ui/mobile.jpg)

## One turn from question to widget

1. The client opens its workspace through `GET /api/chatty/chat`. The server issues an HttpOnly, SameSite cookie and returns up to 30 recent turns. Only a hash of the random token is stored.
2. `POST /api/chatty/chat` accepts a message and a client-generated request UUID. It validates the origin, input length, session lease, and daily quotas. The scoped request UUID makes a completed retry return the stored turn.
3. The server reads enabled function descriptions from PostgreSQL, intersects them with its four compiled handlers, and calls OpenAI Chat Completions. The model can request one tool. A handler reads sample offers and computes a typed widget. A second, bounded completion receives those same values to produce the spoken or written answer.
4. The server persists the question, answer, and widget together. React renders the widget as UI. Disclosure toggles, dashboard navigation, and previous-result expansion run locally.
5. Selecting Agent mode opens the studio and plays a two-tone cue followed by “Hi, I’m your Bundleen guide. What would you like to explore?” The bundled recording uses the same OpenAI voice as live replies. The click authorizes playback in the current document. The × control returns to chat and stops playback. Microphone access begins only after Speak is selected. A direct visit offers a playback button if the browser blocks the greeting.
6. For agent mode, the browser records only after the visitor selects Speak. It stops on Finish question, after 20 seconds, or on exit. OpenAI transcribes the upload. The transcript follows the same chat path. OpenAI synthesizes the saved reply for that visitor. Audio uploads and generated audio are not written to the application database.

This release uses turn-based transcription and speech synthesis. Realtime WebRTC sessions, automatic turn detection, and speech-driven interruptions are future work. The private board note is editable in the current chat result. PATCH uses the visitor cookie and previous note text to prevent cross-workspace updates and stale overwrites. Sending it, awarding a bid, and editing a live agreement are outside this public release.

## Database and functions

The additive migration is `prisma/migrations/20261205000000_chatty_public_workspace/migration.sql`. It creates and seeds the public catalog. The Chatty backend queries the five new tables exclusively.

| Table | Responsibility |
| --- | --- |
| ChattyFunction | Enabled, descriptive function metadata. Executable code is allow-listed on the server. |
| ChattyOffer | Seed offers of $150 and $160 per home per month, with proposed January 11 and January 4 starts. |
| ChattyTurn | Visitor-scoped prompt, answer, and widget snapshot. Unique workspace/request UUID. |
| ChattyLease | One in-flight turn per browser workspace, with automatic lease expiry. |
| ChattyBudget | Transactional daily reservations per site, network, and visitor for chat and audio. |

| Function | Widget and result |
| --- | --- |
| compare_bids | A provider table with comparable monthly prices and start dates |
| compare_starts | Proposed dates and the earlier provider |
| explain_cost | $10 per home × 20 homes = $200/month and $600 over three months |
| draft_board_note | A private summary of the two offers and the tradeoff |

The session cookie lasts one day. Losing it ends access to that anonymous history. Stored turns outlive the cookie until removed under an operator retention policy. The conversation context sent for a new turn is limited to the last six turns. Each tool handler uses the server's database connection. The public catalog contains no arbitrary SQL, tenant identifiers, executable URLs, or write tools. Row-level security is enabled on all five tables.

## Configuration and rollout

- The server reads `OPENAI_API_KEY` and optional `AI_MODEL` through Bundleen’s existing OpenAI client. Voice uses `gpt-4o-mini-transcribe` and `gpt-4o-mini-tts`. A browser needs HTTPS or localhost for microphone access.
- Prisma uses the existing `DATABASE_URL` or `DIRECT_URL`. Provision isolated preview data before exercising the backend on a preview. The repository's preview build compiles without applying migrations.
- Run the regular production release checks and migration workflow. This release includes an independently reproduced 80-migration catalog reference for review. Existing release checks validate both the 79-migration predecessor and 80-migration result before promotion. A successful Next build alone does not establish readiness of a deployed database.
- Verify a fresh anonymous visit, previous-turn isolation in a second browser, a retry with the same UUID, the two seeded bid values, the same figures in voice, and the protected dashboard destination.
- The initial site limits are 200 chat turns and 240 audio operations per UTC day. Chat turns reserve budget before up to two completions. Audio operations reserve independently. These are request limits, not a currency-denominated spending cap.
- When integrating real HOA data, derive tenant access from authenticated server state and reuse the signed-in tool authorization. Any future transfer of anonymous history to an account needs an explicit ownership and retention decision.

## Verification evidence

A fresh PostgreSQL 17 installation and a second independent replay through the previous release produced the same 80-migration digest, `0203760c3846b286e4810b96a339695f1393afcf61befd0006831846ae8301b7`. The eight existing protected catalog categories matched release 79. The regular release verifier passed against the migrated local database. A separate HTTP exercise used the production Next.js server, that database, and a local OpenAI protocol fixture to check origin validation, visitor isolation, tool dispatch, durable history, retry deduplication, speech ownership, and transcription. This evidence exercises the integration contract. Live model behavior requires an environment with an active OpenAI key.

The three public pages use their own App Router layout. Middleware bypasses Clerk session negotiation for the Chatty namespace. Existing account routes, including the dashboard, continue through Clerk. The API handlers use the anonymous cookie and their own request checks.
