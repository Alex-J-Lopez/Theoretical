# Theoretical

Mobile-first web client for [Actual Budget](https://actualbudget.org/) with an AI advisor powered by locally hosted models.

Theoretical connects to your Actual sync server for live budget data and streams advisor chat through an OpenAI-compatible LLM (e.g. [Lemonade](http://lemonade-server.ai/) on port 13305).

## Features

- **Budget** (`/`) — current-month envelope view with summary cards and category groups
- **Advisor** (`/advisor`) — streaming chat with tool calling and generative UI (budget summaries and envelope rows rendered inline in the conversation)

## Stack

- [Next.js 16](https://nextjs.org/) (App Router)
- [Tailwind CSS 4](https://tailwindcss.com/)
- [@actual-app/api](https://www.npmjs.com/package/@actual-app/api) — server-side budget access
- [Vercel AI SDK](https://ai-sdk.dev/) — streaming chat, tools, generative UI

## Prerequisites

- **Node.js** 22+ (required by the `ai` package)
- **Actual sync server** — running and reachable (default `http://localhost:5006`)
- **Lemonade** (or another OpenAI-compatible local server) — for the advisor tab

## Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy the example env file and fill in your values:

   ```bash
   cp .env.example .env.local
   ```

3. Configure Actual (see [Environment variables](#environment-variables) below). At minimum you need `ACTUAL_SYNC_ID` from **Settings → Advanced → Sync ID** in Actual.

4. Configure Lemonade: set `LEMONADE_MODEL` to a model id your server exposes.

5. Start the dev server:

   ```bash
   npm run dev
   ```

6. Open [http://localhost:3000](http://localhost:3000).

## Environment variables

| Variable | Description |
|----------|-------------|
| `ACTUAL_SERVER_URL` | Actual sync server URL (default `http://localhost:5006`) |
| `ACTUAL_PASSWORD` | Sync server password, if required |
| `ACTUAL_SYNC_ID` | Budget sync ID (**required**) |
| `ACTUAL_ENCRYPT_PASSWORD` | Budget file encryption password, if E2E encrypted |
| `ACTUAL_DATA_DIR` | Local cache for downloaded budget (default `.data/`) |
| `LEMONADE_BASE_URL` | OpenAI-compatible API base (default `http://127.0.0.1:13305/v1`) |
| `LEMONADE_MODEL` | Model id on Lemonade (**required** for advisor) |
| `LEMONADE_API_KEY` | API key header for local server (default `not-needed`) |
| `ALLOWED_DEV_ORIGINS` | Comma-separated hosts/IPs for Next.js `allowedDevOrigins` in dev |

`ACTUAL_DATA_DIR` stores a local copy of your budget after the first sync. It is gitignored. Delete it to force a fresh download.

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start development server |
| `npm run build` | Production build |
| `npm run start` | Run production server |
| `npm run lint` | Run ESLint |

## Project layout

```
app/
  page.tsx              # Budget home
  advisor/page.tsx      # Advisor chat
  api/
    budget/route.ts     # GET current month budget
    chat/route.ts       # POST streaming advisor chat
    connect/route.ts    # POST reconnect to Actual
components/
  BudgetPage.tsx        # Budget UI
  advisor/              # Chat UI + generative tool parts
lib/
  actual.ts             # @actual-app/api singleton + budget helpers
  advisor-tools.ts      # LLM tools (getBudgetOverview, getEnvelopeStatus)
  lemonade.ts           # Local LLM provider (chat completions)
```

`@actual-app/api` runs **only on the server** (API routes). The browser talks to `/api/budget` and `/api/chat`.

## Accessing from another device (dev)

To open the app from a phone or another machine on your network, set:

```env
ALLOWED_DEV_ORIGINS=your.lan.ip.address
```

Restart `npm run dev` after changing env vars.
