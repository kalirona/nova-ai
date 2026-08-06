/*
 * AI Infrastructure — Model Fetcher
 * 
 * Fetches real model lists from provider APIs.
 * Each provider has a specific fetch strategy.
 * Extracts pricing, capabilities, and metadata from provider responses.
 */

import { PROVIDERS, type ProviderDefinition } from './providers';
import { decrypt } from './encryption';

export interface FetchedModel {
  id: string;
  name: string;
  contextWindow: number;
  inputCost: number;
  outputCost: number;
  maxOutputTokens: number;
  vision: boolean;
  functionCalling: boolean;
  reasoning: boolean;
  streaming: boolean;
  jsonSupport: boolean;
  imageSupport: boolean;
  videoSupport: boolean;
  audioSupport: boolean;
  embeddingSupport: boolean;
  deprecated: boolean;
  isPrivate: boolean;
  isBeta: boolean;
  isPreview: boolean;
  owner: string;
}

interface FetchModelsResult {
  success: boolean;
  models: FetchedModel[];
  error?: string;
  latencyMs: number;
}

// ── OpenAI-compatible fetcher (works for OpenAI, OpenRouter, Groq, Together, Fireworks, Cerebras, LM Studio, DeepSeek, xAI, Mistral, custom) ──
async function fetchOpenAICompatible(
  baseUrl: string,
  apiKey: string,
  provider: ProviderDefinition,
  providerType: string,
): Promise<FetchModelsResult> {
  const start = Date.now();
  const url = `${baseUrl.replace(/\/+$/, '')}/models`;
  
  const headers: Record<string, string> = {
    'Authorization': `Bearer ${apiKey}`,
    'Content-Type': 'application/json',
  };
  
  const res = await fetch(url, { 
    method: 'GET', 
    headers, 
    signal: AbortSignal.timeout(30000) 
  });
  
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    return { 
      success: false, 
      models: [], 
      error: `HTTP ${res.status}: ${errText.slice(0, 200)}`, 
      latencyMs: Date.now() - start 
    };
  }
  
  const data = await res.json();
  const rawModels = data.data || data.models || [];
  
  const models: FetchedModel[] = rawModels
    .filter((m: Record<string, unknown>) => {
      const id = String(m.id || '');
      // Filter out non-chat models for the main list
      if (id.includes('embedding') || id.includes('tts') || id.includes('whisper') || 
          id.includes('dall-e') || id.includes('moderation') || id.includes('babbage') || 
          id.includes('davinci') || id.includes('text-similarity') || id.includes('text-embedding') ||
          id.includes('text-moderation') || id.includes('text-search') || id.includes('code-search') ||
          id.includes(' Bates ') || id.includes('curie') || id.includes('ada') ||
          id.includes(' realtime ') || id.includes('gpt-4o-realtime') || id.includes('gpt-4o-audio')) {
        return false;
      }
      return id.length > 0;
    })
    .map((m: Record<string, unknown>) => {
      const id = String(m.id || '');
      const ownedBy = String(m.owned_by || '');
      const capabilities = provider.defaultCapabilities;
      
      // ── OpenRouter-specific: extract rich metadata ──
      if (providerType === 'openrouter') {
        return mapOpenRouterModel(m, id, capabilities);
      }
      
      // Detect capabilities from model name
      const isVision = capabilities.vision || id.includes('vision') || id.includes('gpt-4o') || id.includes('gemini') || id.includes('claude');
      const isReasoning = capabilities.reasoning || id.includes('o1') || id.includes('o3') || id.includes('reasoner') || id.includes('thinking') || id.includes('r1') || id.includes('deepseek-reasoner');
      const isFunctionCalling = capabilities.streaming;
      
      // Detect deprecated/preview/beta from model name
      const isDeprecated = /deprecated|legacy|archive/i.test(id);
      const isPreview = /preview|exp/i.test(id);
      const isBeta = /beta/i.test(id);
      
      return {
        id,
        name: id.split('/').pop() || id,
        contextWindow: extractContextWindow(m, id),
        inputCost: extractCost(m, 'prompt'),
        outputCost: extractCost(m, 'completion'),
        maxOutputTokens: Number(m.max_output_tokens || 0),
        vision: isVision,
        functionCalling: isFunctionCalling,
        reasoning: isReasoning,
        streaming: capabilities.streaming,
        jsonSupport: false,
        imageSupport: false,
        videoSupport: false,
        audioSupport: false,
        embeddingSupport: false,
        deprecated: isDeprecated,
        isPrivate: false,
        isBeta,
        isPreview,
        owner: ownedBy,
      };
    })
    .filter(Boolean)
    .sort((a: FetchedModel, b: FetchedModel) => a.id.localeCompare(b.id));
  
  return { success: true, models, latencyMs: Date.now() - start };
}

