# Sweet Leads Bot

An AI voice & text sales agent embedded on a website. It talks to visitors, answers questions, captures leads, books appointments — and for visitors who represent a business, it runs a full outbound lead-generation pipeline: a discovery interview, Boolean-search prospecting across multiple platforms, and gated outreach (email/WhatsApp) once the business owner explicitly approves it.

## Tech stack

**Framework / frontend**
- [Next.js 16](https://nextjs.org) (App Router, Turbopack) + React 19 + TypeScript
- Tailwind CSS v4
- `lucide-react` (icons), `gsap` (animation), `class-variance-authority` / `tailwind-merge` (styling utilities)
- `@react-three/fiber`, `@react-three/drei`, `three` — a 3D hero scene exists in the codebase (`src/components/canvas/`) but isn't currently mounted (see [Not currently wired in](#not-currently-wired-in))

**AI**
- Multi-provider fallback chain: **Gemini → Claude → OpenAI → DeepSeek** (first success wins, each attempt time-boxed). Configurable via `AI_PROVIDER_ORDER`.
- `@anthropic-ai/sdk`, `@google/generative-ai`, `openai` (also used for the DeepSeek client, which speaks the OpenAI-compatible wire format)
- Tool calling for side-effecting actions (capture a lead, register a business, book an appointment, start outreach)

**Voice**
- Speech-to-text: browser Web Speech API (client-side, no server dependency)
- Text-to-speech: `msedge-tts` (Microsoft Edge neural voices), server-side via `/api/tts`

**Data store**
- **Google Sheets** as the entire datastore (via `googleapis`) — no traditional database. Separate tabs for leads, business registrations, auth accounts/sessions, prospects, and outreach attempts.

**File understanding**
- `pdf-parse` (PDF), `mammoth` (.docx), `exceljs` (.xlsx) — extracted text is handed to the chat model as ordinary conversation content. Images go straight to the AI providers' vision input, a separate path from file extraction.

**Outbound lead-gen pipeline**
- [Serper.dev](https://serper.dev) — Google search API used for Boolean-search prospecting (not scraping — LinkedIn/Instagram/Facebook prohibit that in their ToS)
- [Resend](https://resend.com) — outreach and lead-sheet delivery email
- Meta WhatsApp Business Cloud API — outreach messages (template-based, per WhatsApp's business-messaging policy)
- Twilio — **stubbed only, not wired up** (see below)

**Auth**
- Custom email/password auth: `bcryptjs` for hashing, an httpOnly session cookie, accounts/sessions stored in Google Sheets (no third-party auth provider)

## How it works

### Chat flow
1. A visitor opens the widget (`AgentExperience` → `BoltStyleChat`, the app's single mounted page). Their locale is detected client-side by IP (`useLocale`); non-English-speaking visitors get a language choice banner.
2. Each message goes to `POST /api/chat`, which:
   - Validates/rate-limits the request (`lib/ai/guardrails.ts`).
   - Asks the provider chain for a response *and* any tool calls it wants to make (`runChain` in `lib/ai/chain.ts`).
   - If the model called a tool (`capture_lead`, `register_business`, `book_appointment`, `start_outreach`), executes it (`lib/crm/handlers.ts`) and streams a natural-language acknowledgment back.
   - Streams the reply to the client over Server-Sent Events; the client (`useChat.ts`) renders it incrementally and optionally speaks it via `/api/tts`.
3. Everything the model does or learns is logged to Google Sheets in the background — logging never blocks or breaks the chat response even if Sheets isn't configured.

### The outbound lead-gen pipeline
This is the bigger feature layered on top of the base chatbot, for visitors who represent a business:

1. **Discovery** — the model conducts a short, one-question-at-a-time interview (business name → niche → target audience/location → contact email), calling `register_business` as each fact is learned (`lib/crm/business-profile.ts` tracks when discovery is "complete").
2. **On-demand prospect sheet** — after discovery, the bot waits until the business owner asks for leads. `create_lead_sheet` searches public results, creates a native Google Sheet with result titles, source URLs, snippets, matched queries, and an unverified qualification state, shares it read-only with the requester's provided email, and emails that requester the link. If native Sheet creation/sharing fails, it emails an XLSX fallback. Search snippets alone never prove that a company has a weak website or SEO. The owner must review each prospect before outreach.
3. **Lead maturation** — when the owner selects a prospect, `mature_lead` searches public business pages and competitor/market sources. The chat model prepares a call opener, discovery questions, source-based competitor context, an objection response, and a low-pressure next step. It must label hypotheses and gaps. No private competitor records are accessed; no call or email is sent by this step.
4. **Stage history** — `LeadStages` is append-only and records research requested, search completed, each candidate discovered, sheet created, requester email delivery, competitor research, and script prepared. The tab is created automatically when the first stage is written. A failed stage records the error rather than reporting success.
5. **Outreach (gated)** — actually messaging the found prospects is a separate, explicit step. The model will only call `start_outreach` after the business owner gives clear, affirmative confirmation ("yes, send it") — this is enforced by the tool's own instructions to the model, not a UI control. `lib/prospecting/outreach.ts` then sends capped-batch email/WhatsApp messages and logs every attempt to an `Outreach` sheet tab.
4. **Calling** — intentionally **not implemented**. `lib/calling/twilio-stub.ts` documents the intended shape (Twilio + a TwiML webhook streaming the existing TTS voice) but throws if called. It's restricted by type to leads who gave consent through `capture_lead`/`book_appointment` — never Boolean-search prospects — because automated calls to non-consenting numbers are illegal per-call under TCPA and equivalent laws elsewhere.

### Google Sheets lead output
When Google Sheets credentials and a spreadsheet ID are configured, the app writes captured chat leads to the tab named by `GOOGLE_SHEET_TAB_NAME` (defaults to `Leads`). It writes each captured lead once.

Use these columns in the lead tab, in order:

`Timestamp | Type | Name | Contact | Interest | Preferred time | Source page`

Public-search results are written to a separate `Prospects` tab with these columns:

`Timestamp | Business name | Platform | Title | URL | Search snippet | Matched query`

Stage history is written to `LeadStages` with these columns:

`Timestamp | Run ID | Business name | Stage | Status | Lead name | Lead URL | Details`

Create the `Leads` tab in the configured spreadsheet and share it with the service account as an editor. `Prospects` and `LeadStages` are created automatically. The Google service account needs Sheets access and the `drive.file` scope so it can create a sheet and grant the requester read-only access. Prospect research requires `SERPER_API_KEY`; requester spreadsheet delivery requires `RESEND_API_KEY` and a valid `RESEND_FROM_EMAIL` sender/domain. If a service is not configured, the chat must not promise its output.

### Multi-provider fallback
Every AI call goes through `runChain`/`runStreamChain` (`lib/ai/chain.ts`), which tries providers in order (default Gemini → Claude → OpenAI → DeepSeek), time-boxing each attempt and falling through to the next on failure. If every provider fails (e.g. an account is out of credits), the visitor sees a friendly "having trouble connecting" message rather than an error.

## Project structure

```
src/
  app/
    api/
      auth/            signup, login, logout
      chat/            main chat endpoint (SSE streaming, tool execution)
      crm/lead/         standalone lead-capture endpoint (non-chat sources)
      extract-text/     PDF/.docx/.xlsx/text extraction for chat attachments
      leads/prospect/   standalone prospecting-pipeline trigger (testing/ops)
      tts/              text-to-speech synthesis
    page.tsx, layout.tsx, error.tsx, loading.tsx, globals.css
  components/
    AgentExperience.tsx     mount point for the whole app
    ui/bolt-style-chat.tsx  the actual chat UI (sidebar, header, messages, input)
    auth/AuthModal.tsx      sign in / sign up modal
    chat/LocaleGreetingBanner.tsx
    canvas/, homepage/      earlier 3D-hero / marketing-page components — not currently mounted
  hooks/                 useChat, useAuth, useLocale, useSpeechRecognition, useTextToSpeech, ...
  lib/
    ai/                  provider chain, tool definitions, system prompt, guardrails
    crm/                 lead/appointment/business-profile handlers + Sheets writer
    prospecting/         Boolean queries, search provider, aggregation, pipeline, outreach
    email/               Resend client + templates
    whatsapp/            WhatsApp Cloud API client
    calling/             Twilio stub (not wired up)
    auth/                session cookie constants
    net/retry.ts         shared exponential-backoff retry helper
    google-sheets.ts     low-level Sheets tab read/write primitives
    locale/country-map.ts  country → language/voice mapping
```

## Environment variables

| Variable | Purpose |
|---|---|
| `ANTHROPIC_API_KEY`, `GEMINI_API_KEY`, `OPENAI_API_KEY`, `DEEPSEEK_API_KEY` | AI provider chain. At least one must have credits for the bot to respond. |
| `AI_PROVIDER_ORDER` | Optional comma-separated override of provider fallback order. |
| `GOOGLE_SERVICE_ACCOUNT_EMAIL`, `GOOGLE_PRIVATE_KEY`, `GOOGLE_SHEET_ID`, `GOOGLE_SHEET_TAB_NAME` | Google Sheets datastore (all logging/CRM features degrade gracefully — not crash — if unset). |
| `SERPER_API_KEY` | Boolean-search prospecting. Pipeline no-ops gracefully if unset. |
| `RESEND_API_KEY`, `RESEND_FROM_EMAIL` | Outbound email (lead-sheet delivery + outreach). |
| `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_TEMPLATE_NAME`, `WHATSAPP_TEMPLATE_LANG` | WhatsApp outreach via Meta's Cloud API. |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_PHONE_NUMBER` | Referenced only by the unwired calling stub — not currently used by any live code path. |

None of these are committed — set them in `.env.local`.

## Getting started

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # production build
npm run lint
```

## Not currently wired in

A few components exist in the codebase from earlier iterations but aren't part of the live app (the mounted page renders `BoltStyleChat` directly):
- `src/components/canvas/` — a 3D reactive-mesh hero scene (three.js/R3F/drei + gsap), code-split and WebGL-gated, but never imported by any active page.
- `src/components/homepage/` — marketing sections (hero, about, contact, custom-service) with no importers.

Both are safe to ignore, delete, or revive depending on future direction — they don't affect the running app either way.
