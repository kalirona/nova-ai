# PHASE 3.1 — Commerce Architecture Audit Report

**Project:** BusinessHub AI (CreatorOS)  
**Date:** 2026-08-07  
**Scope:** Full production audit — Security, Database, Commerce, Performance, Dead Code, Demo Data  
**Constraint:** READ-ONLY — No code modifications made  

---

## 1. Production Readiness Score

| Category | Score (0-10) | Grade |
|----------|:----------:|:-----:|
| Security | 2.0 | **F** |
| Database Architecture | 5.5 | **D+** |
| Commerce / Billing | 1.5 | **F** |
| Workspace Isolation | 3.0 | **D** |
| Credits System | 2.5 | **D-** |
| Code Quality | 5.0 | **D+** |
| Frontend Integrity | 2.0 | **F** |
| AI Gateway | 7.0 | **B-** |
| **OVERALL** | **2.4 / 10** | **F** |

> **Assessment:** The application has a well-designed AI Infrastructure layer (Phase 2.9) but the commerce, security, and data integrity foundations are critically underdeveloped. Multiple CRITICAL vulnerabilities allow unauthenticated payment bypass, and the majority of frontend views display fabricated data.

---

## 2. Finding Summary

| Severity | Count | Key Areas |
|----------|:-----:|----------|
| **CRITICAL** | **9** | Payment bypass, fake data, exposed secrets |
| **HIGH** | **28** | Missing RBAC, no plan enforcement, credit race conditions, duplicated code |
| **MEDIUM** | **30** | Missing validation, dead code, fake statistics, architecture gaps |
| **LOW** | **17** | Dead buttons, minor UX issues, style inconsistencies |
| **TOTAL** | **84** | |

---

## 3. CRITICAL Findings (Must Fix Before Any Production Use)

### C-01: Unauthenticated Fake Payment Bypass via `mode=test`
- **Files:** `src/app/api/billing/checkout/success/route.ts:37-42, 135-170`
- **Category:** Security / Commerce
- **Description:** The checkout success endpoint accepts a `mode=test` query parameter on an **unauthenticated GET request**. When present, it activates any pending payment, grants subscriptions, and credits — without any payment verification. The `paymentId` is a CUID returned to the user by the checkout API, so the full exploit is: (1) call `/api/billing/checkout`, (2) receive `paymentId`, (3) hit `/api/billing/checkout/success?mode=test&paymentId=<id>&plan=business`. Full Business plan with 25,000 credits, zero payment.
- **Impact:** Any user can get any paid plan for free.

### C-02: Test Mode Activated by Missing Environment Variable
- **Files:** `src/lib/payment/paypal.ts:16`
- **Category:** Security
- **Description:** `const isTestMode = !process.env.PAYPAL_CLIENT_ID;` — if the PayPal env var is accidentally unset in production, the entire payment system silently falls into fake mode. No startup warning, no explicit opt-in.
- **Impact:** Silent payment bypass in production if env misconfigured.

### C-03: Zero Server-Side Plan Enforcement
- **Files:** ALL API routes under `src/app/api/`
- **Category:** Commerce / Security
- **Description:** No single API route checks `workspace.plan` before allowing access. Free-tier users can use all paid features (chatbots, API keys, unlimited workflows, etc.). Plan is purely cosmetic.
- **Impact:** Paid features are accessible to everyone.

### C-04: AI Provider API Keys Stored in Plaintext
- **Files:** `src/app/api/settings/ai-providers/route.ts:85-93`
- **Category:** Security
- **Description:** API keys are stored directly in the database without encryption. The Prisma schema has a comment `// encrypted` on the field, and an AES-256-GCM encryption utility exists at `src/lib/ai-infra/encryption.ts` but is never used.
- **Impact:** Database leak exposes all OpenAI/Anthropic/Google API keys.

### C-05: Activity View Is 100% Fabricated Data with Simulated Live Updates
- **Files:** `src/components/activity/activity-view.tsx:220-591, 736`
- **Category:** Data Integrity / Fraud
- **Description:** The entire Activity view generates 28 fake activity entries with fictional users, fake IPs, fake request IDs. A `setInterval` simulates "live" activity every 30 seconds with toast notifications.
- **Impact:** Users see convincing but entirely fake real-time monitoring.

