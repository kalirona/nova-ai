# Architecture Audit — BusinessHub AI v0.3.0

**Audit Date:** Phase 1 Complete
**Version:** 0.3.0
**Codebase:** 109 TypeScript/TSX files, 22,369 LOC

---

## 1. Architecture Overview

### Pattern: Single-Page Application (SPA)

BusinessHub AI uses a client-side SPA pattern within Next.js 16. The entire application renders from a single `page.tsx` entry point that switches between sections based on Zustand state:

```
src/app/page.tsx (client component)
  ├── AuthForm (view='auth')
  └── App Shell (view='app')
       ├── AppSidebar (desktop) / Sheet (mobile)
       ├── AppHeader
       ├── [SectionView] (dynamic import, AnimatePresence)
       ├── AppFooter
       ├── CommandPalette
       └── OnboardingTour
```

**Key architectural decisions:**
- All section views loaded via `next/dynamic` with `ssr: false` — zero server-rendered pages
- State managed centrally via Zustand with localStorage persistence
- Auth token stored in localStorage (`bh_token`)
- API calls use Bearer token authentication
- Framer Motion handles section transitions (opacity + translateY, 0.15s)

### Tech Stack

| Layer | Technology | Version |
|-------|-----------|--------|
| Framework | Next.js | 16.1.1 |
| Language | TypeScript | 5.x |
| React | React | 19.0.0 |
| State Management | Zustand | 5.0.6 |
| ORM | Prisma | 6.11.1 |
| Database | SQLite | (via Prisma) |
| UI Library | shadcn/ui + Radix | Latest |
| Styling | Tailwind CSS | 4.x |
| Theme | next-themes | 0.4.6 |
| Forms | react-hook-form + zod | 7.60 / 4.0.2 |
| Animations | framer-motion | 12.23.2 |
| Icons | lucide-react | 0.525.0 |
| Markdown | react-markdown + react-syntax-highlighter | 10.1 / 15.6 |
| Charts | recharts | 2.15.4 |

---

## 2. Folder Structure

### Before (Nova AI Workspace v0.2.1)

```
src/
├── app/
│   ├── api/
│   │   ├── chats/          ← AI chat threads
│   │   ├── projects/       ← Business projects
│   │   ├── documents/      ← Website pages
│   │   ├── agents/         ← AI chatbots
│   │   └── images/         ← Media items
│   └── globals.css         ← --nova-* CSS vars
├── components/
│   ├── chat/               ← ChatView
│   ├── projects/           ← ProjectsView
│   ├── documents/          ← DocumentsView
│   ├── agents/             ← AgentsView
│   ├── images/             ← ImagesView
│   └── ...
└── lib/
    ├── store.ts            ← nova-app-store persist name
    ├── types.ts            ← Project, Chat, Document, etc.
    ├── constants.ts        ← Nova branding
    └── auth.ts             ← nova_ token prefix
```

### After (BusinessHub AI v0.3.0)

```
src/
├── app/
│   ├── api/
│   │   ├── assistant/      ← AI chat threads (renamed from chats)
│   │   ├── businesses/     ← Business entities (renamed from projects)
│   │   ├── pages/          ← Website pages (renamed from documents)
│   │   ├── chatbots/       ← AI chatbots (renamed from agents)
│   │   ├── media/          ← Media items (renamed from images)
│   │   ├── api-keys/       ← (preserved, hidden)
│   │   ├── workflows/      ← (preserved, hidden)
│   │   ├── notifications/  ← (preserved)
│   │   ├── auth/           ← login, register, session, logout
│   │   ├── billing/
│   │   ├── dashboard/
│   │   ├── knowledge/
│   │   ├── settings/
│   │   ├── user/
│   │   └── ai/
│   ├── layout.tsx          ← BusinessHub AI metadata
│   ├── page.tsx            ← SPA entry, bh_token auth
│   └── globals.css         ← --bh-* CSS vars
├── components/
│   ├── ui/                 ← 48 shadcn/ui components
│   ├── assistant/          ← AssistantView (renamed from chat/)
│   ├── businesses/         ← BusinessesView (renamed from projects/)
│   ├── pages/              ← PagesView (renamed from documents/)
│   ├── chatbots/           ← ChatbotsView (renamed from agents/)
│   ├── media/              ← MediaView (renamed from images/)
│   ├── dashboard/
│   ├── knowledge/
│   ├── billing/
│   ├── settings/
│   ├── support/
│   ├── auth/
│   ├── layout/             ← 6 layout components
│   ├── video/              ← (hidden, preserved)
│   ├── research/           ← (hidden, preserved)
│   ├── workflows/          ← (hidden, preserved)
│   ├── marketplace/        ← (hidden, preserved)
│   └── apikeys/            ← (hidden, preserved)
├── hooks/
│   ├── use-auth-headers.ts ← NEW: shared auth header function
│   ├── use-permission.ts
│   ├── use-mobile.ts
│   └── use-toast.ts
└── lib/
    ├── store.ts            ← bh-app-store persist name
    ├── types.ts            ← Business, AssistantThread, WebsitePage, MediaItem, Chatbot + aliases
    ├── constants.ts        ← BusinessHub AI branding + aliases
    ├── auth.ts             ← bh_ token prefix
    ├── permissions.ts      ← Server-side RBAC (42 permissions)
    ├── permissions-client.ts ← Client-side RBAC mirror
    ├── db.ts               ← Prisma client
    └── utils.ts            ← Tailwind merge, cn()
```

