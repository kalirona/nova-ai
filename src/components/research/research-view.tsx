'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useAppStore } from '@/lib/store';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Separator } from '@/components/ui/separator';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import {
  Search,
  Sparkles,
  Clock,
  Globe,
  Copy,
  FileText,
  Share2,
  Plus,
  ChevronRight,
  CheckCircle2,
  XCircle,
  Loader2,
  Zap,
  Target,
  TrendingUp,
  BookOpen,
  Package,
  GraduationCap,
  Layers,
  BarChart3,
  Users,
  SearchCode,
  FileSearch,
  MonitorSmartphone,
  ArrowRight,
  RotateCcw,
  ExternalLink,
} from 'lucide-react';

// --- Types ---

type ResearchDepth = 'quick' | 'standard' | 'deep';
type ResearchStatus = 'completed' | 'failed' | 'processing';

interface Source {
  id: number;
  title: string;
  domain: string;
  url: string;
}

interface ResearchResult {
  id: string;
  query: string;
  depth: ResearchDepth;
  status: ResearchStatus;
  timestamp: string;
  sourceCount: number;
  summary: string;
  fullReport: {
    executiveSummary: string;
    keyFindings: { heading: string; content: string }[];
    sources: Source[];
    followUpQuestions: string[];
  } | null;
}

// --- Constants ---

const DEPTH_OPTIONS: {
  value: ResearchDepth;
  label: string;
  credits: number;
  time: string;
  sources: string;
  icon: typeof Zap;
}[] = [
  { value: 'quick', label: 'Quick Scan', credits: 1, time: '~30s', sources: '1-2 sources', icon: Zap },
  { value: 'standard', label: 'Standard', credits: 3, time: '~1min', sources: '3-5 sources', icon: Target },
  { value: 'deep', label: 'Deep Dive', credits: 5, time: '~3min', sources: '6-10 sources', icon: Layers },
];

const QUICK_ACTIONS = [
  { label: 'Market Analysis', icon: BarChart3, prompt: 'Conduct a comprehensive market analysis of the current SaaS industry including market size, growth rate, key players, and emerging trends' },
  { label: 'Competitor Research', icon: Users, prompt: 'Research the top 5 competitors in the AI-powered business tools space, analyzing their features, pricing, market share, and competitive advantages' },
  { label: 'Industry Trends', icon: TrendingUp, prompt: 'Identify and analyze the top emerging trends in artificial intelligence and automation for small and medium businesses in 2024-2025' },
  { label: 'Content Research', icon: BookOpen, prompt: 'Research the most effective content marketing strategies for B2B SaaS companies, including top-performing formats and distribution channels' },
  { label: 'Product Research', icon: Package, prompt: 'Analyze the product development trends in AI productivity tools, including key features users expect and pricing models that work' },
  { label: 'Academic Summary', icon: GraduationCap, prompt: 'Summarize recent academic research on large language models and their applications in business automation and decision-making' },
];

const RESEARCH_TEMPLATES = [
  { name: 'Market Entry Analysis', description: 'Evaluate market size, competition, barriers to entry, and growth potential for entering a new market.', icon: Globe, prompt: 'Conduct a market entry analysis for {topic}, including total addressable market (TAM), competitive landscape, regulatory considerations, barriers to entry, and recommended go-to-market strategy.' },
  { name: 'SWOT Analysis', description: 'Comprehensive strengths, weaknesses, opportunities, and threats assessment.', icon: Target, prompt: 'Perform a detailed SWOT analysis for {topic}, covering internal strengths and weaknesses, external opportunities and threats, with specific examples and strategic recommendations.' },
  { name: 'Customer Persona Research', description: 'Build detailed customer personas with demographics, pain points, and buying behaviors.', icon: Users, prompt: 'Research and create detailed customer personas for {topic}, including demographic profiles, pain points, buying behaviors, preferred channels, and key decision factors.' },
  { name: 'SEO Keyword Research', description: 'Discover high-value keywords, search volumes, and content opportunities.', icon: SearchCode, prompt: 'Conduct comprehensive SEO keyword research for {topic}, identifying high-value keywords, search volumes, difficulty scores, content gaps, and optimization opportunities.' },
  { name: 'Content Gap Analysis', description: 'Identify content opportunities your competitors are covering that you are not.', icon: FileSearch, prompt: 'Perform a content gap analysis for {topic} compared to top competitors, identifying content topics, formats, and keywords that competitors rank for but are missing from current strategy.' },
  { name: 'Technology Landscape', description: 'Map out the technology ecosystem, key players, and emerging innovations.', icon: MonitorSmartphone, prompt: 'Map the technology landscape for {topic}, including key technologies, major players, recent innovations, adoption trends, and future predictions.' },
];