### C-06: Research View Generates Fake Reports with Fabricated Citations
- **Files:** `src/components/research/research-view.tsx:116-211, 247-271, 655`
- **Category:** Data Integrity / Fraud
- **Description:** Research queries return fake reports with fabricated market data ("$38.2B by 2028") and fake URLs pointing to real domains (forbes.com, techcrunch.com, mckinsey.com) with non-existent paths.
- **Impact:** Users receive fabricated research with fake citations to real publications.

### C-07: Demo Credentials Exposed in Source Code
- **Files:** `src/app/api/seed/route.ts:5-11, 79-90`
- **Category:** Security
- **Description:** Five demo accounts with password `Demo123!` are hardcoded. The GET endpoint exposes account emails, names, and roles **without authentication**.
- **Impact:** Account enumeration and credential exposure.

### C-08: Admin Routes Use Workspace Role as Platform Admin
- **Files:** `src/app/api/admin/stats/route.ts:5-7`, `admin/users/route.ts:5-7`, `admin/audit-logs/route.ts:5-7`, `admin/settings/route.ts:6-11`
- **Category:** Security / RBAC
- **Description:** All admin routes define a local `requireAdmin()` that checks `memberRole` (workspace-scoped) against `['owner', 'admin']`. Any workspace owner/admin gets full platform admin access — they can read ALL users, modify roles/credits, read all audit logs, change platform settings.
- **Impact:** Complete privilege escalation from workspace admin to platform admin.

### C-09: Platform API Keys Stored in Plaintext
- **Files:** `prisma/schema.prisma:370-376`, `src/app/api/admin/settings/route.ts:73-79`
- **Category:** Security
- **Description:** `PlatformSetting` stores `openrouter_api_key`, `email_smtp_pass`, and other secrets as plain strings. GET endpoint masks display but DB is cleartext.
- **Impact:** Database backup/leak exposes SMTP passwords and API keys.

---

## 4. HIGH Findings

### H-01: Credits Consumed AFTER AI Call (Race Condition)
- **File:** `src/app/api/assistant/[id]/messages/route.ts:94-100`
- **Description:** Credit check happens after the AI call succeeds. Users with 0 credits get full AI responses before the 402 error. Compare with `/api/ai/chat` which correctly checks first.

### H-02: Enterprise Users Blocked by Credit Check
- **File:** `src/app/api/ai/chat/route.ts:244-249`
- **Description:** Enterprise plan users have `credits: -1` (unlimited). The `credits: { gt: 0 }` check fails, blocking all AI chat for enterprise users.

### H-03: Credits Are User-Level, Not Workspace-Level
- **File:** `prisma/schema.prisma:17`, `src/lib/payment/types.ts:57-62`
- **Description:** Billing plans are workspace-scoped but credits are user-scoped. Plan upgrade credits go to the purchasing user only, not distributed to workspace members.

### H-04: No Subscription Expiry Enforcement
- **Files:** `src/app/api/billing/webhook/route.ts:154-175`
- **Description:** Cancelled subscriptions have no cron job or fallback to enforce `currentPeriodEnd`. Comment says "A scheduled job would handle the actual downgrade" but no job exists.

### H-05: Annual Pricing Mismatch (Frontend vs Backend)
- **Files:** `src/components/billing/billing-view.tsx:304`, `src/lib/payment/paypal.ts:166`
- **Description:** Frontend shows 20% discount ($470/yr for Pro), backend charges `price * 10` ($490/yr). False advertising.

### H-06: Hardcoded Plans/Prices in 4+ Locations with Name Mismatches
- **Files:** `constants.ts:39-68`, `payment/types.ts:50-69`, `landing-page.tsx:232-269`, `billing-view.tsx:115-128`, `billing/route.ts:59-112`
- **Description:** 5 separate sources of truth for plans. Key `pro` = "Business" in constants, "Pro" in API, "Business" on landing page. Key `business` = "Growth" in constants, "Business" in API.

### H-07: Webhook Returns 200 on Failure (Silent Data Loss)
- **File:** `src/app/api/billing/webhook/route.ts:43-46`
- **Description:** Failed webhook processing returns HTTP 200, preventing PayPal retries. Paid users may not receive their subscription/credits.

### H-08: No Plan Downgrade or Proration
- **Files:** `src/app/api/billing/manage/route.ts:27-34`, `src/app/api/billing/checkout/route.ts:51-57`
- **Description:** Only `cancel` action exists. No downgrade path, no proration logic, potential double billing on plan switches.

