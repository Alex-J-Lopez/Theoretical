# Generative HTML UI Design

**Date:** 2026-07-09  
**Status:** Implemented  
**Route:** `/generative`

## Goal

Let the LLM answer budget questions by writing **executable HTML** (not React/JSX), rendered in a sandboxed iframe. Data comes from read-only tools; the iframe cannot call tools or the network.

## Decision

Replace the JSX + Babel + CDN React sandbox with:

1. Server-side tool calls (`generativeTools` = `advisorTools` minus `applyCategorizations`)
2. Model emits a complete HTML document in a ` ```html ` fence
3. Host extracts HTML, injects design tokens + CSP + height reporter, loads via `iframe.srcdoc`
4. Sandbox: `allow-scripts` only (no `allow-same-origin`)

Rejected: finishing the React/JSX sandbox (fragile for local LLMs, needs `unsafe-eval`). Deferred: declarative JSON widgets (not true code gen).

## Files

| Path | Role |
|------|------|
| `lib/generative-prompt.ts` | Instructs HTML output + cents + tools |
| `lib/generative-tools.ts` | Read-only tool subset |
| `lib/generative-html.ts` | Extract / sanitize / prepare srcdoc |
| `components/generative/SandboxedHtmlFrame.tsx` | iframe host |
| `app/api/generative/route.ts` | streamText + tools |
| `app/generative/page.tsx` | Chat + preview UI |

Removed: `SandboxedIframe.tsx` (JSX/Babel path).

## Security

- CSP: `default-src 'none'`; inline style/script only; `connect-src 'none'`
- Strip external `<script src>`, `<link>`, remote `<img>`
- No write tools on this route
- Money: integer cents; prompt requires ÷100 for display

## Out of scope

- Merging into Advisor chat
- Interactive write actions from generated HTML
- Conversation persistence for this tab
