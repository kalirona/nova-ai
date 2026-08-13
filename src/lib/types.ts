export type AppView = 'auth' | 'app';
export type AuthView = 'login' | 'register';

export type Section =
  | 'dashboard'
  | 'conversations'
  | 'assistant'
  | 'businesses'
  | 'pages'
  | 'knowledge'
  | 'media'
  | 'chatbots'
  | 'billing'
  | 'settings'
  | 'support'
  | 'platform-admin'
  | 'research'
  | 'videos'
  | 'workflows'
  | 'marketplace'
  | 'api-keys'
  | 'activity'
  | 'ai-infra';

export interface User {
  id: string;
  email: string;
  name: string | null;
  image: string | null;
  role: string;
  credits: number;
  createdAt: string;
}

export interface Workspace {
  id: string;
  name: string;
  slug: string;
  image: string | null;
  plan: string;
  createdAt: string;
}

/** @deprecated Use `Business` instead. Kept for DB compatibility. */
export type Project = Business;
export interface Business {
  id: string;
  name: string;
  description: string | null;
  icon: string | null;
  color: string | null;
  isFavorite: boolean;
  status: string;
  createdAt: string;
  updatedAt: string;
  workspaceId: string;
  _count?: {
    chats: number;
    documents: number;
    images: number;
    knowledge: number;
    agents: number;
  };
}

/** @deprecated Use `AssistantThread` instead. Kept for DB compatibility. */
export type Chat = AssistantThread;
export interface AssistantThread {
  id: string;
  title: string;
  model: string;
  isPinned: boolean;
  folderId: string | null;
  createdAt: string;
  updatedAt: string;
  userId: string;
  projectId: string | null;
  messages?: Message[];
}

export interface Message {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  tokens: number | null;
  model: string | null;
  createdAt: string;
  chatId: string;
}

/** @deprecated Use `WebsitePage` instead. Kept for DB compatibility. */
export type Document = WebsitePage;
export interface WebsitePage {
  id: string;
  title: string;
  content: string;
  type: string;
  status: string;
  createdAt: string;
  updatedAt: string;
  userId: string;
  projectId: string | null;
}

export interface KnowledgeBase {
  id: string;
  name: string;
  content: string;
  fileType: string;
  fileSize: number | null;
  fileName: string | null;
  createdAt: string;
  updatedAt: string;
  userId: string;
  projectId: string | null;
}

/** @deprecated Use `MediaItem` instead. Kept for DB compatibility. */
export type GeneratedImage = MediaItem;
export interface MediaItem {
  id: string;
  prompt: string;
  url: string | null;
  style: string;
  width: number;
  height: number;
  model: string | null;
  createdAt: string;
  userId: string;
  projectId: string | null;
}

/** @deprecated Use `Chatbot` instead. Kept for DB compatibility. */
export type Agent = Chatbot;
export interface Chatbot {
  id: string;
  name: string;
  description: string | null;
  instructions: string;
  model: string;
  temperature: number;
  avatar: string | null;
  isPublic: boolean;
  createdAt: string;
  updatedAt: string;
  userId: string;
  projectId: string | null;
  // AI Employee fields
  personality: string;
  greeting: string;
  businessContext: string;
  conversationRules: string;
  humanHandoff: string;
  widgetSettings: string;
  knowledgeIds: string;
  status: string;
  totalConversations: number;
  totalMessages: number;
  avgRating: number;
}

export interface Activity {
  id: string;
  type: string;
  description: string;
  metadata: string | null;
  read: boolean;
  createdAt: string;
  userId: string;
}

export type Notification = Activity & {
  read: boolean;
};

export interface WorkflowTemplate {
  id: string;
  name: string;
  description: string;
  nodeCount: number;
  icon: string;
  category: string;
}

export interface MarketplaceItem {
  id: string;
  name: string;
  description: string;
  author: string;
  rating: number;
  installCount: number;
  category: string;
  icon: string;
  installed: boolean;
  price: number;
}

export interface DashboardStats {
  totalProjects: number;
  totalChats: number;
  totalDocuments: number;
  totalImages: number;
  creditsUsed: number;
  creditsRemaining: number;
  recentActivities: Activity[];
  favoriteProjects: Business[];
}

export interface AIModel {
  id: string;
  name: string;
  provider: string;
  description: string;
  pricing: { prompt: string; completion: string };
  contextLength: number;
}

/**
 * @deprecated This hardcoded list will be removed in a future version.
 * The AI Infrastructure Center (/api/ai-infra) is the source of truth for model lists.
 * Components should fetch models from /api/ai-infra/models?isEnabled=true instead.
 */