### H-09: AI Provider Routes Have No RBAC
- **File:** `src/app/api/settings/ai-providers/route.ts`
- **Description:** Any authenticated user (including guest) can create, read, update, delete AI providers and API keys.

### H-10: Systematic Workspace Isolation Break (12+ Routes)
- **Files:** All routes for assistant, pages, knowledge, media, chatbots, workflows, api-keys, conversations, billing usage
- **Description:** Resources queried by `userId` instead of `workspaceId`. Users in multiple workspaces see all data merged.

### H-11: Duplicated AI Provider Call Logic (3 Implementations)
- **Files:** `ai/chat/route.ts:50-113`, `assistant/[id]/messages/route.ts:46-81`, `widget/[id]/chat/route.ts:199-215`
- **Description:** Three separate implementations of provider-specific HTTP calls. Inconsistent behavior; widget endpoint only supports OpenAI-compatible.

### H-12: Duplicate `requireAdmin()` in 4 Admin Routes
- **Files:** `admin/stats/route.ts:5-7`, `admin/audit-logs/route.ts:5-7`, `admin/users/route.ts:5-7`, `admin/settings/route.ts:6-11`
- **Description:** Four copies bypass the centralized RBAC system.

### H-13: Duplicate `getSession()`, `maskApiKey()`, `clampInt()` Across Routes
- **Files:** `ai-infra/providers/route.ts`, `ai-infra/models/route.ts`, `settings/ai-providers/route.ts`
- **Description:** `getSession()` duplicated 3x, `maskApiKey()` duplicated 2x, `clampInt/Float` duplicated 2x.

### H-14: Chatbots POST — No Input Validation
- **File:** `src/app/api/chatbots/route.ts:37-62`
- **Description:** 16 fields destructured from body; only `name` validated. No type check on `temperature`, no enum on `status`, no length limits.

### H-15: Entire Marketplace Is Fake
- **File:** `src/components/marketplace/marketplace-view.tsx:123-297`
- **Description:** 14 marketplace items with fake names, fake authors, fake install counts, fake ratings. Install/uninstall only modifies local state.

### H-16: Entire Workflows Page Is Fake
- **File:** `src/components/workflows/workflows-view.tsx:190-290+`
- **Description:** `SAMPLE_WORKFLOWS` with fake run histories, fake node configs. Entire page operates on mock data.

### H-17: Knowledge Base AI Chat Is 100% Fake
- **File:** `src/components/knowledge/knowledge-view.tsx:227-236`
- **Description:** "Ask AI" uses `setTimeout` with a hardcoded string template. No AI endpoint called.

### H-18: Fake Billing Address for All Users
- **File:** `src/components/billing/billing-view.tsx:1180-1183`
- **Description:** All users see "John Doe, 123 Innovation Drive, San Francisco, CA 94105".

### H-19: Landing Page Fabricated Social Proof
- **Files:** `src/components/landing/landing-page.tsx:131-147, 204-209`
- **Description:** "10K+ Users", "500K+ AI Chats", "2M+ Images", "99.9% Uptime", fake company logos (Acme Corp, TechFlow, etc.).

### H-20: No Lemon Squeezy or Stripe Integration
- **File:** `prisma/schema.prisma:317-319`
- **Description:** Schema comments reference Stripe; zero Stripe/Lemon Squeezy code exists. Only PayPal is implemented.

### H-21: Email From Address Key Mismatch
- **Files:** `src/lib/email.ts:41` vs `src/app/api/admin/settings/route.ts:38`
- **Description:** Email sender reads `email_from_address` but admin UI writes `email_from_email`. Transactional emails have empty from address.

### H-22: Admin Can Set Unlimited Credits Without Audit Trail
- **File:** `src/app/api/admin/users/route.ts:96-97`
- **Description:** No audit logging, no cap, no validation of reasonableness.

### H-23: Dashboard Fake Fallback Data
- **File:** `src/app/api/dashboard/route.ts:46-56, 173-175`
- **Description:** Returns hardcoded weekly usage when no data exists, indistinguishable from real data.

### H-24: Missing `Test Connection` API Endpoint
- **File:** `src/components/settings/settings-view.tsx:307`
- **Description:** Button POSTs to `/api/settings/ai-providers/test` which doesn't exist.

### H-25: Support Form Posts to Non-Existent API
- **File:** `src/components/support/support-view.tsx:117`
- **Description:** Form POSTs to `/api/support/contact` which doesn't exist.