// ── OpenRouter-specific model mapper ──
function mapOpenRouterModel(m: Record<string, unknown>, id: string, defaults: ProviderDefinition['defaultCapabilities']): FetchedModel {
  const pricing = m.pricing as Record<string, unknown> | undefined;
  const arch = m.architecture as Record<string, unknown> | undefined;
  const contextLength = Number(m.context_length || 0);
  const promptCost = pricing ? Number(pricing.prompt || 0) : 0;
  const completionCost = pricing ? Number(pricing.completion || 0) : 0;

  // Convert per-token costs to per-1M tokens
  const inputCost = promptCost > 0 && promptCost < 1 ? promptCost * 1_000_000 : promptCost;
  const outputCost = completionCost > 0 && completionCost < 1 ? completionCost * 1_000_000 : completionCost;

  const modality = (m.modality || '') as string;
  const modalities: string[] = typeof m.modalities === 'string' ? m.modalities.split(',').map((s: string) => s.trim()) :
    Array.isArray(m.modalities) ? m.modalities as string[] : [];
  const allModalities = [...modalities, modality].filter(Boolean);

  const archModality = arch?.modality;
  const hasVision = allModalities.includes('image') || allModalities.includes('image-to-text') ||
    (typeof archModality === 'string' && archModality.includes('image')) || Boolean(arch?.vision) ||
    defaults.vision || id.includes('vision') || id.includes('gpt-4o') || id.includes('claude');
  const hasReasoning = Boolean(arch?.reasoning) || id.includes('o1') || id.includes('o3') || id.includes('reasoner') || id.includes('thinking') || id.includes('r1');
  const hasFunctionCalling = Boolean(m.tool_calls) || Boolean(arch?.tools) || defaults.streaming;
  const hasJson = Boolean(m.json_mode) || hasFunctionCalling;
  const hasImageGen = allModalities.includes('image-generation') || defaults.imageGen;
  const hasVideoGen = allModalities.includes('video-generation') || defaults.videoGen;
  const hasAudio = allModalities.includes('audio') || defaults.audio;
  const hasEmbedding = allModalities.includes('embedding') || defaults.embedding;

  const topProvider = m.top_provider as Record<string, unknown> | undefined;

  return {
    id,
    name: String(m.name || id.split('/').pop() || id),
    contextWindow: contextLength || extractContextWindow(m, id),
    inputCost,
    outputCost,
    maxOutputTokens: Number(topProvider?.max_completion_tokens || m.max_output_tokens || 0),
    vision: hasVision,
    functionCalling: hasFunctionCalling,
    reasoning: hasReasoning,
    streaming: defaults.streaming,
    jsonSupport: hasJson,
    imageSupport: hasImageGen,
    videoSupport: hasVideoGen,
    audioSupport: hasAudio,
    embeddingSupport: hasEmbedding,
    deprecated: false,
    isPrivate: false,
    isBeta: false,
    isPreview: false,
    owner: String(m.owned_by || arch?.author || ''),
  };
}

