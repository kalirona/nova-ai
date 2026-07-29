# Next Phase Preparation — BusinessHub AI Phase 2

**Prepared:** Post Phase 1 Complete  
**Current Version:** 0.3.0  
**Target Version:** 0.4.0

---

## 1. Technical Debt Cleanup

### 1.1 Pagination (Priority: HIGH)

**Problem:** API routes for businesses, pages, assistant threads, chatbots, media, and knowledge return all records without pagination. This will cause performance issues as data grows.

**Current State:**
```
GET /api/businesses  →  returns all businesses (no limit, no offset)
GET /api/assistant   →  returns all threads
GET /api/pages       →  returns all pages
```

**Proposed Implementation:**
- Add `?page=1&limit=20` query parameter support to all list endpoints
- Return `{ data: T[], total: number, page: number, limit: number }` envelope
- Add cursor-based pagination option for real-time feeds (assistant messages)
- Update frontend views with pagination controls (shadcn/ui `Pagination` component already available)

**Files to modify:**
- `src/app/api/businesses/route.ts`
- `src/app/api/assistant/route.ts`
- `src/app/api/pages/route.ts`
- `src/app/api/chatbots/route.ts`
- `src/app/api/media/route.ts`
- `src/app/api/knowledge/route.ts`
- All corresponding view components

---

### 1.2 Notifications PUT Fix (Priority: MEDIUM)

**Problem:** The `/api/notifications` route supports GET (list) and PUT (mark read), but the PUT implementation may not properly validate that the notification belongs to the authenticated user.

**Proposed Implementation:**
- Add ownership validation on PUT: verify `notification.userId === session.user.id`
- Add batch mark-read support: `PUT /api/notifications` with `{ ids: string[] }` body
- Add `DELETE /api/notifications` for clearing notifications
- Add `PUT /api/notifications/read-all` for mark-all-read

**Files to modify:**
- `src/app/api/notifications/route.ts`
- `src/components/layout/notification-center.tsx`

---

### 1.3 Session Validation on Logout (Priority: MEDIUM)

**Problem:** The logout endpoint (`/api/auth/logout`) deletes sessions by token but does not validate that the token is valid before deletion. An invalid token silently succeeds.

**Current State:**
```typescript
export async function logoutUser(token: string) {
  await db.session.deleteMany({ where: { token } });
}
```

**Proposed Implementation:**
- Validate session exists before deletion
- Return appropriate error if token not found
- Clear client-side state (`bh_token` from localStorage, Zustand reset)
- Add audit log entry for logout action

**Files to modify:**
- `src/lib/auth.ts` — `logoutUser()` function
- `src/app/api/auth/logout/route.ts` — enhanced response
- `src/app/page.tsx` — client-side cleanup on logout

---

### 1.4 Resource Workspace Scoping (Priority: HIGH)

**Problem:** While the RBAC system is workspace-aware, several API routes query resources by `userId` directly without filtering by `workspaceId`. In a multi-workspace scenario, users could see resources from other workspaces.

**Current State:**
- Businesses: filtered by `userId` (not workspaceId)
- Pages: filtered by `userId`
- Chatbots: filtered by `userId`
- Media: filtered by `userId`

**Proposed Implementation:**
- All resource queries should filter by `workspaceId` from session context
- Update Prisma queries: `where: { userId, workspaceId }`
- Add workspaceId to all resource creation operations
- Ensure dashboard stats are workspace-scoped

**Files to modify:**
- All API routes in `src/app/api/` (businesses, assistant, pages, chatbots, media, knowledge, dashboard)
- `src/lib/types.ts` — update DashboardStats interface

---

## 2. Database Improvements

### 2.1 PostgreSQL Migration (Priority: HIGH)

**Problem:** SQLite is single-writer and cannot support concurrent connections. Production deployment requires PostgreSQL for concurrent writes, connection pooling, full-text search, and JSONB.

**Migration Plan:**
1. Add `pg` dependency to package.json
2. Update `schema.prisma`: change `provider = "sqlite"` to `provider = "postgresql"`
3. Add `@db.Text` for long string fields
4. Add `@db.Json` for metadata fields
5. Create migration: `prisma migrate dev --name postgres-migration`
6. Update `DATABASE_URL` environment variable
7. Create seed script for development data
8. Test all 16 models with PostgreSQL types

