'use client';

import { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search,
  Star,
  Download,
  Sparkles,
  Code,
  PenLine,
  BarChart3,
  Headphones,
  Search as SearchIcon,
  Mail,
  Share2,
  FileText,
  Mic,
  TrendingUp,
  Image,
  Languages,
  LayoutTemplate,
  BookOpen,
  Check,
  Store,
  Zap,
  Package,
  Workflow,
  Puzzle,
} from 'lucide-react';
import { toast } from 'sonner';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { MARKETPLACE_FEATURED } from '@/lib/constants';

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

type Category = 'Agents' | 'Templates' | 'Plugins' | 'Workflows';

interface MarketplaceItem {
  id: string;
  name: string;
  description: string;
  author: string;
  category: Category;
  icon: string;
  rating: number;
  installCount: number;
  price: number;
  tags: string[];
  featured?: boolean;
  installed?: boolean;
}

/* ------------------------------------------------------------------ */
/*  Icon Map                                                           */
/* ------------------------------------------------------------------ */

const ICON_MAP: Record<string, React.ElementType> = {
  Sparkles,
  Code,
  PenLine,
  BarChart3,
  Headphones,
  SearchIcon,
  Mail,
  Share2,
  FileText,
  Mic,
  TrendingUp,
  Image,
  Languages,
  LayoutTemplate,
  BookOpen,
};

/* ------------------------------------------------------------------ */
/*  Animation Variants                                                 */
/* ------------------------------------------------------------------ */

const container = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.06 } },
};

const item = {
  hidden: { opacity: 0, y: 12 },
  show: {
    opacity: 1,
    y: 0,
    transition: { type: 'spring' as const, stiffness: 300, damping: 24 },
  },
};

/* ------------------------------------------------------------------ */
/*  Category Colors                                                    */
/* ------------------------------------------------------------------ */

const CATEGORY_COLORS: Record<Category, string> = {
  Agents: 'bg-teal-500/10 text-teal-700 dark:text-teal-300 border-teal-200 dark:border-teal-800',
  Templates: 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800',
  Plugins: 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800',
  Workflows: 'bg-violet-500/10 text-violet-700 dark:text-violet-300 border-violet-200 dark:border-violet-800',
};

const ICON_BG_COLORS: Record<Category, string> = {
  Agents: 'bg-teal-500/15 text-teal-600 dark:text-teal-400',
  Templates: 'bg-amber-500/15 text-amber-600 dark:text-amber-400',
  Plugins: 'bg-rose-500/15 text-rose-600 dark:text-rose-400',
  Workflows: 'bg-violet-500/15 text-violet-600 dark:text-violet-400',
};

const CATEGORIES: Array<{ label: string; value: Category | 'All' }> = [
  { label: 'All', value: 'All' },
  { label: 'Agents', value: 'Agents' },
  { label: 'Templates', value: 'Templates' },
  { label: 'Plugins', value: 'Plugins' },
  { label: 'Workflows', value: 'Workflows' },
];

/* ------------------------------------------------------------------ */
/*  Mock Data                                                          */
/* ------------------------------------------------------------------ */