const RESEARCH_STAGES = [
  'Analyzing your query...',
  'Searching relevant sources...',
  'Synthesizing findings...',
  'Generating report...',
];

// --- Mock Data ---

const MOCK_RESULTS: ResearchResult[] = [
  {
    id: 'r1',
    query: 'AI-powered customer service tools market analysis 2024',
    depth: 'deep',
    status: 'completed',
    timestamp: '2025-01-15T14:30:00Z',
    sourceCount: 8,
    summary: 'The AI customer service market is projected to reach $38.2B by 2028, growing at 24.3% CAGR. Key drivers include demand for 24/7 support, cost reduction, and improved NLP capabilities.',
    fullReport: {
      executiveSummary: 'The global AI-powered customer service tools market is experiencing rapid growth, driven by advances in natural language processing, increasing customer expectations for instant support, and the need for businesses to reduce operational costs. Our analysis of 8 authoritative sources reveals a market projected to reach $38.2 billion by 2028, with a compound annual growth rate of 24.3%. Key trends include the shift toward conversational AI, integration of generative AI for more natural interactions, and the emergence of proactive customer service models.',
      keyFindings: [
        { heading: 'Market Size and Growth', content: 'The AI customer service market was valued at $12.9 billion in 2023 and is projected to reach $38.2 billion by 2028. North America leads with 42% market share, followed by Europe at 28% and Asia-Pacific at 22%.' },
        { heading: 'Technology Advancements', content: 'GPT-4 and similar large language models have dramatically improved chatbot capabilities. Companies report 65% improvement in first-contact resolution rates after adopting AI-powered solutions in 2024.' },
        { heading: 'Enterprise Adoption', content: '78% of enterprise companies now use at least one AI customer service tool. Mid-market adoption has increased from 35% to 58% year-over-year, driven by SaaS-based solutions.' },
        { heading: 'Key Players', content: 'Intercom, Zendesk AI, Freshworks, and Ada CX lead the market. New entrants including Sierra AI and Decagon are gaining traction with vertical-specific solutions.' },
      ],
      sources: [
        { id: 1, title: 'AI Customer Service Market Report 2024', domain: 'forbes.com', url: 'https://forbes.com/ai-cs-market-2024' },
        { id: 2, title: 'The State of AI in Customer Support', domain: 'techcrunch.com', url: 'https://techcrunch.com/state-ai-customer-support' },
        { id: 3, title: 'Enterprise AI Adoption Statistics', domain: 'mckinsey.com', url: 'https://mckinsey.com/enterprise-ai-adoption' },
        { id: 4, title: 'Customer Service Technology Trends', domain: 'gartner.com', url: 'https://gartner.com/cs-tech-trends' },
        { id: 5, title: 'NLP Advancements in Business Applications', domain: 'arxiv.org', url: 'https://arxiv.org/nlp-business-2024' },
        { id: 6, title: 'SaaS Customer Support Market Analysis', domain: 'bain.com', url: 'https://bain.com/saas-cs-analysis' },
        { id: 7, title: 'AI Chatbot Comparison Study', domain: 'g2.com', url: 'https://g2.com/ai-chatbot-comparison' },
        { id: 8, title: 'Customer Experience ROI Report', domain: 'hbr.org', url: 'https://hbr.org/cx-roi-report' },
      ],
      followUpQuestions: [
        'What is the average ROI for companies implementing AI customer service?',
        'How do AI customer service tools compare in cost vs. human agents?',
        'What are the main implementation challenges for mid-size businesses?',
      ],
    },
  },
  {
    id: 'r2',
    query: 'Competitive analysis of project management tools for remote teams',
    depth: 'standard',
    status: 'completed',
    timestamp: '2025-01-14T09:15:00Z',
    sourceCount: 5,
    summary: 'The project management space is dominated by Asana, Monday.com, and Linear. A clear segmentation is emerging between enterprise-heavy tools and developer-focused solutions.',
    fullReport: {
      executiveSummary: 'The project management software market for remote teams has evolved significantly, with clear segmentation between enterprise solutions and developer-focused tools. Our analysis identifies three distinct tiers: enterprise platforms (Jira, Asana), mid-market favorites (Monday.com, ClickUp), and emerging developer tools (Linear, Notion) that are gaining rapid adoption among tech teams. The trend toward AI-assisted project management is accelerating, with 4 of 5 leading platforms having launched AI features in 2024.',
      keyFindings: [
        { heading: 'Market Leaders by Segment', content: 'Enterprise: Jira (64% market share in Fortune 500). Mid-market: Monday.com and Asana. Developer-focused: Linear growing 180% YoY with strong NPS scores among engineering teams.' },
        { heading: 'Pricing Comparison', content: 'Per-user pricing ranges from $7 (ClickUp) to $28 (Jira Enterprise). Average deal size for mid-market teams is $12/user/month. Annual contracts offer 15-25% discounts.' },
        { heading: 'AI Feature Adoption', content: 'Asana Intelligence, Monday AI, and Linear AI are the most mature AI integrations. Users report 30% time savings on project setup and 25% improvement in deadline prediction accuracy.' },
      ],
      sources: [
        { id: 1, title: 'Project Management Software Market Share', domain: 'g2.com', url: 'https://g2.com/pm-market-share' },
        { id: 2, title: 'Remote Work Tools Comparison 2024', domain: 'zapier.com', url: 'https://zapier.com/remote-work-tools' },
        { id: 3, title: 'Developer Tool Adoption Survey', domain: 'stackoverflow.com', url: 'https://stackoverflow.com/survey-2024' },
        { id: 4, title: 'SaaS Pricing Benchmarks', domain: 'openviewpartners.com', url: 'https://openviewpartners.com/saas-pricing' },
        { id: 5, title: 'AI in Project Management Report', domain: 'pmi.org', url: 'https://pmi.org/ai-in-pm' },
      ],
      followUpQuestions: [
        'Which project management tool is best for teams under 20 people?',
        'How are AI features changing project management workflows?',
      ],
    },
  },
  {
    id: 'r3',
    query: 'Content marketing strategies for B2B SaaS companies',
    depth: 'quick',
    status: 'completed',
    timestamp: '2025-01-13T16:45:00Z',
    sourceCount: 2,
    summary: 'Top B2B SaaS companies invest heavily in thought leadership content, with blog posts and case studies driving the highest organic traffic and conversion rates.',
    fullReport: {
      executiveSummary: 'Content marketing remains the primary organic acquisition channel for B2B SaaS companies, with 73% of high-growth SaaS companies citing content as their top lead generation strategy. Blog articles and case studies generate the highest quality leads, while video content and interactive tools are emerging as high-engagement formats.',
      keyFindings: [
        { heading: 'Top Content Formats', content: 'Blog posts (89% of companies), case studies (76%), whitepapers (54%), and video content (48%) are the most common formats. Interactive tools like calculators and assessments show 3x higher conversion rates.' },
        { heading: 'Distribution Channels', content: 'Organic search drives 45% of content traffic, LinkedIn drives 28% of B2B content shares, and email newsletters convert at 4.2% average rate for SaaS audiences.' },
      ],
      sources: [
        { id: 1, title: 'B2B Content Marketing Benchmarks 2024', domain: 'hubspot.com', url: 'https://hubspot.com/b2b-content-benchmarks' },
        { id: 2, title: 'SaaS Content Strategy Report', domain: 'contentmarketinginstitute.com', url: 'https://contentmarketinginstitute.com/saas-report' },
      ],
      followUpQuestions: [
        'What content types generate the most qualified leads for enterprise SaaS?',
      ],
    },
  },
  {
    id: 'r4',
    query: 'Emerging trends in edge computing for IoT applications',
    depth: 'standard',
    status: 'failed',
    timestamp: '2025-01-12T11:20:00Z',
    sourceCount: 0,
    summary: 'Research failed due to a timeout error while fetching sources. Please try again with a more specific query.',
    fullReport: null,
  },
];