### H-26: Widget Chat Consumes AI Without Credits or Auth
- **File:** `src/app/api/widget/[id]/chat/route.ts:43-265`
- **Description:** Unauthenticated endpoint calls AI providers without credit deduction. Can drain provider quotas.

### H-27: No Feature Flag System
- **Category:** Architecture
- **Description:** Zero feature flag infrastructure. Feature rollout is all-or-nothing.

### H-28: No Subscription Plan Downgrade Path
- **Category:** Commerce
- **Description:** Users cannot downgrade. Only cancel. No proration.

---

## 5. Database Review

### Missing Tables
| Missing Table | Purpose | Impact |
|---------------|---------|--------|
| `Plan` | Database-driven plan configuration | Prices hardcoded in 5 locations |
| `CreditTransaction` | Credit ledger with atomic operations | No audit trail for credit changes, race conditions |
| `Invoice` | Proper invoice records | Client-side plain text "invoices" |
| `WebhookEvent` | Webhook event log with retry state | Failed webhooks silently dropped |
| `FeatureFlag` | Feature flag system | No gradual rollout capability |
| `WorkspaceMember` → add `workspaceId`-scoped resources | Proper isolation | 12+ routes broken |
| `Refund` | Refund tracking | Promised 14-day refund has no implementation |
| `Coupon` / `PromoCode` | Discount codes | No promotional capability |
| `TaxRate` | Tax calculation | No tax support |
| `NotificationPreference` | Persisted user notification settings | Settings are client-only, never saved |
| `EmailLog` | Email delivery tracking | No visibility into email delivery |

### Missing Indexes
| Table | Missing Index | Query Pattern |
|-------|--------------|---------------|
| `Payment` | `(workspaceId, createdAt)` | Billing history queries |
| `Payment` | `(userId, status)` | User payment filtering |
| `Subscription` | `(status, currentPeriodEnd)` | Expiry check queries |
| `AiUsageLog` | `(workspaceId, createdAt)` | Monthly usage aggregation |
| `AiUsageLog` | `(workspaceId, requestType, createdAt)` | Cost breakdown by type |
| `Activity` | `(userId, read, createdAt)` | Unread activity count |
| `Message` | `(chatId, createdAt)` | Message history ordering |

### Missing Foreign Keys
| Model | Field | Issue |
|-------|-------|-------|
| `AuditLog` | `workspaceId` | No `@relation` — just a plain String, no FK constraint |
| `AiUsageLog` | `userId`, `workspaceId`, `providerId` | All plain Strings — no FK constraints |
| `AiRoutingRule` | `workspaceId`, `providerId`, `fallbackProviderId` | No FK constraints |
| `AiDefaultModel` | `workspaceId`, `providerId` | No FK constraints |
| `AiWorkspaceLimit` | `workspaceId` | No FK constraint (only `@unique`) |
| `AiHealthCheck` | `workspaceId`, `providerId` | No FK constraints |
| `WidgetConversation` | `visitorId` | Not a FK (by design — fingerprint) but no index on `visitorId + agentId` |

### Orphan Risk
- `Subscription.workspaceId` has `onDelete: Cascade` — deleting a workspace deletes subscription records
- `Payment` has FKs to both `User` and `Workspace` with `onDelete: Cascade` — deleting either orphans nothing, but deleting a workspace deletes all payments
- `Invitation` has no `acceptedBy` FK — accepted invitations can't be traced to the user who accepted

### Data Integrity Issues
- `Agent.conversationRules`, `humanHandoff`, `widgetSettings`, `knowledgeIds` are JSON strings, not JSON fields — no schema validation
- `Workflow.nodes` is a JSON string with no validation
- `AiProvider.models` is a JSON string cache that can drift from `AiDiscoveredModel` table
- `Payment.metadata` is `@unique` — should not be unique (multiple payments can have similar metadata structures)

---

## 6. Security Review

### Authentication
| Check | Status | Notes |
|-------|--------|-------|
| Password hashing | ⚠️ | bcrypt used for new, but legacy DJB2 hash still supported |
| Session management | ⚠️ | Token in localStorage (XSS-sensitive), not HttpOnly cookie |
| Password reset | ⚠️ | Doesn't invalidate existing sessions |
| Rate limiting | ⚠️ | In-memory only, per-process, not production-safe |
| CSRF protection | ❌ | None — API uses Bearer tokens (mitigates but no CSRF tokens) |
| Brute force protection | ✅ | Rate limit on login (5/min) |
| Session expiry | ✅ | 30-day expiry with sliding window |