---

## 3. Naming Consistency

### BusinessHub Terminology Mapping

| Old Term | New Term | Used In |
|----------|----------|--------|
| Chat | Assistant / AssistantThread | Component folder, API route, TypeScript type |
| Project | Business | Component folder, API route, TypeScript type, sidebar label |
| Document | WebsitePage / Page | Component folder, API route, TypeScript type, sidebar label |
| Agent | Chatbot | Component folder, API route, TypeScript type, sidebar label |
| Image | Media / MediaItem | Component folder, API route, TypeScript type, sidebar label |
| nova (brand) | bh (brand) | CSS vars, classes, tokens, localStorage keys |

### CSS Variable Naming

All brand CSS variables use the `--bh` prefix:

```css
:root {
  --bh: oklch(0.696 0.17 162.48);
  --bh-foreground: oklch(0.985 0 0);
  --color-bh: var(--bh);
  --color-bh-foreground: var(--bh-foreground);
}
```

CSS classes follow `bh-` prefix: `.bh-gradient`, `.bh-glow`, `.bh-glow-sm`, `.bg-bh`. Markdown prose uses `.prose-bh`. Keyframes use `bh-shift`.

### localStorage Keys

| Key | Purpose |
|-----|--------|
| `bh_token` | Session authentication token |
| `bh-app-store` | Zustand persisted state |

### Token Prefixes

| Prefix | Purpose |
|--------|--------|
| `bh_` | Session tokens (32 bytes base64url) |
| `bh_sk_` | API keys (generated server-side) |

### Backward-Compatible Aliases

Five type aliases ensure no breaking changes for code referencing old names:

```typescript
// src/lib/types.ts
export type Project = Business;           // @deprecated
export type Chat = AssistantThread;       // @deprecated
export type Document = WebsitePage;       // @deprecated
export type GeneratedImage = MediaItem;   // @deprecated
export type Agent = Chatbot;             // @deprecated
```

Six constant aliases preserve old import paths:

```typescript
// src/lib/constants.ts
export const CHAT_TEMPLATES = ASSISTANT_TEMPLATES;    // @deprecated
export const AGENT_TEMPLATES = CHATBOT_TEMPLATES;      // @deprecated
export const DOCUMENT_TEMPLATES = PAGE_TEMPLATES;     // @deprecated
export const DOCUMENT_TYPES = PAGE_TYPES;             // @deprecated
export const PROJECT_COLORS = BUSINESS_COLORS;        // @deprecated
export const PROJECT_ICONS = BUSINESS_ICONS;          // @deprecated
```

---

## 4. Component Organization

### UI Components (48) — `src/components/ui/`

Standard shadcn/ui components built on Radix primitives:
- **Forms:** button, input, textarea, select, checkbox, radio-group, switch, label, form, input-otp, slider
- **Data Display:** card, table, badge, avatar, separator, skeleton, progress, chart, tooltip, popover, hover-card
- **Navigation:** tabs, breadcrumb, navigation-menu, menubar, command, pagination, dropdown-menu, context-menu, toggle, toggle-group
- **Overlays:** dialog, alert-dialog, sheet, drawer, collapsible, accordion, scroll-area, resizable, carousel
- **Feedback:** alert, toast, toaster, sonner
- **Layout:** sidebar, calendar, aspect-ratio

### View Components (15) — `src/components/*/`

