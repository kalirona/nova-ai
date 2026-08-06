'use client';

import { useEffect, useState, useRef, useCallback, useMemo } from 'react';
import { useAppStore } from '@/lib/store';
import { PLAN_DETAILS } from '@/lib/constants';
import { authHeaders } from '@/hooks/use-auth-headers';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import {
  Bell, Check, MessageSquare, Image, FileText, Bot, Sparkles, ExternalLink,
  CreditCard, Users, Settings, Zap, AlertTriangle, Crown, X,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import type { Activity } from '@/lib/types';

// ─── Notification Category Tabs ────────────────────────────────────────────

type NotifCategory = 'all' | 'billing' | 'team' | 'system';

const CATEGORY_TABS: { id: NotifCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'billing', label: 'Billing' },
  { id: 'team', label: 'Team' },
  { id: 'system', label: 'System' },
];

function categorizeType(type: string): NotifCategory {
  if (type.startsWith('billing') || type === 'payment' || type === 'credit') return 'billing';
  if (type.startsWith('team') || type === 'invite' || type === 'member') return 'team';
  if (type === 'system' || type === 'maintenance' || type === 'update') return 'system';
  // Default activity types (chat, document, image, etc.) → system
  return 'system';
}

// ─── Icons & Colors ─────────────────────────────────────────────────────────

function getActivityIcon(type: string) {
  const cat = categorizeType(type);
  if (cat === 'billing') return CreditCard;
  if (cat === 'team') return Users;
  if (cat === 'system') return Settings;
  const map: Record<string, typeof MessageSquare> = {
    chat: MessageSquare, image_generated: Image, document: FileText,
    agent: Bot, project: Sparkles,
  };
  return map[type] || Sparkles;
}

function getActivityColor(type: string): string {
  const cat = categorizeType(type);
  if (cat === 'billing') return 'bg-amber-500/10 text-amber-500';
  if (cat === 'team') return 'bg-sky-500/10 text-sky-500';
  if (cat === 'system') return 'bg-violet-500/10 text-violet-500';
  const map: Record<string, string> = {
    chat: 'bg-violet-500/10 text-violet-500', image_generated: 'bg-rose-500/10 text-rose-500',
    document: 'bg-amber-500/10 text-amber-500', agent: 'bg-cyan-500/10 text-cyan-500',
    project: 'bg-emerald-500/10 text-emerald-500',
  };
  return map[type] || 'bg-bh/10 text-bh';
}

function getBorderColor(type: string): string {
  const cat = categorizeType(type);
  if (cat === 'billing') return 'border-l-amber-400';
  if (cat === 'team') return 'border-l-sky-400';
  if (cat === 'system') return 'border-l-violet-400';
  return 'border-l-bh';
}

// ─── Time Formatting ───────────────────────────────────────────────────────

function timeAgo(date: string): string {
  const diff = Date.now() - new Date(date).getTime();
  if (diff < 60000) return 'Just now';
  if (diff < 3600000) {
    const mins = Math.floor(diff / 60000);
    return `${mins} ${mins === 1 ? 'minute' : 'minutes'} ago`;
  }
  if (diff < 86400000) {
    const hours = Math.floor(diff / 3600000);
    return `${hours} ${hours === 1 ? 'hour' : 'hours'} ago`;
  }
  if (diff < 172800000) return 'Yesterday';
  const days = Math.floor(diff / 86400000);
  return `${days} ${days === 1 ? 'day' : 'days'} ago`;
}

// ─── Smart Alert Components ────────────────────────────────────────────────

