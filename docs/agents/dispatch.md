# Dispatching workers

Read this before a controller dispatches workers or after a drain run.

- **Dispatch cap** (Chris, 2026-11-08): a controller has at most 6 workers out at once, and at most 2 whose tickets change the
  same `*.user.js`; a new ticket waits for a slot. A change raises no version (it rises at a promotion, `docs/agents/promotion.md`), so two PRs
  that change different scripts merge with no conflict on version lines.
- **The consistency survey**: `docs/agents/consistency-survey.md`; its **When** paragraph says when to run it. It finds twin
  features that behave differently, which no test or audit compares.