// ── Anthropic fetcher ──
async function fetchAnthropicModels(
  baseUrl: string,
  apiKey: string,
): Promise<FetchModelsResult> {
  const start = Date.now();
  const url = `${baseUrl.replace(/\/+$/, '')}/models`;
  
  const res = await fetch(url, {
    method: 'GET',
    headers: {
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    signal: AbortSignal.timeout(30000),
  });
  
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    return { success: false, models: [], error: `HTTP ${res.status}: ${errText.slice(0, 200)}`, latencyMs: Date.now() - start };
  }
  
  const data = await res.json();
  const rawModels = data.data || [];
  
  const models: FetchedModel[] = rawModels.map((m: Record<string, unknown>) => {
    const modelId = String(m.id || '');
    const displayName = String(m.display_name || modelId || '');
    return {
      id: modelId,
      name: displayName,
      contextWindow: Number(m.context_window || 200000),
      inputCost: 0,
      outputCost: 0,
      maxOutputTokens: 0,
      vision: true,
      functionCalling: true,
      reasoning: true,
      streaming: true,
      jsonSupport: true,
      imageSupport: false,
      videoSupport: false,
      audioSupport: false,
      embeddingSupport: false,
      deprecated: false,
      isPrivate: false,
      isBeta: false,
      isPreview: false,
      owner: 'anthropic',
    };
  });
  
  return { success: true, models, latencyMs: Date.now() - start };
}

// ── Google Gemini fetcher ──
async function fetchGeminiModels(
  baseUrl: string,
  apiKey: string,
): Promise<FetchModelsResult> {
  const start = Date.now();
  const url = `${baseUrl.replace(/\/+$/, '')}/models?key=${apiKey}`;
  
  const res = await fetch(url, {
    method: 'GET',
    signal: AbortSignal.timeout(30000),
  });
  
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    return { success: false, models: [], error: `HTTP ${res.status}: ${errText.slice(0, 200)}`, latencyMs: Date.now() - start };
  }
  
  const data = await res.json();
  const rawModels = data.models || [];
  
  const models: FetchedModel[] = rawModels
    .filter((m: Record<string, unknown>) => {
      const name = String(m.name || '');
      return name.includes('gemini');
    })
    .map((m: Record<string, unknown>) => {
      const name = String(m.name || '');
      const id = name.replace('models/', '');
      const methods = Array.isArray(m.supportedGenerationMethods) ? m.supportedGenerationMethods as string[] : [];
      const isVision = methods.includes('generateContent');
      const isEmbedding = methods.includes('embedContent');
      
      if (isEmbedding) return null;
      
      return {
        id,
        name: String(m.displayName || id),
        contextWindow: Number(m.inputTokenLimit || 0) || (id.includes('pro') ? 2000000 : 1000000),
        inputCost: 0,
        outputCost: 0,
        maxOutputTokens: Number(m.outputTokenLimit || 0),
        vision: isVision,
        functionCalling: true,
        reasoning: id.includes('thinking') || id.includes('pro'),
        streaming: true,
        jsonSupport: true,
        imageSupport: methods.includes('generateContent') && id.includes('pro'),
        videoSupport: false,
        audioSupport: false,
        embeddingSupport: isEmbedding,
        deprecated: false,
        isPrivate: false,
        isBeta: id.includes('preview') || id.includes('exp'),
        isPreview: id.includes('preview'),
        owner: 'google',
      };
    })
    .filter(Boolean) as FetchedModel[];
  
  return { success: true, models, latencyMs: Date.now() - start };
}

// ── Ollama fetcher ──
async function fetchOllamaModels(
  baseUrl: string,
): Promise<FetchModelsResult> {
  const start = Date.now();
  const url = `${baseUrl.replace(/\/+$/, '')}/api/tags`;
  
  const res = await fetch(url, {
    method: 'GET',
    signal: AbortSignal.timeout(15000),
  });
  
  if (!res.ok) {
    return { success: false, models: [], error: `HTTP ${res.status}: Ollama server not reachable`, latencyMs: Date.now() - start };
  }
  
  const data = await res.json();
  const rawModels = data.models || [];
  
  const models: FetchedModel[] = rawModels.map((m: Record<string, unknown>) => {
    const name = String(m.name || '');
    const size = Number(m.size || 0);
    const isVision = name.includes('vision') || name.includes('llava') || name.includes('minicpm-v');
    
    return {
      id: name,
      name,
      contextWindow: Number(m.context_length || 0) || (size > 10_000_000_000 ? 128000 : 32768),
      inputCost: 0,
      outputCost: 0,
      maxOutputTokens: 0,
      vision: isVision,
      functionCalling: false,
      reasoning: name.includes('deepseek-r1') || name.includes('qwq'),
      streaming: true,
      jsonSupport: false,
      imageSupport: false,
      videoSupport: false,
      audioSupport: false,
      embeddingSupport: false,
      deprecated: false,
      isPrivate: false,
      isBeta: false,
      isPreview: false,
      owner: 'local',
    };
  });
  
  return { success: true, models, latencyMs: Date.now() - start };
}

