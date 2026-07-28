'use client';

import { useEffect, useState, useMemo } from 'react';
import { useAppStore } from '@/lib/store';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { motion } from 'framer-motion';
import {
  FolderKanban, MessageSquare, FileText, Image, Zap, TrendingUp,
  Plus, ArrowRight, Star, Clock, Activity, ArrowUpRight, ArrowDownRight,
  Sparkles, Rocket, BookOpen, CheckCircle2, Circle, BarChart3,
} from 'lucide-react';
import type { DashboardStats, Activity as ActivityType } from '@/lib/types';

const container = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.06 } } };
const item = { hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 300, damping: 24 } } };

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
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
        <span className="text-xl font-bold">{remaining}</span>
        <span className="text-[10px] text-muted-foreground">left</span>
      </div>
    </div>
  );
}

export function DashboardView() {
  const { user, setCurrentSection, setSelectedChatId, projects } = useAppStore();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('nova_token');
    if (!token) return;
    fetch('/api/dashboard', { headers: { authorization: `Bearer ${token}` } })
      .then((r) => r.json())
      .then((data) => { setStats(data); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  const statCards = [
    { label: 'Projects', value: stats?.totalProjects ?? 0, icon: FolderKanban, gradient: 'from-emerald-500/20 to-emerald-600/5', iconColor: 'text-emerald-500', trend: '+12%', up: true, onClick: () => setCurrentSection('projects') },
    { label: 'AI Chats', value: stats?.totalChats ?? 0, icon: MessageSquare, gradient: 'from-violet-500/20 to-violet-600/5', iconColor: 'text-violet-500', trend: '+8%', up: true, onClick: () => setCurrentSection('chat') },
    { label: 'Documents', value: stats?.totalDocuments ?? 0, icon: FileText, gradient: 'from-amber-500/20 to-amber-600/5', iconColor: 'text-amber-500', trend: '-2%', up: false, onClick: () => setCurrentSection('documents') },
    { label: 'Images', value: stats?.totalImages ?? 0, icon: Image, gradient: 'from-rose-500/20 to-rose-600/5', iconColor: 'text-rose-500', trend: '+24%', up: true, onClick: () => setCurrentSection('images') },
  ];

  const creditsUsed = stats?.creditsUsed ?? 0;
  const creditsTotal = 100;

  const quickActions = [
    { label: 'New Chat', icon: MessageSquare, gradient: 'from-violet-500 to-purple-600', onClick: () => { setSelectedChatId(null); setCurrentSection('chat'); } },
    { label: 'New Project', icon: Plus, gradient: 'from-emerald-500 to-teal-600', onClick: () => setCurrentSection('projects') },
    { label: 'Write Doc', icon: FileText, gradient: 'from-amber-500 to-orange-600', onClick: () => setCurrentSection('documents') },
    { label: 'Gen Image', icon: Image, gradient: 'from-rose-500 to-pink-600', onClick: () => setCurrentSection('images') },
    { label: 'Research', icon: TrendingUp, gradient: 'from-cyan-500 to-blue-600', onClick: () => setCurrentSection('research') },
    { label: 'AI Agent', icon: Activity, gradient: 'from-nova to-amber-500', onClick: () => setCurrentSection('agents') },
  ];

  const hasProjects = (stats?.totalProjects ?? 0) > 0 || projects.length > 0;

  return (
    <div className="flex-1 overflow-y-auto p-4 md:p-6">
      <motion.div variants={container} initial="hidden" animate="show" className="max-w-6xl mx-auto space-y-6">
        {/* Greeting */}
        <motion.div variants={item}>
          <h2 className="text-2xl md:text-3xl font-bold tracking-tight">
            {getGreeting()}, {user?.name?.split(' ')[0] || 'User'}
          </h2>
          <p className="text-muted-foreground text-sm mt-1">
            Here is what is happening in your workspace today.
          </p>
        </motion.div>

        {/* Usage Chart Placeholder */}
        <motion.div variants={item}>
          <Card className="border-border/50 overflow-hidden">
            <div className="bg-gradient-to-br from-nova/10 via-violet-500/5 to-transparent p-5 md:p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <p className="text-sm font-medium">Usage Overview</p>
                  <p className="text-xs text-muted-foreground">This Month</p>
                </div>
                <Badge variant="outline" className="text-[10px] font-normal">
                  <BarChart3 className="w-3 h-3 mr-1 text-nova" />
                  {loading ? '...' : `${creditsUsed} credits used`}
                </Badge>
              </div>
              {/* Fake area chart with CSS gradient */}
              <div className="relative h-28 md:h-36 w-full rounded-lg overflow-hidden bg-gradient-to-t from-nova/5 to-transparent">
                <svg className="absolute inset-0 w-full h-full" viewBox="0 0 400 120" preserveAspectRatio="none">
                  <defs>
                    <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="hsl(var(--nova))" stopOpacity="0.3" />
                      <stop offset="100%" stopColor="hsl(var(--nova))" stopOpacity="0.02" />
                    </linearGradient>
                  </defs>
                  <path
                    d="M0,100 C30,95 60,70 100,75 C140,80 160,40 200,35 C240,30 270,55 310,45 C350,35 380,50 400,30 L400,120 L0,120 Z"
                    fill="url(#areaGrad)"
                  />
                  <path
                    d="M0,100 C30,95 60,70 100,75 C140,80 160,40 200,35 C240,30 270,55 310,45 C350,35 380,50 400,30"
                    fill="none" stroke="hsl(var(--nova))" strokeWidth="2" strokeLinecap="round"
                  />
                </svg>
                {/* Grid lines */}
                <div className="absolute inset-0 flex flex-col justify-between py-2 pointer-events-none">
                  {[...Array(4)].map((_, i) => (
                    <div key={i} className="border-b border-dashed border-border/30" />
                  ))}
                </div>
              </div>
            </div>
          </Card>
        </motion.div>

        {/* Stats Grid */}
        <motion.div variants={item} className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
          {statCards.map((stat) => (
            <motion.div
              key={stat.label}
              whileHover={{ scale: 1.03, y: -2 }}
              whileTap={{ scale: 0.98 }}
              transition={{ type: 'spring', stiffness: 400, damping: 25 }}
            >
              <Card
                className={`border-border/50 cursor-pointer group overflow-hidden bg-gradient-to-br ${stat.gradient}`}
                onClick={stat.onClick}
              >
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div className="bg-background/80 backdrop-blur-sm p-2 rounded-lg">
                      <stat.icon className={`w-4 h-4 ${stat.iconColor}`} />
                    </div>
                    <div className={`flex items-center gap-0.5 text-[11px] font-medium ${stat.up ? 'text-emerald-500' : 'text-rose-500'}`}>
                      {stat.up ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
                      {stat.trend}
                    </div>
                  </div>
                  <div className="mt-3">
                    <p className="text-2xl font-bold tabular-nums">{loading ? '—' : stat.value}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{stat.label}</p>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </motion.div>

        {/* Credits + Quick Actions */}
        <div className="grid lg:grid-cols-3 gap-4">
          <motion.div variants={item} className="lg:col-span-1">
            <Card className="border-border/50 h-full">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <Zap className="w-4 h-4 text-nova" /> Credits
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col items-center gap-3 pb-5">
                <CreditRing used={loading ? 0 : creditsUsed} total={creditsTotal} />
                <div className="text-center">
                  <p className="text-xs text-muted-foreground">
                    {loading ? 'Loading...' : `${creditsUsed} of ${creditsTotal} used this month`}
                  </p>
                </div>
                <Button variant="outline" size="sm" className="w-full" onClick={() => setCurrentSection('billing')}>
                  <Sparkles className="w-3.5 h-3.5 mr-1.5 text-nova" />
                  Upgrade plan
                </Button>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div variants={item} className="lg:col-span-2">
            <Card className="border-border/50 h-full">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium">Quick Actions</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {quickActions.map((action) => (
                    <motion.div
                      key={action.label}
                      whileHover={{ scale: 1.04 }}
                      whileTap={{ scale: 0.97 }}
                    >
                      <Button
                        variant="outline"
                        className="h-auto py-3 px-3 flex-col gap-2 w-full group/btn"
                        onClick={action.onClick}
                      >
                        <div className={`bg-gradient-to-br ${action.gradient} p-2 rounded-lg text-white shadow-sm group-hover/btn:shadow-md transition-shadow`}>
                          <action.icon className="w-4 h-4" />
                        </div>
                        <span className="text-xs font-medium">{action.label}</span>
                      </Button>
                    </motion.div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </div>

        {/* Getting Started Checklist (only if no projects) */}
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
                  ].map((item) => (
                    <div
                      key={item.text}
                      className="flex items-center gap-3 p-2 rounded-lg hover:bg-muted/50 transition-colors cursor-pointer group"
                      onClick={item.action}
                    >
                      {item.done ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
                      ) : (
                        <Circle className="w-5 h-5 text-muted-foreground/40 shrink-0 group-hover:text-nova transition-colors" />
                      )}
                      <span className={`text-sm ${item.done ? 'text-muted-foreground line-through' : 'text-foreground'}`}>
                        {item.text}
                      </span>
                      {!item.done && <ArrowRight className="w-3.5 h-3.5 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity ml-auto" />}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}

        {/* Recent Activity */}
        <motion.div variants={item}>
          <Card className="border-border/50">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <Clock className="w-4 h-4 text-muted-foreground" /> Recent Activity
              </CardTitle>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="space-y-3">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="flex items-center gap-3 animate-pulse">
                      <div className="w-2 h-2 rounded-full bg-muted" />
                      <div className="flex-1 space-y-1">
                        <div className="h-3 w-48 bg-muted rounded" />
                        <div className="h-2 w-24 bg-muted rounded" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : stats?.recentActivities?.length ? (
                <div className="space-y-1 max-h-64 overflow-y-auto">
                  {stats.recentActivities.map((a: ActivityType) => (
                    <div key={a.id} className="flex items-center gap-3 py-2 px-2 rounded-lg hover:bg-muted/30 transition-colors">
                      <div className={`w-2 h-2 rounded-full ${getActivityColor(a.type)} shrink-0`} />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm truncate">{a.description}</p>
                        <p className="text-[11px] text-muted-foreground">{formatRelativeTime(a.createdAt)}</p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8">
                  <Star className="w-8 h-8 text-muted-foreground/30 mx-auto mb-2" />
                  <p className="text-sm text-muted-foreground">No activity yet. Start creating!</p>
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </motion.div>
    </div>
  );
}