**Files to modify:**
- `prisma/schema.prisma` — provider and type annotations
- `src/lib/db.ts` — connection configuration
- `package.json` — add `pg` dependency
- New: `prisma/seed.ts`

---

### 2.2 Form and FormSubmission Models (Priority: MEDIUM)

**Problem:** The billing plan mentions "Form builder" for Growth and Enterprise tiers, but no form models exist in the schema.

**Proposed Schema:**
```prisma
model Form {
  id          String   @id @default(cuid())
  name        String
  description String?
  fields      String   @default("[]")  // JSON: [{type, label, required, options}]
  isEnabled   Boolean  @default(true)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  workspaceId String
  workspace   Workspace @relation(fields: [workspaceId], references: [id], onDelete: Cascade)
  pageId      String?
  page        Page?    @relation(fields: [pageId], references: [id], onDelete: SetNull)
  submissions FormSubmission[]
}

model FormSubmission {
  id          String   @id @default(cuid())
  data        String   // JSON: {field1: value1, field2: value2}
  createdAt   DateTime @default(now())

  formId      String
  form        Form     @relation(fields: [formId], references: [id], onDelete: Cascade)
}
```

---

### 2.3 Page Slug and Publish Fields (Priority: HIGH)

**Problem:** The Page (Document) model lacks `slug` and `publishedAt` fields needed for public page serving and URL generation.

**Proposed Schema Additions:**
```prisma
model Document {
  // existing fields...
  slug         String   @unique  // URL-safe identifier
  isPublished  Boolean  @default(false)
  publishedAt  DateTime?
  seoTitle     String?
  seoDescription String?
}
```

**Files to modify:**
- `prisma/schema.prisma` — Document model
- `src/lib/types.ts` — WebsitePage interface
- `src/app/api/pages/route.ts` — slug generation on create
- `src/app/api/pages/[id]/route.ts` — publish/unpublish actions
- `src/components/pages/pages-view.tsx` — publish toggle UI

---

### 2.4 Chatbot Widget Config Fields (Priority: MEDIUM)

**Problem:** The Chatbot (Agent) model lacks fields needed for the embeddable chat widget: primary color, position, and welcome message.

**Proposed Schema Additions:**
```prisma
model Agent {
  // existing fields...
  welcomeMessage   String  @default("Hello! How can I help you?")
  widgetColor     String  @default("#10b981")
  widgetPosition  String  @default("bottom-right")
  isWidgetEnabled Boolean @default(false)
}
```

---

## 3. Workspace Improvements

### 3.1 Multi-Workspace Switching UI (Priority: MEDIUM)

**Problem:** Users can only belong to one workspace (the auto-created default). The schema supports multiple workspaces via `WorkspaceMember`, but there is no UI for switching.

**Proposed Implementation:**
- Workspace switcher dropdown in AppHeader (next to user avatar)
- Store current workspace selection in Zustand
- Re-fetch all data on workspace switch
- Workspace creation flow for new workspaces
- Workspace settings page (name, slug, image, plan)

**Files to create/modify:**
- New: `src/components/workspace/workspace-switcher.tsx`
- New: `src/app/api/workspaces/route.ts` (list, create)
- `src/components/layout/app-header.tsx` — add workspace switcher
- `src/lib/store.ts` — add `switchWorkspace()` action
- `src/app/page.tsx` — re-fetch data on workspace change

---

### 3.2 Invitation and Role-Change API Endpoints (Priority: HIGH)

**Problem:** The Invitation model exists in the schema but no API endpoints handle the invitation workflow.

**Proposed Endpoints:**
```
POST   /api/workspaces/invitations               → Create invitation
GET    /api/workspaces/invitations               → List pending invitations
POST   /api/workspaces/invitations/:id/accept     → Accept invitation
POST   /api/workspaces/invitations/:id/revoke     → Revoke invitation
PUT    /api/workspaces/members/:id/role            → Change member role
DELETE /api/workspaces/members/:id                 → Remove member
```