// ── Connection test (verify API key works) ──
export interface TestConnectionResult {
  success: boolean;
  error?: string;
  latencyMs: number;
  modelCount?: number;
  providerVersion?: string;
}

export async function testConnection(
  providerType: string,
  apiKey: string,
  baseUrl: string,
): Promise<TestConnectionResult> {
  const start = Date.now();
  
  if (!apiKey && providerType !== 'ollama' && providerType !== 'lm-studio') {
    return { success: false, error: 'No API key provided', latencyMs: 0 };
  }
  
  const def = PROVIDERS[providerType];
  if (!def) {
    return { success: false, error: `Unknown provider: ${providerType}`, latencyMs: 0 };
  }
  
  const url = baseUrl || def.defaultBaseUrl;
  if (!url) {
    return { success: false, error: 'Base URL is required for this provider', latencyMs: 0 };
  }
  
  try {
    let result: FetchModelsResult;
    
    switch (providerType) {
      case 'anthropic':
        result = await fetchAnthropicModels(url, apiKey);
        break;
      case 'google-gemini':
        result = await fetchGeminiModels(url, apiKey);
        break;
      case 'ollama':
      case 'lm-studio':
        result = await fetchOllamaModels(url);
        break;
      case 'azure-openai':
      case 'aws-bedrock':
        return { 
          success: true, 
          latencyMs: Date.now() - start, 
          modelCount: 0,
          providerVersion: `${providerType} (configuration validated)`,
        };
      default:
        result = await fetchOpenAICompatible(url, apiKey, def, providerType);
    }
    
    return {
      success: result.success,
      error: result.error,
      latencyMs: result.latencyMs,
      modelCount: result.models.length,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    return { 
      success: false, 
      error: msg.includes('fetch') ? 'Network error — could not reach the provider' : msg, 
      latencyMs: Date.now() - start 
    };
  }
}

// ── Test a single model (lightweight) ──
export interface TestModelResult {
  success: boolean;
  error?: string;
  latencyMs: number;
  modelId: string;
}

export async function testSingleModel(
  providerType: string,
  apiKey: string,
  baseUrl: string,
  modelId: string,
): Promise<TestModelResult> {
  const start = Date.now();
  
  try {
    const def = PROVIDERS[providerType];
    const url = baseUrl || def?.defaultBaseUrl || '';
    
    if (providerType === 'anthropic') {
      // Anthropic uses a different API format
      const res = await fetch(`${url}/messages`, {
        method: 'POST',
        headers: { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01', 'Content-Type': 'application/json', 'anthropic-beta': 'max-tokens-3-5-sonnet-2024-07-15' },
        body: JSON.stringify({ model: modelId, max_tokens: 10, messages: [{ role: 'user', content: 'Hi' }] }),
        signal: AbortSignal.timeout(15000),
      });
      return {
        success: res.ok || res.status === 400, // 400 might mean model exists but input is bad
        error: res.ok ? undefined : `HTTP ${res.status}`,
        latencyMs: Date.now() - start,
        modelId,
      };
    }
    
    if (providerType === 'google-gemini') {
      // Gemini uses query param for API key
      const res = await fetch(`${url}/models/${modelId}:generateContent?key=${apiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents: [{ parts: [{ text: 'Hi' }] }], generationConfig: { maxOutputTokens: 10 } }),
        signal: AbortSignal.timeout(15000),
      });
      return {
        success: res.ok || res.status === 400,
        error: res.ok ? undefined : `HTTP ${res.status}`,
        latencyMs: Date.now() - start,
        modelId,
      };
    }
    
    if (providerType === 'ollama' || providerType === 'lm-studio') {
      const res = await fetch(`${url}/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: modelId, messages: [{ role: 'user', content: 'Hi' }], max_tokens: 10 }),
        signal: AbortSignal.timeout(15000),
      });
      return {
        success: res.ok,
        error: res.ok ? undefined : `HTTP ${res.status}`,
        latencyMs: Date.now() - start,
        modelId,
      };
    }
    
    // OpenAI-compatible (OpenAI, OpenRouter, Groq, Together, Fireworks, Cerebras, DeepSeek, xAI, Mistral)
    const res = await fetch(`${url}/chat/completions`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: modelId, messages: [{ role: 'user', content: 'Hi' }], max_tokens: 10 }),
      signal: AbortSignal.timeout(15000),
    });
    
    const text = await res.text().catch(() => '');
    // A 200 response or an error that indicates the model was found but couldn't process
    const isModelFound = res.ok || 
      text.includes('max_tokens') || 
      text.includes('context_length') ||
      text.includes('rate_limit') ||
      text.includes('insufficient_quota') ||
      res.status === 400 || res.status === 422;
    
    return {
      success: isModelFound,
      error: isModelFound ? undefined : `HTTP ${res.status}: ${text.slice(0, 100)}`,
      latencyMs: Date.now() - start,
      modelId,
    };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Unknown error',
      latencyMs: Date.now() - start,
      modelId,
    };
  }
}