// --- Helpers ---

function generateId() {
  return `r_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
}

function formatTimestamp(ts: string) {
  const d = new Date(ts);
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays > 0) return `${diffDays}d ago`;
  if (diffHours > 0) return `${diffHours}h ago`;
  return 'Just now';
}

function getStatusBadge(status: ResearchStatus) {
  switch (status) {
    case 'completed':
      return <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200 hover:bg-emerald-100"><CheckCircle2 className="w-3 h-3 mr-1" />Completed</Badge>;
    case 'processing':
      return <Badge className="bg-amber-100 text-amber-700 border-amber-200 hover:bg-amber-100"><Loader2 className="w-3 h-3 mr-1 animate-spin" />Processing</Badge>;
    case 'failed':
      return <Badge className="bg-rose-100 text-rose-700 border-rose-200 hover:bg-rose-100"><XCircle className="w-3 h-3 mr-1" />Failed</Badge>;
  }
}

function getDepthLabel(depth: ResearchDepth) {
  return DEPTH_OPTIONS.find((o) => o.value === depth)?.label ?? depth;
}

// --- Mock research report generator ---

function generateMockReport(query: string, depth: ResearchDepth): ResearchResult['fullReport'] {
  const sourceCount = depth === 'quick' ? 2 : depth === 'standard' ? 4 : 7;
  const mockDomains = ['forbes.com', 'techcrunch.com', 'hbr.org', 'mckinsey.com', 'gartner.com', 'wired.com', 'reuters.com', 'bloomberg.com'];
  const sources: Source[] = Array.from({ length: sourceCount }, (_, i) => ({
    id: i + 1,
    title: `Research source ${i + 1}: ${query.substring(0, 40)}...`,
    domain: mockDomains[i % mockDomains.length],
    url: `https://${mockDomains[i % mockDomains.length]}/article-${i + 1}`,
  }));
  return {
    executiveSummary: `This comprehensive research report analyzes "${query}" using ${sourceCount} authoritative sources. The findings reveal several key insights that are relevant for strategic decision-making. The research covers current market conditions, competitive dynamics, and emerging opportunities in the specified domain. Our analysis methodology involved synthesizing information from industry reports, academic publications, and expert analyses to provide a balanced and thorough assessment.`,
    keyFindings: [
      { heading: 'Market Overview', content: 'The current market shows strong momentum with consistent growth patterns. Key indicators suggest a positive trajectory for the foreseeable future, with multiple sectors showing increased investment and innovation activity.' },
      { heading: 'Competitive Landscape', content: 'The competitive environment is dynamic, with both established players and new entrants driving innovation. Differentiation is increasingly focused on AI capabilities, user experience, and integration ecosystems.' },
      { heading: 'Growth Opportunities', content: 'Several high-potential opportunities have been identified, particularly in underserved market segments and emerging geographic regions. Early movers in these areas are likely to capture significant value.' },
      { heading: 'Risk Factors', content: 'Key risks include regulatory uncertainty, technology adoption barriers, and potential market saturation in mature segments. Companies should develop contingency plans and maintain operational flexibility.' },
    ],
    sources,
    followUpQuestions: [
      `What are the specific growth projections for ${query}?`,
      'Who are the emerging disruptors in this space?',
      'What investment levels are recommended for market entry?',
    ],
  };
}

