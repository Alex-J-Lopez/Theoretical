<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# AGENTS.md — Theoretical

Guide for AI agents working on **Theoretical**, a mobile-first Next.js client for [Actual Budget](https://actualbudget.org/) with a local-LLM advisor.

Budget data comes from [`@actual-app/api`](https://www.npmjs.com/package/@actual-app/api) (npm) talking to a separately hosted Actual **sync server**. All application code lives in this repository.

Human-oriented setup docs: [README.md](./README.md). Env reference: [.env.example](./.env.example).

## Project overview

| Piece | Role |
|-------|------|
| **Budget** (`/`) | Current-month envelope view from Actual |
| **Accounts** (`/accounts`) | Vault of open accounts; `/accounts/[id]` for detail + CSV import |
| **Advisor** (`/advisor`) | Streaming chat via Vercel AI SDK + Lemonade |
| **API routes** | Server-only bridge to Actual and the LLM |
| **`.data/`** | Local SQLite cache after `downloadBudget` (gitignored) |

**Implemented:** budget page, accounts vault + detail (CSV import per account), advisor chat with tool calling + generative UI, Budget/Accounts/Advisor/Generative nav.

**Not implemented yet:** insights page, full Figma bottom nav, generic chat `setBudgetAmount` tool, MCP server, auth/multi-user, conversation persistence (tool parts).

**Implemented writes:** categorization apply; reallocation/cover confirm-card apply; Theoretical debt profiles + payoff simulation tools.

## Stack

- **Next.js 16** — App Router
- **React 19**
- **Tailwind CSS 4** — `@import "tailwindcss"`, CSS variables in `app/globals.css`
- **`@actual-app/api@26.9.0-nightly.20260812`** — Node-only; pin to match sync server version (must include the same DB migrations)
- **Vercel AI SDK 7** — `streamText`, `useChat`, `DefaultChatTransport`, generative UI tool parts
- **`@ai-sdk/openai`** — OpenAI-compatible provider pointed at Lemonade

**Node.js 22+** required (`ai` package engines).

## Commands

Run all commands from the **repository root**:

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # typecheck + production build
npm run start    # production server
npm run lint     # ESLint
```

External services for local dev:

- Actual sync server (e.g. `http://localhost:5006`) — run via [actualbudget/actual](https://github.com/actualbudget/actual) or Docker; not part of this repo
- Lemonade or other OpenAI-compatible LLM on `LEMONADE_BASE_URL` (default `http://127.0.0.1:13305/v1`)

Copy `.env.example` → `.env.local` before running. Restart `npm run dev` after env changes.

## Architecture

```mermaid
flowchart TB
  subgraph browser [Browser]
    BudgetPage["/ BudgetPage"]
    AccountsPage["/accounts AccountsPage"]
    AdvisorPage["/advisor AdvisorPage"]
  end

  subgraph nextApi [Next.js API routes]
    BudgetAPI["GET /api/budget"]
    AccountsAPI["GET /api/accounts"]
    ChatAPI["POST /api/chat"]
    ConnectAPI["POST /api/connect"]
  end

  subgraph serverLib [lib/ server-only]
    Actual["actual.ts"]
    Tools["advisor-tools.ts"]
    Lemonade["lemonade.ts"]
  end

  subgraph external [External]
    SyncServer["Actual sync server"]
    LLM["Lemonade OpenAI-compatible"]
  end

  BudgetPage --> BudgetAPI
  AccountsPage --> AccountsAPI
  AdvisorPage --> ChatAPI
  BudgetAPI --> Actual
  AccountsAPI --> Actual
  ChatAPI --> Actual
  ChatAPI --> Tools
  ChatAPI --> Lemonade
  Tools --> Actual
  Actual --> SyncServer
  Lemonade --> LLM
```

### Data flow — budget

1. Client `fetch('/api/budget')`
2. `lib/actual.ts` → `ensureConnected()` → `api.init` → `downloadBudget(syncId)` → `sync`
3. `getBudgetMonth(currentMonth)` → map to `BudgetData` in `lib/types.ts`
4. JSON returned to `BudgetPage`

### Data flow — advisor

1. Client `useChat` → `POST /api/chat` with `UIMessage[]`
2. `streamText` + `advisorTools` + `getLemonadeModel()`
3. Tools call `getCurrentMonthBudget()` (read-only)
4. `result.toUIMessageStreamResponse({ originalMessages })` streams to client
5. `ToolPart.tsx` renders `tool-getBudgetOverview` / `tool-getEnvelopeStatus` as `BudgetSummaryCards` / `EnvelopeRow`

## Critical constraints

### `@actual-app/api` is server-only

Never import `@actual-app/api` (or `lib/actual.ts`) from client components. The browser uses `/api/budget` and `/api/chat` only.

Client-safe modules: `lib/types.ts`, `lib/money.ts`, `lib/month.ts`.

`next.config.ts` lists `serverExternalPackages` for `@actual-app/api`, `@actual-app/core`, and `better-sqlite3`.

### Lemonade must use chat completions

In `lib/lemonade.ts`, use `lemonade.chat(model)` — **not** `lemonade(model)`. AI SDK 7 defaults to the Responses API, which breaks UI streaming with local servers (missing `text-start` before `text-delta`).

### Actual connection env

- `ACTUAL_SERVER_URL` — where to connect (not which budget)
- `ACTUAL_SYNC_ID` — **required**; identifies the budget on that server (Actual → Settings → Advanced → Sync ID)
- `ACTUAL_DATA_DIR` — local cache directory (default `.data/`)

### Money amounts

Actual returns **integer cents**. Use `lib/money.ts` (`formatMoney`, `toAmount`) for display. Do not import `@actual-app/api` utils in client code.

LLM system prompts (`lib/advisor-prompt.ts`, `lib/generative-prompt.ts`) and tool descriptions (`lib/advisor-tools.ts`) must keep stating that tool money is cents and must be ÷100 before speaking or embedding in HTML. `previewReallocation`’s **input** `amountDollars` is dollars; its **outputs** remain cents.

## Directory layout

```
app/
  layout.tsx, globals.css, page.tsx
  accounts/page.tsx, accounts/[id]/page.tsx
  advisor/page.tsx
  api/budget/route.ts    # GET
  api/accounts/route.ts  # GET vault
  api/accounts/[id]/route.ts
  api/chat/route.ts      # POST stream
  api/connect/route.ts   # POST reconnect
components/
  BudgetPage.tsx, AccountsPage.tsx, BudgetSummary.tsx, AppNav.tsx
  accounts/             # AccountVaultView, AccountDetailView, CsvImportModal
  advisor/               # AdvisorPage, ChatMessage, ChatInput, ToolPart, …
lib/
  actual.ts              # Actual singleton + getCurrentMonthBudget
  advisor-tools.ts       # getBudgetOverview, getEnvelopeStatus
  advisor-prompt.ts      # System prompt
  lemonade.ts            # LLM provider
  types.ts               # Shared types (client + server)
  month.ts, money.ts     # Client-safe helpers
```

Path alias: `@/*` → project root.

## UI conventions

- Mobile-first shell: `max-w-[430px]` centered column
- Design tokens in `app/globals.css`: `--mint`, `--card`, `--negative`, etc.
- Bottom nav: `AppNav` — Budget (`/`), Accounts (`/accounts`), Advisor (`/advisor`), Generative (`/generative`)
- Reuse `EnvelopeRow` and `BudgetSummaryCards` in both budget page and advisor tool results
- Client components: `'use client'` where hooks/fetch/`useChat` are used
- Add **function-level JSDoc** on new exports and non-obvious helpers

## Adding features

### New read-only budget data for the advisor

1. Extend `lib/actual.ts` (or a new server-only `lib/*.ts`)
2. Add a tool in `lib/advisor-tools.ts` with Zod `inputSchema`
3. Map `tool-{toolName}` parts in `components/advisor/ToolPart.tsx`
4. Reuse existing display components where possible

### New page / route

1. `app/<route>/page.tsx` — thin shell
2. Component in `components/`
3. Add tab to `AppNav` if it should appear in bottom nav
4. API route under `app/api/` if server data is needed

### New API route

- Follow existing pattern: try/catch, `{ error: message }` with status 500
- Delegate to `lib/` — keep routes thin

## Advisor tools (current)

Broad read surface (~25+ tools) plus debt and write helpers. Key additions:

| Tool | Purpose |
|------|---------|
| `getBudgetOverview` | Month summary + all expense envelopes |
| `getEnvelopeStatus` | Lookup by category name (fuzzy match + suggestions) |
| `previewReallocation` / `previewCoverOverspending` | Dry-run; Confirm in UI applies via `/api/budget/*` |
| `getDebtProfiles` / `proposeDebtProfile` | Off-budget debts + confirm-card profile save |
| `previewExtraDebtPayment` / `compareDebtStrategies` | Payoff months/interest (revolving assumes no new charges) |

Domain logic: `lib/advisor-data.ts`, `lib/debt-advisor.ts`, `lib/debt-math.ts`. Profiles: `.data/theoretical/debt-profiles.json`.

## Environment variables

See [.env.example](./.env.example) for commented list. Minimum to run:

- Budget only: `ACTUAL_SYNC_ID` (+ server URL/password as needed)
- Advisor: also `LEMONADE_MODEL`

`ALLOWED_DEV_ORIGINS` — comma-separated IPs for `next.config.ts` `allowedDevOrigins` when testing from another device on the LAN.

## Gotchas

- **`better-sqlite3`** — native module; must match Node version. If sync/API fails with `ERR_DLOPEN_FAILED`, rebuild: `npm rebuild better-sqlite3` or reinstall deps.
- **Env in `next.config.ts`** — uses `loadEnvConfig` from `@next/env`; restart dev server after changes.
- **`.env.example`** is committed; `.env.local` is gitignored (`.env*` with `!.env.example`).
- **No test suite yet** — verify with `npm run build` and manual smoke tests.
- **Pin `@actual-app/api`** to the same major/minor as your sync server (e.g. `26.9.0-nightly.20260812`). If you see `out-of-sync-migrations`, the API is behind the budget/server schema — bump the API (and clear `.data/`).

## Code style

- TypeScript strict; prefer `satisfies` over assertions
- Functional components; `function` keyword for helpers
- Minimal scope — match existing patterns in neighboring files
- Comments on exported functions and non-obvious logic
- Do not edit `<!-- BEGIN:nextjs-agent-rules -->` block unless intentionally updating Next.js agent guidance

## External dependency

The **Actual sync server** is the only runtime dependency outside this repo. Pin `@actual-app/api` in `package.json` to the same version as your sync server (e.g. `26.9.0-nightly.20260812`).