### Authorization (RBAC)
| Check | Status | Notes |
|-------|--------|-------|
| Centralized RBAC system | ✅ | `src/lib/permissions.ts` with permission matrix |
| RBAC actually enforced | ⚠️ | 40/55 routes use it; 6 routes have auth but no RBAC; 5 admin routes bypass it |
| Workspace isolation | ❌ | 12+ routes query by userId not workspaceId |
| Plan-based feature gating | ❌ | Zero server-side plan checks |
| Platform admin separation | ❌ | Workspace roles used as platform admin |

### Input Validation
| Check | Status | Notes |
|-------|--------|-------|
| Auth routes | ✅ | Email regex, password length, body size, content-type |
| Billing routes | ✅ | Plan enum, billingCycle enum, packId validation |
| AI Infra routes | ✅ | Extensive field validation |
| Chatbots POST | ❌ | 16 fields, only `name` validated |
| Workflows POST | ❌ | Minimal validation |
| Knowledge POST | ❌ | No schema validation |
| Pages POST | ❌ | No schema validation |
| API Keys DELETE | ❌ | ID from body, no validation |

### Data Protection
| Check | Status | Notes |
|-------|--------|-------|
| API key encryption at rest | ❌ | Plaintext in DB, encryption utility exists but unused |
| Platform secrets encryption | ❌ | SMTP password, OpenRouter key in plaintext |
| PII protection | ⚠️ | Emails visible to all workspace members |
| Audit logging | ⚠️ | Only 3/15+ mutating endpoints log audit events |

---

## 7. Commerce Architecture Proposal

### Current State
```
User → Plan (workspace.plan string) → No Enforcement → All Features Available
                                                         ↑
                                          Credits (user.credits int) → Decrement on AI use
                                                         ↑
                                    PayPal (only provider) → Test mode by default
                                                         ↑
                                    No Stripe, No Lemon Squeezy, No invoices, No refunds
```

### Proposed State
```
┌─────────────────────────────────────────────────────────┐
│                    PLAN ENGINE                          │
│  Plan table (DB-driven)                                 │
│  - name, price, credits, features (JSON), limits        │
│  - annual_price, billing_cycle                         │
│  - Feature gates enforced via middleware                 │
├─────────────────────────────────────────────────────────┤
│                 CREDIT LEDGER                           │
│  CreditTransaction table                                │
│  - workspace_id, user_id, amount, type, reference_id    │
│  - Atomic decrement with database-level locking        │
│  - Workspace-scoped credits (not user-scoped)          │
├─────────────────────────────────────────────────────────┤
│               PAYMENT GATEWAY ABSTRACTION               │
│  IPaymentProvider interface                             │
│  - PayPalProvider (existing)                           │
│  - StripeProvider (new)                                │
│  - LemonSqueezyProvider (new)                          │
│  - TestProvider (dev only, env-gated)                  │
├─────────────────────────────────────────────────────────┤
│                SUBSCRIPTION LIFECYCLE                   │
│  - Cron job for expiry enforcement                     │
│  - Webhook retry queue with dead-letter                │
│  - Proper downgrade/proration logic                    │
│  - Invoice generation (server-side PDF)                │
│  - Refund flow                                         │
├─────────────────────────────────────────────────────────┤
│                  WORKSPACE ISOLATION                    │
│  - All resource queries scoped by workspaceId          │
│  - User can belong to multiple workspaces              │
│  - Context switching between workspaces                │
│  - Proper FK constraints on all relations              │
└─────────────────────────────────────────────────────────┘
```

---

## 8. Prioritized Implementation Plan

### Phase 3.2 — Critical Security Fixes (IMMEDIATE)
| # | Task | Effort | Dependencies |
|---|------|--------|-------------|
| 1 | Remove/guard `mode=test` payment bypass | 2h | None |
| 2 | Fix test mode to require env var `PAYPAL_TEST_MODE=true` | 1h | None |
| 3 | Encrypt API keys at rest (use existing `encryption.ts`) | 3h | None |
| 4 | Encrypt platform secrets at rest | 2h | None |
| 5 | Add RBAC to `/api/settings/ai-providers` | 1h | None |
| 6 | Add RBAC to `/api/workspaces/members` GET | 0.5h | None |
| 7 | Fix admin routes to use platform admin check | 2h | None |
| 8 | Protect `/api/seed` GET with auth | 0.5h | None |
| 9 | Invalidate sessions on password reset | 1h | None |
| 10 | Move credit check before AI call in assistant messages | 1h | None |
| 11 | Fix enterprise credit bypass (`credits === -1` check) | 1h | None |
| 12 | Change webhook error to return 500 (enable retries) | 0.5h | None |