const MARKETPLACE_ITEMS: MarketplaceItem[] = [
  {
    id: 'code-assistant-pro',
    name: 'Code Assistant Pro',
    description: 'Advanced AI code review, debugging, and refactoring. Supports 40+ languages with contextual suggestions.',
    author: 'DevTools AI',
    category: 'Agents',
    icon: 'Code',
    rating: 4.8,
    installCount: 18420,
    price: 0,
    tags: ['coding', 'review', 'debugging'],
    featured: false,
  },
  {
    id: 'content-writer-ai',
    name: 'Content Writer AI',
    description: 'Generate blog posts, marketing copy, and social media content with brand-consistent tone.',
    author: 'CopyGen Labs',
    category: 'Agents',
    icon: 'PenLine',
    rating: 4.6,
    installCount: 15230,
    price: 0,
    tags: ['writing', 'blog', 'marketing'],
  },
  {
    id: 'data-analyzer',
    name: 'Data Analyzer',
    description: 'Upload spreadsheets and datasets to get instant analysis, visualizations, and actionable insights.',
    author: 'DataWise Co',
    category: 'Agents',
    icon: 'BarChart3',
    rating: 4.7,
    installCount: 9870,
    price: 4.99,
    tags: ['data', 'analytics', 'charts'],
  },
  {
    id: 'customer-support-bot',
    name: 'Customer Support Bot',
    description: 'Auto-respond to support tickets, classify issues, and escalate complex cases to human agents.',
    author: 'SupportFlow',
    category: 'Agents',
    icon: 'Headphones',
    rating: 4.9,
    installCount: 22100,
    price: 9.99,
    tags: ['support', 'tickets', 'automation'],
    featured: false,
  },
  {
    id: 'seo-optimizer',
    name: 'SEO Optimizer',
    description: 'Comprehensive keyword research, meta tag generation, and content scoring for better search rankings.',
    author: 'RankBoost',
    category: 'Templates',
    icon: 'SearchIcon',
    rating: 4.5,
    installCount: 11340,
    price: 0,
    tags: ['seo', 'keywords', 'ranking'],
  },
  {
    id: 'email-campaign-builder',
    name: 'Email Campaign Builder',
    description: 'Design and automate email sequences with personalized content, A/B testing, and open rate tracking.',
    author: 'MailCraft',
    category: 'Workflows',
    icon: 'Mail',
    rating: 4.4,
    installCount: 7650,
    price: 0,
    tags: ['email', 'campaign', 'automation'],
  },
  {
    id: 'social-media-manager',
    name: 'Social Media Manager',
    description: 'Schedule posts, analyze engagement, and generate platform-optimized content across all major networks.',
    author: 'SocialPilot AI',
    category: 'Agents',
    icon: 'Share2',
    rating: 4.6,
    installCount: 13450,
    price: 7.99,
    tags: ['social', 'scheduling', 'analytics'],
  },
  {
    id: 'document-summarizer',
    name: 'Document Summarizer',
    description: 'Extract key points from PDFs, reports, and long texts. Generates concise summaries with highlights.',
    author: 'DocInsight',
    category: 'Agents',
    icon: 'FileText',
    rating: 4.7,
    installCount: 16780,
    price: 0,
    tags: ['documents', 'summary', 'pdf'],
  },
  {
    id: 'meeting-notes-ai',
    name: 'Meeting Notes AI',
    description: 'Transcribe meetings in real-time, extract action items, decisions, and generate follow-up summaries.',
    author: 'MeetingMind',
    category: 'Agents',
    icon: 'Mic',
    rating: 4.5,
    installCount: 8920,
    price: 4.99,
    tags: ['meetings', 'transcription', 'notes'],
  },
  {
    id: 'sales-pipeline-tracker',
    name: 'Sales Pipeline Tracker',
    description: 'Automated CRM pipeline management with deal scoring, forecasting, and intelligent follow-up reminders.',
    author: 'SalesForce AI',
    category: 'Plugins',
    icon: 'TrendingUp',
    rating: 4.8,
    installCount: 6430,
    price: 12.99,
    tags: ['crm', 'sales', 'pipeline'],
  },
  {
    id: 'image-generator-pro',
    name: 'Image Generator Pro',
    description: 'Create stunning AI images from text prompts. Supports multiple styles and aspect ratios for any use case.',
    author: 'PixelCraft',
    category: 'Agents',
    icon: 'Image',
    rating: 4.9,
    installCount: 24500,
    price: 0,
    tags: ['image', 'generation', 'creative'],
  },
  {
    id: 'translation-engine',
    name: 'Translation Engine',
    description: 'Accurate translation across 100+ languages with context-aware processing and cultural nuance preservation.',
    author: 'LinguaAI',
    category: 'Plugins',
    icon: 'Languages',
    rating: 4.7,
    installCount: 10890,
    price: 3.99,
    tags: ['translation', 'languages', 'localization'],
  },
  {
    id: 'form-builder-plus',
    name: 'Form Builder Plus',
    description: 'Create smart forms with conditional logic, validation rules, and automatic data collection workflows.',
    author: 'FormFlow',
    category: 'Templates',
    icon: 'LayoutTemplate',
    rating: 4.3,
    installCount: 5670,
    price: 0,
    tags: ['forms', 'validation', 'builder'],
  },
  {
    id: 'research-assistant',
    name: 'Research Assistant',
    description: 'Deep web research with source citations, fact-checking, and comprehensive topic analysis reports.',
    author: 'DeepSearch Labs',
    category: 'Agents',
    icon: 'BookOpen',
    rating: 4.8,
    installCount: 13200,
    price: 6.99,
    tags: ['research', 'analysis', 'citations'],
  },
];

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

