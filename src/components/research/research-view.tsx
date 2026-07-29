'use client';

import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search,
  Globe,
  BookOpen,
  FileText,
  Copy,
  ExternalLink,
  Sparkles,
  Brain,
  RefreshCw,
  Lightbulb,
  Star,
  Clock,
  ArrowRight,
  Loader2,
  Bookmark,
  BookmarkCheck,
  Check,
  ChevronRight,
  History,
  Layers,
  Download,
  Zap,
  FlaskConical,
  MessageSquare,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';

interface SourceResult {
  id: string;
  title: string;
  url: string;
  snippet: string;
  source: string;
  date: string;
  relevance: number;
}

interface ResearchSession {
  id: string;
  query: string;
  mode: 'quick' | 'deep';
  timestamp: string;
  resultCount: number;
}

const SAMPLE_RESULTS: SourceResult[] = [
  {
    id: '1',
    title: 'Understanding Transformer Architecture in Modern AI',
    url: 'https://arxiv.org/abs/1706.03762',
    snippet: 'The transformer architecture, introduced in "Attention Is All You Need", has become the foundation for modern language models. Key innovations include self-attention mechanisms and positional encoding...',
    source: 'arxiv.org',
    date: '2025-01-10',
    relevance: 0.95,
  },
  {
    id: '2',
    title: 'Best Practices for Building Production AI Applications',
    url: 'https://medium.com/production-ai',
    snippet: 'Building reliable AI applications requires careful consideration of model selection, deployment strategies, monitoring, and user experience design. This guide covers essential patterns and anti-patterns...',
    source: 'medium.com',
    date: '2025-01-08',
    relevance: 0.91,
  },
  {
    id: '3',
    title: 'The Evolution of Retrieval-Augmented Generation (RAG)',
    url: 'https://distill.pub/rag-evolution',
    snippet: 'RAG systems have evolved significantly since their introduction. Modern approaches incorporate hybrid search, re-ranking, and multi-step reasoning to produce more accurate and contextual responses...',
    source: 'distill.pub',
    date: '2025-01-05',
    relevance: 0.88,
  },
  {
    id: '4',
    title: 'Prompt Engineering: Techniques and Applications',
    url: 'https://paperswithcode.com/prompt-eng',
    snippet: 'Effective prompt engineering is crucial for maximizing AI model performance. Techniques include chain-of-thought prompting, few-shot learning, and structured output formatting...',
    source: 'paperswithcode.com',
    date: '2024-12-28',
    relevance: 0.85,
  },
];

const SAMPLE_ANALYSIS = `## Research Analysis

### Key Findings
1. **Transformer Architecture** remains the dominant paradigm for NLP tasks, with recent innovations in efficient attention mechanisms reducing computational costs by up to 40%.

2. **Production AI** requires a multi-layered approach combining model serving, monitoring, and user feedback loops.

3. **RAG Systems** are evolving toward multi-modal retrieval and agentic architectures that can perform complex research tasks autonomously.

### Trends
- **Efficiency**: Smaller, more specialized models are outperforming larger general models on specific tasks
- **Agentic AI**: Autonomous agents capable of multi-step reasoning and tool use
- **Multi-modal**: Integration of text, image, and audio understanding in unified architectures

### Recommendations
- Consider hybrid approaches combining RAG with fine-tuning for domain-specific applications
- Invest in observability and monitoring infrastructure before scaling
- Prioritize user experience and feedback mechanisms in AI product development`;

const RESEARCH_TOPICS = ['Machine Learning', 'Climate Science', 'Quantum Computing', 'Biotech'];

const SAMPLE_SOURCES = [
  { title: 'Attention Is All You Need', authors: 'Vaswani et al.', year: 2017, citations: 125000 },
  { title: 'Retrieval-Augmented Generation', authors: 'Lewis et al.', year: 2020, citations: 8400 },
  { title: 'Chain-of-Thought Prompting', authors: 'Wei et al.', year: 2022, citations: 5200 },
];

function getFaviconPlaceholder(domain: string): string {
  return domain.charAt(0).toUpperCase();
}

function getRelevanceColor(r: number): string {
  if (r >= 0.9) return 'bg-emerald-500';
  if (r >= 0.8) return 'bg-amber-500';
  return 'bg-red-500';
}

