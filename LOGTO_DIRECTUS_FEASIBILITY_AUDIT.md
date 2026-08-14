# BusinessHub AI — Logto + Directus Migration Feasibility Audit

**Phase 2.1-B — Architecture Decision Document**  
**Date**: 2025-07-10  
**Scope**: Classify every system component as DIRECTUS / CUSTOM / HYBRID / REMOVE  
**No code changes.** This document is a read-only analysis.

---

## Table of Contents

1. [Methodology](#1-methodology)
2. [Component Classification Master Table](#2-component-classification-master-table)
3. [DIRECTUS Components — Deep Analysis](#3-directus-components--deep-analysis)
4. [CUSTOM Components — Deep Analysis](#4-custom-components--deep-analysis)
5. [HYBRID Components — Deep Analysis](#5-hybrid-components--deep-analysis)
6. [REMOVE Candidates — Deep Analysis](#6-remove-candidates--deep-analysis)
7. [Systems That Do Not Exist](#7-systems-that-do-not-exist)
8. [Migration Worthwhileness Assessment](#8-migration-worthwhileness-assessment)
9. [Risk-Adjusted Cost-Benefit](#9-risk-adjusted-cost-benefit)
10. [Recommendation](#10-recommendation)

---

## 1. Methodology

Each system was inspected against these criteria:

| Criterion | Weight | Description |
|-----------|--------|-------------|
| **External API calls** | HIGH | Calls to third-party services (AI providers, payment gateways, email) → CUSTOM |
| **Streaming / real-time** | HIGH | SSE, WebSocket, long-lived connections → CUSTOM |
| **Complex business logic** | HIGH | Multi-step algorithms, scoring, cascading resolution → CUSTOM |
| **Pure CRUD** | HIGH | Simple create/read/update/delete with no external calls → DIRECTUS |
| **Data in DB, logic external** | MEDIUM | Metadata stored in DB but processing is custom → HYBRID |
| **Dead code / unused** | — | Defined but never called or broken → REMOVE |

### Classification Definitions

| Label | Meaning | Data Layer | Logic Layer |
|-------|---------|------------|-------------|
| **DIRECTUS** | Replace entirely with Directus Items API | Directus | Directus permissions + BFF passthrough |
| **CUSTOM** | Keep as-is (Next.js API routes + Prisma/DB) | Current DB (or PostgreSQL) | Next.js API routes |
| **HYBRID** | Data moves to Directus, business logic stays custom | Directus | Next.js API routes (read from Directus SDK) |
| **REMOVE** | Delete entirely | — | — |

---

## 2. Component Classification Master Table

### Identity & Access

| # | System | Current Location | Classification | Confidence |
|---|--------|-----------------|---------------|------------|
| 1 | Users (identity) | `auth.ts`, User model | **Logto** | HIGH |
| 2 | Authentication (login/register/logout) | 6 API routes + auth.ts | **Logto** | HIGH |
| 3 | Session management | Session model + validateSession | **Logto** | HIGH |
| 4 | Password reset | forgot-password + reset-password routes | **Logto** | HIGH |
| 5 | Workspace members | WorkspaceMember model + 5 API routes | **Directus** | HIGH |
| 6 | Workspace invites | WorkspaceInvite + Invitation models + 2 route files | **Hybrid** | HIGH |
| 7 | RBAC (workspace roles) | permissions.ts (42 permissions, 5 roles) | **Directus** | HIGH |
| 8 | Platform admin roles | User.role field + 4 admin routes with hardcoded checks | **Hybrid** | MEDIUM |

### Data & Content

| # | System | Current Location | Classification | Confidence |
|---|--------|-----------------|---------------|------------|
| 9 | Workspaces | Workspace model + 5 API routes | **Directus** | HIGH |
| 10 | Projects | Project model + pages routes | **Directus** | HIGH |
| 11 | Documents / Pages | Document model + 2 route files | **Directus** | HIGH |
| 12 | Knowledge records | KnowledgeBase model + 2 route files | **Directus** | HIGH |
| 13 | Conversations (chat metadata) | Chat model + 3 API routes | **Directus** | HIGH |
| 14 | Messages | Message model (read via Chat includes) | **Directus** | HIGH |
| 15 | Agents (metadata/config) | Agent model + 5 API routes | **Directus** | HIGH |
| 16 | Generated images metadata | GeneratedImage model + media route | **Directus** | HIGH |
| 17 | Activity log | Activity model (9 write points, 4 read points) | **Directus** | HIGH |
| 18 | Audit records | AuditLog model + admin route | **Directus** | HIGH |
| 19 | Notifications | Activity model + notifications route + polling UI | **Directus** | HIGH |
| 20 | API keys | ApiKey model + 1 route | **Directus** | HIGH |
| 21 | Widget conversations | WidgetConversation + WidgetMessage models | **Directus** | HIGH |
| 22 | Businesses | Business model? (not found in schema — may be dead) | **Remove?** | LOW |

### AI Infrastructure

| # | System | Current Location | Classification | Confidence |
|---|--------|-----------------|---------------|------------|
| 23 | AI Providers (CRUD) | AiProvider model + providers route (CRUD portion) | **Hybrid** | HIGH |
| 24 | AI Provider encryption | `ai-infra/encryption.ts` (57L) | **Custom** | HIGH |
| 25 | AI Models (CRUD) | AiDiscoveredModel model + models route (CRUD portion) | **Hybrid** | HIGH |
| 26 | AI Models (discovery) | `model-fetcher.ts` (601L) — HTTP calls to 17 provider APIs | **Custom** | HIGH |
| 27 | AI Model resolution | `resolve-model.ts` (414L) — 6-step cascade scoring engine | **Custom** | HIGH |
| 28 | AI Capability routing | `capability-router.ts` (216L) — 33 capabilities, cost profiles | **Custom** | HIGH |
| 29 | AI Usage logging | AiUsageLog model + logging in chat/widget routes | **Hybrid** | HIGH |
| 30 | AI Health checks | AiHealthCheck model + health route (real API calls) | **Hybrid** | HIGH |
| 31 | AI Workspace limits | AiWorkspaceLimit model + limits route | **Directus** | MEDIUM |
| 32 | AI Defaults | AiDefaultModel model + defaults route | **Directus** | HIGH |
| 33 | AI Routing rules | AiRoutingRule model + routing route | **Directus** | HIGH |
| 34 | AI Provider static registry | `providers.ts` (290L) — 17 provider definitions | **Custom** | HIGH |

### AI Execution

| # | System | Current Location | Classification | Confidence |
|---|--------|-----------------|---------------|------------|
| 35 | AI Chat (streaming proxy) | `/api/ai/chat` (282L) — SSE to 3 provider formats | **Custom** | HIGH |
| 36 | AI Employee messages | `/api/assistant/[id]/messages` — persisted chat with AI call | **Hybrid** | HIGH |
| 37 | Widget chat execution | `/api/widget/[id]/chat` — public, rate-limited, AI proxy | **Custom** | HIGH |
| 38 | Widget HTML generator | `/api/widget/[id]` — builds embed snippet | **Custom** | HIGH |

### Billing & Payments

| # | System | Current Location | Classification | Confidence |
|---|--------|-----------------|---------------|------------|
| 39 | Plans (CRUD) | Plan, PlanLimit, PlanFeatureFlag models + 3 admin routes | **Directus** | HIGH |
| 40 | Plan comparison matrix | `/api/plans/compare` — assembles feature matrix | **Hybrid** | MEDIUM |
| 41 | Plan service (caching) | `plan-service.ts` (663L) — in-memory cache + complex queries | **Hybrid** | HIGH |
| 42 | Subscriptions (CRUD) | Subscription model + subscription route | **Directus** | HIGH |
| 43 | Subscription lifecycle | PayPal webhook → capture → upsert → update plan | **Custom** | HIGH |
| 44 | Payments (CRUD) | Payment model + billing route | **Directus** | HIGH |
| 45 | Payment execution (PayPal) | `paypal.ts` (487L) — real PayPal API calls | **Custom** | HIGH |
| 46 | Checkout flow | `/api/billing/checkout` — creates PayPal order | **Custom** | HIGH |
| 47 | Checkout success/capture | `/api/billing/checkout/success` (275L) — capture + credit grant | **Custom** | HIGH |
| 48 | Webhook handlers | stripe.ts, paddle.ts, lemon-squeezy.ts (3 × ~160L) | **Custom** | HIGH |
| 49 | Payment provider configs | PaymentProviderConfig + `payment-provider-service.ts` (1,019L) | **Hybrid** | HIGH |
| 50 | Payment encryption | `crypto.ts` (134L) — AES-256-GCM for credentials | **Custom** | HIGH |
| 51 | Credits (data) | User.credits field — atomic increment/decrement | **Custom** | HIGH |
| 52 | Credits (purchase) | `/api/billing/credits` — PayPal credit pack purchase | **Custom** | HIGH |
| 53 | Credit packs definition | `CREDIT_PACKS` in `payment/types.ts` (70L) | **Directus** | LOW |
| 54 | Feature flags | FeatureFlag model + 2 admin routes | **Directus** | HIGH |

### Infrastructure

| # | System | Current Location | Classification | Confidence |
|---|--------|-----------------|---------------|------------|
| 55 | Platform settings | PlatformSetting model + admin settings route | **Directus** | HIGH |
| 56 | Email sending | nodemailer + SMTP from DB settings (4 email types) | **Custom** | HIGH |
| 57 | Dashboard aggregation | `/api/dashboard` — multi-model query | **Hybrid** | MEDIUM |
| 58 | Seed data | `/api/seed` — demo account creation | **Remove** | HIGH |
| 59 | User export (GDPR) | `/api/user/export` — 11-model parallel query | **Hybrid** | MEDIUM |
| 60 | User deletion | `/api/user/delete` | **Hybrid** | MEDIUM |

### Database & Storage

| # | System | Current Location | Classification | Confidence |
|---|--------|-----------------|---------------|------------|
| 61 | PostgreSQL (future) | Currently SQLite via Prisma | **Directus** | HIGH |
| 62 | File storage | **Does not exist** — images are base64 in DB, knowledge is text in DB | **N/A** | — |
| 63 | RAG / vector search | **Does not exist** — knowledge "chat" just prepends content to prompt | **N/A** | — |

---

### Summary Counts

| Classification | Count | Percentage |
|---------------|-------|------------|
| **Directus** | 27 | 44% |
| **Custom** | 18 | 30% |
| **Hybrid** | 15 | 25% |
| **Logto** | 4 | 7% |
| **Remove** | 1 | 2% |
| **Does Not Exist** | 3 | — |
| **Total classifiable** | 61 | 100% |

---

## 3. DIRECTUS Components — Deep Analysis

These are pure CRUD systems with no external API calls, no streaming, and no complex business logic. Directus can replace them entirely.

### 3.1 Users → Logto (identity) + Directus (profile mirror)

**Why**: User authentication is identity management — Logto's core competency. The User model stores `passwordHash` (replaced by Logto), `email` (Logto is source of truth), and basic profile fields.

**Directus role**: Mirror extended profile data that Logto doesn't store (preferences, feature usage data). Logto webhooks sync user events → Directus.

### 3.2 Workspace Members

**Why**: Pure junction table (User ↔ Workspace) with a role field. 5 API routes do basic CRUD.

**Directus benefit**: Directus permissions can enforce workspace-scoped access natively. No custom code needed for read filtering.

### 3.3 Basic RBAC

**Why**: The 42-permission matrix in `permissions.ts` maps roles → allowed actions. This is a data structure, not logic. Directus Roles + Permissions system does exactly this.

**Directus benefit**: Permission changes take effect immediately without code deployment. Admin UI for permission management comes free.

**Caveat**: `requirePermission()` also does workspace membership validation — this logic stays in the BFF layer.

### 3.4 Projects

**Why**: Pure CRUD. 11 fields, one soft-delete field, belongs to Workspace. No external calls.

### 3.5 Documents / Pages

**Why**: Pure CRUD. Content stored as text in DB (not files). No file system operations.

### 3.6 Knowledge Records

**Why**: Pure CRUD. Content is text stored in DB. File upload reads client-side (`file.text()`) and sends as JSON body. No server-side file handling. No RAG, no vector search, no embeddings.

**Important**: The "Chat with Knowledge" feature is just prompt prepending — it sends `selectedItem.content` as system prompt context to `/api/ai/chat`. The knowledge system is a text storage CRUD, not a RAG pipeline.

### 3.7 Conversations

**Why**: Chat model is metadata only (title, type, model). Messages are stored in Message model. All 3 conversation routes are pure read queries.

### 3.8 Agents (metadata/config)

**Why**: Agent CRUD routes store configuration JSON. The 22-field Agent model is mostly config storage. Actual AI execution happens in separate routes.

**Caveat**: `Agent.knowledgeIds` is a JSON string that should be a junction table. This is a data modeling fix, not a migration blocker.

### 3.9 Generated Images Metadata

**Why**: The `/api/media` GET route is pure read. POST generates an image (custom logic) but the metadata storage is simple CRUD.

### 3.10 Activity Log

**Why**: Simple writes from 9 locations, reads from 4. Single table, no joins, no business logic.

### 3.11 Audit Records

**Why**: Simple paginated filtered read + bulk delete in admin route. The `logAuditEvent()` function is fire-and-forget.

### 3.12 Notifications

**Why**: 83-line route that reads Activity table. Frontend polls every 60 seconds. No push, no WebSocket, no real-time.

### 3.13 API Keys

**Why**: Simple CRUD on ApiKey model.

### 3.14 Widget Conversations

**Why**: WidgetConversation and WidgetMessage are pure data stores. The chat execution logic is in a separate route.

### 3.15 Plans, Feature Flags, Platform Settings

**Why**: Admin CRUD on configuration tables. No external calls.

### 3.16 AI Defaults, Routing Rules, Workspace Limits

**Why**: Configuration tables for AI infrastructure. Read by custom resolution engine but the data itself is static config.

---

## 4. CUSTOM Components — Deep Analysis

These systems have external API calls, streaming, complex algorithms, or real-time processing. They MUST stay as custom Next.js API routes.

### 4.1 AI Chat (Streaming Proxy) — `/api/ai/chat`

**Why CUSTOM**: Makes real HTTP calls to AI providers (OpenAI, Anthropic, etc.), handles 3 different SSE response formats (OpenAI stream, Anthropic SSE, raw text), translates to a unified SSE format for the frontend.

**Lines of code**: 282L
**External dependencies**: Raw `fetch()` to provider APIs (no AI SDK)
**Cannot be Directus**: Directus has no streaming proxy capability.

### 4.2 AI Model Discovery — `model-fetcher.ts`

**Why CUSTOM**: Makes real HTTP calls to 17 different provider APIs (OpenAI `/v1/models`, Anthropic `/v1/models`, Google `listModels`, Ollama `/api/tags`, etc.) with provider-specific request/response handling.

**Lines of code**: 601L
**External dependencies**: 17 provider API endpoints
**Cannot be Directus**: Directus cannot make external API calls to discover models.

### 4.3 AI Model Resolution — `resolve-model.ts`

**Why CUSTOM**: 6-step cascade resolution engine with scoring:
1. Explicit model ID
2. Routing rules (pattern matching)
3. Capability requirements → model scoring
4. Cost optimization
5. Fallback chain
6. Default model

**Lines of code**: 414L
**Why not Directus**: This is an algorithm, not data. The routing rules data could live in Directus, but the resolution engine itself must be custom code.

### 4.4 AI Capability Router — `capability-router.ts`

**Why CUSTOM**: Defines 33 AI capabilities, maps them to model features, computes cost profiles, and provides scoring functions. This is pure algorithmic logic.

**Lines of code**: 216L

### 4.5 AI Provider Static Registry — `providers.ts`

**Why CUSTOM**: 290-line static registry defining 17 providers with their capabilities, base URLs, and configuration schemas. Used by model-fetcher and resolve-model.

### 4.6 AI Provider Encryption — `ai-infra/encryption.ts`

**Why CUSTOM**: AES-256-GCM encryption/decryption for AI provider API keys. Must stay custom because Directus does not encrypt individual fields with application-specific keys.

**Lines of code**: 57L

### 4.7 Payment Execution (PayPal) — `paypal.ts`

**Why CUSTOM**: 487-line PayPal integration. Creates orders, captures payments, manages subscriptions via PayPal REST API.

**External dependencies**: PayPal REST API

### 4.8 Checkout Flow — `/api/billing/checkout`

**Why CUSTOM**: Creates PayPal order, returns approval URL for redirect-based payment flow.

### 4.9 Checkout Success/Capture — `/api/billing/checkout/success`

**Why CUSTOM**: 275-line route that captures PayPal payment, upserts Subscription, updates Workspace plan, grants credits. Complex transactional logic with multiple DB writes.

### 4.10 Payment Webhook Handlers — stripe/paddle/lemon-squeezy

**Why CUSTOM**: Each handler (~160L) verifies webhook signatures and processes payment events. Although currently only PayPal has a real implementation, the architecture requires custom code for signature verification.

### 4.11 Payment Encryption — `crypto.ts`

**Why CUSTOM**: Separate AES-256-GCM implementation for payment credentials. Incompatible with `ai-infra/encryption.ts`.

**Lines of code**: 134L

### 4.12 Credits (data + atomic ops)

**Why CUSTOM**: Credits are stored on the User model and decremented atomically (`updateMany` with `credits: { gte: N }`). This requires database-level atomic operations that Directus doesn't optimize for.

**Also**: Credits are per-user, not per-workspace — an architectural mismatch for multi-tenant billing.

### 4.13 Credits (purchase) — `/api/billing/credits`

**Why CUSTOM**: Initiates PayPal credit pack purchase flow.

### 4.14 Subscription Lifecycle

**Why CUSTOM**: Webhook → capture → upsert Subscription → update Workspace.plan → grant credits. Multi-step transactional flow.

### 4.15 Email Sending

**Why CUSTOM**: nodemailer with SMTP settings from DB. 4 email types: verification, invite, password reset, billing receipt (dead code).

### 4.16 Widget Chat Execution — `/api/widget/[id]/chat`

**Why CUSTOM**: Public endpoint (no auth), in-memory rate limiting, system prompt construction from Agent JSON config, AI provider call, fake SSE wrapping.

### 4.17 Widget HTML Generator — `/api/widget/[id]`

**Why CUSTOM**: Builds HTML embed snippet from Agent configuration.

---

## 5. HYBRID Components — Deep Analysis

These systems have data that could live in Directus, but business logic that must stay custom.

### 5.1 Workspace Invites

**Data layer → Directus**: WorkspaceInvite CRUD (create invite, list pending, accept, revoke)

**Logic → Custom**: Email sending (custom), token generation, expiry handling

### 5.2 Platform Admin Roles

**Data layer → Directus**: User.profile with platform_role field

**Logic → Custom**: The 4 admin routes use hardcoded `['owner', 'admin']` checks. After Logto, platform admin status could be a Logto custom claim.

### 5.3 AI Providers (CRUD)

**Data layer → Directus**: AiProvider config, capabilities, status

**Logic → Custom**: API key encryption/decryption, provider connection testing, health verification

### 5.4 AI Models (CRUD)

**Data layer → Directus**: AiDiscoveredModel records

**Logic → Custom**: Discovery process (external API calls), capability detection, auto-categorization

### 5.5 AI Usage Logging

**Data layer → Directus**: AiUsageLog records (read/analyze)

**Logic → Custom**: Logging is embedded in chat/widget routes. Token counting (if added) would be custom.

### 5.6 AI Health Checks

**Data layer → Directus**: AiHealthCheck records (read history)

**Logic → Custom**: Actual health check = HTTP call to provider API + response time measurement + error classification

### 5.7 AI Employee Messages

**Data layer → Directus**: WidgetConversation + WidgetMessage (or Message) records

**Logic → Custom**: AI provider call, system prompt construction, response formatting

### 5.8 Plan Comparison Matrix

**Data layer → Directus**: Plan, PlanLimit, PlanFeatureFlag tables

**Logic → Custom**: Matrix assembly with feature presence/absence comparison across plans

### 5.9 Plan Service (caching)

**Data layer → Directus**: Plan tables

**Logic → Custom**: In-memory cache with TTL, complex join queries, plan lookup by workspace

### 5.10 Payment Provider Configs

**Data layer → Directus**: PaymentProviderConfig records

**Logic → Custom**: Connection testing, signature verification, encrypted credential management

### 5.11 Dashboard Aggregation

**Data layer → Directus**: All the underlying data

**Logic → Custom**: Multi-model aggregation query (joins across Chat, Agent, Knowledge, Document, etc.)

### 5.12 User Export (GDPR)

**Data layer → Directus**: All user data

**Logic → Custom**: 11-model parallel query, workspace-scoped filtering, response assembly

### 5.13 User Deletion

**Data layer → Directus**: All user data

**Logic → Custom**: Cascading delete across all tables, Logto account deletion

---

## 6. REMOVE Candidates — Deep Analysis

### 6.1 Seed Route — `/api/seed`

**What it does**: GET returns demo account info unauthenticated. POST creates 5 hardcoded demo users.

**Why REMOVE**:
- GET endpoint **leaks demo account emails and roles** without authentication
- POST requires owner/admin auth but is only for development
- Should never exist in production

**Replace with**: A proper database migration/seed script that runs during deployment, not a runtime API endpoint.

### 6.2 Duplicate Invitation Model

**What it does**: `Invitation` model (7 fields) duplicates `WorkspaceInvite` (9 fields). Only `WorkspaceInvite` is actively used.

**Why REMOVE**: Dead model. No routes reference it. Creates schema confusion.

### 6.3 Dead Email Function

**What it does**: `sendBillingReceiptEmail()` is defined in billing code but never called anywhere.

**Why REMOVE**: Dead code.

### 6.4 Unused AI Provider Config System

**What it does**: Phase 3.3 PaymentProviderConfig system for managing multiple payment providers. Only used by webhook signature verification. The checkout flow still hardcodes PayPal env vars.

**Why REMOVE (later)**: The config system is disconnected from actual payment flow. Either integrate it or remove it.

---

## 7. Systems That Do Not Exist

These are commonly expected in an AI SaaS platform but are **completely absent** from the current codebase:

| System | Expected Behavior | Current State |
|--------|------------------|---------------|
| **RAG / Vector Search** | Embed documents, store vectors, semantic search, retrieval-augmented generation | **Does not exist.** Knowledge "chat" just prepends document text as system prompt context. No embeddings, no vector DB, no semantic search. |
| **Workflow Execution Engine** | Visual workflow builder should execute node graphs (HTTP calls, conditions, transforms) | **Does not exist.** Workflows are CRUD-only. The UI has a visual node editor but no execution runtime. |
| **Agent Execution / Tool Calling** | AI agents should invoke tools (web search, API calls, code execution) | **Does not exist.** `functionCalling` is only a model capability flag. No tool definitions, no function calling protocol. |
| **Background Jobs** | Cron tasks for subscription expiry, credit replenishment, health checks, cleanup | **Does not exist.** No BullMQ, no node-cron, no Agendajs. Only 3 `setInterval` calls exist for in-memory cache GC. |
| **Real-Time Notifications** | Push notifications via WebSocket or SSE | **Does not exist.** Notifications use 60-second client-side polling. No WebSocket/SSE for non-AI features. |
| **File Storage** | S3/Cloud storage for uploaded files and generated images | **Does not exist.** Images are base64 strings in SQLite. Knowledge files are read client-side and stored as text. No `fs.writeFile`, no S3 SDK. |
| **Email Verification** | Verify email ownership during registration | **Does not exist.** Registration creates accounts without email verification. |
| **MFA / 2FA** | Multi-factor authentication | **Does not exist.** (Logto would add this.) |
| **Customer Support System** | Ticket system, help desk | **Does not exist.** Support view is a static FAQ + broken contact form (posts to non-existent `/api/support/contact`). |

---

## 8. Migration Worthwhileness Assessment

### 8.1 What Directus Actually Replaces

| What | Lines of Code Saved | Complexity Removed |
|------|-------------------|-------------------|
| 27 DIRECTUS-classified CRUD routes | ~3,200 LOC | Session validation, RBAC checks, workspace filtering, error handling per route |
| permissions.ts RBAC engine | ~350 LOC | Custom permission matrix, caching, audit logging |
| validate-request.ts | ~100 LOC | Manual token extraction, session validation, workspace resolution |
| auth.ts (identity portion) | ~389 LOC | Registration, login, logout, session CRUD, password hashing |
| 6 auth API routes | ~600 LOC | Login, register, logout, session, forgot-password, reset-password |
| **Total replaceable** | **~4,639 LOC** | |

### 8.2 What Directus Does NOT Replace

| What | Lines of Code | Why |
|------|--------------|------|
| 18 CUSTOM systems | ~4,500+ LOC | External API calls, streaming, complex algorithms |
| 15 HYBRID systems (logic layer) | ~3,000+ LOC | Business logic that reads from Directus but processes custom |
| BFF layer (new code) | ~1,500+ LOC (estimated) | Directus SDK integration, token translation, response normalization |
| **Total non-replaceable** | **~9,000+ LOC** | |

### 8.3 Net Code Impact

```
Code REMOVED by Directus:    ~4,639 LOC (CRUD routes + auth + RBAC)
Code ADDED for BFF layer:    ~1,500 LOC (Directus SDK + token translation)
Code RETAINED (custom):      ~7,500 LOC (AI, payments, streaming)
Code REWRITTEN (hybrid):     ~3,000 LOC (switch from Prisma to Directus SDK)
────────────────────────────────────────────
Net change:                  +7,361 LOC of modification/rewriting
```

**The migration is a net ADDITION of complexity, not a reduction.**

### 8.4 What You Actually Get

| Benefit | Value | Notes |
|---------|-------|-------|
| Admin UI for data management | HIGH | Directus Studio provides instant CRUD UI for all collections |
| File management | HIGH | Directus handles file uploads, S3 storage, image processing natively |
| Permission management UI | HIGH | No more code changes to add/modify permissions |
| Real RBAC | HIGH | Current system has 7 hardcoded role checks bypassing the matrix |
| Real database | HIGH | PostgreSQL vs SQLite — production readiness |
| Real enums | MEDIUM | 35+ pseudo-enum strings become real PostgreSQL enums |
| Referential integrity | MEDIUM | 9 orphan FK fields get proper constraints |
| Identity management | HIGH | Logto adds SSO, MFA, email verification, OAuth |
| Workflow engine | ZERO | Directus Flow is visual but doesn't execute custom code |
| AI capabilities | ZERO | Directus has no AI proxy, model routing, or streaming |

---

## 9. Risk-Adjusted Cost-Benefit

### 9.1 Costs

| Cost | Severity | Effort |
|------|----------|--------|
| User ID migration (cuid → Logto sub) | CRITICAL | 2-3 weeks |
| SQLite → PostgreSQL migration | HIGH | 1-2 weeks |
| 2 encryption systems consolidation | HIGH | 1 week |
| 53 API route file modifications | HIGH | 3-4 weeks |
| 20+ frontend file modifications | MEDIUM | 1-2 weeks |
| BFF layer development | MEDIUM | 2-3 weeks |
| Zero-downtime migration strategy | HIGH | 1-2 weeks |
| Testing (no test suite exists) | HIGH | 2-3 weeks |
| **Total estimated effort** | | **13-23 weeks** |

### 9.2 Benefits

| Benefit | When Realized |
|---------|--------------|
| Identity (Logto: SSO, MFA, OAuth) | Immediately after auth migration |
| Admin UI (Directus Studio) | Immediately after data migration |
| File storage (Directus) | When file upload features are needed |
| Real RBAC | After permission migration |
| PostgreSQL | After DB migration |
| **Benefits NOT realized** | |
| AI capabilities | Never — Directus doesn't do AI |
| Payment processing | Never — stays custom |
| Streaming | Never — stays custom |
| Workflow execution | Never — doesn't exist yet |

### 9.3 The Critical Question

**Does BusinessHub AI's competitive advantage come from its data layer (CRUD) or its AI/payment/streaming layer?**

The answer is clearly the latter. The AI infrastructure (model discovery, routing, streaming chat, widget execution) and payment processing are the core differentiators. These are all CUSTOM — Directus provides zero value for them.

What Directus replaces is the "table stakes" — CRUD, auth, RBAC, file storage. These are necessary but not differentiating.

---

## 10. Recommendation

### 10.1 Is Migration Worthwhile?

**Yes, but not for the reason you might think.**

The migration is NOT worthwhile as a code reduction exercise (net +7,361 LOC of modification). It IS worthwhile for:

1. **Production readiness** — SQLite → PostgreSQL is needed regardless
2. **Security** — Logto provides SSO, MFA, email verification, httpOnly cookies
3. **Operational efficiency** — Directus Studio admin UI eliminates custom admin pages
4. **File storage** — Directus handles S3/image processing (currently non-existent)
5. **Proper RBAC** — Current system has 18 routes with missing workspace isolation, 7 hardcoded role checks
6. **Schema quality** — Real enums, referential integrity, proper relations

### 10.2 Recommended Architecture

Your expected architecture is **correct with minor adjustments**:

| System | Your Recommendation | My Assessment | Notes |
|--------|---------------------|---------------|-------|
| Users | Directus | **Logto** (identity) + Directus (profile) | Logto is source of truth |
| Authentication | Directus | **Logto** | Logto's core purpose |
| Workspace members | Directus | **Directus** | ✅ Agree |
| Basic RBAC | Directus | **Directus** | ✅ Agree |
| Projects | Directus | **Directus** | ✅ Agree |
| Documents | Directus | **Directus** | ✅ Agree |
| Knowledge records | Directus | **Directus** | ✅ Agree (CRUD only, no RAG) |
| Conversations | Directus | **Directus** | ✅ Agree |
| Agents | Directus | **Directus** | ✅ Agree (metadata only) |
| Images metadata | Directus | **Directus** | ✅ Agree |
| Activity | Directus | **Directus** | ✅ Agree |
| Audit records | Directus | **Directus** | ✅ Agree |
| PostgreSQL | Directus | **Directus** | ✅ Agree |
| File metadata | Directus | **Directus** | ✅ Agree |
| AI Providers | Hybrid | **Hybrid** | ✅ Agree — config in Directus, encryption+discovery custom |
| AI Models | Custom | **Hybrid** | SPLIT: model records → Directus, discovery/resolution → Custom |
| AI Router | Custom | **Custom** | ✅ Agree — pure algorithm |
| Credits | Custom | **Custom** | ✅ Agree — atomic DB ops + payment integration |
| AI Usage | Custom/Hybrid | **Hybrid** | ✅ Agree — logs in Directus, collection in routes |
| Payments | Custom | **Custom** | ✅ Agree — external API calls |
| Subscriptions | Custom/Hybrid | **Hybrid** | ✅ Agree — data in Directus, lifecycle custom |
| RAG/vector search | Custom | **Does Not Exist** | No RAG system to classify |
| AI Employee execution | Custom | **Custom** | ✅ Agree — AI proxy + streaming |
| Customer Support Agent | Custom | **Does Not Exist** | Support is broken/dead |
| Embeddable widget | Custom | **Custom** | ✅ Agree — public AI proxy |
| Workflows engine | Custom | **Does Not Exist** | No execution engine |
| Background jobs | Custom | **Does Not Exist** | No job system |

### 10.3 Revised Classification Summary

| Category | Count | % of Existing Systems |
|----------|-------|----------------------|
| **Logto** | 4 | 7% |
| **Directus** | 27 | 44% |
| **Hybrid** | 15 | 25% |
| **Custom** | 18 | 30% |
| **Remove** | 4 | 7% |
| **Does Not Exist** | 5 | — |

### 10.4 Migration Priority

**Phase 1 (Prerequisite — Do First)**:
- Fix 18 routes with missing workspace isolation
- Fix 5 routes with missing IDOR protection
- Add workspaceId to 8 models that lack it
- Consolidate 2 encryption implementations
- Fix ENCRYPTION_SECRET insecure default
- Delete duplicate Invitation model, dead seed GET, dead email function

**Phase 2 (Logto — Identity Layer)**:
- Deploy Logto
- Migrate auth routes to Logto SDK
- Add middleware.ts for token verification
- Migrate session handling to httpOnly cookies
- Add SSO, MFA, email verification

**Phase 3 (Directus — Data Layer)**:
- Deploy Directus with PostgreSQL
- Migrate 27 DIRECTUS-classified collections
- Migrate data layer for 15 HYBRID systems
- Set up Directus permissions matching current RBAC
- Build BFF layer for Directus SDK integration

**Phase 4 (Hybrid + Custom — Keep and Adapt)**:
- Adapt 15 HYBRID systems to read from Directus
- Keep all 18 CUSTOM systems as-is
- Consolidate BFF layer

**Phase 5 (New Capabilities)**:
- Add real file storage (Directus files + S3)
- Add background job system (BullMQ)
- Add real RAG/vector search
- Build workflow execution engine
- Add real-time notifications (WebSocket)

---

*End of Phase 2.1-B Feasibility Audit. No code changes were made.*

*Conclusion: Migration is worthwhile for production readiness, security, and operational efficiency — but NOT for code reduction. The AI/payment/streaming layer (60% of business logic) stays custom regardless.*

*Next: Phase 2.1-B Security Foundation (from earlier request) should be executed BEFORE any migration begins.*
