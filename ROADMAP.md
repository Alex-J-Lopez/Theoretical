# Theoretical — Post-MVP Roadmap

Checklist for moving Theoretical beyond the current product. Items marked done reflect the repo as of mid-2026.

## Shipped

### Core MVP

- [x] Current-month budget view (`/`)
- [x] Advisor chat with Lemonade + tool calling + generative UI (`/advisor`)
- [x] Server-only `@actual-app/api` (`/api/budget`, `/api/chat`, `/api/connect`, `/api/sync`, …)
- [x] Env-based Actual + Lemonade config
- [x] README, AGENTS.md, `.env.example`

### Budget polish

- [x] Month navigation (prev/next; not limited to current month)
- [x] Shared `AppShell` (header frame + bottom nav)

### Advisor & generative

- [x] Vercel AI SDK 7 harness (`streamText` + `useChat` + `DefaultChatTransport`; up to 25 tool steps)
- [x] Domain layer in `lib/advisor-data.ts` / `lib/actual.ts`
- [x] Fuzzy category resolution in tools
- [x] Broad read-tool surface (~25 tools): envelopes, overspending, accounts, transactions, payees, income vs expenses, utilization, `compareMonths`, `getBudgetDigest`, etc.
- [x] Generative UI widgets for tool results (`ToolPart` + insight/chart/categorization cards)
- [x] Markdown rendering in assistant messages
- [x] Chat history in localStorage (sessions, new chat, switch, delete) — **text-only**; tool parts are not restored
- [x] Generative HTML tab (`/generative` + `/api/generative`)
- [x] 3-tab nav: Budget · Advisor · Generative

### Write path (partial)

- [x] Transaction categorization: `proposeCategorizations` / `applyCategorizations` + review UI + `/api/transactions/categorize`
- [x] Uncategorized sync notification banner → advisor categorization flow
- [x] Dry-run previews: `previewReallocation`, `previewCoverOverspending`
- [x] Confirm-card apply for reallocation / cover (`setBudgetAmount` via `/api/budget/reallocate`, `/api/budget/cover`)
- [x] Debt profiles + payoff tools (`proposeDebtProfile`, `previewExtraDebtPayment`, `compareDebtStrategies`)
- [x] Prompt/tool guardrails for cents, previews, and categorization confirmation

---

## Phase 1 — Usable daily driver (remaining)

### Connection & setup (replace env-only dev flow)

- [ ] Settings / connect screen (server URL, password, sync ID, encrypt password)
- [ ] Call `POST /api/connect` from UI with clear success/error states
- [ ] Connection status indicator (connected / syncing / error)
- [ ] Budget list picker when multiple budgets exist on the server (`api.getBudgets()`)

### Budget polish

- [ ] Pull-to-refresh or explicit “Sync” button on the budget page
- [ ] Envelope progress bars on the budget list (Figma-style; advisor already has `getEnvelopeProgress`)
- [ ] Income section or toggle (budget page is still expense envelopes)
- [ ] Tap envelope → detail view (transactions in category)

### Advisor intelligence (next)

- [ ] Persist/restore full `UIMessage[]` (including tool parts), not text-only history
- [ ] Optional model selector in settings (`LEMONADE_MODEL` in UI, not only `.env`)
- [ ] Optional `streamText` generation params (temperature / max tokens) when Lemonade supports them
- [ ] More composite insight tools (fewer multi-step chains for common questions)

---

## Phase 2 — Full app shell (Figma parity)

### Navigation & routes

- [ ] Expand `AppNav` to full Figma tabs: Budget · Accounts · Insights · Advisor · Settings (Generative may stay or fold into Advisor/Insights)
- [ ] `/accounts` — vault & upload (list accounts, balances, import CSV/OFX)
- [ ] `/insights` — AI categorization / recently categorized (partially covered by advisor + notification banner today)
- [ ] `/settings` — connection, model, preferences
- [ ] Optional `/sign-up` or first-run onboarding if moving beyond single-user env config

### Shared UI

- [ ] Figma design tokens / typography (beyond mint + Geist)
- [ ] Loading skeletons and empty states on every page

---

## Phase 3 — Write actions (high risk)

- [x] Apply cover / reallocation after preview confirmation (confirm cards + `setBudgetAmount`)
- [ ] Generic `setBudgetAmount` tool in chat (optional; UI apply covers reallocation/cover today)
- [ ] No silent mutations — always show what will change
- [ ] Keep prompt + tool description guardrails in sync with new writes

---

## Phase 4 — Ship quality

- [ ] Automated tests (Vitest for `lib/`, API routes; Playwright for budget + advisor smoke)
- [ ] CI: `npm run build` + `npm run lint` on PRs
- [ ] Docker Compose (theoretical + sync server + optional Lemonade)
- [ ] Production deploy docs (Node host, env secrets, not committed `.env.local`)
- [ ] Error monitoring / logging for API routes

---

## Phase 5 — Optional / later

- [ ] MCP server exposing same tools as advisor (for Cursor / Claude Desktop)
- [ ] Multi-user auth and per-user `ACTUAL_DATA_DIR`
- [ ] PWA / add-to-homescreen
- [ ] Offline read of last-synced budget cache
- [ ] Server-side conversation persistence (beyond browser localStorage)

---

## Suggested order

1. **Phase 1 remaining** — connect UI, budget sync/detail polish, lossless advisor memory + model settings
2. **Phase 2** — Accounts / Insights / Settings shell
3. **Phase 3** — budget write tools with confirmation
4. **Phase 4** — tests, CI, deploy docs
5. **Phase 5** — MCP, multi-user, PWA as needed

### Agent harness (current)

In-app advisor uses **Vercel AI SDK 7** (`streamText` multi-step tool loop over Lemonade chat completions). Do not plan a harness swap; improve model, memory, tools, and writes first.