### Phase 3.3 — Commerce Foundation
| # | Task | Effort | Dependencies |
|---|------|--------|-------------|
| 1 | Create `Plan` table — single source of truth | 4h | None |
| 2 | Consolidate all hardcoded plans/prices into DB | 3h | Plan table |
| 3 | Fix plan name consistency (decide: pro=Business or pro=Pro) | 2h | Plan table |
| 4 | Create `CreditTransaction` ledger table | 4h | None |
| 5 | Migrate credits from User to Workspace scope | 6h | CreditTransaction |
| 6 | Create server-side plan enforcement middleware | 4h | Plan table |
| 7 | Fix annual pricing mismatch (frontend/backend) | 1h | Plan table |
| 8 | Create subscription expiry cron job | 3h | None |
| 9 | Add webhook event queue with retry | 4h | None |
| 10 | Implement plan downgrade with proration | 6h | Plan table, Payment gateway |

### Phase 3.4 — Payment Gateway & Billing
| # | Task | Effort | Dependencies |
|---|------|--------|-------------|
| 1 | Create `IPaymentProvider` interface/abstraction | 3h | None |
| 2 | Refactor PayPal into `PayPalProvider` | 4h | Interface |
| 3 | Add Stripe integration | 8h | Interface |
| 4 | Add Lemon Squeezy integration | 6h | Interface |
| 5 | Fix PayPal subscriber name/email | 1h | PayPal refactor |
| 6 | Create server-side invoice generation (PDF) | 6h | None |
| 7 | Implement refund flow | 4h | Payment gateway |
| 8 | Create `WebhookEvent` table for reliable processing | 3h | None |
| 9 | Fix email `from_address` key mismatch | 0.5h | None |
| 10 | Seed default PlatformSetting records | 1h | None |

### Phase 3.5 — Workspace Isolation & Architecture
| # | Task | Effort | Dependencies |
|---|------|--------|-------------|
| 1 | Add FK constraints to all orphan String relations | 4h | None |
| 2 | Migrate 12+ routes from userId to workspaceId scoping | 8h | Schema changes |
| 3 | Add workspace context switcher to UI | 4h | Route migration |
| 4 | Create `NotificationPreference` table | 2h | None |
| 5 | Create `EmailLog` table | 2h | None |
| 6 | Add missing database indexes | 2h | None |
| 7 | Extract duplicate helpers (getSession, maskApiKey, etc.) | 3h | None |
| 8 | Extract shared AI provider call logic | 4h | None |

### Phase 3.6 — Data Integrity & Frontend
| # | Task | Effort | Dependencies |
|---|------|--------|-------------|
| 1 | Replace all fake data with real API data (Activity) | 8h | Backend audit logs |
| 2 | Replace all fake data with real API data (Research) | 8h | AI gateway |
| 3 | Replace all fake data with real API data (Marketplace) | 12h | Full marketplace backend |
| 4 | Replace all fake data with real API data (Workflows) | 12h | Workflow engine backend |
| 5 | Fix Knowledge Base AI chat to call real endpoint | 4h | AI gateway |
| 6 | Add input validation (zod) to all POST/PUT routes | 6h | None |
| 7 | Remove or implement 15 dead buttons | 8h | Varies |
| 8 | Add feature flag system | 6h | None |
| 9 | Fix all hardcoded dashboard stats | 4h | Real data aggregation |
| 10 | Remove fake social proof from landing page | 2h | None |

---

## 9. Dead Code Inventory

### Unused Exports
| Item | File | Action |
|------|------|--------|
| `getUserFromToken()` | `src/lib/auth.ts:260-267` | Remove |
| `VALID_PROVIDER_STATUSES` | `src/app/api/ai-infra/models/route.ts:11` | Remove |
| `VALID_ROLES` | `src/app/api/workspaces/invites/route.ts:8` | Remove |
| `isOpenRouterEnabled()` | `src/lib/platform-settings.ts:56-74` | Remove or secure |
| `getZAI()` / `_zai` | `src/app/api/widget/[id]/chat/route.ts:34-41` | Remove |
| `AI_MODELS` (65 lines, deprecated) | `src/lib/types.ts:217-287` | Remove if unused |
| 8 `@deprecated` type aliases | `src/lib/types.ts` | Audit and remove |