| Component | File | Status |
|-----------|------|--------|
| DashboardView | dashboard/dashboard-view.tsx | Active |
| AssistantView | assistant/assistant-view.tsx | Active (renamed) |
| BusinessesView | businesses/businesses-view.tsx | Active (renamed) |
| PagesView | pages/pages-view.tsx | Active (renamed) |
| KnowledgeView | knowledge/knowledge-view.tsx | Active |
| MediaView | media/media-view.tsx | Active (renamed) |
| ChatbotsView | chatbots/chatbots-view.tsx | Active (renamed) |
| BillingView | billing/billing-view.tsx | Active |
| SettingsView | settings/settings-view.tsx | Active |
| SupportView | support/support-view.tsx | Active |
| AuthForm | auth/auth-form.tsx | Active |
| VideoView | video/video-view.tsx | Hidden, preserved |
| WorkflowsView | workflows/workflows-view.tsx | Hidden, preserved |
| ResearchView | research/research-view.tsx | Hidden, preserved |
| MarketplaceView | marketplace/marketplace-view.tsx | Hidden, preserved |

### Layout Components (6) — `src/components/layout/`

| Component | Responsibility |
|-----------|---------------|
| AppSidebar | Navigation menu, section switching, version badge v0.3 |
| AppHeader | Top bar with search, notifications, user menu |
| AppFooter | Status bar with section info |
| CommandPalette | Cmd+K command palette for quick navigation |
| NotificationCenter | Activity feed dropdown |
| OnboardingTour | First-time user tour overlay |

### Custom Hooks (4) — `src/hooks/`

| Hook | Purpose |
|------|--------|
| `use-auth-headers.ts` | Shared `authHeaders()` — returns Bearer token headers from `bh_token` |
| `use-permission.ts` | Client-side permission checking against store permissions array |
| `use-mobile.ts` | Responsive breakpoint detection (md = 768px) |
| `use-toast.ts` | Toast notification management |

---

## 5. API Route Organization

### Active Routes

| Route | Methods | Visibility |
|-------|---------|-----------|
| `/api/auth/login` | POST | Active |
| `/api/auth/register` | POST | Active |
| `/api/auth/session` | GET | Active |
| `/api/auth/logout` | POST | Active |
| `/api/assistant` | GET, POST | Active (renamed from /chats) |
| `/api/assistant/[id]` | GET, PUT, DELETE | Active |
| `/api/assistant/[id]/messages` | POST | Active |
| `/api/businesses` | GET, POST | Active (renamed from /projects) |
| `/api/businesses/[id]` | GET, PUT, DELETE | Active |
| `/api/pages` | GET, POST | Active (renamed from /documents) |
| `/api/pages/[id]` | GET, PUT, DELETE | Active |
| `/api/knowledge` | GET, POST | Active |
| `/api/knowledge/[id]` | GET, PUT, DELETE | Active |
| `/api/media` | GET, POST | Active (renamed from /images) |
| `/api/chatbots` | GET, POST | Active (renamed from /agents) |
| `/api/chatbots/[id]` | GET, PUT, DELETE | Active |
| `/api/billing` | GET | Active |
| `/api/dashboard` | GET | Active |
| `/api/settings` | GET, PUT | Active |
| `/api/ai/chat` | POST | Active |
| `/api/user/export` | GET | Active |
| `/api/user/delete` | DELETE | Active |
| `/api/notifications` | GET, PUT | Active |
| `/api/api-keys` | GET, POST, DELETE | Hidden, preserved |
| `/api/workflows` | GET, POST | Hidden, preserved |

---

## 6. Technical Debt Addressed in Phase 1

### Removed
| Item | Before | After | Impact |
|------|--------|-------|--------|
| `ignoreBuildErrors` | `true` (masked type errors) | `false` (strict) | Type safety enforced at build time |
| Duplicated `authHeaders()` | 9 inline copies | 1 shared hook | DRY, single point of change |
| Dead nova branding | 50+ references | 0 | Clean codebase, no legacy confusion |

### Added
| Item | Purpose |
|------|---------|
| `use-auth-headers.ts` | Shared auth header function used by 9 components |
| Backward-compatible type aliases | Zero breaking changes for internal code |
| Backward-compatible constant aliases | Zero breaking changes for consumers |
| `@deprecated` JSDoc tags | Clear migration path for future cleanup |

### Preserved (Intentional)
| Item | Reason |
|------|--------|
| Prisma schema model names | DB migration deferred to Phase 2 |
| Permission action names | Matched to DB schema (`project:*`, `chat:*`, etc.) |
| Hidden module code | Video, Marketplace, Research, Workflows, API Keys — ready for re-enable |
