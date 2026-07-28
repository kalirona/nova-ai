'use client';

import { useEffect, useState, useRef, useCallback, useMemo } from 'react';
import { useAppStore } from '@/lib/store';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { motion } from 'framer-motion';
import {
  FolderKanban, MessageSquare, FileText, Image as ImageIcon, Zap, TrendingUp,
  Plus, ArrowRight, Star, Clock, Activity, ArrowUpRight, ArrowDownRight,
  Sparkles, Rocket, CheckCircle2, Circle, BarChart3, Flame, Bot,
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

const container = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.06 } } };
const item = { hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 300, damping: 24 } } };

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

function formatRelativeTime(dateStr: string): string {
  const now = Date.now();
  const then = new Date(dateStr).getTime();
  const diffMs = now - then;
  const diffMin = Math.floor(diffMs / 60000);
  const diffHr = Math.floor(diffMs / 3600000);
  const diffDay = Math.floor(diffMs / 86400000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffHr < 24) return `${diffHr}h ago`;
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Date(dateStr).toLocaleDateString();
}

function getActivityIcon(type: string) {
  const icons: Record<string, React.ReactNode> = {
    chat: <MessageSquare className="w-3.5 h-3.5 text-violet-500" />,
    project: <FolderKanban className="w-3.5 h-3.5 text-emerald-500" />,
    document: <FileText className="w-3.5 h-3.5 text-amber-500" />,
    image: <ImageIcon className="w-3.5 h-3.5 text-rose-500" />,
    agent: <Bot className="w-3.5 h-3.5 text-cyan-500" />,
  };
  return icons[type] || <Activity className="w-3.5 h-3.5 text-nova" />;
}

function getActivityColor(type: string): string {
  const colors: Record<string, string> = {
    chat: 'bg-violet-500',
    project: 'bg-emerald-500',
    document: 'bg-amber-500',
    image: 'bg-rose-500',
    agent: 'bg-cyan-500',
  };
  return colors[type] || 'bg-nova';
}

