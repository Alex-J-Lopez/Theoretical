# Theoretical — Post-MVP Roadmap

Checklist for moving Theoretical beyond the current MVP (budget view + advisor chat).

## Shipped (MVP)

- [x] Current-month budget view (`/`)
- [x] Advisor chat with Lemonade + tool calling + generative UI (`/advisor`)
- [x] Server-only `@actual-app/api` (`/api/budget`, `/api/chat`, `/api/connect`)
- [x] Env-based Actual + Lemonade config
- [x] 2-tab nav (Budget / Advisor)
- [x] README, AGENTS.md, `.env.example`

---

## Phase 1 — Usable daily driver

### Connection & setup (replace env-only dev flow)

- [ ] Settings / connect screen (server URL, password, sync ID, encrypt password)
- [ ] Call `POST /api/connect` from UI with clear success/error states
- [ ] Connection status indicator (connected / syncing / error)
- [ ] Budget list picker when multiple budgets exist on the server (`api.getBudgets()`)

### Budget polish

- [ ] Month navigation (not just current month)
- [ ] Pull-to-refresh or “Sync” button
- [ ] Envelope progress bars (Figma-style visuals)
- [ ] Income section or toggle (currently expense-only)
- [ ] Tap envelope → detail view (transactions in category)

### Advisor polish

- [ ] More read tools: `getAccounts`, `getAccountSummary`, `getTransactions`
- [ ] Generative UI for account/transaction tool results
- [ ] Chat history persistence (session or localStorage)
- [ ] Clear chat / new conversation

---

## Phase 2 — Full app shell (Figma parity)

### Navigation & routes

- [ ] Expand `AppNav` to 5 tabs: Budget · Accounts · Insights · Advisor · Settings
- [ ] `/accounts` — vault & upload (list accounts, balances, import CSV/OFX)
- [ ] `/insights` — AI categorization / recently categorized
- [ ] `/settings` — connection, model, preferences
- [ ] Optional `/sign-up` or first-run onboarding if moving beyond single-user env config

### Shared UI

- [ ] `AppShell` — shared header, max-width frame, nav
- [ ] Figma design tokens / typography (beyond mint + Geist)
- [ ] Loading skeletons and empty states on every page

---

## Phase 3 — Smarter advisor

- [ ] Domain layer in `lib/` — thin wrappers around Actual APIs (`getEnvelopeForMonth`, `getAccountSummary`, etc.)
- [ ] Fuzzy category resolution via `getCategories()` in tools
- [ ] Advisor tools for overspending analysis, “what changed this month”, payee search
- [ ] Optional model selector in settings (`LEMONADE_MODEL` in UI, not only `.env`)
- [ ] Markdown rendering in assistant messages

---

## Phase 4 — Write actions (high risk, do last)

- [ ] Read-only tools validated in production use first
- [ ] `setBudgetAmount` tool with **dry-run** + user confirmation in chat
- [ ] Transaction categorization suggestions (approve before apply)
- [ ] Explicit guardrails in system prompt + tool descriptions
- [ ] No silent mutations — always show what will change

---

## Phase 5 — Ship quality

- [ ] Automated tests (Vitest for `lib/`, API routes; Playwright for budget + advisor smoke)
- [ ] CI: `npm run build` + `npm run lint` on PRs
- [ ] Docker Compose (theoretical + sync server + optional Lemonade)
- [ ] Production deploy docs (Node host, env secrets, not committed `.env.local`)
- [ ] Error monitoring / logging for API routes

---

## Phase 6 — Optional / later

- [ ] MCP server exposing same tools as advisor (for Cursor / Claude Desktop)
- [ ] Multi-user auth and per-user `ACTUAL_DATA_DIR`
- [ ] PWA / add-to-homescreen
- [ ] Offline read of last-synced budget cache

---

## Suggested order

1. **Phase 1** — connect UI, month nav, sync (daily-driver basics)
2. **Phase 2** — Accounts tab + full nav shell
3. **Phase 3** — richer advisor read tools
4. **Phase 4** — write tools with guardrails
5. **Phase 5** — tests, CI, deploy docs
6. **Phase 6** — MCP, multi-user, PWA as needed