function formatCount(n: number): string {
  if (n >= 1000) return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  return String(n);
}

/* ------------------------------------------------------------------ */
/*  Featured Banner                                                    */
/* ------------------------------------------------------------------ */

function FeaturedBanner({
  featured,
  installed,
  onToggleInstall,
}: {
  featured: MarketplaceItem;
  installed: boolean;
  onToggleInstall: (id: string) => void;
}) {
  const IconComp = ICON_MAP[featured.icon] || Sparkles;

  return (
    <motion.div
      variants={item}
      className="relative overflow-hidden rounded-xl border border-bh/20 bg-gradient-to-br from-bh/5 via-bh/10 to-teal-600/5 p-5 md:p-7"
    >
      <div className="absolute top-3 right-3">
        <Badge className="bg-bh text-white border-0 gap-1">
          <Sparkles className="size-3" />
          Featured
        </Badge>
      </div>
      <div className="flex flex-col gap-5 md:flex-row md:items-center md:gap-7">
        <div className="flex size-16 shrink-0 items-center justify-center rounded-2xl bg-bh/15 text-bh md:size-20">
          <IconComp className="size-8 md:size-10" strokeWidth={1.5} />
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="text-lg font-semibold text-foreground md:text-xl">
            {featured.name}
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">
            by {featured.author}
          </p>
          <p className="mt-2 text-sm leading-relaxed text-foreground/80 line-clamp-2">
            {featured.description}
          </p>
          <div className="mt-3 flex items-center gap-4 text-sm">
            <span className="flex items-center gap-1 text-amber-500">
              <Star className="size-3.5 fill-amber-500" />
              {featured.rating}
            </span>
            <span className="flex items-center gap-1 text-muted-foreground">
              <Download className="size-3.5" />
              {formatCount(featured.installCount)} installs
            </span>
            {featured.price === 0 ? (
              <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800">
                Free
              </Badge>
            ) : (
              <Badge variant="outline">
                ${featured.price.toFixed(2)}
              </Badge>
            )}
          </div>
        </div>
        <div className="shrink-0">
          <Button
            size="lg"
            className={installed
              ? 'bg-muted text-muted-foreground hover:bg-muted/80'
              : 'bg-bh text-white hover:bg-bh/90'
            }
            onClick={() => onToggleInstall(featured.id)}
          >
            {installed ? (
              <>
                <Check className="size-4" />
                Installed
              </>
            ) : (
              <>
                <Download className="size-4" />
                Install
              </>
            )}
          </Button>
        </div>
      </div>
    </motion.div>
  );
}

/* ------------------------------------------------------------------ */
/*  Marketplace Card                                                   */
/* ------------------------------------------------------------------ */

