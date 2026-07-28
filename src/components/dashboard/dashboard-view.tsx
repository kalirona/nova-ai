'use client';

import { useEffect, useState } from 'react';
import { useAppStore } from '@/lib/store';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { motion } from 'framer-motion';
import {
  FolderKanban, MessageSquare, FileText, Image, Zap, TrendingUp,
  Plus, ArrowRight, Star, Clock, Activity,
} from 'lucide-react';
import { CHAT_TEMPLATES } from '@/lib/constants';
import type { DashboardStats, Activity } from '@/lib/types';

const container = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.05 } } };
const item = { hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0 } };

export function DashboardView() {
  const { user, setCurrentSection, setSelectedChatId, setSelectedProjectId } = useAppStore();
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
    { label: 'Projects', value: stats?.totalProjects ?? 0, icon: FolderKanban, color: 'text-emerald-500', bg: 'bg-emerald-500/10', onClick: () => setCurrentSection('projects') },
    { label: 'AI Chats', value: stats?.totalChats ?? 0, icon: MessageSquare, color: 'text-violet-500', bg: 'bg-violet-500/10', onClick: () => setCurrentSection('chat') },
    { label: 'Documents', value: stats?.totalDocuments ?? 0, icon: FileText, color: 'text-amber-500', bg: 'bg-amber-500/10', onClick: () => setCurrentSection('documents') },
    { label: 'Images', value: stats?.totalImages ?? 0, icon: Image, color: 'text-rose-500', bg: 'bg-rose-500/10', onClick: () => setCurrentSection('images') },
  ];

  const creditsUsed = stats?.creditsUsed ?? 0;
  const creditsTotal = 100;
  const creditPercent = Math.min((creditsUsed / creditsTotal) * 100, 100);

  return (
    <div className="flex-1 overflow-y-auto p-6">
      <motion.div variants={container} initial="hidden" animate="show" className="max-w-6xl mx-auto space-y-6">
        {/* Welcome */}
        <motion.div variants={item}>
          <h2 className="text-2xl font-bold tracking-tight">
            Welcome back, {user?.name?.split(' ')[0] || 'User'}
          </h2>
          <p className="text-muted-foreground text-sm mt-1">
            Here&apos;s what&apos;s happening in your workspace today.
          </p>
        </motion.div>

        {/* Stats grid */}
        <motion.div variants={item} className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {statCards.map((stat) => (
            <Card key={stat.label} className="border-border/50 hover:border-border transition-colors cursor-pointer group" onClick={stat.onClick}>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div className={`${stat.bg} p-2 rounded-lg`}> <stat.icon className={`w-4 h-4 ${stat.color}`} /> </div>
                  <ArrowRight className="w-3.5 h-3.5 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                </div>
                <div className="mt-3">
                  <p className="text-2xl font-bold">{loading ? '—' : stat.value}</p>
                  <p className="text-xs text-muted-foreground">{stat.label}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </motion.div>

        {/* Credits + Quick Actions row */}
        <div className="grid lg:grid-cols-3 gap-4">
          <motion.div variants={item} className="lg:col-span-1">
            <Card className="border-border/50 h-full">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <Zap className="w-4 h-4 text-nova" /> Credits
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-end justify-between">
                  <span className="text-3xl font-bold">{loading ? '—' : stats?.creditsRemaining ?? 100}</span>
                  <span className="text-xs text-muted-foreground">/ {creditsTotal}</span>
                </div>
                <Progress value={creditPercent} className="h-2" />
                <p className="text-xs text-muted-foreground">{creditsUsed} credits used this month</p>
                <Button variant="outline" size="sm" className="w-full" onClick={() => setCurrentSection('billing')}>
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
                  <Button variant="outline" className="h-auto py-3 flex-col gap-1.5" onClick={() => { setSelectedChatId(null); setCurrentSection('chat'); }}>
                    <MessageSquare className="w-4 h-4 text-nova" />
                    <span className="text-xs">New Chat</span>
                  </Button>
                  <Button variant="outline" className="h-auto py-3 flex-col gap-1.5" onClick={() => setCurrentSection('projects')}>
                    <Plus className="w-4 h-4 text-nova" />
                    <span className="text-xs">New Project</span>
                  </Button>
                  <Button variant="outline" className="h-auto py-3 flex-col gap-1.5" onClick={() => setCurrentSection('documents')}>
                    <FileText className="w-4 h-4 text-nova" />
                    <span className="text-xs">Write Doc</span>
                  </Button>
                  <Button variant="outline" className="h-auto py-3 flex-col gap-1.5" onClick={() => setCurrentSection('images')}>
                    <Image className="w-4 h-4 text-nova" />
                    <span className="text-xs">Gen Image</span>
                  </Button>
                  <Button variant="outline" className="h-auto py-3 flex-col gap-1.5" onClick={() => setCurrentSection('research')}>
                    <TrendingUp className="w-4 h-4 text-nova" />
                    <span className="text-xs">Research</span>
                  </Button>
                  <Button variant="outline" className="h-auto py-3 flex-col gap-1.5" onClick={() => setCurrentSection('agents')}>
                    <Activity className="w-4 h-4 text-nova" />
                    <span className="text-xs">AI Agent</span>
                  </Button>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </div>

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
                      <div className="w-8 h-8 rounded-full bg-muted" />
                      <div className="flex-1 space-y-1">
                        <div className="h-3 w-48 bg-muted rounded" />
                        <div className="h-2 w-24 bg-muted rounded" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : stats?.recentActivities?.length ? (
                <div className="space-y-3 max-h-64 overflow-y-auto">
                  {stats.recentActivities.map((a: Activity) => (
                    <div key={a.id} className="flex items-center gap-3 py-1">
                      <div className="w-8 h-8 rounded-full bg-nova/10 flex items-center justify-center shrink-0">
                        <Activity className="w-3.5 h-3.5 text-nova" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm truncate">{a.description}</p>
                        <p className="text-[11px] text-muted-foreground">{new Date(a.createdAt).toLocaleDateString()}</p>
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
