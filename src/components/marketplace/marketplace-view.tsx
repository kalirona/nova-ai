'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Store,
  Search,
  Download,
  Star,
  Sparkles,
  Bot,
  FileText,
  Image,
  Code,
  Brain,
  MessageSquare,
  Grid3X3,
  TrendingUp,
  Sparkle,
  Check,
  Zap,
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

const MARKETPLACE_ITEMS = [
  {
    id: '1',
    name: 'Code Review Agent',
    description: 'Automated code review with best practices, security checks, and optimization suggestions',
    category: 'agent',
    author: 'Nova Team',
    downloads: 2340,
    rating: 4.8,
    stars: 124,
    icon: Code,
    color: 'bg-blue-500/10 text-blue-600 dark:text-blue-400',
    tags: ['coding', 'review', 'best-practices'],
    featured: true,
    installed: false,
    version: '2.1.0',
  },
  {
    id: '2',
    name: 'Technical Writer Pro',
    description: 'Generate professional technical documentation, API docs, and guides with consistent formatting',
    category: 'agent',
    author: 'DocGen Labs',
    downloads: 1890,
    rating: 4.7,
    stars: 98,
    icon: FileText,
    color: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
    tags: ['writing', 'documentation', 'technical'],
    featured: true,
    installed: false,
    version: '1.8.0',
  },
  {
    id: '3',
    name: 'Smart Image Editor',
    description: 'AI-powered image editing with style transfer, enhancement, and background removal capabilities',
    category: 'tool',
    author: 'PixelAI',
    downloads: 3200,
    rating: 4.9,
    stars: 215,
    icon: Image,
    color: 'bg-purple-500/10 text-purple-600 dark:text-purple-400',
    tags: ['image', 'editing', 'ai'],
    featured: false,
    installed: true,
    version: '3.0.2',
  },
  {
    id: '4',
    name: 'Data Analyst Bot',
    description: 'Analyze datasets, generate charts, and provide insights with natural language queries',
    category: 'agent',
    author: 'DataWise',
    downloads: 1560,
    rating: 4.6,
    stars: 76,
    icon: Brain,
    color: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
    tags: ['data', 'analytics', 'charts'],
    featured: false,
    installed: false,
    version: '1.5.0',
  },
  {
    id: '5',
    name: 'Customer Support AI',
    description: 'Intelligent customer support with context awareness, sentiment analysis, and auto-escalation',
    category: 'agent',
    author: 'SupportFlow',
    downloads: 4100,
    rating: 4.8,
    stars: 189,
    icon: MessageSquare,
    color: 'bg-teal-500/10 text-teal-600 dark:text-teal-400',
    tags: ['support', 'customer', 'automation'],
    featured: true,
    installed: false,
    version: '2.3.1',
  },
  {
    id: '6',
    name: 'SEO Content Optimizer',
    description: 'Optimize content for search engines with keyword analysis, readability scoring, and suggestions',
    category: 'tool',
    author: 'RankBoost',
    downloads: 2780,
    rating: 4.5,
    stars: 134,
    icon: TrendingUp,
    color: 'bg-orange-500/10 text-orange-600 dark:text-orange-400',
    tags: ['seo', 'content', 'marketing'],
    featured: false,
    installed: false,
    version: '1.2.0',
  },
  {
    id: '7',
    name: 'Meeting Summarizer',
    description: 'Transcribe and summarize meetings with action items, decisions, and key discussion points',
    category: 'tool',
    author: 'MeetingAI',
    downloads: 3450,
    rating: 4.7,
    stars: 167,
    icon: FileText,
    color: 'bg-pink-500/10 text-pink-600 dark:text-pink-400',
    tags: ['meetings', 'summarization', 'productivity'],
    featured: false,
    installed: true,
    version: '2.0.0',
  },
  {
    id: '8',
    name: 'Creative Writing Assistant',
    description: 'Story generation, poetry, brainstorming, and creative content with multiple style options',
    category: 'agent',
    author: 'CreativeAI',
    downloads: 5120,
    rating: 4.9,
    stars: 312,
    icon: Sparkles,
    color: 'bg-violet-500/10 text-violet-600 dark:text-violet-400',
    tags: ['creative', 'writing', 'stories'],
    featured: true,
    installed: false,
    version: '3.1.0',
  },
];