export default function ResearchView() {
  const [query, setQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [results, setResults] = useState<SourceResult[]>(SAMPLE_RESULTS);
  const [analysis, setAnalysis] = useState(SAMPLE_ANALYSIS);
  const [activeTab, setActiveTab] = useState('search');
  const [bookmarked, setBookmarked] = useState<Set<string>>(new Set());
  const [isDeepMode, setIsDeepMode] = useState(false);
  const [isDeepResearching, setIsDeepResearching] = useState(false);
  const [deepQuery, setDeepQuery] = useState('');
  const [deepProgress, setDeepProgress] = useState(0);
  const [copied, setCopied] = useState(false);
  const [citationMode, setCitationMode] = useState<'summary' | 'detailed' | 'citations'>('summary');
  const [savedResearches, setSavedResearches] = useState<Array<{ id: string; query: string; timestamp: string }>>([]);
  const [history, setHistory] = useState<ResearchSession[]>([
    { id: 'h1', query: 'Transformer architecture evolution', mode: 'deep', timestamp: '2025-01-12T10:30:00Z', resultCount: 12 },
    { id: 'h2', query: 'RAG best practices 2025', mode: 'quick', timestamp: '2025-01-11T14:20:00Z', resultCount: 8 },
    { id: 'h3', query: 'Prompt engineering techniques', mode: 'quick', timestamp: '2025-01-10T09:15:00Z', resultCount: 6 },
  ]);
  const [hasSearched, setHasSearched] = useState(false);

  const handleClearResults = () => {
    setResults([]);
    setHasSearched(false);
    setQuery('');
    toast.success('Results cleared');
  };
  const progressInterval = useRef<ReturnType<typeof setInterval>>();

  const handleSearch = () => {
    if (!query.trim()) return;
    setIsSearching(true);
    setTimeout(() => {
      setIsSearching(false);
      setHasSearched(true);
    }, 1500);
  };

  const handleDeepResearch = () => {
    if (!deepQuery.trim()) return;
    setIsDeepResearching(true);
    setDeepProgress(0);

    const queryText = deepQuery.trim();
    setDeepQuery('');
    setHasSearched(true);

    const steps = [
      { label: 'Analyzing query...', target: 15 },
      { label: 'Searching academic databases...', target: 35 },
      { label: 'Retrieving relevant sources...', target: 55 },
      { label: 'Cross-referencing findings...', target: 75 },
      { label: 'Synthesizing report...', target: 90 },
      { label: 'Finalizing...', target: 100 },
    ];

    let stepIdx = 0;
    progressInterval.current = setInterval(() => {
      setDeepProgress((prev) => {
        const next = prev + Math.random() * 8 + 2;
        if (next >= steps[stepIdx]?.target && stepIdx < steps.length - 1) {
          stepIdx++;
        }
        return Math.min(next, 100);
      });
    }, 300);

    setTimeout(() => {
      if (progressInterval.current) clearInterval(progressInterval.current);
      setDeepProgress(100);
      setIsDeepResearching(false);
      setHistory((prev) => [
        {
          id: `h-${Date.now()}`,
          query: queryText,
          mode: 'deep',
          timestamp: new Date().toISOString(),
          resultCount: 12,
        },
        ...prev,
      ]);
      setDeepProgress(0);
    }, 5000);
  };

  useEffect(() => {
    return () => {
      if (progressInterval.current) clearInterval(progressInterval.current);
    };
  }, []);

  const toggleBookmark = (id: string) => {
    setBookmarked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const exportResults = () => {
    const text = results.map((r) => `[${r.title}](${r.url})\n${r.snippet}\n---`).join('\n\n');
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      toast.success('Results copied to clipboard!');
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const formatTimestamp = (ts: string) => {
    const diff = Date.now() - new Date(ts).getTime();
    const hrs = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);
    if (hrs < 1) return 'Just now';
    if (hrs < 24) return `${hrs}h ago`;
    if (days < 7) return `${days}d ago`;
    return new Date(ts).toLocaleDateString();
  };

  return (
    <div className="flex-1 min-h-0 overflow-y-auto p-6 space-y-6">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">AI Research</h1>
          <p className="text-muted-foreground mt-1">Search, analyze, and synthesize information with AI assistance</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <Label htmlFor="deep-mode-toggle" className="text-sm cursor-pointer">
              {isDeepMode ? 'Deep Research' : 'Quick Search'}
            </Label>
            <Switch
              id="deep-mode-toggle"
              checked={isDeepMode}
              onCheckedChange={setIsDeepMode}
            />
          </div>
          <Button onClick={exportResults} variant="outline" size="sm">
            {copied ? <Check className="w-4 h-4 mr-2" /> : <Download className="w-4 h-4 mr-2" />}
            {copied ? 'Copied!' : 'Export'}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              if (query.trim()) {
                setSavedResearches((prev) => [
                  ...prev,
                  { id: `sr-${Date.now()}`, query: query.trim(), timestamp: new Date().toISOString() },
                ]);
                toast.success('Research saved!');
              }
            }}
          >
            <Bookmark className="w-4 h-4 mr-2" />
            Save Research
          </Button>
        </div>
      </motion.div>

      {/* Search Bar */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
        <Card className="shadow-sm">
          <CardContent className="p-4">
            <div className="flex gap-3">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  placeholder={isDeepMode ? 'Describe your research topic in detail for deep analysis...' : 'Ask a research question or enter a topic to explore...'}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                  className="pl-10 h-11"
                />
              </div>
              <Button
                onClick={handleSearch}
                disabled={isSearching || !query.trim()}
                className={isDeepMode
                  ? 'bg-gradient-to-r from-teal-500 to-emerald-500 hover:from-teal-600 hover:to-emerald-600'
                  : 'bg-nova hover:bg-nova/90 text-nova-foreground'
                }
              >
                {isSearching ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : isDeepMode ? (
                  <Brain className="w-4 h-4 mr-2" />
                ) : (
                  <Sparkles className="w-4 h-4 mr-2" />
                )}
                {isDeepMode ? 'Deep Research' : 'Research'}
              </Button>
            </div>
            <div className="flex gap-2 mt-3 flex-wrap">
              {['Latest AI trends 2026', 'Climate change solutions', 'Quantum computing breakthroughs', 'Space exploration missions', 'RAG best practices'].map((s) => (
                <Badge
                  key={s}
                  variant="secondary"
                  className="cursor-pointer hover:bg-nova/10 hover:text-nova transition-colors"
                  onClick={() => setQuery(s)}
                >
                  {s}
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* Research Topics Pills */}
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-xs text-muted-foreground mr-1">Research Topics:</span>
        {RESEARCH_TOPICS.map((topic) => (
          <button
            key={topic}
            onClick={() => setQuery(topic)}
            className="rounded-full bg-nova/10 text-nova border border-nova/20 px-3 py-1 text-xs cursor-pointer hover:bg-nova/20 transition-colors"
          >
            {topic}
          </button>
        ))}
      </div>

      {/* Quick Stats Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Total Sources', value: results.length, icon: Globe },
          { label: 'Bookmarked', value: bookmarked.size, icon: Bookmark },
          { label: 'Saved Research', value: savedResearches.length, icon: BookmarkCheck },
          { label: 'Search Sessions', value: history.length, icon: History },
        ].map((stat) => (
          <div key={stat.label} className="flex items-center gap-3 rounded-lg border border-border/50 px-3 py-2.5">
            <div className="p-1.5 rounded-md bg-nova/10 shrink-0">
              <stat.icon className="w-3.5 h-3.5 text-nova" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">{stat.label}</p>
              <p className="text-sm font-semibold">{stat.value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Deep Research Progress Panel */}
      <AnimatePresence>
        {isDeepMode && !isDeepResearching && !deepQuery && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
          >
            <Card className="border-nova/30 bg-gradient-to-br from-nova/5 to-transparent">
              <CardHeader className="pb-3">
                <div className="flex items-center gap-2">
                  <Brain className="w-5 h-5 text-nova" />
                  <CardTitle className="text-lg">Deep Research Mode</CardTitle>
                  <Badge className="bg-nova/10 text-nova border-nova/20 text-[10px]">AI-Powered</Badge>
                </div>
                <CardDescription>Enter a detailed research query for comprehensive AI-driven analysis with citations and key insights</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex gap-3">
                  <Textarea
                    placeholder="Describe your research topic in detail. AI will search, read, and synthesize information from multiple sources..."
                    value={deepQuery}
                    onChange={(e) => setDeepQuery(e.target.value)}
                    className="min-h-[80px]"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) handleDeepResearch();
                    }}
                  />
                  <Button
                    onClick={handleDeepResearch}
                    disabled={isDeepResearching || !deepQuery.trim()}
                    className="self-end bg-gradient-to-r from-nova to-teal-500 shrink-0"
                  >
                    <ArrowRight className="w-4 h-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Deep Research In Progress */}
      <AnimatePresence>
        {isDeepResearching && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
          >
            <Card className="border-nova/30 bg-gradient-to-br from-nova/5 to-teal-500/5">
              <CardContent className="p-5 space-y-4">
                <div className="flex items-center gap-3">
                  <Loader2 className="w-5 h-5 animate-spin text-nova" />
                  <span className="font-medium text-sm">Research in progress...</span>
                  <span className="text-xs text-muted-foreground ml-auto">{Math.round(deepProgress)}%</span>
                </div>
                {/* Progress bar */}
                <div className="h-2 rounded-full bg-muted overflow-hidden">
                  <motion.div
                    className="h-full rounded-full bg-gradient-to-r from-nova to-teal-500"
                    initial={{ width: '0%' }}
                    animate={{ width: `${deepProgress}%` }}
                    transition={{ duration: 0.3 }}
                  />
                </div>
                {/* Step indicators */}
                <div className="grid grid-cols-3 gap-2 mt-2">
                  {[
                    { label: 'Searching sources', icon: Search, min: 0 },
                    { label: 'Analyzing content', icon: Layers, min: 30 },
                    { label: 'Generating report', icon: FlaskConical, min: 60 },
                  ].map((step) => (
                    <div
                      key={step.label}
                      className={`flex items-center gap-2 text-xs px-3 py-2 rounded-lg transition-colors ${
                        deepProgress >= step.min
                          ? 'bg-nova/10 text-nova'
                          : 'bg-muted/50 text-muted-foreground'
                      }`}
                    >
                      <step.icon className="w-3.5 h-3.5" />
                      {step.label}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Results Tabs */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-4 max-w-lg">
            <TabsTrigger value="search" className="gap-1.5">
              <Globe className="w-3.5 h-3.5" />
              Web Results
              <Badge variant="secondary" className="ml-1 text-[10px] px-1.5">{results.length}</Badge>
            </TabsTrigger>
            <TabsTrigger value="analysis" className="gap-1.5">
              <Lightbulb className="w-3.5 h-3.5" />
              Analysis
            </TabsTrigger>
            <TabsTrigger value="sources" className="gap-1.5">
              <BookOpen className="w-3.5 h-3.5" />
              Sources
              <Badge variant="secondary" className="ml-1 text-[10px] px-1.5">{SAMPLE_SOURCES.length}</Badge>
            </TabsTrigger>
            <TabsTrigger value="history" className="gap-1.5">
              <History className="w-3.5 h-3.5" />
              History
              <Badge variant="secondary" className="ml-1 text-[10px] px-1.5">{history.length}</Badge>
            </TabsTrigger>
          </TabsList>

          {/* Search Results Tab */}
          <TabsContent value="search" className="mt-4 space-y-3">
            {/* Citation Format Toggle */}
            {hasSearched && !isSearching && results.length > 0 && (
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">View:</span>
                  {(['summary', 'detailed', 'citations'] as const).map((mode) => (
                    <button
                      key={mode}
                      onClick={() => setCitationMode(mode)}
                      className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                        citationMode === mode
                          ? 'bg-nova text-nova-foreground'
                          : 'bg-muted text-muted-foreground hover:bg-muted/80'
                      }`}
                    >
                      {mode.charAt(0).toUpperCase() + mode.slice(1)}
                    </button>
                  ))}
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 text-xs gap-1.5"
                  onClick={() => {
                    if (query.trim()) {
                      setSavedResearches((prev) => [
                        ...prev,
                        { id: `sr-${Date.now()}`, query: query.trim(), timestamp: new Date().toISOString() },
                      ]);
                      toast.success('Research saved!');
                    }
                  }}
                >
                  <Bookmark className="w-3.5 h-3.5" />
                  Save Research
                  {savedResearches.length > 0 && (
                    <Badge className="bg-nova text-nova-foreground text-[9px] px-1.5 py-0 ml-1 h-4 border-0">
                      {savedResearches.length}
                    </Badge>
                  )}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 text-xs gap-1.5 text-muted-foreground hover:text-red-500"
                  onClick={handleClearResults}
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Clear
                </Button>
              </div>
            )}
            {!hasSearched ? (
              <div className="text-center py-16">
                {/* Animated sparkles */}
                <div className="flex items-center justify-center gap-3 mb-6">
                  {[0, 1, 2].map((i) => (
                    <motion.div
                      key={i}
                      className="w-3 h-3 rounded-full bg-nova"
                      animate={{ y: [0, -8, 0] }}
                      transition={{ duration: 2, repeat: Infinity, delay: i * 0.3, ease: 'easeInOut' }}
                    />
                  ))}
                </div>
                <h3 className="text-lg font-semibold mb-1">
                  <span className="gradient-text">Discover insights with AI-powered research</span>
                </h3>
                <p className="text-sm text-muted-foreground max-w-sm mx-auto">
                  Enter a query above or choose a suggested topic to start your AI-powered research. Deep Research mode provides more comprehensive results.
                </p>
                <div className="flex gap-2 justify-center mt-4">
                  {['Transformer architecture', 'Best coding practices 2025', 'AI safety research'].map((s) => (
                    <Badge
                      key={s}
                      variant="outline"
                      className="cursor-pointer hover:bg-nova/10 hover:text-nova hover:border-nova/30 transition-colors py-1.5 px-3"
                      onClick={() => { setQuery(s); setHasSearched(true); }}
                    >
                      <Zap className="w-3 h-3 mr-1" />
                      {s}
                    </Badge>
                  ))}
                </div>
              </div>
            ) : isSearching ? (
              <div className="space-y-4">
                {[1, 2, 3].map((i) => (
                  <Card key={i}>
                    <CardContent className="p-4 space-y-2">
                      <Skeleton className="h-5 w-3/4" />
                      <Skeleton className="h-4 w-1/2" />
                      <Skeleton className="h-12 w-full" />
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              results.map((result, i) => (
                <motion.div
                  key={result.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.15 + i * 0.05 }}
                >
                  <Card className="hover:shadow-md transition-all group">
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <h3 className="font-medium text-sm hover:text-nova cursor-pointer flex items-center gap-1.5 truncate">
                              {result.title}
                              <ExternalLink className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                            </h3>
                          </div>
                          <div className="flex items-center gap-2 mb-2 flex-wrap">
                            {/* Source card with favicon placeholder */}
                            <div className="inline-flex items-center gap-1.5 bg-muted rounded-md px-2 py-1 text-xs">
                              <div className="w-4 h-4 rounded bg-nova/10 flex items-center justify-center text-[9px] font-bold text-nova">
                                {getFaviconPlaceholder(result.source)}
                              </div>
                              <span className="text-muted-foreground truncate max-w-[120px]">{result.source}</span>
                            </div>
                            <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                              <Clock className="w-2.5 h-2.5" />
                              {result.date}
                            </span>
                            <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                              <div className={`w-1.5 h-1.5 rounded-full mr-1 ${getRelevanceColor(result.relevance)}`} />
                              {Math.round(result.relevance * 100)}% relevant
                            </Badge>
                          </div>
                          <p className={`text-sm text-muted-foreground ${citationMode === 'summary' ? 'line-clamp-2' : citationMode === 'detailed' ? 'line-clamp-4' : ''}`}>{citationMode === 'citations' ? `${result.snippet} [Source: ${result.source}, ${result.date}]` : result.snippet}</p>
                          <p className="text-xs text-muted-foreground/60 mt-1 truncate flex items-center gap-1">
                            <Globe className="w-2.5 h-2.5" />
                            {result.url}
                          </p>
                        </div>
                        <div className="flex flex-col gap-1 shrink-0">
                          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => toggleBookmark(result.id)}>
                            {bookmarked.has(result.id) ? (
                              <BookmarkCheck className="w-4 h-4 text-nova" />
                            ) : (
                              <Bookmark className="w-4 h-4" />
                            )}
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              ))
            )}
          </TabsContent>

          {/* Analysis Tab */}
          <TabsContent value="analysis" className="mt-4">
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-nova" />
                    <CardTitle className="text-lg">AI-Generated Analysis</CardTitle>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-7 text-xs gap-1.5"
                      onClick={() => {
                        if (query.trim()) {
                          setSavedResearches((prev) => [
                            ...prev,
                            { id: `sr-${Date.now()}`, query: query.trim(), timestamp: new Date().toISOString() },
                          ]);
                          toast.success('Analysis saved!');
                        }
                      }}
                    >
                      <Bookmark className="w-3.5 h-3.5" />
                      Save Research
                      {savedResearches.length > 0 && (
                        <Badge className="bg-nova text-nova-foreground text-[9px] px-1.5 py-0 ml-1 h-4 border-0">
                          {savedResearches.length}
                        </Badge>
                      )}
                    </Button>
                    <Button variant="outline" size="sm" onClick={exportResults}>
                      <Copy className="w-3.5 h-3.5 mr-1.5" />
                      Copy
                    </Button>
                  </div>
                </div>
                <CardDescription>Synthesized from {results.length} sources</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="prose prose-sm dark:prose-invert max-w-none prose-nova">
                  {analysis.split('\n').map((line, i) => {
                    if (line.startsWith('## ')) return <h2 key={i} className="text-lg font-semibold mt-4 mb-2">{line.replace('## ', '')}</h2>;
                    if (line.startsWith('### ')) return <h3 key={i} className="text-base font-semibold mt-3 mb-1">{line.replace('### ', '')}</h3>;
                    if (line.startsWith('- **')) {
                      const match = line.match(/- \*\*(.+?)\*\*:? (.*)/);
                      if (match) return <li key={i}><strong>{match[1]}:</strong> {match[2]}</li>;
                    }
                    if (line.match(/^\d+\. \*\*/)) {
                      const match = line.match(/^\d+\. \*\*(.+?)\*\*:?\s*(.*)/);
                      if (match) return <li key={i}><strong>{match[1]}:</strong> {match[2]}</li>;
                    }
                    if (line.trim() === '') return <br key={i} />;
                    return <p key={i} className="text-sm text-muted-foreground">{line}</p>;
                  })}
                </div>
                <Separator className="my-4" />
                <div className="flex gap-2">
                  <Button variant="outline" size="sm">
                    <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
                    Regenerate
                  </Button>
                  <Button variant="outline" size="sm">
                    <Star className="w-3.5 h-3.5 mr-1.5" />
                    Save Analysis
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Sources Tab */}
          <TabsContent value="sources" className="mt-4 space-y-3">
            {SAMPLE_SOURCES.map((source, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 + i * 0.05 }}
              >
                <Card className="hover:shadow-md transition-shadow">
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between">
                      <div className="space-y-1">
                        <h3 className="font-medium text-sm">{source.title}</h3>
                        <p className="text-xs text-muted-foreground">{source.authors} · {source.year}</p>
                      </div>
                      <div className="text-right">
                        <div className="flex items-center gap-1 text-xs text-muted-foreground">
                          <Star className="w-3 h-3 text-amber-500" />
                          <span>{source.citations.toLocaleString()} citations</span>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </TabsContent>

          {/* History Tab */}
          <TabsContent value="history" className="mt-4 space-y-2">
            {history.length === 0 ? (
              <div className="text-center py-12">
                <History className="w-10 h-10 text-muted-foreground/30 mx-auto mb-3" />
                <h3 className="font-medium">No research history</h3>
                <p className="text-sm text-muted-foreground mt-1">Your past research sessions will appear here.</p>
              </div>
            ) : (
              history.map((session, i) => (
                <motion.div
                  key={session.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.03 }}
                >
                  <Card className="hover:shadow-md transition-all cursor-pointer group">
                    <CardContent className="p-4">
                      <div className="flex items-center gap-4">
                        <div className="p-2 rounded-lg bg-muted shrink-0">
                          {session.mode === 'deep' ? (
                            <Brain className="w-4 h-4 text-nova" />
                          ) : (
                            <MessageSquare className="w-4 h-4 text-muted-foreground" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <h3 className="font-medium text-sm truncate group-hover:text-nova transition-colors">
                            {session.query}
                          </h3>
                          <div className="flex items-center gap-2 mt-1">
                            <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                              {session.mode === 'deep' ? 'Deep Research' : 'Quick Search'}
                            </Badge>
                            <span className="text-[10px] text-muted-foreground">{session.resultCount} results</span>
                            <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                              <Clock className="w-2.5 h-2.5" />
                              {formatTimestamp(session.timestamp)}
                            </span>
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              ))
            )}
          </TabsContent>
        </Tabs>
      </motion.div>
    </div>
  );
}