export const AI_MODELS: AIModel[] = [
  {
    id: 'openai/gpt-4o-mini',
    name: 'GPT-4o Mini',
    provider: 'OpenAI',
    description: 'Fast and affordable',
    pricing: { prompt: '$0.15/1M', completion: '$0.60/1M' },
    contextLength: 128000,
  },
  {
    id: 'openai/gpt-4o',
    name: 'GPT-4o',
    provider: 'OpenAI',
    description: 'Best for general tasks',
    pricing: { prompt: '$2.50/1M', completion: '$10.00/1M' },
    contextLength: 128000,
  },
  {
    id: 'anthropic/claude-sonnet-4',
    name: 'Claude Sonnet 4',
    provider: 'Anthropic',
    description: 'Excellent for coding',
    pricing: { prompt: '$3.00/1M', completion: '$15.00/1M' },
    contextLength: 200000,
  },
  {
    id: 'anthropic/claude-3.5-haiku',
    name: 'Claude 3.5 Haiku',
    provider: 'Anthropic',
    description: 'Fast and efficient',
    pricing: { prompt: '$0.80/1M', completion: '$4.00/1M' },
    contextLength: 200000,
  },
  {
    id: 'google/gemini-2.5-flash',
    name: 'Gemini 2.5 Flash',
    provider: 'Google',
    description: 'Fast multimodal',
    pricing: { prompt: '$0.15/1M', completion: '$0.60/1M' },
    contextLength: 1000000,
  },
  {
    id: 'google/gemini-2.5-pro',
    name: 'Gemini 2.5 Pro',
    provider: 'Google',
    description: 'Best for research',
    pricing: { prompt: '$1.25/1M', completion: '$10.00/1M' },
    contextLength: 1000000,
  },
  {
    id: 'meta-llama/llama-4-maverick',
    name: 'Llama 4 Maverick',
    provider: 'Meta',
    description: 'Open source powerhouse',
    pricing: { prompt: '$0.20/1M', completion: '$0.60/1M' },
    contextLength: 1000000,
  },
  {
    id: 'deepseek/deepseek-chat',
    name: 'DeepSeek V3',
    provider: 'DeepSeek',
    description: 'Great value reasoning',
    pricing: { prompt: '$0.14/1M', completion: '$0.28/1M' },
    contextLength: 65536,
  },
];

export const PAGE_TYPES = [
  { id: 'landing', label: 'Landing Page', icon: 'Layout' },
  { id: 'about', label: 'About Page', icon: 'Info' },
  { id: 'contact', label: 'Contact Page', icon: 'Phone' },
  { id: 'blog', label: 'Blog Post', icon: 'PenLine' },
  { id: 'pricing', label: 'Pricing Page', icon: 'CreditCard' },
  { id: 'faq', label: 'FAQ Page', icon: 'HelpCircle' },
  { id: 'terms', label: 'Terms Page', icon: 'ScrollText' },
  { id: 'privacy', label: 'Privacy Page', icon: 'Shield' },
  { id: 'article', label: 'Article', icon: 'FileText' },
  { id: 'guide', label: 'Guide', icon: 'BookOpen' },
];

/** @deprecated Use PAGE_TYPES instead. */
export const DOCUMENT_TYPES = PAGE_TYPES;

export const IMAGE_STYLES = [
  { id: 'realistic', label: 'Realistic' },
  { id: 'digital-art', label: 'Digital Art' },
  { id: 'anime', label: 'Anime' },
  { id: '3d-render', label: '3D Render' },
  { id: 'watercolor', label: 'Watercolor' },
  { id: 'oil-painting', label: 'Oil Painting' },
  { id: 'pixel-art', label: 'Pixel Art' },
  { id: 'minimalist', label: 'Minimalist' },
  { id: 'cinematic', label: 'Cinematic' },
  { id: 'illustration', label: 'Illustration' },
];

export const BUSINESS_COLORS = [
  '#10b981', '#f59e0b', '#ef4444', '#8b5cf6',
  '#06b6d4', '#ec4899', '#f97316', '#14b8a6',
  '#6366f1', '#84cc16', '#e11d48', '#0ea5e9',
];

/** @deprecated Use BUSINESS_COLORS instead. */
export const PROJECT_COLORS = BUSINESS_COLORS;

export const BUSINESS_ICONS = [
  'building-2', 'rocket', 'star', 'heart', 'zap', 'globe',
  'code', 'book', 'lightbulb', 'target', 'shield', 'crown',
];

/** @deprecated Use BUSINESS_ICONS instead. */
export const PROJECT_ICONS = BUSINESS_ICONS;
