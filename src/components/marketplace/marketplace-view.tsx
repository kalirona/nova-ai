'use client';

import { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Store,
  Search,
  Download,
  Star,
  Sparkles,
  Bot,
  FileText,
  ImageIcon,
  Code,
  Brain,
  MessageSquare,
  Grid3X3,
  TrendingUp,
  Sparkle,
  Check,
  Zap,
  Flame,
  Clock,
  Package,
  Shield,
  ChevronRight,
  ExternalLink,
  Filter,
  DollarSign,
  ThumbsUp,
  User,
  Calendar,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Progress } from '@/components/ui/progress';
import { toast } from 'sonner';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Upload, BookOpen, Palette, LayoutGrid } from 'lucide-react';

// ─── Data ───────────────────────────────────────────────────────────────────

interface MarketplaceItem {
  id: string;
  name: string;
  description: string;
  longDescription: string;
  category: 'agent' | 'tool' | 'template' | 'integration';
  author: string;
  downloads: number;
  rating: number;
  userRating: number;
  stars: number;
  icon: typeof Code;
  color: string;
  tags: string[];
  featured: boolean;
  installed: boolean;
  version: string;
  price: 'free' | 'paid';
  priceAmount?: string;
  updatedAt: string;
  screenshots: string[];
  reviews: { user: string; rating: number; comment: string; date: string }[];
}