### Duplicate Code to Extract
| Duplicate | Locations | Extract To |
|-----------|----------|------------|
| `requireAdmin()` | 4 admin routes | `src/lib/rbac.ts` |
| `getSession()` | 3 route files | `src/lib/api-auth.ts` |
| `maskApiKey()` | 2 route files | `src/lib/api-utils.ts` |
| `clampInt()` / `clampFloat()` | 2 route files | `src/lib/api-utils.ts` |
| AI provider call logic | 3 route files | `src/lib/ai-provider-call.ts` |
| `PLAN_PRICES` / `PLAN_CREDITS` | `payment/types.ts` | Merge into Plan table |

### 15 Dead Buttons
| # | Button | Location | Fix |
|---|--------|----------|------|
| 1 | Social login (Google/GitHub) | auth-form.tsx:137 | Implement OAuth |
| 2 | Avatar upload | settings-view.tsx:417 | Implement upload |
| 3 | Connected Accounts (Google/GitHub/Slack) | settings-view.tsx:477 | Implement OAuth |
| 4 | Billing address edit | billing-view.tsx:1184 | Implement form |
| 5 | Chatbot Deploy | chatbots-view.tsx:426 | Implement embed code |
| 6 | Nova Chat stop button | nova-chat.tsx:996 | Implement AbortController |
| 7 | WordPress plugin | assistant-view.tsx:1951 | Remove or implement |
| 8 | Shopify app | assistant-view.tsx:1963 | Remove or implement |
| 9 | Research PDF export | research-view.tsx:392 | Implement PDF gen |
| 10 | Support form submit | support-view.tsx:117 | Create `/api/support/contact` |
| 11 | Support quick links (3) | support-view.tsx:59-84 | Add real URLs |
| 12 | Billing "Subscribe" | billing-view.tsx:813-818 | Navigate to plans |
| 13-15 | Footer links (Privacy, Terms, Contact) | landing-page.tsx:672-674 | Create legal pages |

---

## 10. Demo/Seed Data Inventory

| Item | Location | Issue |
|------|----------|-------|
| 5 demo accounts | `src/app/api/seed/route.ts:5-11` | Hardcoded password `Demo123!` |
| Demo workspace with Business plan | `src/app/api/seed/route.ts:36` | Free Business plan |
| Unauthenticated GET endpoint | `src/app/api/seed/route.ts:79-90` | Exposes account info |
| Hardcoded 500 credits for seed users | `src/app/api/seed/route.ts:58` | Not tied to plan |
| No PlatformSetting seed data | N/A | Missing defaults |

---

## 11. Missing Audit Logs

The following mutating endpoints do **NOT** write to `AuditLog`:
- Knowledge upload (`POST /api/knowledge`)
- Document creation (`POST /api/pages`)
- Workflow creation (`POST /api/workflows`)
- Settings changes (`PUT /api/settings`)
- Notification actions (`PUT/DELETE /api/notifications`)
- Workspace member removal (`DELETE /api/workspaces/members/[id]`)
- Invite acceptance (`POST /api/workspaces/invites/accept`)
- AI provider CRUD (`/api/settings/ai-providers`)
- AI model management (`/api/ai-infra/models`)
- Admin user role/credit changes (`PATCH /api/admin/users`)
- Admin settings changes (`PUT /api/admin/settings`)

---

## 12. Conclusion

BusinessHub AI has a **strong AI Infrastructure layer** (Phase 2.9 — provider management, model registry, routing rules, health checks, usage logging) but the **commerce and security foundations are critically underdeveloped**:

1. **Payments can be bypassed** with a single URL parameter
2. **No feature is actually gated** by plan — free users access everything
3. **Credits are broken** for enterprise users and have race conditions
4. **5 major views are 100% fake data** (Activity, Research, Marketplace, Workflows, Knowledge Chat)
5. **15 buttons are non-functional** dead UI
6. **API keys and secrets are stored in plaintext** despite having encryption utilities
7. **Workspace isolation is fundamentally broken** — resources are user-scoped, not workspace-scoped

**Recommended next step:** Execute Phase 3.2 (Critical Security Fixes) immediately, as 9 of the 12 items can be completed in under 2 hours each with no dependencies.