// --- Animation Variants ---

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.06 },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 12 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.35 } },
};

// --- Sub-components ---

function ResearchTemplates({ onUseTemplate }: { onUseTemplate: (prompt: string) => void }) {
  return (
    <Accordion type="single" collapsible className="w-full">
      <AccordionItem value="templates" className="border-b-0">
        <AccordionTrigger className="text-sm font-medium text-muted-foreground hover:no-underline py-2">
          Research Templates
        </AccordionTrigger>
        <AccordionContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-1">
            {RESEARCH_TEMPLATES.map((t) => (
              <Card key={t.name} className="group hover:shadow-md transition-shadow cursor-pointer border-border/60">
                <CardContent className="p-4">
                  <div className="flex items-start gap-3">
                    <div className="rounded-lg bg-bh/10 p-2 shrink-0">
                      <t.icon className="w-4 h-4 text-bh" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h4 className="text-sm font-semibold text-foreground">{t.name}</h4>
                      <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{t.description}</p>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="mt-2 h-7 text-xs text-bh hover:text-bh hover:bg-bh/10 px-0"
                        onClick={(e) => { e.stopPropagation(); onUseTemplate(t.prompt); }}
                      >
                        Use Template <ArrowRight className="w-3 h-3 ml-1" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}

function ResearchProgress({ stage, progress }: { stage: string; progress: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.98 }}
      className="max-w-lg mx-auto py-12"
    >
      <div className="flex flex-col items-center gap-6">
        <div className="relative">
          <div className="w-20 h-20 rounded-full bg-bh/10 flex items-center justify-center">
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 2, repeat: Infinity, ease: 'linear' }}
            >
              <Sparkles className="w-8 h-8 text-bh" />
            </motion.div>
          </div>
          <motion.div
            className="absolute inset-0 rounded-full border-2 border-bh/30"
            animate={{ scale: [1, 1.3, 1], opacity: [0.5, 0, 0.5] }}
            transition={{ duration: 2, repeat: Infinity }}
          />
        </div>
        <div className="text-center">
          <h3 className="text-lg font-semibold text-foreground">Research in Progress</h3>
          <p className="text-sm text-muted-foreground mt-1 flex items-center justify-center gap-1.5">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-bh" />
            {stage}
          </p>
        </div>
        <div className="w-full space-y-3">
          <Progress value={progress} className="h-2" />
          <div className="flex justify-between text-xs text-muted-foreground">
            {RESEARCH_STAGES.map((s, i) => (
              <span key={s} className={i <= RESEARCH_STAGES.indexOf(stage) ? 'text-bh font-medium' : ''}>
                {s.split('...')[0].replace('Analyzing your ', '').replace('Searching ', '').replace('Synthesizing ', '').replace('Generating ', '')}
              </span>
            ))}
          </div>
        </div>
      </div>
    </motion.div>
  );
}