const CATEGORIES = [
  { id: 'all', label: 'All', icon: Grid3X3 },
  { id: 'agent', label: 'Agents', icon: Bot },
  { id: 'tool', label: 'Tools', icon: Zap },
  { id: 'template', label: 'Templates', icon: FileText },
  { id: 'integration', label: 'Integrations', icon: Code },
];

export default function MarketplaceView() {
  const [items, setItems] = useState(MARKETPLACE_ITEMS);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [selectedItem, setSelectedItem] = useState<typeof MARKETPLACE_ITEMS[0] | null>(null);
  const [showDetail, setShowDetail] = useState(false);
  const [sortBy, setSortBy] = useState<'popular' | 'newest' | 'rating'>('popular');

  const filtered = items
    .filter((item) => {
      const matchSearch =
        item.name.toLowerCase().includes(search.toLowerCase()) ||
        item.description.toLowerCase().includes(search.toLowerCase()) ||
        item.tags.some((t) => t.toLowerCase().includes(search.toLowerCase()));
      const matchCategory = category === 'all' || item.category === category;
      return matchSearch && matchCategory;
    })
    .sort((a, b) => {
      if (sortBy === 'popular') return b.downloads - a.downloads;
      if (sortBy === 'rating') return b.rating - a.rating;
      return 0;
    });

  const handleInstall = (id: string) => {
    setItems((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, installed: !item.installed, downloads: item.installed ? item.downloads - 1 : item.downloads + 1 } : item
      )
    );
    if (selectedItem?.id === id) {
      setSelectedItem((prev) => prev ? { ...prev, installed: !prev.installed } : null);
    }
  };

  const openDetail = (item: typeof MARKETPLACE_ITEMS[0]) => {
    setSelectedItem(item);
    setShowDetail(true);
  };

  return (
    <div className="flex-1 overflow-y-auto p-6 space-y-6">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Marketplace</h1>
          <p className="text-muted-foreground mt-1">Discover agents, tools, and templates to supercharge your workflow</p>
        </div>
        <Badge variant="outline" className="gap-1.5 px-3 py-1.5">
          <Store className="w-3.5 h-3.5" />
          {items.length} items
        </Badge>
      </motion.div>

      {/* Featured Banner */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
        <Card className="bg-gradient-to-r from-teal-500/10 via-emerald-500/5 to-cyan-500/10 border-teal-500/20">
          <CardContent className="p-6">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-2xl bg-gradient-to-br from-teal-500 to-emerald-500 shadow-lg">
                <Sparkles className="w-6 h-6 text-white" />
              </div>
              <div className="flex-1">
                <h2 className="font-semibold text-lg">Nova AI Marketplace</h2>
                <p className="text-sm text-muted-foreground mt-0.5">
                  Extend your workspace with community-built agents and tools. Install instantly and start using right away.
                </p>
              </div>
              <div className="hidden md:flex gap-6 text-center">
                <div>
                  <p className="text-2xl font-bold">{items.length}</p>
                  <p className="text-xs text-muted-foreground">Listings</p>
                </div>
                <div>
                  <p className="text-2xl font-bold">{items.reduce((a, b) => a + b.downloads, 0).toLocaleString()}</p>
                  <p className="text-xs text-muted-foreground">Downloads</p>
                </div>
                <div>
                  <p className="text-2xl font-bold">{items.filter((i) => i.featured).length}</p>
                  <p className="text-xs text-muted-foreground">Featured</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* Search + Filters */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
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
          <div className="flex gap-2">
            {(['popular', 'newest', 'rating'] as const).map((s) => (
              <Button
                key={s}
                variant={sortBy === s ? 'default' : 'outline'}
                size="sm"
                onClick={() => setSortBy(s)}
                className="capitalize"
              >
                {s === 'popular' && <TrendingUp className="w-3.5 h-3.5 mr-1.5" />}
                {s === 'rating' && <Star className="w-3.5 h-3.5 mr-1.5" />}
                {s === 'newest' && <Sparkle className="w-3.5 h-3.5 mr-1.5" />}
                {s}
              </Button>
            ))}
          </div>
        </div>

        {/* Category Tabs */}
        <div className="flex gap-2 mt-3 overflow-x-auto pb-1">
          {CATEGORIES.map((cat) => (
            <Button
              key={cat.id}
              variant={category === cat.id ? 'default' : 'outline'}
              size="sm"
              className="gap-1.5 shrink-0"
              onClick={() => setCategory(cat.id)}
            >
              <cat.icon className="w-3.5 h-3.5" />
              {cat.label}
            </Button>
          ))}
        </div>
      </motion.div>

      {/* Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((item, i) => (
          <motion.div
            key={item.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 + i * 0.03 }}
            whileHover={{ y: -2 }}
          >
            <Card className="h-full hover:shadow-lg transition-all cursor-pointer group" onClick={() => openDetail(item)}>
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
                          <Badge className="bg-gradient-to-r from-teal-500 to-emerald-500 text-white text-[9px] px-1.5 py-0 border-0">
                            Featured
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
              </CardContent>
              <CardFooter className="pt-0">
                <div className="flex items-center justify-between w-full">
                  <div className="flex items-center gap-3 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Download className="w-3 h-3" />{item.downloads.toLocaleString()}
                    </span>
                    <span className="flex items-center gap-1">
                      <Star className="w-3 h-3 text-amber-500" />{item.rating}
                    </span>
                    <span>v{item.version}</span>
                  </div>
                  <Button
                    size="sm"
                    variant={item.installed ? 'outline' : 'default'}
                    className={
                      item.installed
                        ? ''
                        : 'bg-gradient-to-r from-teal-500 to-emerald-500 hover:from-teal-600 hover:to-emerald-600'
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
      </div>

      {filtered.length === 0 && (
        <div className="text-center py-12">
          <Store className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
          <h3 className="font-medium">No items found</h3>
          <p className="text-sm text-muted-foreground mt-1">Try adjusting your search or filters</p>
        </div>
      )}

      {/* Detail Dialog */}
      <Dialog open={showDetail} onOpenChange={setShowDetail}>
        <DialogContent className="max-w-lg">
          {selectedItem && (
            <>
              <DialogHeader>
                <div className="flex items-center gap-3">
                  <div className={`p-3 rounded-xl ${selectedItem.color}`}>
                    <selectedItem.icon className="w-6 h-6" />
                  </div>
                  <div>
                    <DialogTitle className="text-lg">{selectedItem.name}</DialogTitle>
                    <DialogDescription>by {selectedItem.author} · v{selectedItem.version}</DialogDescription>
                  </div>
                </div>
              </DialogHeader>
              <div className="space-y-4">
                <p className="text-sm text-muted-foreground">{selectedItem.description}</p>
                <div className="grid grid-cols-3 gap-3">
                  <div className="text-center p-3 rounded-lg bg-muted/50">
                    <p className="text-lg font-bold">{selectedItem.downloads.toLocaleString()}</p>
                    <p className="text-xs text-muted-foreground">Downloads</p>
                  </div>
                  <div className="text-center p-3 rounded-lg bg-muted/50">
                    <p className="text-lg font-bold flex items-center justify-center gap-1">
                      <Star className="w-4 h-4 text-amber-500" />
                      {selectedItem.rating}
                    </p>
                    <p className="text-xs text-muted-foreground">Rating</p>
                  </div>
                  <div className="text-center p-3 rounded-lg bg-muted/50">
                    <p className="text-lg font-bold">{selectedItem.stars}</p>
                    <p className="text-xs text-muted-foreground">Stars</p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {selectedItem.tags.map((tag) => (
                    <Badge key={tag} variant="outline">{tag}</Badge>
                  ))}
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setShowDetail(false)}>Close</Button>
                <Button
                  className={
                    selectedItem.installed
                      ? ''
                      : 'bg-gradient-to-r from-teal-500 to-emerald-500 hover:from-teal-600 hover:to-emerald-600'
                  }
                  onClick={() => {
                    handleInstall(selectedItem.id);
                    setShowDetail(false);
                  }}
                >
                  {selectedItem.installed ? (
                    <>
                      <Check className="w-4 h-4 mr-2" /> Installed
                    </>
                  ) : (
                    <>
                      <Download className="w-4 h-4 mr-2" /> Install Now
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