function MarketplaceCard({
  data,
  installed,
  onToggleInstall,
}: {
  data: MarketplaceItem;
  installed: boolean;
  onToggleInstall: (id: string) => void;
}) {
  const IconComp = ICON_MAP[data.icon] || Sparkles;

  return (
    <motion.div
      layout
      variants={item}
      className="group rounded-xl border bg-card hover:shadow-md hover:border-bh/30 transition-all p-4 flex flex-col gap-3"
    >
      {/* Top row: icon + name + price */}
      <div className="flex items-start gap-3">
        <div
          className={`flex size-10 shrink-0 items-center justify-center rounded-lg ${ICON_BG_COLORS[data.category]}`}
        >
          <IconComp className="size-5" strokeWidth={1.8} />
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-sm text-foreground leading-tight truncate">
            {data.name}
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            by {data.author}
          </p>
        </div>
        {data.price === 0 ? (
          <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800 text-[10px] px-1.5">
            Free
          </Badge>
        ) : (
          <Badge variant="outline" className="text-[10px] px-1.5">
            ${data.price.toFixed(2)}
          </Badge>
        )}
      </div>

      {/* Description */}
      <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2">
        {data.description}
      </p>

      {/* Rating + installs + category */}
      <div className="flex items-center gap-3 text-xs">
        <span className="flex items-center gap-1 text-amber-500">
          <Star className="size-3 fill-amber-500" />
          {data.rating}
        </span>
        <span className="flex items-center gap-1 text-muted-foreground">
          <Download className="size-3" />
          {formatCount(data.installCount)}
        </span>
        <Badge
          variant="outline"
          className={`text-[10px] px-1.5 ${CATEGORY_COLORS[data.category]}`}
        >
          {data.category}
        </Badge>
      </div>

      {/* Tags */}
      <div className="flex flex-wrap gap-1">
        {data.tags.slice(0, 3).map((tag) => (
          <span
            key={tag}
            className="rounded-full bg-muted px-2 py-0.5 text-[10px] text-muted-foreground"
          >
            {tag}
          </span>
        ))}
      </div>

      {/* Install button */}
      <div className="mt-auto pt-1">
        <Button
          size="sm"
          className={`w-full ${installed
            ? 'bg-muted text-muted-foreground hover:bg-muted/80 h-8'
            : 'bg-bh text-white hover:bg-bh/90 h-8'
          }`}
          onClick={() => onToggleInstall(data.id)}
        >
          {installed ? (
            <>
              <Check className="size-3.5" />
              Installed
            </>
          ) : (
            <>
              <Download className="size-3.5" />
              Install
            </>
          )}
        </Button>
      </div>
    </motion.div>
  );
}

/* ------------------------------------------------------------------ */
/*  Empty State                                                        */
/* ------------------------------------------------------------------ */

function EmptyState({ query }: { query: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-col items-center justify-center py-20 text-center"
    >
      <div className="flex size-16 items-center justify-center rounded-full bg-muted">
        <Search className="size-7 text-muted-foreground" />
      </div>
      <h3 className="mt-4 text-base font-semibold text-foreground">
        No results found
      </h3>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">
        No marketplace items match &ldquo;{query}&rdquo;. Try adjusting your search or filter.
      </p>
    </motion.div>
  );
}

/* ------------------------------------------------------------------ */
/*  Main View                                                          */
/* ------------------------------------------------------------------ */