function CreditWarningAlert({ credits, planLimit, onBuyCredits }: { credits: number; planLimit: number; onBuyCredits: () => void }) {
  const percent = planLimit > 0 ? (credits / planLimit) * 100 : 0;
  const isCritical = percent < 10;
  return (
    <motion.div
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      className={`mx-3 mt-3 rounded-lg border-l-4 p-3 ${isCritical ? 'border-l-rose-500 bg-rose-500/5' : 'border-l-amber-400 bg-amber-500/5'}`}
    >
      <div className="flex items-start gap-2.5">
        <div className={`mt-0.5 w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${isCritical ? 'bg-rose-500/10' : 'bg-amber-500/10'}`}>
          <AlertTriangle className={`w-3.5 h-3.5 ${isCritical ? 'text-rose-500' : 'text-amber-500'}`} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-medium leading-snug">
            {isCritical ? 'Credits critically low!' : "You're running low on credits"}
          </p>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            {credits} credit{credits !== 1 ? 's' : ''} remaining of {planLimit.toLocaleString()}. Upgrade or buy more.
          </p>
          <div className="mt-1.5 flex items-center gap-2">
            <div className="flex-1 h-1.5 rounded-full bg-muted overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${isCritical ? 'bg-rose-500' : 'bg-amber-500'}`}
                style={{ width: `${Math.max(percent, 2)}%` }}
              />
            </div>
            <span className="text-[10px] tabular-nums text-muted-foreground">{Math.round(percent)}%</span>
          </div>
          <Button
            size="sm"
            className="mt-2 h-6 text-[11px] gap-1.5 bg-bh hover:bg-bh/90 text-white"
            onClick={onBuyCredits}
          >
            <Zap className="w-3 h-3" /> Buy Credits
          </Button>
        </div>
      </div>
    </motion.div>
  );
}

function FreePlanPrompt({ onUpgrade }: { onUpgrade: () => void }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.05 }}
      className="mx-3 mt-2 rounded-lg border-l-4 border-l-emerald-400 bg-emerald-500/5 p-3"
    >
      <div className="flex items-start gap-2.5">
        <div className="mt-0.5 w-7 h-7 rounded-lg flex items-center justify-center shrink-0 bg-emerald-500/10">
          <Crown className="w-3.5 h-3.5 text-emerald-500" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-medium leading-snug">Unlock premium features</p>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            Growth plan starting at $149/mo — AI chatbots, custom domains, team collaboration & more.
          </p>
          <Button
            size="sm"
            variant="outline"
            className="mt-2 h-6 text-[11px] gap-1.5 border-emerald-500/30 text-emerald-600 hover:bg-emerald-500/10 hover:text-emerald-600"
            onClick={onUpgrade}
          >
            <Crown className="w-3 h-3" /> Upgrade Plan
          </Button>
        </div>
      </div>
    </motion.div>
  );
}

function TrialEndingAlert({ hoursLeft, onUpgrade }: { hoursLeft: number; onUpgrade: () => void }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.1 }}
      className="mx-3 mt-2 rounded-lg border-l-4 border-l-amber-400 bg-amber-500/5 p-3"
    >
      <div className="flex items-start gap-2.5">
        <div className="mt-0.5 w-7 h-7 rounded-lg flex items-center justify-center shrink-0 bg-amber-500/10">
          <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-medium leading-snug">Free trial ending soon</p>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            Your trial ends in {hoursLeft < 24 ? `${Math.ceil(hoursLeft)} hours` : `${Math.ceil(hoursLeft / 24)} days`}. Upgrade to keep all features.
          </p>
          <Button
            size="sm"
            variant="outline"
            className="mt-2 h-6 text-[11px] gap-1.5 border-amber-500/30 text-amber-600 hover:bg-amber-500/10 hover:text-amber-600"
            onClick={onUpgrade}
          >
            <Crown className="w-3 h-3" /> Upgrade Now
          </Button>
        </div>
      </div>
    </motion.div>
  );
}

// ─── Empty State ────────────────────────────────────────────────────────────

function EmptyState() {
  return (
    <div className="py-12 text-center px-4">
      <div className="w-12 h-12 rounded-2xl bg-muted/50 flex items-center justify-center mx-auto mb-3">
        <Bell className="w-5 h-5 text-muted-foreground/40" />
      </div>
      <p className="text-sm font-medium text-muted-foreground">No notifications yet</p>
      <p className="text-xs text-muted-foreground/60 mt-1 max-w-[200px] mx-auto">
        We'll let you know when something important happens.
      </p>
    </div>
  );
}

// ─── Main Component ─────────────────────────────────────────────────────────

