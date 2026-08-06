'use client';
import { authHeaders } from '@/hooks/use-auth-headers';
import { formatRelativeTime, cn } from '@/lib/utils';

import { useEffect, useState, useRef, useMemo, useCallback } from "react";
import { useAppStore } from '@/lib/store';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FolderKanban, MessageSquare, FileText, Image as ImageIcon, Zap, TrendingUp, TrendingDown,
  ArrowRight, Star, Clock, Activity, Sparkles, Rocket, BarChart3, Flame, Bot, Check,
  Inbox, UserCircle, Circle, BookOpen, CreditCard, Settings, X, Plus, LayoutGrid,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import type { DashboardStats, Activity as ActivityType } from '@/lib/types';
import { Tooltip as TooltipUI, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { toast } from 'sonner';

const container = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.06 } } };
const item = { hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0, transition: { type: 'spring' as const, stiffness: 300, damping: 24 } } };

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function formatDate(): string {
  const now = new Date();
  return now.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
}


const DAILY_QUOTES = [
  'The best way to predict the future is to create it.',
  'Every great achievement starts with a single step.',
  'Innovation distinguishes between a leader and a follower.',
  'The only limit is your imagination.',
  'Stay hungry, stay foolish.',
  'Simplicity is the ultimate sophistication.',
  'Done is better than perfect.',
];

function getDailyQuote(): string {
  const day = new Date().getDay();
  return DAILY_QUOTES[day];
}

function getActivityIcon(type: string) {
  const icons: Record<string, React.ReactNode> = {
    chat: <MessageSquare className="w-3.5 h-3.5 text-violet-500" />,
    project: <FolderKanban className="w-3.5 h-3.5 text-emerald-500" />,
    document: <FileText className="w-3.5 h-3.5 text-amber-500" />,
    image: <ImageIcon className="w-3.5 h-3.5 text-rose-500" />,
    agent: <Bot className="w-3.5 h-3.5 text-cyan-500" />,
  };
  return icons[type] || <Activity className="w-3.5 h-3.5 text-bh" />;
}

function getActivityColor(type: string): string {
  const colors: Record<string, string> = {
    chat: 'bg-violet-500',
    project: 'bg-emerald-500',
    document: 'bg-amber-500',
    image: 'bg-rose-500',
    agent: 'bg-cyan-500',
  };
  return colors[type] || 'bg-bh';
}

function getActivityBgColor(type: string): string {
  const colors: Record<string, string> = {
    chat: 'bg-violet-500/10',
    project: 'bg-emerald-500/10',
    document: 'bg-amber-500/10',
    image: 'bg-rose-500/10',
    agent: 'bg-cyan-500/10',
  };
  return colors[type] || 'bg-bh/10';
}

/* ---------- Shimmer Skeleton ---------- */
function ShimmerBlock({ className }: { className?: string }) {
  return (
    <div className={`relative overflow-hidden rounded-lg bg-muted ${className || ''}`}>
      <div className="absolute inset-0 -translate-x-full animate-[shimmer_1.5s_infinite] bg-gradient-to-r from-transparent via-white/20 to-transparent" />
    </div>
  );
}

/* ---------- Dashboard Skeleton ---------- */
function DashboardSkeleton() {
  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="rounded-2xl p-6 space-y-3">
        <ShimmerBlock className="h-8 w-48" />
        <ShimmerBlock className="h-4 w-64" />
        <ShimmerBlock className="h-3 w-80" />
      </div>
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="rounded-xl border bg-card p-4 space-y-3">
            <ShimmerBlock className="h-8 w-8" />
            <ShimmerBlock className="h-4 w-24" />
          </div>
        ))}
      </div>
      <div className="rounded-xl border bg-card p-6 space-y-4">
        <ShimmerBlock className="h-4 w-40" />
        <ShimmerBlock className="h-48 w-full" />
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="rounded-xl border bg-card p-4 space-y-3">
            <div className="flex items-center justify-between">
              <ShimmerBlock className="h-8 w-8" />
              <ShimmerBlock className="h-6 w-16" />
            </div>
            <ShimmerBlock className="h-7 w-16" />
            <ShimmerBlock className="h-3 w-20" />
          </div>
        ))}
      </div>
      <div className="rounded-xl border bg-card p-4 space-y-3">
        <ShimmerBlock className="h-4 w-20" />
        <ShimmerBlock className="h-2 w-full" />
      </div>
    </div>
  );
}