function ResearchReportView({
  result,
  onNewResearch,
}: {
  result: ResearchResult;
  onNewResearch: () => void;
}) {
  const report = result.fullReport;
  if (!report) return null;

  const handleCopy = () => {
    const text = `# ${result.query}\n\n## Executive Summary\n${report.executiveSummary}\n\n## Key Findings\n${report.keyFindings.map((f, i) => `${i + 1}. **${f.heading}**: ${f.content}`).join('\n')}\n\n## Sources\n${report.sources.map((s) => `[${s.id}] ${s.title} - ${s.domain}`).join('\n')}\n\n## Follow-up Questions\n${report.followUpQuestions.map((q) => `- ${q}`).join('\n')}`;
    navigator.clipboard.writeText(text);
    toast.success('Report copied to clipboard');
  };

  const handleExport = () => {
    toast.info('PDF export will be available soon');
  };

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href + '?q=' + encodeURIComponent(result.query));
      toast.success('Share link copied to clipboard');
    } catch {
      toast.error('Failed to copy link');
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="max-w-3xl mx-auto space-y-6"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div className="flex-1">
          <h2 className="text-xl font-bold text-foreground">{result.query}</h2>
          <div className="flex items-center gap-2 mt-2 text-sm text-muted-foreground">
            <Clock className="w-3.5 h-3.5" />
            {formatTimestamp(result.timestamp)}
            <span className="mx-1">·</span>
            <Globe className="w-3.5 h-3.5" />
            {result.sourceCount} sources
            <span className="mx-1">·</span>
            {getDepthLabel(result.depth)}
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {getStatusBadge(result.status)}
        </div>
      </div>

      <Separator />

      {/* Action Buttons */}
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={handleCopy} className="text-xs">
          <Copy className="w-3.5 h-3.5 mr-1.5" /> Copy Report
        </Button>
        <Button variant="outline" size="sm" onClick={handleExport} className="text-xs">
          <FileText className="w-3.5 h-3.5 mr-1.5" /> Export PDF
        </Button>
        <Button variant="outline" size="sm" onClick={handleShare} className="text-xs">
          <Share2 className="w-3.5 h-3.5 mr-1.5" /> Share
        </Button>
        <Button variant="outline" size="sm" onClick={onNewResearch} className="text-xs">
          <Plus className="w-3.5 h-3.5 mr-1.5" /> New Research
        </Button>
      </div>

      {/* Executive Summary */}
      <Card className="border-bh/20 bg-bh/5">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-bh" />
            Executive Summary
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm leading-relaxed text-foreground/90">{report.executiveSummary}</p>
        </CardContent>
      </Card>

      {/* Key Findings */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Target className="w-4 h-4 text-bh" />
            Key Findings
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {report.keyFindings.map((finding, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.1, duration: 0.3 }}
              className="flex gap-3"
            >
              <span className="shrink-0 w-6 h-6 rounded-full bg-bh/10 text-bh text-xs font-bold flex items-center justify-center mt-0.5">
                {i + 1}
              </span>
              <div>
                <h4 className="text-sm font-semibold text-foreground">{finding.heading}</h4>
                <p className="text-sm text-muted-foreground mt-0.5 leading-relaxed">{finding.content}</p>
              </div>
            </motion.div>
          ))}
        </CardContent>
      </Card>

      {/* Source References */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Globe className="w-4 h-4 text-bh" />
            Source References
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {report.sources.map((source) => (
              <div key={source.id} className="flex items-start gap-2 text-sm group">
                <span className="shrink-0 w-5 h-5 rounded bg-muted text-muted-foreground text-[10px] font-bold flex items-center justify-center mt-0.5">
                  {source.id}
                </span>
                <div className="flex-1 min-w-0">
                  <span className="text-foreground group-hover:text-bh transition-colors">{source.title}</span>
                  <span className="text-muted-foreground ml-2">— {source.domain}</span>
                </div>
                <ExternalLink className="w-3 h-3 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity mt-1 shrink-0" />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Follow-up Questions */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <RotateCcw className="w-4 h-4 text-bh" />
            Suggested Follow-up Research
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {report.followUpQuestions.map((q) => (
              <button
                key={q}
                className="w-full text-left text-sm text-muted-foreground hover:text-bh hover:bg-bh/5 rounded-lg px-3 py-2 transition-colors flex items-center gap-2"
                onClick={() => onNewResearch()}
              >
                <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                {q}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}

function ResearchHistoryCard({
  result,
  isSelected,
  onClick,
}: {
  result: ResearchResult;
  isSelected: boolean;
  onClick: () => void;
}) {
  return (
    <motion.div variants={itemVariants}>
      <Card
        className={`cursor-pointer transition-all hover:shadow-md hover:border-bh/30 ${isSelected ? 'border-bh/50 shadow-md bg-bh/5' : 'border-border/60'}`}
        onClick={onClick}
      >
        <CardContent className="p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1 min-w-0">
              <h3 className="text-sm font-semibold text-foreground truncate">{result.query}</h3>
              <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{result.summary}</p>
            </div>
            {getStatusBadge(result.status)}
          </div>
          <div className="flex items-center gap-3 mt-3 text-xs text-muted-foreground">
            <span className="flex items-center gap-1">
              <Clock className="w-3 h-3" />
              {formatTimestamp(result.timestamp)}
            </span>
            <span className="flex items-center gap-1">
              <Globe className="w-3 h-3" />
              {result.sourceCount} sources
            </span>
            <Badge variant="outline" className="text-[10px] h-5 px-1.5 font-normal">
              {getDepthLabel(result.depth)}
            </Badge>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}

// --- Main Component ---

export function ResearchView() {
  const { user } = useAppStore();
  const [query, setQuery] = useState('');
  const [depth, setDepth] = useState<ResearchDepth>('standard');
  const [results, setResults] = useState<ResearchResult[]>(MOCK_RESULTS);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isResearching, setIsResearching] = useState(false);
  const [researchStage, setResearchStage] = useState(0);
  const [researchProgress, setResearchProgress] = useState(0);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const selectedResult = results.find((r) => r.id === selectedId) ?? null;

  const handleStartResearch = useCallback(() => {
    if (!query.trim()) {
      toast.error('Please enter a research query');
      return;
    }

    if (isResearching) return;

    const depthOption = DEPTH_OPTIONS.find((d) => d.value === depth);
    if (user && user.credits < depthOption!.credits) {
      toast.error(`Insufficient credits. You need ${depthOption!.credits} credits.`);
      return;
    }

    const newId = generateId();
    const newResult: ResearchResult = {
      id: newId,
      query: query.trim(),
      depth,
      status: 'processing',
      timestamp: new Date().toISOString(),
      sourceCount: 0,
      summary: 'Research in progress...',
      fullReport: null,
    };

    setResults((prev) => [newResult, ...prev]);
    setSelectedId(newId);
    setIsResearching(true);
    setResearchStage(0);
    setResearchProgress(0);

    let currentStage = 0;
    let currentProgress = 0;
    const totalDuration = depth === 'quick' ? 3000 : depth === 'standard' ? 5000 : 8000;
    const intervalTime = 100;
    const progressIncrement = (100 / totalDuration) * intervalTime;

    intervalRef.current = setInterval(() => {
      currentProgress += progressIncrement;
      if (currentProgress >= 100) currentProgress = 100;

      const newStage = currentProgress < 20 ? 0 : currentProgress < 50 ? 1 : currentProgress < 80 ? 2 : 3;
      if (newStage !== currentStage) {
        currentStage = newStage;
        setResearchStage(newStage);
      }

      setResearchProgress(currentProgress);

      if (currentProgress >= 100) {
        if (intervalRef.current) clearInterval(intervalRef.current);
        intervalRef.current = null;

        const sourceCount = depth === 'quick' ? 2 : depth === 'standard' ? 4 : 7;
        const fullReport = generateMockReport(query.trim(), depth);

        if (!fullReport) { setIsResearching(false); return; }

        setResults((prev) =>
          prev.map((r) =>
            r.id === newId
              ? {
                  ...r,
                  status: 'completed',
                  sourceCount,
                  summary: fullReport.executiveSummary.substring(0, 150) + '...',
                  fullReport,
                }
              : r
          )
        );
        setIsResearching(false);
        toast.success('Research completed successfully');
      }
    }, intervalTime);
  }, [query, depth, isResearching, user]);

  const handleNewResearch = useCallback(() => {
    setQuery('');
    setSelectedId(null);
    setIsResearching(false);
    setResearchProgress(0);
    setResearchStage(0);
  }, []);

  const handleUseTemplate = useCallback((prompt: string) => {
    setQuery(prompt);
  }, []);

  const handleUseQuickAction = useCallback((prompt: string) => {
    setQuery(prompt);
  }, []);

  useEffect(() => {
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, []);

  const isViewingReport = selectedId && selectedResult && selectedResult.status === 'completed' && selectedResult.fullReport && !isResearching;
  const isViewingProgress = selectedId && isResearching;

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-4xl mx-auto px-4 py-6 sm:px-6 lg:px-8">
        <AnimatePresence mode="wait">
          {isViewingReport ? (
            <ResearchReportView result={selectedResult} onNewResearch={handleNewResearch} key="report" />
          ) : isViewingProgress ? (
            <ResearchProgress stage={RESEARCH_STAGES[researchStage]} progress={researchProgress} key="progress" />
          ) : (
            <motion.div
              key="main"
              variants={containerVariants}
              initial="hidden"
              animate="visible"
              exit={{ opacity: 0, y: -8 }}
              className="space-y-6"
            >
              {/* Header */}
              <motion.div variants={itemVariants} className="text-center space-y-2">
                <div className="flex items-center justify-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-bh/10 flex items-center justify-center">
                    <Search className="w-4 h-4 text-bh" />
                  </div>
                  <h1 className="text-2xl font-bold text-foreground">Deep Research</h1>
                </div>
                <p className="text-sm text-muted-foreground max-w-md mx-auto">
                  AI-powered research that analyzes multiple sources, synthesizes findings, and generates comprehensive reports with citations.
                </p>
              </motion.div>

              {/* Search Input */}
              <motion.div variants={itemVariants}>
                <div className="relative">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                  <Input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') handleStartResearch(); }}
                    placeholder="What would you like to research?"
                    className="w-full h-12 pl-12 pr-28 text-sm rounded-xl border-border/60 focus-visible:border-bh/50 focus-visible:ring-bh/20"
                  />
                  <Button
                    onClick={handleStartResearch}
                    disabled={!query.trim() || isResearching}
                    className="absolute right-2 top-1/2 -translate-y-1/2 bg-bh hover:bg-bh/90 text-white rounded-lg h-8 px-4 text-sm font-medium"
                  >
                    <Sparkles className="w-3.5 h-3.5 mr-1.5" />
                    Start Research
                  </Button>
                </div>
              </motion.div>

              {/* Quick Actions */}
              <motion.div variants={itemVariants}>
                <div className="flex flex-wrap gap-2 justify-center">
                  {QUICK_ACTIONS.map((action) => (
                    <button
                      key={action.label}
                      onClick={() => handleUseQuickAction(action.prompt)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium text-muted-foreground bg-muted/50 hover:bg-bh/10 hover:text-bh border border-transparent hover:border-bh/20 transition-all"
                    >
                      <action.icon className="w-3 h-3" />
                      {action.label}
                    </button>
                  ))}
                </div>
              </motion.div>

              {/* Depth Selector */}
              <motion.div variants={itemVariants}>
                <Card className="border-border/60">
                  <CardContent className="p-4">
                    <Label className="text-sm font-medium text-foreground mb-3 block">Research Depth</Label>
                    <RadioGroup
                      value={depth}
                      onValueChange={(v) => setDepth(v as ResearchDepth)}
                      className="grid grid-cols-1 sm:grid-cols-3 gap-3"
                    >
                      {DEPTH_OPTIONS.map((opt) => {
                        const isSelected = depth === opt.value;
                        return (
                          <Label
                            key={opt.value}
                            htmlFor={opt.value}
                            className={`flex items-center gap-3 rounded-xl border-2 p-3 cursor-pointer transition-all ${isSelected ? 'border-bh/50 bg-bh/5' : 'border-border/40 hover:border-border'}`}
                          >
                            <RadioGroupItem value={opt.value} id={opt.value} />
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-1.5">
                                <opt.icon className={`w-3.5 h-3.5 ${isSelected ? 'text-bh' : 'text-muted-foreground'}`} />
                                <span className={`text-sm font-medium ${isSelected ? 'text-bh' : 'text-foreground'}`}>{opt.label}</span>
                              </div>
                              <div className="flex items-center gap-2 mt-1 text-[11px] text-muted-foreground">
                                <span>{opt.sources}</span>
                                <span>·</span>
                                <span>{opt.time}</span>
                                <span>·</span>
                                <span className={`font-medium ${isSelected ? 'text-bh' : ''}`}>{opt.credits} credits</span>
                              </div>
                            </div>
                          </Label>
                        );
                      })}
                    </RadioGroup>
                  </CardContent>
                </Card>
              </motion.div>

              {/* Research Templates */}
              <motion.div variants={itemVariants}>
                <ResearchTemplates onUseTemplate={handleUseTemplate} />
              </motion.div>

              {/* Research History */}
              <motion.div variants={itemVariants} className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-foreground">Recent Research</h2>
                  <span className="text-xs text-muted-foreground">{results.length} results</span>
                </div>

                {results.length === 0 ? (
                  <Card className="border-dashed border-border/60">
                    <CardContent className="py-12 flex flex-col items-center gap-3 text-center">
                      <div className="w-12 h-12 rounded-full bg-muted/50 flex items-center justify-center">
                        <Search className="w-5 h-5 text-muted-foreground" />
                      </div>
                      <p className="text-sm text-muted-foreground">No research results yet</p>
                      <p className="text-xs text-muted-foreground/70">Start your first research above to see results here</p>
                    </CardContent>
                  </Card>
                ) : (
                  <motion.div variants={containerVariants} initial="hidden" animate="visible" className="space-y-3">
                    {results.map((r) => (
                      <ResearchHistoryCard
                        key={r.id}
                        result={r}
                        isSelected={r.id === selectedId}
                        onClick={() => setSelectedId(r.id)}
                      />
                    ))}
                  </motion.div>
                )}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