const MARKETPLACE_ITEMS: MarketplaceItem[] = [
  {
    id: '1',
    name: 'Code Review Agent',
    description: 'Automated code review with best practices, security checks, and optimization suggestions',
    longDescription:
      'The Code Review Agent automatically analyzes your code for potential bugs, security vulnerabilities, performance issues, and style violations. It provides detailed feedback with specific line references, suggested fixes, and best practice recommendations. Supports 20+ programming languages.',
    category: 'agent',
    author: 'Nova Team',
    downloads: 2340,
    rating: 4.8,
    userRating: 0,
    stars: 124,
    icon: Code,
    color: 'bg-blue-500/10 text-blue-600 dark:text-blue-400',
    tags: ['coding', 'review', 'best-practices'],
    featured: true,
    installed: false,
    version: '2.1.0',
    price: 'free',
    updatedAt: '2024-12-15',
    screenshots: [],
    reviews: [
      { user: 'Alex D.', rating: 5, comment: 'Catches bugs I would have missed. Saved me hours!', date: '2024-12-10' },
      { user: 'Sarah K.', rating: 4, comment: 'Great for quick reviews. Could improve on React patterns.', date: '2024-12-05' },
      { user: 'Mike R.', rating: 5, comment: 'Essential tool for our team workflow.', date: '2024-11-28' },
    ],
  },
  {
    id: '2',
    name: 'Technical Writer Pro',
    description: 'Generate professional technical documentation, API docs, and guides with consistent formatting',
    longDescription:
      'Technical Writer Pro generates comprehensive documentation from your codebase. It automatically extracts API endpoints, data models, and configuration options to produce clean, consistent documentation. Supports OpenAPI, Markdown, and HTML output formats.',
    category: 'agent',
    author: 'DocGen Labs',
    downloads: 1890,
    rating: 4.7,
    userRating: 0,
    stars: 98,
    icon: FileText,
    color: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
    tags: ['writing', 'documentation', 'technical'],
    featured: true,
    installed: false,
    version: '1.8.0',
    price: 'free',
    updatedAt: '2024-12-20',
    screenshots: [],
    reviews: [
      { user: 'James L.', rating: 5, comment: 'Our docs have never looked this good.', date: '2024-12-18' },
      { user: 'Nina P.', rating: 4, comment: 'Perfect for API documentation. Great output format.', date: '2024-12-12' },
    ],
  },
  {
    id: '3',
    name: 'Smart Image Editor',
    description: 'AI-powered image editing with style transfer, enhancement, and background removal capabilities',
    longDescription:
      'Transform your images with AI-powered editing tools. Smart Image Editor offers one-click background removal, style transfer between images, automatic enhancement and upscaling, object removal and replacement, and intelligent color correction. Perfect for marketing, design, and content creation workflows.',
    category: 'tool',
    author: 'PixelAI',
    downloads: 3200,
    rating: 4.9,
    userRating: 0,
    stars: 215,
    icon: ImageIcon,
    color: 'bg-purple-500/10 text-purple-600 dark:text-purple-400',
    tags: ['image', 'editing', 'ai'],
    featured: false,
    installed: true,
    version: '3.0.2',
    price: 'paid',
    priceAmount: '$9.99/mo',
    updatedAt: '2025-01-02',
    screenshots: [],
    reviews: [
      { user: 'Lisa M.', rating: 5, comment: 'Background removal is incredibly accurate!', date: '2024-12-28' },
      { user: 'Tom H.', rating: 5, comment: 'Style transfer is like magic. Love this tool.', date: '2024-12-22' },
      { user: 'Amy W.', rating: 4, comment: 'Worth every penny for our design team.', date: '2024-12-15' },
    ],
  },
  {
    id: '4',
    name: 'Data Analyst Bot',
    description: 'Analyze datasets, generate charts, and provide insights with natural language queries',
    longDescription:
      'Data Analyst Bot lets you query your data using plain English. Upload CSV, JSON, or connect to databases, then ask questions like "What were our top selling products last quarter?" or "Show me the trend of user signups." It generates charts, tables, and statistical summaries automatically.',
    category: 'agent',
    author: 'DataWise',
    downloads: 1560,
    rating: 4.6,
    userRating: 0,
    stars: 76,
    icon: Brain,
    color: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
    tags: ['data', 'analytics', 'charts'],
    featured: false,
    installed: false,
    version: '1.5.0',
    price: 'free',
    updatedAt: '2024-11-30',
    screenshots: [],
    reviews: [
      { user: 'David C.', rating: 4, comment: 'Makes data analysis accessible to non-technical users.', date: '2024-11-25' },
      { user: 'Rachel T.', rating: 5, comment: 'The natural language queries are surprisingly accurate.', date: '2024-11-20' },
    ],
  },
  {
    id: '5',
    name: 'Customer Support AI',
    description: 'Intelligent customer support with context awareness, sentiment analysis, and auto-escalation',
    longDescription:
      'Customer Support AI provides intelligent, context-aware responses to customer inquiries. It understands sentiment, maintains conversation history, and automatically escalates complex issues to human agents. Integrates with Slack, Zendesk, Intercom, and email. Reduces response time by 60% on average.',
    category: 'agent',
    author: 'SupportFlow',
    downloads: 4100,
    rating: 4.8,
    userRating: 0,
    stars: 189,
    icon: MessageSquare,
    color: 'bg-teal-500/10 text-teal-600 dark:text-teal-400',
    tags: ['support', 'customer', 'automation'],
    featured: true,
    installed: false,
    version: '2.3.1',
    price: 'paid',
    priceAmount: '$29.99/mo',
    updatedAt: '2025-01-05',
    screenshots: [],
    reviews: [
      { user: 'Chris B.', rating: 5, comment: 'Cut our support tickets in half. Incredible ROI.', date: '2025-01-03' },
      { user: 'Emma S.', rating: 5, comment: 'Sentiment analysis is spot-on. Great escalation logic.', date: '2024-12-30' },
      { user: 'Jake P.', rating: 4, comment: 'Good product. Setup was straightforward.', date: '2024-12-20' },
    ],
  },
  {
    id: '6',
    name: 'SEO Content Optimizer',
    description: 'Optimize content for search engines with keyword analysis, readability scoring, and suggestions',
    longDescription:
      'Boost your content\'s search engine visibility with AI-powered SEO optimization. Analyzes keyword density, readability scores, heading structure, meta tags, and provides actionable recommendations. Includes competitor analysis, SERP preview, and content scoring.',
    category: 'tool',
    author: 'RankBoost',
    downloads: 2780,
    rating: 4.5,
    userRating: 0,
    stars: 134,
    icon: TrendingUp,
    color: 'bg-orange-500/10 text-orange-600 dark:text-orange-400',
    tags: ['seo', 'content', 'marketing'],
    featured: false,
    installed: false,
    version: '1.2.0',
    price: 'free',
    updatedAt: '2024-12-10',
    screenshots: [],
    reviews: [
      { user: 'Olivia R.', rating: 4, comment: 'Helped improve our blog traffic by 40%.', date: '2024-12-08' },
      { user: 'Dan F.', rating: 5, comment: 'The readability suggestions are very useful.', date: '2024-12-01' },
    ],
  },
  {
    id: '7',
    name: 'Meeting Summarizer',
    description: 'Transcribe and summarize meetings with action items, decisions, and key discussion points',
    longDescription:
      'Never miss a meeting detail again. Upload audio or video recordings of your meetings and get comprehensive summaries with extracted action items, key decisions, and discussion highlights. Supports multi-speaker detection, timestamps, and integration with calendar apps.',
    category: 'tool',
    author: 'MeetingAI',
    downloads: 3450,
    rating: 4.7,
    userRating: 0,
    stars: 167,
    icon: FileText,
    color: 'bg-pink-500/10 text-pink-600 dark:text-pink-400',
    tags: ['meetings', 'summarization', 'productivity'],
    featured: false,
    installed: true,
    version: '2.0.0',
    price: 'free',
    updatedAt: '2024-12-25',
    screenshots: [],
    reviews: [
      { user: 'Kevin L.', rating: 5, comment: 'Saves me 30 minutes after every meeting.', date: '2024-12-22' },
      { user: 'Maria G.', rating: 4, comment: 'Great transcription quality. Action items are accurate.', date: '2024-12-18' },
    ],
  },
  {
    id: '8',
    name: 'Creative Writing Assistant',
    description: 'Story generation, poetry, brainstorming, and creative content with multiple style options',
    longDescription:
      'Unleash your creativity with AI-powered writing assistance. Generate stories, poems, scripts, blog posts, and marketing copy with customizable styles and tones. Includes a brainstorming mode, character development tools, plot generators, and a built-in thesaurus. Perfect for writers, marketers, and content creators.',
    category: 'agent',
    author: 'CreativeAI',
    downloads: 5120,
    rating: 4.9,
    userRating: 0,
    stars: 312,
    icon: Sparkles,
    color: 'bg-violet-500/10 text-violet-600 dark:text-violet-400',
    tags: ['creative', 'writing', 'stories'],
    featured: true,
    installed: false,
    version: '3.1.0',
    price: 'paid',
    priceAmount: '$14.99/mo',
    updatedAt: '2025-01-08',
    screenshots: [],
    reviews: [
      { user: 'Grace H.', rating: 5, comment: 'My go-to for creative writing. The styles are amazing.', date: '2025-01-06' },
      { user: 'Ryan M.', rating: 5, comment: 'Generated an entire short story outline in 2 minutes.', date: '2025-01-01' },
      { user: 'Sophie A.', rating: 4, comment: 'Poetry mode is beautiful. Highly recommend.', date: '2024-12-28' },
    ],
  },
  {
    id: '9',
    name: 'API Testing Suite',
    description: 'Automated API testing with response validation, load testing, and regression detection',
    longDescription:
      'Comprehensive API testing toolkit that automates endpoint testing, validates response schemas, performs load testing, and detects regressions. Generate tests from OpenAPI specs, mock responses, and integrate with your CI/CD pipeline.',
    category: 'tool',
    author: 'TestLab',
    downloads: 1950,
    rating: 4.4,
    userRating: 0,
    stars: 89,
    icon: Code,
    color: 'bg-red-500/10 text-red-600 dark:text-red-400',
    tags: ['testing', 'api', 'automation'],
    featured: false,
    installed: false,
    version: '1.0.0',
    price: 'free',
    updatedAt: '2025-01-10',
    screenshots: [],
    reviews: [
      { user: 'Peter W.', rating: 4, comment: 'Load testing is very useful for our microservices.', date: '2025-01-09' },
    ],
  },
  {
    id: '10',
    name: 'Workflow Builder Pro',
    description: 'Visual workflow automation with 50+ pre-built templates and custom node support',
    longDescription:
      'Build complex automation workflows with a visual drag-and-drop interface. Includes 50+ pre-built templates for common patterns like data pipelines, notification systems, and ETL processes. Supports custom nodes, conditional logic, loops, and API integrations.',
    category: 'template',
    author: 'FlowMaster',
    downloads: 870,
    rating: 4.3,
    userRating: 0,
    stars: 45,
    icon: Zap,
    color: 'bg-cyan-500/10 text-cyan-600 dark:text-cyan-400',
    tags: ['workflow', 'automation', 'templates'],
    featured: false,
    installed: false,
    version: '1.1.0',
    price: 'free',
    updatedAt: '2025-01-12',
    screenshots: [],
    reviews: [
      { user: 'Ian T.', rating: 4, comment: 'Templates saved me weeks of setup time.', date: '2025-01-11' },
    ],
  },
];