export function NotificationCenter() {
  const { user, workspace, setCurrentSection } = useAppStore();
  const [notifications, setNotifications] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<NotifCategory>('all');
  const [trialEndsAt, setTrialEndsAt] = useState<string | null>(null);
  const fetchedRef = useRef(false);

  const fetchNotifications = useCallback(async () => {
    try {
      const res = await fetch('/api/notifications', { headers: authHeaders() });
      if (res.ok) setNotifications(await res.json());
    } catch {} finally { setLoading(false); }
  }, []);

  const fetchSubscription = useCallback(async () => {
    try {
      const res = await fetch('/api/subscription', { headers: authHeaders() });
      if (res.ok) {
        const data = await res.json();
        if (data.trialEndsAt) setTrialEndsAt(data.trialEndsAt);
      }
    } catch {}
  }, []);

  useEffect(() => {
    if (!fetchedRef.current) {
      fetchNotifications();
      fetchSubscription();
      fetchedRef.current = true;
    }
    const interval = setInterval(fetchNotifications, 60000);
    return () => clearInterval(interval);
  }, [fetchNotifications, fetchSubscription]);

  // Refresh when popover opens
  const handleOpenChange = useCallback((v: boolean) => {
    setOpen(v);
    if (v && !loading) fetchNotifications();
  }, [fetchNotifications, loading]);

  // ─── Smart Alert Computation ─────────────────────────────────────────────

  const planKey = (workspace?.plan || 'free') as keyof typeof PLAN_DETAILS;
  const planCredits = PLAN_DETAILS[planKey]?.credits ?? 100;
  const isUnlimited = planCredits < 0;
  const credits = user?.credits ?? 0;
  const showCreditWarning = !isUnlimited && planCredits > 0 && (credits / planCredits) < 0.2;
  const showFreePlanPrompt = workspace?.plan === 'free';

  let trialHoursLeft: number | null = null;
  if (trialEndsAt) {
    const ms = new Date(trialEndsAt).getTime() - Date.now();
    if (ms > 0 && ms < 3 * 86400000) {
      trialHoursLeft = ms / 3600000;
    }
  }
  const showTrialEnding = trialHoursLeft !== null;
  const hasAlerts = showCreditWarning || showFreePlanPrompt || showTrialEnding;

  const handleBuyCredits = useCallback(() => {
    setCurrentSection('billing');
    setOpen(false);
  }, [setCurrentSection]);

  const handleUpgrade = useCallback(() => {
    setCurrentSection('billing');
    setOpen(false);
  }, [setCurrentSection]);

  // ─── Notification Filtering ──────────────────────────────────────────────

  const filteredNotifications = useMemo(() => {
    if (activeTab === 'all') return notifications;
    return notifications.filter((n) => categorizeType(n.type) === activeTab);
  }, [notifications, activeTab]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications],
  );

  // ─── Actions ─────────────────────────────────────────────────────────────

  const markAllRead = useCallback(async () => {
    try {
      await fetch('/api/notifications', {
        method: 'PUT',
        headers: authHeaders(),
        body: JSON.stringify({}),
      });
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    } catch {}
  }, []);

  const markSingleRead = useCallback(async (id: string) => {
    try {
      await fetch('/api/notifications', {
        method: 'PUT',
        headers: authHeaders(),
        body: JSON.stringify({ id }),
      });
      setNotifications((prev) => prev.map((n) => n.id === id ? { ...n, read: true } : n));
    } catch {}
  }, []);

  const dismissAll = useCallback(async () => {
    try {
      await fetch('/api/notifications', {
        method: 'DELETE',
        headers: authHeaders(),
      });
      setNotifications([]);
    } catch {}
  }, []);

  // ─── Tab Counts ──────────────────────────────────────────────────────────

  const tabCounts = useMemo(() => {
    const counts: Record<NotifCategory, number> = { all: notifications.length, billing: 0, team: 0, system: 0 };
    for (const n of notifications) {
      const cat = categorizeType(n.type);
      if (cat !== 'all') counts[cat]++;
    }
    return counts;
  }, [notifications]);

  // ─── Render ──────────────────────────────────────────────────────────────

  const displayUnread = Math.min(unreadCount, 9);

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="w-8 h-8 relative">
          <Bell className="w-4 h-4" />
          {displayUnread > 0 && (
            <span className="absolute -top-0.5 -right-0.5 min-w-4 h-4 rounded-full bg-rose-500 text-white text-[9px] font-bold flex items-center justify-center px-1">
              {displayUnread}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[360px] p-0" sideOffset={8}>
        {/* ── Header ──────────────────────────────────────────────────── */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-border">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold">Notifications</h3>
            {unreadCount > 0 && (
              <Badge variant="secondary" className="text-[10px] px-1.5 h-4">{unreadCount} new</Badge>
            )}
          </div>
          <div className="flex items-center gap-1">
            {unreadCount > 0 && (
              <Button
                variant="ghost" size="sm" className="text-[11px] h-6 text-muted-foreground hover:text-foreground"
                onClick={markAllRead}
              >
                <Check className="w-3 h-3 mr-1" /> Mark all read
              </Button>
            )}
            {notifications.length > 0 && (
              <Button
                variant="ghost" size="sm" className="text-[11px] h-6 text-muted-foreground hover:text-rose-500"
                onClick={dismissAll}
              >
                <X className="w-3 h-3 mr-1" /> Dismiss all
              </Button>
            )}
          </div>
        </div>

        {/* ── Smart Alerts ────────────────────────────────────────────── */}
        {hasAlerts && (
          <div className="border-b border-border pb-3 pt-1">
            {showCreditWarning && (
              <CreditWarningAlert credits={credits} planLimit={planCredits} onBuyCredits={handleBuyCredits} />
            )}
            {showFreePlanPrompt && (
              <FreePlanPrompt onUpgrade={handleUpgrade} />
            )}
            {showTrialEnding && trialHoursLeft !== null && (
              <TrialEndingAlert hoursLeft={trialHoursLeft} onUpgrade={handleUpgrade} />
            )}
          </div>
        )}

        {/* ── Category Tabs ───────────────────────────────────────────── */}
        <div className="flex items-center gap-0.5 px-3 py-2 border-b border-border/50">
          {CATEGORY_TABS.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`relative px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-muted text-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {tab.label}
              {tabCounts[tab.id] > 0 && (
                <span className="ml-1 text-[10px] text-muted-foreground">{tabCounts[tab.id]}</span>
              )}
              {activeTab === tab.id && (
                <motion.div
                  layoutId="notif-tab"
                  className="absolute inset-0 rounded-md border border-border/50 pointer-events-none"
                  transition={{ type: 'spring' as const, stiffness: 400, damping: 30 }}
                />
              )}
            </button>
          ))}
        </div>

        {/* ── Notification List ───────────────────────────────────────── */}
        <div className="max-h-[400px] overflow-y-auto">
          {loading ? (
            <div className="p-4 space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="flex gap-3 animate-pulse">
                  <div className="w-8 h-8 rounded-lg bg-muted shrink-0" />
                  <div className="flex-1 space-y-1.5">
                    <div className="h-3 w-full bg-muted rounded" />
                    <div className="h-2 w-16 bg-muted rounded" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredNotifications.length === 0 ? (
            <EmptyState />
          ) : (
            <AnimatePresence mode="popLayout">
              {filteredNotifications.map((n, i) => {
                const Icon = getActivityIcon(n.type);
                return (
                  <motion.div
                    key={n.id}
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    transition={{ delay: i * 0.03 }}
                    onClick={() => !n.read && markSingleRead(n.id)}
                    className={`flex items-start gap-3 px-4 py-3 hover:bg-muted/30 transition-colors cursor-pointer group border-l-2 ${n.read ? 'border-l-transparent' : getBorderColor(n.type)} ${!n.read ? 'bg-muted/10' : ''}`}
                  >
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${getActivityColor(n.type)}`}>
                      <Icon className="w-3.5 h-3.5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start gap-2">
                        <p className={`text-sm leading-snug ${n.read ? 'text-muted-foreground' : ''}`}>{n.description}</p>
                        {!n.read && (
                          <span className="mt-1.5 w-2 h-2 rounded-full bg-blue-500 shrink-0" />
                        )}
                      </div>
                      <p className="text-[11px] text-muted-foreground mt-0.5">{timeAgo(n.createdAt)}</p>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          )}
        </div>

        {/* ── Footer ──────────────────────────────────────────────────── */}
        <div className="px-4 py-2.5 border-t border-border">
          <button className="w-full text-center text-xs text-muted-foreground hover:text-foreground transition-colors flex items-center justify-center gap-1 cursor-pointer" onClick={() => { setOpen(false); setCurrentSection('activity'); }}>
            View all notifications <ExternalLink className="w-3 h-3" />
          </button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