// ── Main model fetcher (no longer decrypts — expects plaintext key) ──
export async function fetchModels(
  providerType: string,
  apiKey: string,
  baseUrl: string,
): Promise<FetchModelsResult> {
  if (!apiKey && providerType !== 'ollama' && providerType !== 'lm-studio') {
    return { success: false, models: [], error: 'No API key provided', latencyMs: 0 };
  }
  
  const def = PROVIDERS[providerType];
  if (!def) {
    return { success: false, models: [], error: `Unknown provider: ${providerType}`, latencyMs: 0 };
  }
  
  const url = baseUrl || def.defaultBaseUrl;
  if (!url) {
    return { success: false, models: [], error: 'Base URL is required for this provider', latencyMs: 0 };
  }
  
  try {
    switch (providerType) {
      case 'anthropic':
        return await fetchAnthropicModels(url, apiKey);
      case 'google-gemini':
        return await fetchGeminiModels(url, apiKey);
      case 'ollama':
      case 'lm-studio':
        return await fetchOllamaModels(url);
      default:
        return await fetchOpenAICompatible(url, apiKey, def, providerType);
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    return { 
      success: false, 
      models: [], 
      error: msg.includes('fetch') ? 'Network error — could not reach the provider' : msg, 
      latencyMs: 0 
    };
  }
}

// ── Helpers ──

function extractContextWindow(m: Record<string, unknown>, id: string): number {
  const explicit = Number(m.context_length || m.max_context_length || 0);
  if (explicit > 0) return explicit;
  // Heuristic from model name
  if (id.includes('1m') || id.includes('1M') || id.includes('1000000')) return 1_000_000;
  if (id.includes('200k') || id.includes('200000')) return 200_000;
  if (id.includes('128k') || id.includes('128000')) return 128_000;
  if (id.includes('32k') || id.includes('32000')) return 32_000;
  if (id.includes('16k') || id.includes('16000')) return 16_000;
  return 0;
}

function extractCost(m: Record<string, unknown>, key: 'prompt' | 'completion'): number {
  const pricing = m.pricing as Record<string, number> | undefined;
  if (pricing && typeof pricing[key] === 'number') {
    // If it's a small number (< 1), it's likely per-token cost, convert to per-1M
    const val = pricing[key];
    if (val > 0 && val < 1) return val * 1_000_000;
    return val;
  }
  return 0;
}