const CATEGORIES = [
  { id: 'all', label: 'All', icon: Grid3X3 },
  { id: 'agent', label: 'Agents', icon: Bot },
  { id: 'tool', label: 'Tools', icon: Zap },
  { id: 'template', label: 'Templates', icon: FileText },
  { id: 'integration', label: 'Integrations', icon: Code },
];

// ─── Star Rating Component ──────────────────────────────────────────────────

function StarRating({ rating, onRate, size = 'sm' }: { rating: number; onRate?: (r: number) => void; size?: 'sm' | 'md' }) {
  const [hovered, setHovered] = useState(0);
  const iconClass = size === 'sm' ? 'w-3 h-3' : 'w-4 h-4';

  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          className={`${onRate ? 'cursor-pointer hover:scale-110' : 'cursor-default'} transition-transform p-0`}
          onMouseEnter={() => onRate && setHovered(star)}
          onMouseLeave={() => onRate && setHovered(0)}
          onClick={() => onRate?.(star)}
          aria-label={`Rate ${star} star${star > 1 ? 's' : ''}`}
        >
          <Star
            className={`${iconClass} transition-colors ${
              star <= (hovered || rating)
                ? 'text-amber-500 fill-amber-500'
                : 'text-muted-foreground/30'
            }`}
          />
        </button>
      ))}
    </div>
  );
}

