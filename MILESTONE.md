# Milestone 1 — Project Setup & Design System

**Goal:** Stand up the Next.js + Tailwind foundation and wire in the design tooling (21st.dev MCP + UI UX Pro Max) that every later milestone builds on.

## Steps

1. **Scaffold the app** — Next.js 14+ (App Router, TypeScript, Tailwind CSS, ESLint) inside this folder.
2. **Base folder structure** — `app/`, `components/`, `lib/`, `styles/`, `types/`.
3. **Design tokens** — pull color palette, typography pairing, and spacing scale from the `ui-ux-pro-max` skill (`--domain color`, `--domain typography`) into `tailwind.config.ts`.
4. **21st.dev MCP** — connect the `21st` MCP server (key sourced from `.env`, never hardcoded) and use it to pull reference hero/nav/component patterns.
5. **Global layout shell** — root `layout.tsx`, base `globals.css`, font loading, dark-mode strategy.
6. **Tooling** — Prettier + ESLint config, `.gitignore`, `.env.example`.
7. **Verify** — `npm run dev` boots cleanly with a placeholder landing page.

## Done when
- `npm run dev` serves a styled placeholder page using the design-system tokens.
- 21st.dev MCP tool is reachable and returns component search results.
- Folder structure is in place for milestones 2–5 to build into.