function getActivityBgColor(type: string): string {
  const colors: Record<string, string> = {
    chat: 'bg-violet-500/10',
    project: 'bg-emerald-500/10',
    document: 'bg-amber-500/10',
    image: 'bg-rose-500/10',
    agent: 'bg-cyan-500/10',
  };
  return colors[type] || 'bg-nova/10';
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

/* ---------- Credit Ring ---------- */
function CreditRing({ used, total }: { used: number; total: number }) {
  const remaining = Math.max(total - used, 0);
  const percent = Math.min((used / total) * 100, 100);
  const circumference = 2 * Math.PI * 40;
  const strokeDashoffset = circumference - (percent / 100) * circumference;
  return (
    <div className="relative w-24 h-24 mx-auto">
      <svg className="w-24 h-24 -rotate-90" viewBox="0 0 100 100">
        <circle cx="50" cy="50" r="40" fill="none" stroke="currentColor" strokeWidth="6" className="text-muted/30" />
        <circle
          cx="50" cy="50" r="40" fill="none" stroke="url(#creditGrad)" strokeWidth="6"
          strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={strokeDashoffset}
          className="transition-all duration-1000 ease-out"
        />
        <defs>
          <linearGradient id="creditGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="hsl(var(--nova))" />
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

/* ---------- Activity Heatmap ---------- */
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function getHeatColor(value: number): string {
  if (value === 0) return 'bg-muted/40';
  if (value <= 2) return 'bg-nova/20';
  if (value <= 5) return 'bg-nova/40';
  if (value <= 8) return 'bg-nova/60';
  return 'bg-nova';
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

/* ---------- Main Component ---------- */
export function DashboardView() {
  const { user, setCurrentSection, setSelectedChatId, projects, setSelectedProjectId } = useAppStore();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('nova_token');
    if (!token) return;
    fetch('/api/dashboard', { headers: { authorization: `Bearer ${token}` } })
      .then((r) => r.json())
      .then((data) => {
        setStats(data);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const weeklyUsage = useMemo(() => {
    if (!stats) return FALLBACK_WEEKLY_USAGE;
    const raw = (stats as Record<string, unknown>).weeklyUsage;
    if (Array.isArray(raw) && raw.length > 0) return raw;
    return FALLBACK_WEEKLY_USAGE;
  }, [stats]);

  const statCards = [
    { label: 'Projects', value: stats?.totalProjects ?? 0, icon: FolderKanban, gradient: 'from-emerald-500/20 to-emerald-600/5', iconColor: 'text-emerald-500', trend: '+12%', up: true, onClick: () => setCurrentSection('projects') },
    { label: 'AI Chats', value: stats?.totalChats ?? 0, icon: MessageSquare, gradient: 'from-violet-500/20 to-violet-600/5', iconColor: 'text-violet-500', trend: '+8%', up: true, onClick: () => setCurrentSection('chat') },
    { label: 'Documents', value: stats?.totalDocuments ?? 0, icon: FileText, gradient: 'from-amber-500/20 to-amber-600/5', iconColor: 'text-amber-500', trend: '-2%', up: false, onClick: () => setCurrentSection('documents') },
    { label: 'Images', value: stats?.totalImages ?? 0, icon: ImageIcon, gradient: 'from-rose-500/20 to-rose-600/5', iconColor: 'text-rose-500', trend: '+24%', up: true, onClick: () => setCurrentSection('images') },
  ];

  const creditsUsed = stats?.creditsUsed ?? 0;
  const creditsTotal = 100;

  const quickActionCards = [
    { label: 'New Chat', icon: MessageSquare, bg: 'bg-violet-500/10', iconColor: 'text-violet-500', onClick: () => { setSelectedChatId(null); setCurrentSection('chat'); } },
    { label: 'Create Document', icon: FileText, bg: 'bg-amber-500/10', iconColor: 'text-amber-500', onClick: () => setCurrentSection('documents') },
    { label: 'Generate Image', icon: ImageIcon, bg: 'bg-rose-500/10', iconColor: 'text-rose-500', onClick: () => setCurrentSection('images') },
    { label: 'Build Agent', icon: Bot, bg: 'bg-cyan-500/10', iconColor: 'text-cyan-500', onClick: () => setCurrentSection('agents') },
  ];

  const hasProjects = (stats?.totalProjects ?? 0) > 0 || projects.length > 0;
  const favoriteProjects = stats?.favoriteProjects || [];

  return (
    <div className="flex-1 overflow-y-auto p-4 md:p-6">
      <motion.div variants={container} initial="hidden" animate="show" className="max-w-6xl mx-auto space-y-6">
        {/* Welcome Back Section */}
        <motion.div variants={item}>
          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <h2 className="text-2xl md:text-3xl font-bold tracking-tight">
                  <span className="gradient-text">{user?.name?.split(' ')[0] || 'User'}</span>
                </h2>
                <Sparkles className="w-5 h-5 text-nova animate-pulse-glow" />
              </div>
              <p className="text-muted-foreground text-sm mt-0.5">
                {getGreeting()}! {formatDate()}
              </p>
            </div>
          </div>
        </motion.div>

        {/* Quick Actions Row */}
        <motion.div variants={item}>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {quickActionCards.map((action) => (
              <motion.div
                key={action.label}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
              >
                <Card
                  className="border-border/50 cursor-pointer group hover:border-nova/30 hover:shadow-md transition-all duration-200"
                  onClick={action.onClick}
                >
                  <CardContent className="p-4 flex items-center gap-3">
                    <div className={`${action.bg} p-2.5 rounded-xl`}>
                      <action.icon className={`w-4.5 h-4.5 ${action.iconColor}`} />
                    </div>
                    <span className="text-sm font-medium group-hover:text-nova transition-colors">{action.label}</span>
                  </CardContent>
                </Card>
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
                  <BarChart3 className="w-3 h-3 mr-1 text-nova" />
                  {loading ? '...' : `${creditsUsed} credits used`}
                </Badge>
              </div>
              <div className="h-48 md:h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={weeklyUsage} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="novaGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="hsl(var(--nova))" stopOpacity={0.3} />
                        <stop offset="100%" stopColor="hsl(var(--nova))" stopOpacity={0.02} />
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
                      stroke="hsl(var(--nova))"
                      strokeWidth={2.5}
                      fill="url(#novaGradient)"
                      dot={{ r: 4, fill: 'hsl(var(--nova))', strokeWidth: 2, stroke: 'hsl(var(--background))' }}
                      activeDot={{ r: 6, fill: 'hsl(var(--nova))', strokeWidth: 2, stroke: 'hsl(var(--background))' }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </Card>
        </motion.div>

        {/* Stats Grid with Animated Counters */}
        <motion.div variants={item} className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
          {statCards.map((stat) => (
            <motion.div
              key={stat.label}
              whileHover={{ scale: 1.03, y: -2 }}
              whileTap={{ scale: 0.98 }}
              transition={{ type: 'spring', stiffness: 400, damping: 25 }}
            >
              <Card
                className={`border-border/50 cursor-pointer group overflow-hidden bg-gradient-to-br ${stat.gradient} hover:shadow-md transition-all duration-200`}
                onClick={stat.onClick}
              >
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div className="bg-background/80 backdrop-blur-sm p-2 rounded-lg">
                      <stat.icon className={`w-4 h-4 ${stat.iconColor}`} />
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="opacity-40 group-hover:opacity-70 transition-opacity">
                        <stat.icon className={`w-3.5 h-3.5 ${stat.iconColor}`} />
                      </div>
                      <div className={`flex items-center gap-0.5 text-[11px] font-medium ${stat.up ? 'text-emerald-500' : 'text-rose-500'}`}>
                        {stat.up ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
                        {stat.trend}
                      </div>
                    </div>
                  </div>
                  <div className="mt-3">
                    <p className="text-2xl font-bold tabular-nums">
                      <AnimatedCounter target={stat.value} loading={loading} />
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">{stat.label}</p>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </motion.div>

        {/* Credits */}
        <motion.div variants={item}>
          <Card className="border-border/50">
            <div className="p-5 flex flex-col sm:flex-row items-center gap-6">
              <div className="flex flex-col items-center gap-3">
                <CardTitle className="text-sm font-medium flex items-center gap-2 mb-0">
                  <Zap className="w-4 h-4 text-nova" /> Credits
                </CardTitle>
                <CreditRing used={loading ? 0 : creditsUsed} total={creditsTotal} />
                <p className="text-xs text-muted-foreground text-center">
                  {loading ? 'Loading...' : `${creditsUsed} of ${creditsTotal} used this month`}
                </p>
              </div>
              <div className="flex-1" />
              <Button variant="outline" size="sm" onClick={() => setCurrentSection('billing')}>
                <Sparkles className="w-3.5 h-3.5 mr-1.5 text-nova" />
                Upgrade plan
              </Button>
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
                  <Button variant="ghost" size="sm" className="text-xs" onClick={() => setCurrentSection('projects')}>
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
                        setSelectedProjectId(project.id);
                        setCurrentSection('chat');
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

        {/* Weekly Activity Heatmap */}
        <motion.div variants={item}>
          <Card className="border-border/50">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <Flame className="w-4 h-4 text-nova" /> Weekly Activity
              </CardTitle>
            </CardHeader>
            <CardContent>
              <WeeklyHeatmap stats={stats} />
            </CardContent>
          </Card>
        </motion.div>

        {/* Getting Started Checklist */}
        {!hasProjects && !loading && (
          <motion.div variants={item}>
            <Card className="border-border/50">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <Rocket className="w-4 h-4 text-nova" /> Getting Started
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {[
                    { text: 'Start your first AI conversation', done: (stats?.totalChats ?? 0) > 0, action: () => { setSelectedChatId(null); setCurrentSection('chat'); } },
                    { text: 'Create a project to organize your work', done: (stats?.totalProjects ?? 0) > 0, action: () => setCurrentSection('projects') },
                    { text: 'Generate your first image with AI', done: (stats?.totalImages ?? 0) > 0, action: () => setCurrentSection('images') },
                    { text: 'Write a document with AI assistance', done: (stats?.totalDocuments ?? 0) > 0, action: () => setCurrentSection('documents') },
                  ].map((checkItem) => (
                    <div
                      key={checkItem.text}
                      className="flex items-center gap-3 p-2 rounded-lg hover:bg-muted/50 transition-colors cursor-pointer group"
                      onClick={checkItem.action}
                    >
                      {checkItem.done ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
                      ) : (
                        <Circle className="w-5 h-5 text-muted-foreground/40 shrink-0 group-hover:text-nova transition-colors" />
                      )}
                      <span className={`text-sm ${checkItem.done ? 'text-muted-foreground line-through' : 'text-foreground'}`}>
                        {checkItem.text}
                      </span>
                      {!checkItem.done && <ArrowRight className="w-3.5 h-3.5 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity ml-auto" />}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}

        {/* Recent Activity Timeline */}
        <motion.div variants={item}>
          <Card className="border-border/50">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <Clock className="w-4 h-4 text-muted-foreground" /> Recent Activity
              </CardTitle>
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
                  <Sparkles className="w-8 h-8 text-nova/20 mx-auto mb-3" />
                  <p className="text-sm text-muted-foreground">No activity yet. Start by creating a chat!</p>
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-3 text-xs"
                    onClick={() => { setSelectedChatId(null); setCurrentSection('chat'); }}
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
    </div>
  );
}