/* ---------- Animated Counter ---------- */
function AnimatedCounter({ target, loading }: { target: number; loading: boolean }) {
  const rafRef = useRef<number>(0);
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    if (loading || target === 0) {
      rafRef.current = requestAnimationFrame(() => setDisplay(0));
      return () => cancelAnimationFrame(rafRef.current);
    }

    const duration = 1200;
    const start = performance.now();
    const to = target;

    const step = (now: number) => {
      const elapsed = now - start;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(to * eased));
      if (progress < 1) {
        rafRef.current = requestAnimationFrame(step);
      }
    };

    rafRef.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafRef.current);
  }, [target, loading]);

  return <>{loading ? '—' : display}</>;
}

/* ---------- Mini Sparkline SVG ---------- */
function MiniSparkline({ data }: { data: number[] }) {
  const w = 64;
  const h = 24;
  const max = Math.max(...data);
  const min = Math.min(...data);
  const range = max - min || 1;
  const points = data.map((v, i) => {
    const x = (i / (data.length - 1)) * w;
    const y = h - ((v - min) / range) * (h - 2) - 1;
    return { x, y };
  });
  const linePoints = points.map(p => `${p.x},${p.y}`).join(' ');
  const fillPoints = `${linePoints} ${w},${h} 0,${h}`;

  return (
    <svg width={w} height={h} className="overflow-visible">
      <polygon points={fillPoints} className="fill-bh/10" />
      <polyline points={linePoints} className="stroke-bh" fill="none" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/* ---------- Credit Ring ---------- */
function CreditRing({ used, total, pulse }: { used: number; total: number; pulse?: boolean }) {
  const remaining = Math.max(total - used, 0);
  const percent = Math.min((used / total) * 100, 100);
  const circumference = 2 * Math.PI * 40;
  const strokeDashoffset = circumference - (percent / 100) * circumference;
  return (
    <div className={cn("relative w-24 h-24 mx-auto", pulse && "animate-[credit-pulse_0.8s_ease-out]")}>
      <svg className="w-24 h-24 -rotate-90" viewBox="0 0 100 100">
        <circle cx="50" cy="50" r="40" fill="none" stroke="currentColor" strokeWidth="6" className="text-muted/30" />
        <circle
          cx="50" cy="50" r="40" fill="none" stroke="url(#creditGrad)" strokeWidth="6"
          strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={strokeDashoffset}
          className="transition-all duration-1000 ease-out"
        />
        <defs>
          <linearGradient id="creditGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="hsl(var(--bh))" />
            <stop offset="100%" stopColor="#f59e0b" />
          </linearGradient>
        </defs>
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-xl font-bold"><AnimatedCounter target={remaining} loading={false} /></span>
        <span className="text-[10px] text-muted-foreground">left</span>
      </div>
    </div>
  );
}

/* ---------- Weekly Heatmap ---------- */
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function getHeatColor(value: number): string {
  if (value === 0) return 'bg-muted/40';
  if (value <= 2) return 'bg-bh/20';
  if (value <= 5) return 'bg-bh/40';
  if (value <= 8) return 'bg-bh/60';
  return 'bg-bh';
}

function WeeklyHeatmap({ stats }: { stats: DashboardStats | null }) {
  const data = useMemo(() => {
    if (!stats) {
      return Array.from({ length: 28 }, () => Math.floor(Math.random() * 12));
    }
    const seed = (stats.totalChats + stats.totalDocuments + stats.totalImages) || 7;
    return Array.from({ length: 28 }, (_, i) => {
      const hash = Math.sin(seed * (i + 1) * 9301 + 49297) * 0.5 + 0.5;
      return Math.floor(hash * 12);
    });
  }, [stats]);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <p className="text-xs text-muted-foreground">Less</p>
        <div className="flex items-center gap-1">
          {DAYS.map((d) => (
            <span key={d} className="w-5 text-center text-[9px] text-muted-foreground">{d.charAt(0)}</span>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">More</p>
      </div>
      {[0, 1, 2, 3].map((weekIdx) => (
        <div key={weekIdx} className="flex items-center gap-1">
          {DAYS.map((day, dayIdx) => {
            const value = data[weekIdx * 7 + dayIdx];
            return (
              <TooltipUI key={`${weekIdx}-${dayIdx}`}>
                <TooltipTrigger asChild>
                  <div
                    className={`w-5 h-5 rounded-sm cursor-default transition-colors ${getHeatColor(value)}`}
                  />
                </TooltipTrigger>
                <TooltipContent side="top" className="text-[10px]">
                  {day}: {value} actions
                </TooltipContent>
              </TooltipUI>
            );
          })}
        </div>
      ))}
    </div>
  );
}

/* ---------- Chart Data ---------- */
const FALLBACK_WEEKLY_USAGE = [
  { day: 'Mon', credits: 12 },
  { day: 'Tue', credits: 18 },
  { day: 'Wed', credits: 9 },
  { day: 'Thu', credits: 24 },
  { day: 'Fri', credits: 31 },
  { day: 'Sat', credits: 14 },
  { day: 'Sun', credits: 8 },
];

/* ---------- Get Started Checklist Item ---------- */
function ChecklistItem({ text, done, section, onNavigate }: { text: string; done: boolean; section: string; onNavigate: (s: string) => void }) {
  const [checked, setChecked] = useState(done);

  const handleClick = () => {
    if (!checked) {
      setChecked(true);
    }
    onNavigate(section);
  };

  return (
    <motion.div
      className="flex items-center gap-3 p-2 rounded-lg hover:bg-muted/50 transition-colors cursor-pointer group"
      onClick={handleClick}
      whileTap={{ scale: 0.98 }}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleClick(); } }}
    >
      <div className={`w-5 h-5 border-2 rounded-full shrink-0 flex items-center justify-center transition-all duration-300 ${checked ? 'border-bh bg-bh' : 'border-muted-foreground/30 group-hover:border-bh'}`}>
        <AnimatePresence>
          {checked && (
            <motion.svg
              width="12" height="12" viewBox="0 0 12 12" fill="none"
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0, opacity: 0 }}
              transition={{ type: 'spring' as const, stiffness: 500, damping: 25 }}
            >
              <path d="M2 6l3 3 5-5" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </motion.svg>
          )}
        </AnimatePresence>
      </div>
      <span className={`text-sm flex-1 transition-all duration-300 ${checked ? 'text-muted-foreground line-through' : 'text-foreground'}`}>{text}</span>
      <ArrowRight className={`w-3.5 h-3.5 transition-opacity duration-200 ml-auto ${checked ? 'opacity-0' : 'opacity-0 group-hover:opacity-100'} text-muted-foreground`} />
    </motion.div>
  );
}