// ─── Main Component ─────────────────────────────────────────────────────────

export default function MarketplaceView() {
  const [items, setItems] = useState<MarketplaceItem[]>(MARKETPLACE_ITEMS);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [selectedItem, setSelectedItem] = useState<MarketplaceItem | null>(null);
  const [showDetail, setShowDetail] = useState(false);
  const [sortBy, setSortBy] = useState<'popular' | 'newest' | 'rating'>('popular');
  const [activeTab, setActiveTab] = useState<'all' | 'trending' | 'new' | 'installed'>('all');
  const [priceFilter, setPriceFilter] = useState<'all' | 'free' | 'paid'>('all');
  const [ratingFilter, setRatingFilter] = useState<'all' | '4+' | '4.5+'>('all');

  const featuredItem = useMemo(
    () => items.find((i) => i.featured && !i.installed) || items[0],
    [items]
  );

  const filtered = useMemo(() => {
    let result = [...items];

    // Tab filter
    if (activeTab === 'trending') {
      result = result.filter((i) => i.downloads >= 2000);
    } else if (activeTab === 'new') {
      const weekAgo = new Date();
      weekAgo.setDate(weekAgo.getDate() - 14);
      result = result.filter((i) => new Date(i.updatedAt) >= weekAgo);
    } else if (activeTab === 'installed') {
      result = result.filter((i) => i.installed);
    }

    // Search
    if (search) {
      const q = search.toLowerCase();
      result = result.filter(
        (item) =>
          item.name.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q) ||
          item.tags.some((t) => t.toLowerCase().includes(q)) ||
          item.author.toLowerCase().includes(q)
      );
    }

    // Category
    if (category !== 'all') {
      result = result.filter((item) => item.category === category);
    }

    // Price filter
    if (priceFilter !== 'all') {
      result = result.filter((item) => item.price === priceFilter);
    }

    // Rating filter
    if (ratingFilter === '4+') {
      result = result.filter((item) => item.rating >= 4);
    } else if (ratingFilter === '4.5+') {
      result = result.filter((item) => item.rating >= 4.5);
    }

    // Sort
    if (sortBy === 'popular') result.sort((a, b) => b.downloads - a.downloads);
    else if (sortBy === 'rating') result.sort((a, b) => b.rating - a.rating);
    else if (sortBy === 'newest') result.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

    return result;
  }, [items, search, category, sortBy, activeTab, priceFilter, ratingFilter]);

  const handleInstall = (id: string) => {
    setItems((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, installed: !item.installed, downloads: item.installed ? item.downloads - 1 : item.downloads + 1 }
          : item
      )
    );
    const item = items.find((i) => i.id === id);
    if (selectedItem?.id === id) {
      setSelectedItem((prev) => (prev ? { ...prev, installed: !prev.installed } : null));
    }
    toast.success(item?.installed ? `${item?.name} removed` : `${item?.name} installed successfully!`);
  };

  const openDetail = (item: MarketplaceItem) => {
    setSelectedItem(item);
    setShowDetail(true);
  };

  const handleRate = (itemId: string, rating: number) => {
    setItems((prev) => prev.map((item) => (item.id === itemId ? { ...item, userRating: rating } : item)));
    if (selectedItem?.id === itemId) {
      setSelectedItem((prev) => (prev ? { ...prev, userRating: rating } : null));
    }
    toast.success(`Rated ${rating} star${rating > 1 ? 's' : ''}!`);
  };

  return (
    <div className="flex-1 min-h-0 overflow-y-auto p-6 space-y-6">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-center justify-between"
      >
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Marketplace</h1>
          <p className="text-muted-foreground mt-1">
            Discover agents, tools, and templates to supercharge your workflow
          </p>
        </div>
        <Badge variant="outline" className="gap-1.5 px-3 py-1.5">
          <Store className="w-3.5 h-3.5" />
          {items.length} items
        </Badge>
      </motion.div>

      {/* Plugin of the Week Banner */}
      <div className="bg-gradient-to-r from-nova/10 via-teal-500/5 to-emerald-500/10 border border-nova/20 rounded-xl p-4 mb-4">
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 text-amber-500 bg-amber-500/10 p-2.5 rounded-xl shrink-0">
            <Star className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs text-amber-600 font-medium">Plugin of the Week</p>
            <p className="text-sm font-semibold">NovaPDF Pro</p>
            <p className="text-xs text-muted-foreground">Professional PDF generation with AI-powered formatting</p>
          </div>
          <Button variant="outline" size="sm" className="text-xs shrink-0" onClick={() => { const item = items.find(i => i.featured); if (item) openDetail(item); }}>
            View
            <ChevronRight className="w-3 h-3 ml-1" />
          </Button>
        </div>
      </div>

      {/* Featured Banner */}
      {featuredItem && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
        >
          <Card
            className="relative overflow-hidden border-0 cursor-pointer group"
            onClick={() => openDetail(featuredItem)}
          >
            <div className="absolute inset-0 bg-gradient-to-r from-nova/90 via-nova/70 to-nova/40" />
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_80%_50%,rgba(255,255,255,0.1),transparent)]" />
            <CardContent className="relative p-6 md:p-8">
              <div className="flex flex-col md:flex-row items-start md:items-center gap-5">
                <div className="p-4 rounded-2xl bg-white/20 backdrop-blur-sm shadow-lg shrink-0">
                  <featuredItem.icon className="w-8 h-8 text-nova-foreground" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <Badge className="bg-white/20 text-nova-foreground text-[10px] px-2 py-0 border-0 backdrop-blur-sm">
                      <Flame className="w-3 h-3 mr-1" />
                      Featured
                    </Badge>
                    {featuredItem.price === 'paid' && (
                      <Badge className="bg-white/20 text-nova-foreground text-[10px] px-2 py-0 border-0 backdrop-blur-sm">
                        <DollarSign className="w-3 h-3 mr-1" />
                        {featuredItem.priceAmount}
                      </Badge>
                    )}
                  </div>
                  <h2 className="text-xl md:text-2xl font-bold text-nova-foreground">{featuredItem.name}</h2>
                  <p className="text-sm text-nova-foreground/80 mt-1 line-clamp-2 max-w-2xl">
                    {featuredItem.description}
                  </p>
                  <div className="flex items-center gap-4 mt-3 text-nova-foreground/70">
                    <span className="flex items-center gap-1 text-sm">
                      <Star className="w-3.5 h-3.5 text-amber-300 fill-amber-300" />
                      {featuredItem.rating}
                    </span>
                    <span className="text-sm">by {featuredItem.author}</span>
                    <span className="text-sm">{featuredItem.downloads.toLocaleString()} downloads</span>
                  </div>
                </div>
                <div className="shrink-0 flex flex-col items-end gap-3">
                  <div className="hidden md:flex gap-6 text-center text-nova-foreground">
                    <div>
                      <p className="text-2xl font-bold">{items.length}</p>
                      <p className="text-xs opacity-70">Listings</p>
                    </div>
                    <div>
                      <p className="text-2xl font-bold">
                        {items.reduce((a, b) => a + b.downloads, 0).toLocaleString()}
                      </p>
                      <p className="text-xs opacity-70">Downloads</p>
                    </div>
                  </div>
                  <Button
                    className="bg-nova-foreground/20 hover:bg-nova-foreground/30 text-nova-foreground backdrop-blur-sm border border-nova-foreground/20"
                    onClick={(e) => {
                      e.stopPropagation();
                      openDetail(featuredItem);
                    }}
                  >
                    Learn More
                    <ChevronRight className="w-4 h-4 ml-1" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* Search + Filters Row */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="space-y-3"
      >
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search agents, tools, templates..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10"
            />
          </div>
          <div className="flex gap-2 flex-wrap">
            {/* Price filter */}
            <Select value={priceFilter} onValueChange={(v) => setPriceFilter(v as 'all' | 'free' | 'paid')}>
              <SelectTrigger className="w-[110px] h-9 text-xs">
                <DollarSign className="w-3 h-3 mr-1" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Prices</SelectItem>
                <SelectItem value="free">Free</SelectItem>
                <SelectItem value="paid">Paid</SelectItem>
              </SelectContent>
            </Select>

            {/* Rating filter */}
            <Select value={ratingFilter} onValueChange={(v) => setRatingFilter(v as 'all' | '4+' | '4.5+')}>
              <SelectTrigger className="w-[120px] h-9 text-xs">
                <Star className="w-3 h-3 mr-1" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Ratings</SelectItem>
                <SelectItem value="4+">4+ Stars</SelectItem>
                <SelectItem value="4.5+">4.5+ Stars</SelectItem>
              </SelectContent>
            </Select>

            {/* Sort */}
            {(['popular', 'newest', 'rating'] as const).map((s) => (
              <Button
                key={s}
                variant={sortBy === s ? 'default' : 'outline'}
                size="sm"
                className="h-9 text-xs capitalize"
                onClick={() => setSortBy(s)}
              >
                {s === 'popular' && <TrendingUp className="w-3 h-3 mr-1.5" />}
                {s === 'rating' && <Star className="w-3 h-3 mr-1.5" />}
                {s === 'newest' && <Sparkle className="w-3 h-3 mr-1.5" />}
                {s}
              </Button>
            ))}
          </div>
        </div>

        {/* Tab bar: All / Trending / New Arrivals / My Installations */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {([
            { id: 'all' as const, label: 'All', icon: Grid3X3 },
            { id: 'trending' as const, label: 'Trending', icon: TrendingUp },
            { id: 'new' as const, label: 'New Arrivals', icon: Sparkle },
            { id: 'installed' as const, label: 'My Installations', icon: Package },
          ]).map((tab) => (
            <Button
              key={tab.id}
              variant={activeTab === tab.id ? 'default' : 'outline'}
              size="sm"
              className="gap-1.5 shrink-0 text-xs h-8"
              onClick={() => setActiveTab(tab.id)}
            >
              <tab.icon className="w-3.5 h-3.5" />
              {tab.label}
              {tab.id === 'installed' && items.filter((i) => i.installed).length > 0 && (
                <Badge variant="secondary" className="text-[9px] px-1.5 py-0 ml-0.5 h-4">
                  {items.filter((i) => i.installed).length}
                </Badge>
              )}
            </Button>
          ))}

          <Separator orientation="vertical" className="h-6 mx-1" />

          {/* Category filters */}
          {CATEGORIES.map((cat) => (
            <Button
              key={cat.id}
              variant={category === cat.id ? 'secondary' : 'ghost'}
              size="sm"
              className="gap-1.5 shrink-0 text-xs h-8"
              onClick={() => setCategory(cat.id)}
            >
              <cat.icon className="w-3 h-3" />
              {cat.label}
            </Button>
          ))}
        </div>
      </motion.div>

      {/* Results count */}
      <div className="flex items-center justify-between">
        <p className="text-xs text-muted-foreground">
          Showing {filtered.length} of {items.length} items
        </p>
        {(search || priceFilter !== 'all' || ratingFilter !== 'all' || category !== 'all' || activeTab !== 'all') && (
          <Button
            variant="ghost"
            size="sm"
            className="text-xs h-7"
            onClick={() => {
              setSearch('');
              setPriceFilter('all');
              setRatingFilter('all');
              setCategory('all');
              setActiveTab('all');
            }}
          >
            Clear Filters
          </Button>
        )}
      </div>

      {/* Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <AnimatePresence mode="popLayout">
          {filtered.map((item, i) => (
            <motion.div
              key={item.id}
              layout
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ delay: 0.1 + i * 0.03 }}
              whileHover={{ y: -2 }}
            >
              <Card
                className="h-full hover:shadow-lg transition-all cursor-pointer group"
                onClick={() => openDetail(item)}
              >
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className={`p-2.5 rounded-xl ${item.color}`}>
                        <item.icon className="w-5 h-5" />
                      </div>
                      <div>
                        <CardTitle className="text-base flex items-center gap-2">
                          {item.name}
                          {item.featured && (
                            <Badge className="bg-nova text-nova-foreground text-[9px] px-1.5 py-0 border-0">
                              Featured
                            </Badge>
                          )}
                          {item.price === 'paid' && (
                            <Badge variant="outline" className="text-[9px] px-1.5 py-0 text-amber-600 border-amber-500/30">
                              <DollarSign className="w-2.5 h-2.5 mr-0.5" />
                              {item.priceAmount}
                            </Badge>
                          )}
                        </CardTitle>
                        <CardDescription className="text-xs">by {item.author}</CardDescription>
                      </div>
                    </div>
                    {item.installed && (
                      <Badge variant="secondary" className="text-[10px] shrink-0">
                        <Check className="w-3 h-3 mr-1" /> Installed
                      </Badge>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="pb-3">
                  <p className="text-sm text-muted-foreground line-clamp-2">{item.description}</p>
                  <div className="flex flex-wrap gap-1 mt-3">
                    {item.tags.map((tag) => (
                      <Badge key={tag} variant="outline" className="text-[10px] px-1.5 py-0">
                        {tag}
                      </Badge>
                    ))}
                  </div>
                  {/* Rating stars */}
                  <div className="flex items-center gap-2 mt-3">
                    <StarRating rating={item.userRating || Math.round(item.rating)} onRate={(r) => handleRate(item.id, r)} />
                    <span className="text-xs text-muted-foreground">{item.rating}</span>
                    <span className="text-xs text-muted-foreground">({item.stars})</span>
                  </div>
                </CardContent>
                <CardFooter className="pt-0">
                  <div className="flex items-center justify-between w-full">
                    <div className="flex items-center gap-3 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <Download className="w-3 h-3" />
                        {item.downloads.toLocaleString()}
                      </span>
                      <span className="flex items-center gap-1 text-emerald-500">
                        <TrendingUp className="w-3 h-3" />
                        +{(item.downloads % 15 + 3)}%
                      </span>
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {new Date(item.updatedAt).toLocaleDateString()}
                      </span>
                    </div>
                    <Button
                      size="sm"
                      variant={item.installed ? 'outline' : 'default'}
                      className={
                        item.installed ? '' : 'bg-nova hover:bg-nova/90 text-nova-foreground'
                      }
                      onClick={(e) => {
                        e.stopPropagation();
                        handleInstall(item.id);
                      }}
                    >
                      {item.installed ? (
                        'Remove'
                      ) : (
                        <>
                          <Download className="w-3.5 h-3.5 mr-1" />
                          Install
                        </>
                      )}
                    </Button>
                  </div>
                </CardFooter>
              </Card>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {filtered.length === 0 && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="text-center py-12"
        >
          <div className="w-16 h-16 rounded-2xl bg-muted/50 flex items-center justify-center mx-auto mb-4">
            <Store className="w-8 h-8 text-muted-foreground/50" />
          </div>
          <h3 className="font-medium">No items found</h3>
          <p className="text-sm text-muted-foreground mt-1">Try adjusting your search or filters</p>
        </motion.div>
      )}

      {/* Detail Modal */}
      <Dialog open={showDetail} onOpenChange={setShowDetail}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          {selectedItem && (
            <>
              <DialogHeader>
                <div className="flex items-start gap-4">
                  <div className={`p-4 rounded-xl ${selectedItem.color} shrink-0`}>
                    <selectedItem.icon className="w-7 h-7" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <DialogTitle className="text-lg">{selectedItem.name}</DialogTitle>
                      {selectedItem.featured && (
                        <Badge className="bg-nova text-nova-foreground text-[9px] px-1.5 py-0 border-0">
                          Featured
                        </Badge>
                      )}
                    </div>
                    <DialogDescription className="mt-1">
                      by {selectedItem.author} · v{selectedItem.version}
                    </DialogDescription>
                    <div className="flex items-center gap-3 mt-2">
                      <StarRating rating={Math.round(selectedItem.rating)} onRate={(r) => handleRate(selectedItem.id, r)} size="md" />
                      <span className="text-sm font-medium">{selectedItem.rating}</span>
                      <span className="text-xs text-muted-foreground">({selectedItem.stars} ratings)</span>
                      {selectedItem.price === 'paid' && (
                        <Badge variant="outline" className="text-xs text-amber-600 border-amber-500/30 ml-2">
                          <DollarSign className="w-3 h-3 mr-0.5" />
                          {selectedItem.priceAmount}
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>
              </DialogHeader>

              <div className="space-y-5 mt-2">
                {/* Description */}
                <div>
                  <h4 className="text-sm font-semibold mb-2">About</h4>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {selectedItem.longDescription}
                  </p>
                </div>

                {/* Stats */}
                <div className="grid grid-cols-4 gap-3">
                  {[
                    { label: 'Downloads', value: selectedItem.downloads.toLocaleString(), icon: Download },
                    { label: 'Rating', value: selectedItem.rating.toString(), icon: Star },
                    { label: 'Stars', value: selectedItem.stars.toString(), icon: ThumbsUp },
                    { label: 'Version', value: selectedItem.version, icon: Shield },
                  ].map((stat) => (
                    <div key={stat.label} className="text-center p-3 rounded-lg bg-muted/50">
                      <stat.icon className="w-4 h-4 mx-auto text-muted-foreground mb-1" />
                      <p className="text-base font-bold">{stat.value}</p>
                      <p className="text-[10px] text-muted-foreground">{stat.label}</p>
                    </div>
                  ))}
                </div>

                {/* Screenshots Placeholder */}
                <div>
                  <h4 className="text-sm font-semibold mb-2">Screenshots</h4>
                  <div className="grid grid-cols-3 gap-2">
                    {[1, 2, 3].map((n) => (
                      <div
                        key={n}
                        className="aspect-video rounded-lg bg-muted/50 flex items-center justify-center border border-dashed border-border/50"
                      >
                        <div className="text-center">
                          <ImageIcon className="w-6 h-6 mx-auto text-muted-foreground/30 mb-1" />
                          <p className="text-[9px] text-muted-foreground/40">Screenshot {n}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Tags */}
                <div>
                  <h4 className="text-sm font-semibold mb-2">Tags</h4>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedItem.tags.map((tag) => (
                      <Badge key={tag} variant="outline">
                        {tag}
                      </Badge>
                    ))}
                    <Badge variant="outline" className="capitalize">{selectedItem.category}</Badge>
                    <Badge variant="outline" className="capitalize">
                      {selectedItem.price === 'free' ? 'Free' : selectedItem.priceAmount}
                    </Badge>
                  </div>
                </div>

                <Separator />

                {/* Reviews */}
                <div>
                  <h4 className="text-sm font-semibold mb-3">Reviews</h4>
                  <div className="space-y-3">
                    {selectedItem.reviews.map((review, idx) => (
                      <div key={idx} className="p-3 rounded-lg bg-muted/30 border border-border/30">
                        <div className="flex items-center justify-between mb-1">
                          <div className="flex items-center gap-2">
                            <div className="w-6 h-6 rounded-full bg-nova/10 flex items-center justify-center">
                              <User className="w-3 h-3 text-nova" />
                            </div>
                            <span className="text-sm font-medium">{review.user}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <StarRating rating={review.rating} />
                            <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                              <Calendar className="w-2.5 h-2.5" />
                              {new Date(review.date).toLocaleDateString()}
                            </span>
                          </div>
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">{review.comment}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <DialogFooter className="mt-4">
                <Button variant="outline" onClick={() => setShowDetail(false)}>
                  Close
                </Button>
                <Button
                  className={
                    selectedItem.installed
                      ? ''
                      : 'bg-nova hover:bg-nova/90 text-nova-foreground'
                  }
                  onClick={() => {
                    handleInstall(selectedItem.id);
                    setShowDetail(false);
                  }}
                >
                  {selectedItem.installed ? (
                    <>
                      <Check className="w-4 h-4 mr-2" />
                      Installed
                    </>
                  ) : (
                    <>
                      <Download className="w-4 h-4 mr-2" />
                      {selectedItem.price === 'paid'
                        ? `Install (${selectedItem.priceAmount})`
                        : 'Install Now'}
                    </>
                  )}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