**Files to create:**
- `src/app/api/workspaces/invitations/route.ts`
- `src/app/api/workspaces/invitations/[id]/route.ts`
- `src/app/api/workspaces/members/[id]/route.ts`

---

### 3.3 Workspace Member Management (Priority: MEDIUM)

**Problem:** No UI for viewing, inviting, or managing workspace members.

**Proposed Implementation:**
- Members table in Settings or dedicated Workspace section
- Invite member modal (email + role selection)
- Role change dropdown (respecting `canManageRole()` hierarchy)
- Remove member confirmation dialog
- Member list shows: name, email, role (with badge), join date, last active

**Files to create/modify:**
- New: `src/components/settings/members-tab.tsx`
- `src/components/settings/settings-view.tsx` — add Members tab
- API endpoints from 3.2

---

## 4. Priority-Ordered Recommendations

### Phase 2 — Core (Must Have)

| # | Task | Priority | Effort | Impact |
|---|------|----------|--------|--------|
| 1 | Resource workspace scoping | HIGH | 2 days | Data isolation for multi-workspace |
| 2 | PostgreSQL migration | HIGH | 3 days | Production scalability |
| 3 | Page slug/publish fields | HIGH | 1 day | Public page serving |
| 4 | Pagination for all list endpoints | HIGH | 2 days | Performance at scale |
| 5 | Invitation/role-change API endpoints | HIGH | 2 days | Team collaboration |
| 6 | Session validation on logout | MEDIUM | 0.5 days | Security hardening |

### Phase 2 — Enhanced (Should Have)

| # | Task | Priority | Effort | Impact |
|---|------|----------|--------|--------|
| 7 | Notifications PUT fix + batch read | MEDIUM | 1 day | UX improvement |
| 8 | Workspace member management UI | MEDIUM | 2 days | Team collaboration |
| 9 | Multi-workspace switching UI | MEDIUM | 2 days | Multi-tenant support |
| 10 | Chatbot widget config fields | MEDIUM | 1 day | Chatbot embeddability |
| 11 | Form and FormSubmission models | MEDIUM | 2 days | Lead generation feature |

### Phase 2 — Cleanup (Nice to Have)

| # | Task | Priority | Effort | Impact |
|---|------|----------|--------|--------|
| 12 | Prisma schema model rename (align frontend/backend) | LOW | 3 days | Naming consistency |
| 13 | Permission action rename (align with BusinessHub terms) | LOW | 2 days | Naming consistency |
| 14 | Remove deprecated type/constant aliases | LOW | 1 day | Code cleanliness |
| 15 | Test infrastructure (Vitest + Testing Library) | LOW | 3 days | Long-term maintainability |
| 16 | Hidden module cleanup (remove or re-enable) | LOW | 1 day | Bundle size reduction |

### Total Estimated Effort

| Category | Days |
|----------|-------|
| Phase 2 — Core | 10.5 days |
| Phase 2 — Enhanced | 8 days |
| Phase 2 — Cleanup | 10 days |
| **Total** | **28.5 days** |

---

## 5. Risk Assessment

| Risk | Likelihood | Impact | Mitigation |
|------|-----------|--------|-----------|
| PostgreSQL migration breaks existing data | Medium | High | Migration script with rollback; test on staging first |
| Workspace scoping reveals hidden bugs | Medium | Medium | Thorough testing of all API routes after change |
| Schema rename causes Prisma migration issues | Medium | Medium | Use Prisma rename feature; backup DB first |
| Removing deprecated aliases breaks internal code | Low | Low | Grep for all usages before removal |
| Hidden module removal breaks command palette | Low | Low | Remove from command palette index first |

---

## 6. Success Criteria for Phase 2

- [ ] All API routes filter by `workspaceId` (not just `userId`)
- [ ] PostgreSQL running in production with zero data loss
- [ ] Pages can be published with unique slugs
- [ ] All list endpoints support pagination
- [ ] Users can invite members and change roles
- [ ] Logout validates session before deletion
- [ ] Notifications support batch mark-read
- [ ] Workspace switcher functional in header
- [ ] Form models added to schema
- [ ] Chatbot widget configuration fields added
- [ ] Test infrastructure established with at least 10 unit tests