/* ---------- Main Component ---------- */
export function DashboardView() {
  const { user, workspace, setCurrentSection, setSelectedThreadId, businesses, setSelectedBusinessId } = useAppStore();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [initialLoad, setInitialLoad] = useState(true);
  const [creditPulse, setCreditPulse] = useState(false);
  const [showUpgradeBanner, setShowUpgradeBanner] = useState(true);
  const prevCreditsRef = useRef<number | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [recentConvs, setRecentConvs] = useState<Array<{
    id: string; visitorId: string; visitorName: string | null;
    status: string; messageCount: number;
    lastMessage: { role: string; content: string } | null;
    lastMessageAt: string;
    agent: { name: string };
  }>>([]);

  const fetchDashboard = useCallback(() => {
    fetch('/api/dashboard', { headers: authHeaders() })
      .then((r) => r.json())
      .then((data) => {
        // Detect credit change for pulse animation
        if (prevCreditsRef.current !== null && data?.creditsUsed !== prevCreditsRef.current) {
          setCreditPulse(true);
          setTimeout(() => setCreditPulse(false), 800);
        }
        prevCreditsRef.current = data?.creditsUsed ?? null;
        setStats(data);
        setLoading(false);
      })
      .catch(() => setLoading(false));
    // Fetch recent widget conversations
    fetch('/api/conversations?limit=5', { headers: authHeaders() })
      .then((r) => r.ok ? r.json() : Promise.resolve(null))
      .then((data) => { if (data) setRecentConvs(data.conversations || []); })
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetchDashboard();
    // Periodic refresh every 30 seconds
    intervalRef.current = setInterval(fetchDashboard, 30000);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [fetchDashboard]);

  // Track initial load for shimmer — show skeleton for 800ms
  useEffect(() => {
    const timer = setTimeout(() => setInitialLoad(false), 800);
    return () => clearTimeout(timer);
  }, []);

  const weeklyUsage = useMemo(() => {
    if (!stats) return FALLBACK_WEEKLY_USAGE;
    const raw = (stats as unknown as Record<string, unknown>).weeklyUsage;
    if (Array.isArray(raw) && raw.length > 0) return raw;
    return FALLBACK_WEEKLY_USAGE;
  }, [stats]);

  const statCards = [
    { label: 'Businesses', value: stats?.totalProjects ?? 0, icon: FolderKanban, gradient: 'from-emerald-500/20 to-emerald-600/5', iconColor: 'text-emerald-500', trend: '+12%', up: true, sparkline: [2, 4, 3, 6, 5, 8, 7], onClick: () => setCurrentSection('businesses') },
    { label: 'AI Assistant', value: stats?.totalChats ?? 0, icon: MessageSquare, gradient: 'from-violet-500/20 to-violet-600/5', iconColor: 'text-violet-500', trend: '+8%', up: true, sparkline: [5, 7, 6, 9, 8, 12, 10], onClick: () => setCurrentSection('assistant') },
    { label: 'Pages', value: stats?.totalDocuments ?? 0, icon: FileText, gradient: 'from-amber-500/20 to-amber-600/5', iconColor: 'text-amber-500', trend: '-2%', up: false, sparkline: [8, 6, 7, 5, 6, 4, 5], onClick: () => setCurrentSection('pages') },
    { label: 'Media', value: stats?.totalImages ?? 0, icon: ImageIcon, gradient: 'from-rose-500/20 to-rose-600/5', iconColor: 'text-rose-500', trend: '+24%', up: true, sparkline: [1, 3, 2, 5, 4, 7, 9], onClick: () => setCurrentSection('media') },
  ];

  const creditsUsed = stats?.creditsUsed ?? 0;
  const creditsTotal = stats?.creditsRemaining ?? 100;
  const isUnlimited = creditsTotal < 0;

  const quickActionCards = [
    { label: 'Nova Chat', icon: Sparkles, bg: 'bg-bh/15', iconColor: 'text-bh', onClick: () => setCurrentSection('conversations'), primary: true },
    { label: 'New Chat', icon: MessageSquare, bg: 'bg-bh/10', iconColor: 'text-bh', onClick: () => setCurrentSection('conversations') },
    { label: 'Create Page', icon: FileText, bg: 'bg-amber-500/10', iconColor: 'text-amber-500', onClick: () => setCurrentSection('pages') },
    { label: 'Build Chatbot', icon: Bot, bg: 'bg-cyan-500/10', iconColor: 'text-cyan-500', onClick: () => setCurrentSection('chatbots') },
    { label: 'Upload Knowledge', icon: BookOpen, bg: 'bg-emerald-500/10', iconColor: 'text-emerald-500', onClick: () => setCurrentSection('knowledge') },
    { label: 'View Billing', icon: CreditCard, bg: 'bg-violet-500/10', iconColor: 'text-violet-500', onClick: () => setCurrentSection('billing') },
    { label: 'AI Settings', icon: Settings, bg: 'bg-rose-500/10', iconColor: 'text-rose-500', onClick: () => setCurrentSection('settings') },
  ];

  const hasActivities = (stats?.recentActivities?.length ?? 0) > 0;
  const hasProjects = (stats?.totalProjects ?? 0) > 0 || businesses.length > 0;
  const favoriteProjects = stats?.favoriteProjects || [];


  return (
    <div className="flex-1 min-h-0 overflow-y-auto p-4 md:p-6 relative">
      {/* Subtle gradient overlay at top for depth */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-64 bg-gradient-to-b from-bh/[0.04] via-bh/[0.02] to-transparent z-0" />

      {initialLoad && loading ? (
        <DashboardSkeleton />
      ) : null}

      {!(initialLoad && loading) && (
      <motion.div variants={container} initial="hidden" animate="show" className="max-w-6xl mx-auto space-y-6 relative z-10">
        {/* Premium Welcome Banner */}
        <motion.div variants={item}>
          <div className="bg-gradient-to-br from-bh/5 via-teal-500/5 to-emerald-500/5 border border-bh/10 rounded-2xl p-6 relative overflow-hidden">
            {/* Grid Pattern Overlay */}
            <div
              className="absolute inset-0 opacity-[0.03]"
              style={{
                backgroundImage: 'linear-gradient(oklch(0.696 0.17 162.48) 1px, transparent 1px), linear-gradient(90deg, oklch(0.696 0.17 162.48) 1px, transparent 1px)',
                backgroundSize: '32px 32px',
              }}
            />
            {/* Decorative Sparkle */}
            <Sparkles className="absolute top-4 right-4 w-10 h-10 text-bh opacity-20 animate-float" />
            <div className="relative">
              <div className="flex items-center gap-2 mb-1">
                <h2 className="text-2xl md:text-3xl font-bold tracking-tight">
                  <span className="gradient-text">{user?.name?.split(' ')[0] || 'User'}</span>
                </h2>
                <Sparkles className="w-5 h-5 text-bh animate-pulse-glow" />
              </div>
              <p className="text-muted-foreground text-sm mt-0.5">
                {getGreeting()}! {formatDate()}
              </p>
              <p className="text-sm text-muted-foreground italic mt-2">
                &ldquo;{getDailyQuote()}&rdquo;
              </p>
            </div>
          </div>
        </motion.div>

        {/* Upgrade Prompt Banner — free plan only */}
        {workspace?.plan === 'free' && showUpgradeBanner && (
          <motion.div variants={item}>
            <div className="bg-gradient-to-r from-bh/10 to-emerald-500/10 border border-bh/20 rounded-xl p-4 md:p-5 flex flex-col sm:flex-row items-start sm:items-center gap-4">
              <div className="bg-bh/10 p-2.5 rounded-lg shrink-0">
                <Sparkles className="w-5 h-5 text-bh" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-semibold">Unlock the full power of BusinessHub AI</h3>
                <p className="text-xs text-muted-foreground mt-0.5">Upgrade to Business plan for 25,000 AI credits, advanced analytics, and team collaboration.</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Button size="sm" onClick={() => setCurrentSection('billing')}>
                  View Plans
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setShowUpgradeBanner(false)}>
                  <X className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </motion.div>
        )}

        {/* Better empty state for no businesses */}
        {!hasProjects && !loading && (
          <motion.div variants={item}>
            <div className="rounded-2xl border border-dashed border-bh/30 bg-gradient-to-br from-bh/[0.03] to-transparent p-8 text-center">
              <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-bh/10 flex items-center justify-center">
                <Plus className="w-7 h-7 text-bh" />
              </div>
              <h3 className="text-lg font-semibold mb-1">Create your first business</h3>
              <p className="text-sm text-muted-foreground max-w-sm mx-auto mb-4">
                Get started by creating a business to organize your AI assistants, knowledge base, and chatbots.
              </p>
              <Button
                onClick={() => setCurrentSection('businesses')}
                className="bg-bh hover:bg-bh/90 text-white"
              >
                <LayoutGrid className="w-4 h-4 mr-2" />
                Create Business
              </Button>
            </div>
          </motion.div>
        )}

        {/* Quick Actions Grid */}
        <motion.div variants={item}>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {quickActionCards.map((action) => (
              <motion.div
                key={action.label}
                whileHover={{ y: -4, scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                transition={{ type: 'spring' as const, stiffness: 400, damping: 25 }}
              >
                <div
                  className={cn(
                    "rounded-xl border bg-card p-4 cursor-pointer group transition-all duration-200",
                    "hover:shadow-lg hover:shadow-bh/[0.08] hover:border-bh/40",
                    (action as { primary?: boolean }).primary && "bg-bh/5 border-bh/20 hover:bg-bh/10"
                  )}
                  onClick={action.onClick}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); action.onClick(); } }}
                >
                  <div className={`${action.bg} p-2 rounded-lg w-fit mb-3 transition-transform duration-200 group-hover:scale-110`}>
                    <action.icon className={`w-4.5 h-4.5 ${action.iconColor}`} />
                  </div>
                  <p className="text-sm font-medium text-muted-foreground group-hover:text-foreground transition-colors">{action.label}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </motion.div>

        {/* Usage Chart with Recharts */}
        <motion.div variants={item}>
          <Card className="border-border/50 overflow-hidden">
            <div className="p-5 md:p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <p className="text-sm font-medium">Usage Overview</p>
                  <p className="text-xs text-muted-foreground">This Week</p>
                </div>
                <Badge variant="outline" className="text-[10px] font-normal">
                  <BarChart3 className="w-3 h-3 mr-1 text-bh" />
                  {loading ? '...' : `${creditsUsed} credits used`}
                </Badge>
              </div>
              <div className="h-48 md:h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={weeklyUsage} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="bhGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="hsl(var(--bh))" stopOpacity={0.3} />
                        <stop offset="100%" stopColor="hsl(var(--bh))" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border/30" />
                    <XAxis
                      dataKey="day"
                      tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'hsl(var(--popover))',
                        borderColor: 'hsl(var(--border))',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                      labelStyle={{ fontWeight: 600 }}
                      formatter={(value: number) => [`${value} credits`, 'Usage']}
                    />
                    <Area
                      type="monotone"
                      dataKey="credits"
                      stroke="hsl(var(--bh))"
                      strokeWidth={2.5}
                      fill="url(#bhGradient)"
                      dot={{ r: 4, fill: 'hsl(var(--bh))', strokeWidth: 2, stroke: 'hsl(var(--background))' }}
                      activeDot={{ r: 6, fill: 'hsl(var(--bh))', strokeWidth: 2, stroke: 'hsl(var(--background))' }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </Card>
        </motion.div>

        {/* Stats Grid with Sparklines and Enhanced Trends */}
        <motion.div variants={item} className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
          {statCards.map((stat) => (
            <motion.div
              key={stat.label}
              whileHover={{ scale: 1.03, y: -4 }}
              whileTap={{ scale: 0.97 }}
              transition={{ type: 'spring' as const, stiffness: 400, damping: 25 }}
            >
              <Card
                className={`border-border/50 cursor-pointer group overflow-hidden bg-gradient-to-br ${stat.gradient} hover:shadow-lg hover:shadow-bh/[0.06] transition-all duration-200`}
                onClick={stat.onClick}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); stat.onClick(); } }}
              >
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div className="bg-background/80 backdrop-blur-sm p-2 rounded-lg">
                      <stat.icon className={`w-4 h-4 ${stat.iconColor}`} />
                    </div>
                    <MiniSparkline data={stat.sparkline} />
                  </div>
                  <div className="mt-3">
                    <p className="text-2xl font-bold tabular-nums">
                      <AnimatedCounter target={stat.value} loading={loading} />
                    </p>
                    <div className="flex items-center justify-between mt-0.5">
                      <p className="text-xs text-muted-foreground">{stat.label}</p>
                      <div className={`flex items-center gap-0.5 text-[11px] font-medium ${stat.up ? 'text-emerald-500' : 'text-rose-500'}`}>
                        {stat.up ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                        {stat.trend}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </motion.div>

        {/* Credits Progress Bar */}
        <motion.div variants={item}>
          <Card className="border-border/50">
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <Zap className="w-4 h-4 text-bh" />
                  <span className="text-sm font-medium">Credits</span>
                </div>
                {(() => {
                  const plan = workspace?.plan ?? 'free';
                  const planCredits: Record<string, number> = { free: 100, pro: 5000, business: 25000, enterprise: -1 };
                  const total = planCredits[plan] ?? 100;
                  if (total === -1) {
                    return <Badge variant="outline" className="text-[10px] font-normal border-bh/30 text-bh">Unlimited</Badge>;
                  }
                  const remaining = user?.credits ?? 0;
                  const used = Math.max(total - remaining, 0);
                  const remainingPercent = (remaining / total) * 100;
                  return (
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {remaining.toLocaleString()} / {total.toLocaleString()} credits
                    </span>
                  );
                })()}
              </div>
              {(() => {
                const plan = workspace?.plan ?? 'free';
                const planCredits: Record<string, number> = { free: 100, pro: 5000, business: 25000, enterprise: -1 };
                const total = planCredits[plan] ?? 100;
                if (total === -1) return null;
                const remaining = user?.credits ?? 0;
                const used = Math.max(total - remaining, 0);
                const remainingPercent = (remaining / total) * 100;
                const barColor = remainingPercent > 50 ? 'bg-emerald-500' : remainingPercent > 20 ? 'bg-amber-500' : 'bg-rose-500';
                return (
                  <div className="space-y-2">
                    <div className="relative h-2 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className={`h-full rounded-full transition-all duration-700 ${barColor}`}
                        style={{ width: `${Math.min(remainingPercent, 100)}%` }}
                      />
                    </div>
                    {remainingPercent < 20 && (
                      <button
                        onClick={() => setCurrentSection('billing')}
                        className="text-xs text-rose-500 hover:text-rose-600 transition-colors cursor-pointer"
                      >
                        Upgrade for more credits →
                      </button>
                    )}
                  </div>
                );
              })()}
            </CardContent>
          </Card>
        </motion.div>

        {/* Credits + Upgrade CTA */}
        <motion.div variants={item}>
          <Card className="border-bh/20">
            <div className="p-5 flex flex-col sm:flex-row items-center gap-6">
              <div className="flex flex-col items-center gap-3">
                <CardTitle className="text-sm font-medium flex items-center gap-2 mb-0">
                  <Zap className="w-4 h-4 text-bh" /> Credits
                </CardTitle>
                <CreditRing used={loading ? 0 : isUnlimited ? 0 : creditsUsed} total={isUnlimited ? 1 : creditsTotal} pulse={creditPulse} />
                <p className="text-xs text-muted-foreground text-center">
                  {loading ? 'Loading...' : isUnlimited ? 'Unlimited credits' : `${creditsUsed} of ${creditsTotal} used this month`}
                </p>
              </div>
              <div className="flex-1" />
              <div className="flex flex-col items-end gap-2">
                <Badge className="bg-amber-500/10 text-amber-600 hover:bg-amber-500/15 border-0 text-[10px] font-medium">
                  50% off Pro — Limited Time
                </Badge>
                <ul className="space-y-1 text-xs text-muted-foreground">
                  <li className="flex items-center gap-1.5"><Check className="w-3 h-3 text-emerald-500" /> Unlimited AI</li>
                  <li className="flex items-center gap-1.5"><Check className="w-3 h-3 text-emerald-500" /> Priority support</li>
                  <li className="flex items-center gap-1.5"><Check className="w-3 h-3 text-emerald-500" /> Advanced analytics</li>
                </ul>
                <Button variant="outline" size="sm" onClick={() => setCurrentSection('billing')}>
                  <Sparkles className="w-3.5 h-3.5 mr-1.5 text-bh" />
                  Upgrade plan
                </Button>
              </div>
            </div>
          </Card>
        </motion.div>

        {/* Favorite Projects */}
        {favoriteProjects.length > 0 && (
          <motion.div variants={item}>
            <Card className="border-border/50">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm font-medium flex items-center gap-2">
                    <Star className="w-4 h-4 text-amber-500" /> Favorite Projects
                  </CardTitle>
                  <Button variant="ghost" size="sm" className="text-xs" onClick={() => setCurrentSection('businesses')}>
                    View all <ArrowRight className="w-3 h-3 ml-1" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-thin">
                  {favoriteProjects.map((project) => (
                    <motion.div
                      key={project.id}
                      whileHover={{ scale: 1.03, y: -2 }}
                      className="shrink-0 cursor-pointer"
                      onClick={() => {
                        setSelectedBusinessId(project.id);
                        setCurrentSection('assistant');
                      }}
                    >
                      <Card className="w-48 border-border/50 hover:border-border transition-colors">
                        <CardContent className="p-3">
                          <div className="flex items-center gap-2 mb-2">
                            <div
                              className="w-8 h-8 rounded-lg flex items-center justify-center"
                              style={{ backgroundColor: (project.color || '#10b981') + '15' }}
                            >
                              <FolderKanban className="w-4 h-4" style={{ color: project.color || '#10b981' }} />
                            </div>
                            <div className="flex-1 min-w-0">
                              <h3 className="text-xs font-semibold truncate">{project.name}</h3>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
                            <span>{project._count?.chats ?? 0} chats</span>
                            <span>·</span>
                            <span>{formatRelativeTime(project.updatedAt)}</span>
                          </div>
                        </CardContent>
                      </Card>
                    </motion.div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}

        {/* Recent Widget Conversations */}
        {recentConvs.length > 0 && (
          <motion.div variants={item}>
            <Card className="border-border/50">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm font-medium flex items-center gap-2">
                    <Inbox className="w-4 h-4 text-emerald-500" /> Recent Widget Conversations
                  </CardTitle>
                  <Button variant="ghost" size="sm" className="text-xs" onClick={() => setCurrentSection('conversations')}>
                    View all <ArrowRight className="w-3 h-3 ml-1" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <div className="divide-y">
                  {recentConvs.map((conv) => (
                    <button
                      key={conv.id}
                      className="w-full flex items-center gap-3 py-2.5 text-left hover:bg-muted/50 -mx-1 px-1 rounded-lg transition-colors"
                      onClick={() => setCurrentSection('conversations')}
                    >
                      <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center shrink-0">
                        <UserCircle className="w-4 h-4 text-muted-foreground" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-xs font-semibold truncate">
                            {conv.visitorName || `Visitor ${conv.visitorId.slice(-6)}`}
                          </p>
                          <Badge
                            className={cn(
                              'text-[9px] px-1.5 py-0 h-3.5 border-0',
                              conv.status === 'active'
                                ? 'bg-emerald-500/10 text-emerald-600'
                                : 'bg-muted text-muted-foreground'
                            )}
                          >
                            {conv.status === 'active' && <Circle className="w-2 h-2 mr-0.5 fill-current" />}
                            {conv.status}
                          </Badge>
                        </div>
                        {conv.lastMessage && (
                          <p className="text-[11px] text-muted-foreground truncate mt-0.5">
                            {conv.lastMessage.role === 'user' ? '👤 ' : '🤖 '}
                            {conv.lastMessage.content}
                          </p>
                        )}
                      </div>
                      <div className="flex flex-col items-end gap-0.5 shrink-0">
                        <span className="text-[10px] text-muted-foreground">{formatRelativeTime(conv.lastMessageAt)}</span>
                        <Badge variant="secondary" className="text-[9px] px-1.5 py-0 h-3.5 border-0">
                          <Bot className="w-2.5 h-2.5 mr-0.5" />
                          {conv.agent.name}
                        </Badge>
                      </div>
                    </button>
                  ))}
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}

        {/* Weekly Activity Heatmap - only when there are activities */}
        {hasActivities && (
          <motion.div variants={item}>
            <Card className="border-border/50">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <Flame className="w-4 h-4 text-bh" /> Weekly Activity
                </CardTitle>
              </CardHeader>
              <CardContent>
                <WeeklyHeatmap stats={stats} />
              </CardContent>
            </Card>
          </motion.div>
        )}

        {/* Get Started Checklist - when no activities */}
        {!hasActivities && !loading && (
          <motion.div variants={item}>
            <Card className="border-border/50">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <Rocket className="w-4 h-4 text-bh" /> Get Started
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-1">
                  <ChecklistItem
                    text="Start your first AI chat"
                    done={(stats?.totalChats ?? 0) > 0}
                    section="chat"
                    onNavigate={() => { setSelectedThreadId(null); setCurrentSection('assistant'); }}
                  />
                  <ChecklistItem
                    text="Create a project"
                    done={(stats?.totalProjects ?? 0) > 0}
                    section="businesses"
                    onNavigate={() => setCurrentSection('businesses')}
                  />
                  <ChecklistItem
                    text="Write a document"
                    done={(stats?.totalDocuments ?? 0) > 0}
                    section="documents"
                    onNavigate={() => setCurrentSection('pages')}
                  />
                  <ChecklistItem
                    text="Generate an image"
                    done={(stats?.totalImages ?? 0) > 0}
                    section="images"
                    onNavigate={() => setCurrentSection('media')}
                  />
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}

        {/* Recent Activity Timeline */}
        <motion.div variants={item}>
          <Card className="border-border/50">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <Clock className="w-4 h-4 text-muted-foreground" /> Recent Activity
                </CardTitle>
                {hasActivities && (
                  <Button variant="ghost" size="sm" className="text-xs" onClick={() => setCurrentSection('activity')}>
                    View all <ArrowRight className="w-3 h-3 ml-1" />
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="space-y-4 pl-6">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <div key={i} className="relative animate-pulse">
                      <div className="absolute -left-6 top-1.5 w-2.5 h-2.5 rounded-full bg-muted border-2 border-background" />
                      <div className="space-y-1.5">
                        <div className="h-3.5 w-56 bg-muted rounded" />
                        <div className="h-2.5 w-20 bg-muted rounded" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : stats?.recentActivities?.length ? (
                <div className="relative pl-6">
                  <div className="absolute left-[7px] top-2 bottom-2 w-px bg-border" />
                  <div className="space-y-0">
                    {stats.recentActivities.slice(0, 5).map((a: ActivityType, idx: number) => (
                      <div key={a.id} className={`relative py-3 ${idx < 4 ? 'border-b border-border/30' : ''}`}>
                        <div className={`absolute -left-6 top-4 w-2.5 h-2.5 rounded-full ${getActivityColor(a.type)} border-2 border-background z-10`} />
                        <div className="flex items-start gap-3">
                          <div className={`p-1.5 rounded-lg ${getActivityBgColor(a.type)} shrink-0 mt-0.5`}>
                            {getActivityIcon(a.type)}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm truncate">{a.description}</p>
                            <p className="text-[11px] text-muted-foreground mt-0.5">{formatRelativeTime(a.createdAt)}</p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="text-center py-8">
                  <Sparkles className="w-8 h-8 text-bh/20 mx-auto mb-3" />
                  <p className="text-sm text-muted-foreground">No activity yet. Start by creating a chat!</p>
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-3 text-xs"
                    onClick={() => { setSelectedThreadId(null); setCurrentSection('assistant'); }}
                  >
                    <MessageSquare className="w-3.5 h-3.5 mr-1.5" />
                    Start a Chat
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </motion.div>
      )}
    </div>
  );
}
