# Phase 29 — AI Infrastructure Audit Report
**Task ID:** 1  
**Date:** 2025-07-14  
**Scope:** Full audit of AI infrastructure codebase — schema, API routes, providers, hardcoded models, capability routing

---

## Table of Contents
1. [Schema Analysis (prisma/schema.prisma)](#1-schema-analysis)
2. [Provider Registry (providers.ts)](#2-provider-registry)
3. [Defaults API (defaults/route.ts)](#3-defaults-api)
4. [Providers API (providers/route.ts)](#4-providers-api)
5. [Models API (models/route.ts)](#5-models-api)
6. [AI Infra View Component (ai-infra-view.tsx)](#6-ai-infra-view-component)
7. [Types & Constants (types.ts, constants.ts)](#7-types--constants)
8. [Chat API — Model Selection (ai/chat/route.ts)](#8-chat-api)
9. [Image Generation API (media/route.ts)](#9-image-generation-api)
10. [Widget Chat API (widget/[id]/chat/route.ts)](#10-widget-chat-api)
11. [Assistant Messages API (assistant/[id]/messages/route.ts)](#11-assistant-messages-api)
12. [Additional Routes with Hardcoded Models](#12-additional-routes)
13. [Codebase-Wide Search Results](#13-codebase-wide-searches)
14. [Summary of Findings & Gap Analysis](#14-summary)

---

## 1. Schema Analysis
**File:** `prisma/schema.prisma` (586 lines)

### AiProvider Table (lines 409–440)
- Fields: `id`, `workspaceId`, `name`, `provider` (enum: openai, anthropic, google-gemini, xai, deepseek, groq, mistral, cohere, ollama, lm-studio, azure-openai, aws-bedrock, together, fireworks, cerebras, openrouter, openai-compatible), `apiKey` (encrypted), `baseUrl`, `selectedModel`, `isActive`, `models` (JSON cached list)
- **Capability flags (provider-level):** `streamingSupport`, `visionSupport`, `embeddingSupport`, `audioSupport`, `imageGenSupport`, `videoGenSupport`, `reasoningSupport` — all Boolean
- Azure/AWS fields: `organizationId`, `projectId`, `region`
- Config: `timeout` (30s default), `retryCount` (3 default)
- Health: `status`, `lastTestAt`, `lastTestResult`, `lastError`
- Has relation `models_registry` → `AiDiscoveredModel[]`

### AiDiscoveredModel Table (lines 442–479)
- Fields: `id`, `workspaceId`, `providerId`, `providerType`, `modelId`, `modelName`
- **Pricing:** `contextWindow`, `inputCost`, `outputCost`, `maxOutputTokens`
- **Capability flags (model-level):** `visionSupport`, `functionCalling`, `reasoning`, `streaming`, `jsonSupport`, `imageSupport`, `videoSupport`, `audioSupport`, `embeddingSupport`
- **Status/Health:** `providerStatus` (available/unavailable/deprecated/disabled/preview/beta/private), `health` (healthy/slow/offline/deprecated/unknown), `lastTestedAt`, `latencyMs`, `providerVerified`
- **User flags:** `isFavorite`, `isEnabled`, `isDefault`
- **Status:** `status` (active/disabled/deprecated)
- Unique constraint: `@@unique([providerId, modelId])`

### AiRoutingRule Table (lines 507–523)
- Fields: `id`, `workspaceId`, `name`, `useCase` (chat/reasoning/coding/writing/research/vision/image/video/audio/embeddings/moderation/employees/workflows)
- Routing: `providerId`, `modelId`, `priority` (lower = higher), `fallbackProviderId`, `fallbackModelId`
- `isActive` boolean
- Unique constraint: `@@unique([workspaceId, useCase])`

### AiDefaultModel Table (lines 525–535)
- Fields: `id`, `workspaceId`, `useCase` (same enum as routing), `providerId`, `modelId`
- Unique constraint: `@@unique([workspaceId, useCase])`
- **No fallback field** — this is a single-model default

### AiUsageLog Table (lines 481–505)
- Tracks: `providerId`, `providerType`, `modelId`, `requestType` (chat/embedding/image/video/audio/moderation), token counts, cost, duration, success
- **No useCase field** — cannot correlate usage with use-case routing decisions

### AiWorkspaceLimit Table (lines 537–552)
- Budget/token/request limits at workspace, daily, per-user, per-project, per-agent level

### AiHealthCheck Table (lines 554–573)
- Per-provider health: status, consecutive failures, avg latency, uptime %, rate limits, quota

### Other Relevant Schema Notes
- **Chat model** (line 106): `model String @default("openai/gpt-4o-mini")` — **HARDCODED default in schema**
- **Agent model** (line 198): `model String @default("openai/gpt-4o-mini")` — **HARDCODED default in schema**

---

## 2. Provider Registry
**File:** `src/lib/ai-infra/providers.ts` (291 lines)

### ProviderDefinition Interface (lines 8–29)
```typescript
interface ProviderDefinition {
  id: string;
  name: string;
  description: string;
  color: string;
  defaultBaseUrl: string;
  modelsEndpoint: string;
  category: 'cloud' | 'local' | 'aws' | 'azure';
  supportsCustomBaseUrl: boolean;
  needsOrgId: boolean;
  needsProjectId: boolean;
  needsRegion: boolean;
  defaultCapabilities: {
    streaming: boolean;
    vision: boolean;
    embedding: boolean;
    audio: boolean;
    imageGen: boolean;
    videoGen: boolean;
    reasoning: boolean;
  };
}
```

### PROVIDERS Constant (lines 31–270)
17 providers defined:
| ID | Name | Category | Vision | Reasoning | Image Gen | Embedding |
|---|---|---|---|---|---|---|
| openai | OpenAI | cloud | ✅ | ✅ | ✅ | ✅ |
| openrouter | OpenRouter | cloud | ✅ | ✅ | ❌ | ❌ |
| anthropic | Anthropic | cloud | ✅ | ✅ | ❌ | ❌ |
| google-gemini | Google Gemini | cloud | ✅ | ✅ | ✅ | ✅ |
| xai | xAI | cloud | ✅ | ✅ | ❌ | ❌ |
| deepseek | DeepSeek | cloud | ❌ | ✅ | ❌ | ✅ |
| groq | Groq | cloud | ✅ | ❌ | ❌ | ❌ |
| mistral | Mistral AI | cloud | ✅ | ✅ | ❌ | ✅ |
| cohere | Cohere | cloud | ✅ | ❌ | ❌ | ✅ |
| ollama | Ollama (Local) | local | ✅ | ❌ | ❌ | ✅ |
| lm-studio | LM Studio (Local) | local | ❌ | ❌ | ❌ | ❌ |
| azure-openai | Azure OpenAI | azure | ✅ | ✅ | ✅ | ✅ |
| aws-bedrock | AWS Bedrock | aws | ✅ | ✅ | ✅ | ✅ |
| together-ai | Together AI | cloud | ✅ | ✅ | ✅ | ✅ |
| fireworks-ai | Fireworks AI | cloud | ✅ | ✅ | ✅ | ❌ |
| cerebras | Cerebras | cloud | ❌ | ❌ | ❌ | ❌ |
| openai-compatible | Custom | cloud | ❌ | ❌ | ❌ | ❌ |

### USE_CASES Constant (lines 274–288)
13 use cases defined:
`chat`, `reasoning`, `coding`, `writing`, `research`, `vision`, `image`, `video`, `audio`, `embeddings`, `moderation`, `employees`, `workflows`

**Hardcoded model names:** None in this file.
**Hardcoded provider references:** None — uses the PROVIDERS registry.
**Capability-based routing logic:** None — this file only defines metadata.

---

## 3. Defaults API
**File:** `src/app/api/ai-infra/defaults/route.ts` (108 lines)

### GET Handler
- Reads all `AiDefaultModel` records for the session's workspace
- Returns `{ defaults: [...] }`

### PUT Handler
- Accepts: `{ useCase, providerId, modelId }`
- Validates useCase against `USE_CASES` from providers.ts
- Validates modelId exists, is enabled (`isEnabled: true`), and belongs to workspace
- Upserts into `AiDefaultModel` (one per workspace+useCase)
- Manages `isDefault` flag on `AiDiscoveredModel` records
- Logs audit event

**Hardcoded model names:** None.
**Capability-based routing logic:** None — pure CRUD.

---

## 4. Providers API
**File:** `src/app/api/ai-infra/providers/route.ts` (842 lines)

### Constants (lines 1–55)
- `VALID_PROVIDERS`: 17 provider types (same as providers.ts)
- `PROVIDER_DEFAULTS`: hardcoded base URLs per provider type (duplicates providers.ts)
- `MAX_PROVIDERS_PER_WORKSPACE`: 50

### GET Handler (lines 170–300)
- Filtering: `provider`, `status`, `isActive`, `search`, `sortBy`, `sortOrder`, `page`, `limit`, `includeUsage`
- Includes model count via `_count: { models_registry: true }`
- Optional usage stats from `AiUsageLog` aggregation
- Optional health check status from `AiHealthCheck`
- Returns paginated `{ providers, total, page, limit }`

### Other Handlers
- **POST** (create provider): validates provider type, API key, baseUrl, capabilities, creates AiProvider
- **PUT** (update provider): full update with capability flags
- **DELETE**: removes provider and cascades to models_registry

**Hardcoded model names:** None.
**Hardcoded provider references:** Base URLs are duplicated in both `providers.ts` and this file.

---

## 5. Models API
**File:** `src/app/api/ai-infra/models/route.ts` (595 lines)

### formatModel Function (lines 36–81)
```typescript
function formatModel(m: Record<string, unknown>) {
  return {
    id, workspaceId, providerId, providerType, modelId, modelName,
    contextWindow, inputCost, outputCost, maxOutputTokens,
    capabilities: {
      vision, functionCalling, reasoning, streaming, json,
      image, video, audio, embedding,
    },
    isFavorite, isEnabled, isDefault, status, providerStatus,
    health, providerVerified, lastTestedAt, latencyMs,
    provider: { id, name, providerType, status, isActive },
  };
}
```

### GET Handler
- Filtering: `providerId`, `providerType`, `status`, `isEnabled`, `isFavorite`, `vision`, `reasoning`, `functionCalling`, `search`
- Supports capability-based filtering via query params (`?vision=true&reasoning=true`)
- **This is the ONLY place where capability-based model filtering exists** — but only for listing, not for runtime selection

**Hardcoded model names:** None.
**Capability-based routing logic:** Filtering only, no runtime selection.

---

## 6. AI Infra View Component
**File:** `src/components/ai-infra/ai-infra-view.tsx` (2106 lines)

### Component Structure (lines 1–200)
- **TabId type**: `'providers' | 'models' | 'defaults' | 'usage' | 'routing' | 'credentials' | 'limits' | 'logs' | 'health'` (9 tabs)
- **ProviderRecord** (line 56): provider data with modelCount, test latency, defaultModel
- **ModelRecord** (line 76): model data with full `capabilities` object (vision, functionCalling, reasoning, streaming, json, image, video, audio, embedding)
- **RoutingRule** (line 136): useCase, primaryModel, fallbackModel, priority, active
- **LimitsConfig** (line 146): comprehensive budget/token/request limits
- **LogEntry** (line 159): usage log with provider, model, type, tokens, cost, duration, success
- **HealthStatus** (line 173): provider health with uptime, latency, consecutive failures
- **UseCaseDefault** (line 185): useCase, modelId, providerId
- **SyncReport** (line 191): model sync/refresh results

The component is a comprehensive 2106-line admin interface for managing the entire AI infrastructure.

**Hardcoded model names:** None detected in first 200 lines.

---

## 7. Types & Constants
### types.ts
**File:** `src/lib/types.ts` (334 lines)

### AI_MODELS Constant (lines 208–287) — ⚠️ **DEPRECATED BUT STILL IN USE**
```typescript
/**
 * @deprecated This hardcoded list will be removed in a future version.
 * The AI Infrastructure Center (/api/ai-infra) is the source of truth for model lists.
 * Components should fetch models from /api/ai-infra/models?isEnabled=true instead.
 */
export const AI_MODELS: AIModel[] = [
  { id: 'openai/gpt-4o-mini', name: 'GPT-4o Mini', ... },
  { id: 'openai/gpt-4o', name: 'GPT-4o', ... },
  { id: 'anthropic/claude-sonnet-4', name: 'Claude Sonnet 4', ... },
  { id: 'anthropic/claude-3.5-haiku', name: 'Claude 3.5 Haiku', ... },
  { id: 'google/gemini-2.5-flash', name: 'Gemini 2.5 Flash', ... },
  { id: 'google/gemini-2.5-pro', name: 'Gemini 2.5 Pro', ... },
  { id: 'meta-llama/llama-4-maverick', name: 'Llama 4 Maverick', ... },
  { id: 'deepseek/deepseek-chat', name: 'DeepSeek V3', ... },
];
```

**Still consumed by 3 components:**
1. `src/components/conversations/nova-chat.tsx` — model selector in chat UI
2. `src/components/platform-admin/platform-admin-view.tsx` — default model selector
3. `src/components/chatbots/chatbots-view.tsx` — chatbot model selector

### constants.ts
**File:** `src/lib/constants.ts` (130 lines)

### CHATBOT_TEMPLATES (lines 107–117) — ⚠️ **HARDCODED MODELS**
```typescript
export const CHATBOT_TEMPLATES = [
  { ..., model: 'anthropic/claude-sonnet-4', ... },  // research-assistant
  { ..., model: 'anthropic/claude-sonnet-4', ... },  // code-reviewer
  { ..., model: 'openai/gpt-4o', ... },              // content-writer
  { ..., model: 'openai/gpt-4o', ... },              // data-analyst
  { ..., model: 'openai/gpt-4o-mini', ... },         // support-bot
  { ..., model: 'openai/gpt-4o-mini', ... },         // translator
];
```

---

## 8. Chat API — Model Selection
**File:** `src/app/api/ai/chat/route.ts` (423 lines)

### SUPPORTED_MODELS (lines 7–22) — ⚠️ **HARDCODED ALLOWLIST**
```typescript
const SUPPORTED_MODELS = [
  'openai/gpt-4o-mini',
  'openai/gpt-4o',
  'openai/gpt-4.1-mini',
  'openai/gpt-4.1-nano',
  'anthropic/claude-3.5-sonnet',
  'anthropic/claude-3-haiku',
  'anthropic/claude-sonnet-4',
  'google/gemini-2.0-flash',
  'google/gemini-2.5-flash',
  'google/gemini-2.5-flash-preview',
  'google/gemini-2.5-pro',
  'deepseek/deepseek-chat',
  'deepseek/deepseek-reasoner',
  'meta-llama/llama-4-maverick',
] as const;
```

### Model Selection Logic (lines 319–325)
```typescript
const defaultModelStr = await getPlatformSetting('default_model');
const defaultModel =
  defaultModelStr && isValidModel(defaultModelStr)
    ? defaultModelStr
    : 'openai/gpt-4o-mini';  // ⚠️ HARDCODED FALLBACK
const model = requestedModel && isValidModel(requestedModel) ? requestedModel : defaultModel;
```

### Provider Selection Logic (lines 352–375)
```typescript
const openrouter = await isOpenRouterEnabled();
if (openrouter.enabled) {
  // Use OpenRouter with platform-level API key
} else {
  // Use ZAI SDK
}
```

**Issues:**
1. Models are validated against a **hardcoded allowlist** — not against the AI infra system
2. Default model falls back to `'openai/gpt-4o-mini'` even though the infra system has workspace-specific defaults
3. Provider selection is a **binary OpenRouter vs ZAI SDK** toggle — does not use the AiProvider/AiDefaultModel/AiRoutingRule system at all
4. No capability-based routing — a vision request would use the same model as a text request
5. No workspace-scoped provider resolution — uses platform-level settings only

---

## 9. Image Generation API
**File:** `src/app/api/media/route.ts` (75 lines)

### Model Selection
```typescript
const response = await zai.images.generations.create({
  prompt: `${prompt}, ${style || 'realistic'} style, high quality`,
  size: '1024x1024',
});
```

**Issues:**
1. **No model selection at all** — relies entirely on ZAI SDK's default image model
2. Does not use the AI infra system for image generation
3. No capability check for `imageGenSupport`
4. No workspace-specific image model default
5. No AiDefaultModel or AiRoutingRule lookup for `useCase: 'image'`

---

## 10. Widget Chat API
**File:** `src/app/api/widget/[id]/chat/route.ts` (280 lines)

### Model Selection (line 191)
```typescript
const modelToUse = agent.model || 'openai/gpt-4o-mini';  // ⚠️ HARDCODED FALLBACK
```

### Provider Selection (lines 189–218)
```typescript
const openrouter = await isOpenRouterEnabled();
if (openrouter.enabled) {
  // Use OpenRouter
} else {
  // Use ZAI SDK
}
```

**Issues:**
1. Falls back to `'openai/gpt-4o-mini'` — does not check AiDefaultModel for `useCase: 'employees'`
2. Uses the same binary OpenRouter vs ZAI SDK toggle
3. Agent's `model` field comes from DB (could be user-selected) but defaults to schema default `'openai/gpt-4o-mini'`
4. No workspace-scoped provider resolution
5. No routing rule fallback if the selected model fails

---

## 11. Assistant Messages API
**File:** `src/app/api/assistant/[id]/messages/route.ts` (97 lines)

### Model Selection (lines 38–39)
```typescript
const result = await zai.chat.completions.create({
  model: model || 'openai/gpt-4o-mini',  // ⚠️ HARDCODED FALLBACK
  ...
});
```

### Message Save (line 72)
```typescript
await db.message.create({
  data: { chatId: id, role: 'assistant', content: aiContent, model: model || 'openai/gpt-4o-mini' },
});
```

**Issues:**
1. Falls back to `'openai/gpt-4o-mini'`
2. **Always uses ZAI SDK** — no OpenRouter toggle (inconsistent with ai/chat/route.ts and widget)
3. No workspace-scoped provider resolution
4. No AiDefaultModel lookup
5. No routing rule support

---

## 12. Additional Routes with Hardcoded Models

### Assistant Creation (src/app/api/assistant/route.ts, line 47)
```typescript
model: model || 'openai/gpt-4o-mini',  // New chat default model
```

### Chatbot Creation (src/app/api/chatbots/route.ts, line 50)
```typescript
model: model || 'openai/gpt-4o-mini',  // New chatbot default model
```

### Zustand Store (src/lib/store.ts, line 71)
```typescript
currentModel: 'openai/gpt-4o-mini',  // Global store default
```

### Workflow Templates (src/components/workflows/workflows-view.tsx)
Multiple workflow template nodes hardcode `model: 'gpt-4o'` (lines 131, 152, 206, 277, 455, 556)
Workflow model selector also hardcodes `<SelectItem value="gpt-4o">GPT-4o</SelectItem>` (line 1121)

### Knowledge View (src/components/knowledge/knowledge-view.tsx, line 210)
```typescript
model: 'openai/gpt-4o-mini',  // Knowledge base AI chat
```

### Pages View (src/components/pages/pages-view.tsx, line 349)
```typescript
model: 'openai/gpt-4o-mini',  // Page generation
```

### Chatbots View (src/components/chatbots/chatbots-view.tsx, lines 62, 137)
```typescript
const [model, setModel] = useState('openai/gpt-4o-mini');
setModel('openai/gpt-4o-mini');  // reset on new chatbot
```

### API Keys View (src/components/apikeys/api-keys-view.tsx, lines 611, 623, 648, 665)
Example curl/JS code uses `model: 'gpt-4o-mini'` in documentation strings

### Activity View (src/components/activity/activity-view.tsx, lines 251, 605)
Mock/demo data uses `model: 'gpt-4o-mini'`

### Platform Admin (src/components/platform-admin/platform-admin-view.tsx, line 513)
Default model selector: `value={settings.default_model || 'openai/gpt-4o-mini'}`
Also uses `AI_MODELS` for the dropdown options

---

## 13. Codebase-Wide Search Results

### Pattern: `gpt-4` in src/
**16 files matched:**
| File | Type | Lines | Nature |
|---|---|---|---|
| `src/lib/types.ts` | Constant | 224,232 | AI_MODELS list (deprecated) |
| `src/lib/store.ts` | Store default | 71 | currentModel default |
| `src/lib/constants.ts` | Template | 110,111,112,113 | Chatbot template models |
| `src/lib/ai-infra/model-fetcher.ts` | Logic | 85,101,159 | Capability heuristic detection |
| `src/app/api/ai/chat/route.ts` | Allowlist | 8,9,323 | SUPPORTED_MODELS + fallback |
| `src/app/api/assistant/route.ts` | Fallback | 47 | Chat creation default |
| `src/app/api/assistant/[id]/messages/route.ts` | Fallback | 39,72 | Message creation default |
| `src/app/api/chatbots/route.ts` | Fallback | 50 | Chatbot creation default |
| `src/app/api/widget/[id]/chat/route.ts` | Fallback | 191 | Widget chat fallback |
| `src/components/conversations/nova-chat.tsx` | Via AI_MODELS | — | Model selector |
| `src/components/chatbots/chatbots-view.tsx` | Direct + AI_MODELS | 62,137,307 | Model state + selector |
| `src/components/workflows/workflows-view.tsx` | Template nodes | 131,152,206,277,455,556,1121 | Workflow model configs |
| `src/components/knowledge/knowledge-view.tsx` | Direct | 210 | Knowledge AI call |
| `src/components/pages/pages-view.tsx` | Direct | 349 | Page generation |
| `src/components/platform-admin/platform-admin-view.tsx` | Via AI_MODELS | 513,516 | Admin settings |
| `src/components/activity/activity-view.tsx` | Mock data | 251,605 | Demo data |
| `src/components/apikeys/api-keys-view.tsx` | Docs | 611,623,648,665 | Example code |

### Pattern: `claude` in src/
**5 files matched:**
| File | Nature |
|---|---|
| `src/lib/types.ts` | AI_MODELS (claude-sonnet-4, claude-3.5-haiku) |
| `src/lib/constants.ts` | Chatbot templates (claude-sonnet-4) |
| `src/lib/ai-infra/model-fetcher.ts` | Vision heuristic detection |
| `src/app/api/ai/chat/route.ts` | SUPPORTED_MODELS allowlist |
| `src/components/workflows/workflows-view.tsx` | Workflow node models |

### Pattern: `gemini` in src/
**6 files matched:**
| File | Nature |
|---|---|
| `src/lib/types.ts` | AI_MODELS (gemini-2.5-flash, gemini-2.5-pro) |
| `src/lib/ai-infra/providers.ts` | Provider registry (google-gemini) |
| `src/lib/ai-infra/model-fetcher.ts` | Vision heuristic + Gemini fetcher |
| `src/app/api/ai/chat/route.ts` | SUPPORTED_MODELS allowlist |
| `src/app/api/ai-infra/providers/route.ts` | Provider list + baseUrl |
| `src/components/workflows/workflows-view.tsx` | Workflow node models |

### Pattern: `deepseek` in src/
**5 files matched:**
| File | Nature |
|---|---|
| `src/lib/types.ts` | AI_MODELS (deepseek-chat) |
| `src/lib/ai-infra/providers.ts` | Provider registry |
| `src/lib/ai-infra/model-fetcher.ts` | Vision/reasoning heuristics |
| `src/app/api/ai/chat/route.ts` | SUPPORTED_MODELS allowlist |
| `src/app/api/ai-infra/providers/route.ts` | Provider list + baseUrl |

### Pattern: `model.*=.*"` in src/app/api/
**No matches** (the single-quote versions were matched instead)

### Pattern: `AI_MODELS` in src/
**4 files matched:**
| File | Usage |
|---|---|
| `src/lib/types.ts` | Definition (deprecated) |
| `src/components/conversations/nova-chat.tsx` | Model selector dropdown, model name display |
| `src/components/platform-admin/platform-admin-view.tsx` | Default model dropdown in admin |
| `src/components/chatbots/chatbots-view.tsx` | Chatbot model selector dropdown |

### Pattern: `isOpenRouter` in src/
**4 files matched:**
| File | Nature |
|---|---|
| `src/lib/platform-settings.ts` | Definition of isOpenRouterEnabled() |
| `src/app/api/ai/chat/route.ts` | Provider toggle for main chat |
| `src/app/api/widget/[id]/chat/route.ts` | Provider toggle for widget chat |
| `worklog.md` | Reference only |

### Pattern: `hardcoded|hardcode|HARDCODE` in src/
**1 file matched:**
| File | Nature |
|---|---|
| `src/lib/types.ts` | The `@deprecated` comment on AI_MODELS says "This hardcoded list will be removed" |

---

## 14. Summary of Findings & Gap Analysis

### ✅ What's Working Well (AI Infra System)
1. **Comprehensive schema**: AiProvider, AiDiscoveredModel, AiRoutingRule, AiDefaultModel, AiUsageLog, AiHealthCheck, AiWorkspaceLimit — all well-designed
2. **Model discovery**: Full provider-specific fetchers (OpenAI-compatible, Anthropic, Gemini, Ollama) with capability detection
3. **17-provider registry** with capability metadata
4. **13 use cases** defined for routing/defaults
5. **Admin UI**: 2106-line comprehensive ai-infra-view.tsx with 9 tabs
6. **Model capability flags**: Per-model vision, reasoning, function calling, streaming, json, image, video, audio, embedding
7. **Health checks, usage logging, rate limits, budgets** — all in place

### ⚠️ Critical Gap: Infra System Is NOT Connected to Runtime
The AI Infrastructure Center (schema + API + UI) is **fully built but completely disconnected** from the actual AI call paths:

1. **`/api/ai/chat/route.ts`** — Uses hardcoded `SUPPORTED_MODELS` allowlist + binary OpenRouter/ZAI toggle
2. **`/api/assistant/[id]/messages/route.ts`** — Uses ZAI SDK directly, no OpenRouter toggle, no infra lookup
3. **`/api/widget/[id]/chat/route.ts`** — Uses OpenRouter/ZAI toggle, no infra lookup
4. **`/api/media/route.ts`** — Uses ZAI SDK image generation, no infra lookup

### 📋 Complete Inventory of `'openai/gpt-4o-mini'` Hardcoded Fallbacks
| # | File | Line | Context |
|---|---|---|---|
| 1 | `prisma/schema.prisma` | 106 | Chat.model default |
| 2 | `prisma/schema.prisma` | 198 | Agent.model default |
| 3 | `src/app/api/ai/chat/route.ts` | 323 | Default model fallback |
| 4 | `src/app/api/assistant/route.ts` | 47 | New chat creation |
| 5 | `src/app/api/assistant/[id]/messages/route.ts` | 39, 72 | Message generation + save |
| 6 | `src/app/api/chatbots/route.ts` | 50 | New chatbot creation |
| 7 | `src/app/api/widget/[id]/chat/route.ts` | 191 | Widget chat fallback |
| 8 | `src/lib/store.ts` | 71 | Zustand store default |
| 9 | `src/lib/types.ts` | 224 | AI_MODELS list (entry 1) |
| 10 | `src/lib/constants.ts` | 113, 114 | Chatbot templates (support-bot, translator) |
| 11 | `src/components/chatbots/chatbots-view.tsx` | 62, 137 | Component state default + reset |
| 12 | `src/components/knowledge/knowledge-view.tsx` | 210 | Knowledge AI call |
| 13 | `src/components/pages/pages-view.tsx` | 349 | Page generation |
| 14 | `src/components/platform-admin/platform-admin-view.tsx` | 513 | Admin default model selector |

### 📋 Complete Inventory of Other Hardcoded Models
| Model | Files |
|---|---|
| `openai/gpt-4o` | types.ts, constants.ts (×2), workflows-view.tsx (×5 + select item) |
| `anthropic/claude-sonnet-4` | types.ts, constants.ts (×2), chat route allowlist |
| `anthropic/claude-3.5-sonnet` | chat route allowlist |
| `anthropic/claude-3-haiku` | chat route allowlist |
| `anthropic/claude-3.5-haiku` | types.ts |
| `google/gemini-2.5-flash` | types.ts, chat route allowlist |
| `google/gemini-2.5-pro` | types.ts, chat route allowlist |
| `google/gemini-2.0-flash` | chat route allowlist |
| `google/gemini-2.5-flash-preview` | chat route allowlist |
| `deepseek/deepseek-chat` | types.ts, chat route allowlist |
| `deepseek/deepseek-reasoner` | chat route allowlist |
| `meta-llama/llama-4-maverick` | types.ts, chat route allowlist |
| `openai/gpt-4.1-mini` | chat route allowlist |
| `openai/gpt-4.1-nano` | chat route allowlist |

### 🚫 Missing Capability-Based Routing
- **Zero runtime capability-based routing exists anywhere in the codebase**
- The `AiRoutingRule` and `AiDefaultModel` tables exist but are **never queried by any AI-calling route**
- The `AiRoutingRule` has `fallbackProviderId`/`fallbackModelId` but no route uses fallback logic
- No route checks `AiDiscoveredModel` capabilities (e.g., selecting a vision-capable model for image inputs)

### 🔌 Provider Resolution Is Fragmented
Three different provider resolution strategies exist:
1. **Binary OpenRouter toggle** (`isOpenRouterEnabled()` in platform-settings.ts) — used by ai/chat and widget chat
2. **ZAI SDK only** — used by assistant/messages and media routes
3. **AI Infra system** (AiProvider with API keys, base URLs) — used by NO runtime routes

### 📌 Recommendations for Next Phase
1. **Create a unified model resolution function** that:
   - Accepts a useCase and optional requested model
   - Checks `AiDefaultModel` for workspace-specific defaults
   - Falls back to `AiRoutingRule` if default not set
   - Resolves the provider's API key and base URL from `AiProvider`
   - Implements fallback logic from routing rules
2. **Replace all `SUPPORTED_MODELS` allowlists** with dynamic validation against `AiDiscoveredModel` (workspace-scoped, enabled models)
3. **Replace all `'openai/gpt-4o-mini'` fallbacks** with the unified resolver
4. **Migrate AI_MODELS consumers** (nova-chat, chatbots-view, platform-admin) to fetch from `/api/ai-infra/models`
5. **Add capability-aware model selection** (e.g., if request includes images, select a vision-capable model)
6. **Connect media/image generation** to the AI infra system (use `imageGenSupport` capability)