export function MarketplaceView() {
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState<Category | 'All'>('All');
  const [installedIds, setInstalledIds] = useState<Set<string>>(new Set());

  /* Featured item (from constants) */
  const featuredItem: MarketplaceItem = {
    id: MARKETPLACE_FEATURED.id,
    name: MARKETPLACE_FEATURED.name,
    description: MARKETPLACE_FEATURED.description,
    author: MARKETPLACE_FEATURED.author,
    category: MARKETPLACE_FEATURED.category as Category,
    icon: MARKETPLACE_FEATURED.icon,
    rating: MARKETPLACE_FEATURED.rating,
    installCount: MARKETPLACE_FEATURED.installCount,
    price: MARKETPLACE_FEATURED.price,
    tags: ['multi-purpose', 'business', 'ai'],
    featured: true,
  };

  /* Toggle install */
  const handleToggleInstall = (id: string) => {
    setInstalledIds((prev) => {
      const next = new Set(prev);
      const wasInstalled = next.has(id);
      if (wasInstalled) {
        next.delete(id);
        toast.info('Agent uninstalled', {
          description: 'The agent has been removed from your workspace.',
        });
      } else {
        next.add(id);
        toast.success('Agent installed!', {
          description: 'The agent is now available in your workspace.',
        });
      }
      return next;
    });
  };

  /* Filtered items */
  const filteredItems = useMemo(() => {
    const q = search.toLowerCase().trim();
    return MARKETPLACE_ITEMS.filter((i) => {
      const matchesCategory = activeCategory === 'All' || i.category === activeCategory;
      if (!matchesCategory) return false;
      if (!q) return true;
      return (
        i.name.toLowerCase().includes(q) ||
        i.description.toLowerCase().includes(q) ||
        i.author.toLowerCase().includes(q) ||
        i.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [search, activeCategory]);

  /* Stats */
  const totalItems = MARKETPLACE_ITEMS.length;
  const totalInstalls = MARKETPLACE_ITEMS.reduce((s, i) => s + i.installCount, 0);
  const freeCount = MARKETPLACE_ITEMS.filter((i) => i.price === 0).length;

  return (
    <main className="max-w-6xl mx-auto p-4 md:p-6">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
      >
        <div className="flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-xl bg-bh/10">
            <Store className="size-5 text-bh" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-foreground md:text-2xl">
              AI Marketplace
            </h1>
            <p className="text-sm text-muted-foreground">
              Discover and install AI agents, templates, and plugins to supercharge your workflow
            </p>
          </div>
        </div>
      </motion.div>

      {/* Search + Filter row */}
      <motion.div
        initial={{ opacity: 0, y: -4 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.05 }}
        className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center"
      >
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <Input
            placeholder="Search agents, templates, plugins..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 h-10"
          />
        </div>
      </motion.div>

      {/* Stats bar */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.4, delay: 0.1 }}
        className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground"
      >
        <span className="flex items-center gap-1">
          <Package className="size-3.5" />
          <strong className="text-foreground font-medium">{totalItems}</strong> agents available
        </span>
        <span className="text-muted-foreground/40">·</span>
        <span className="flex items-center gap-1">
          <Download className="size-3.5" />
          <strong className="text-foreground font-medium">{formatCount(totalInstalls)}</strong> total installs
        </span>
        <span className="text-muted-foreground/40">·</span>
        <span className="flex items-center gap-1">
          <Zap className="size-3.5" />
          <strong className="text-foreground font-medium">{freeCount}</strong> free
        </span>
      </motion.div>

      {/* Featured Banner */}
      <div className="mt-6">
        <FeaturedBanner
          featured={featuredItem}
          installed={installedIds.has(featuredItem.id)}
          onToggleInstall={handleToggleInstall}
        />
      </div>

      {/* Category Tabs */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.3, delay: 0.15 }}
        className="mt-6 flex items-center gap-1.5 overflow-x-auto pb-1"
      >
        {CATEGORIES.map((cat) => {
          const isActive = activeCategory === cat.value;
          return (
            <button
              key={cat.value}
              onClick={() => setActiveCategory(cat.value)}
              className={`relative rounded-lg px-3.5 py-1.5 text-sm font-medium whitespace-nowrap transition-colors ${
                isActive
                  ? 'text-bh'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="category-tab"
                  className="absolute inset-0 rounded-lg bg-bh/10"
                  transition={{ type: 'spring' as const, stiffness: 400, damping: 30 }}
                />
              )}
              <span className="relative z-10">{cat.label}</span>
            </button>
          );
        })}
      </motion.div>

      {/* Grid / Empty */}
      <div className="mt-5">
        <AnimatePresence mode="wait">
          {filteredItems.length === 0 ? (
            <EmptyState key="empty" query={search || activeCategory} />
          ) : (
            <motion.div
              key={`${activeCategory}-${search}`}
              variants={container}
              initial="hidden"
              animate="show"
              exit="hidden"
              className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
            >
              {filteredItems.map((data) => (
                <MarketplaceCard
                  key={data.id}
                  data={data}
                  installed={installedIds.has(data.id)}
                  onToggleInstall={handleToggleInstall}
                />
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </main>
  );
}
