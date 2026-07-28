'use client';

import { useEffect, useState, useRef } from 'react';
import { useAppStore } from '@/lib/store';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { Bell, Check, MessageSquare, Image, FileText, Bot, Sparkles, ExternalLink } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import type { Activity } from '@/lib/types';

function getActivityIcon(type: string) {
  const map: Record<string, typeof MessageSquare> = {
    chat: MessageSquare, image_generated: Image, document: FileText,
    agent: Bot, project: Sparkles,
  };
  return map[type] || Sparkles;
}

function getActivityColor(type: string): string {
  const map: Record<string, string> = {
    chat: 'bg-violet-500/10 text-violet-500', image_generated: 'bg-rose-500/10 text-rose-500',
    document: 'bg-amber-500/10 text-amber-500', agent: 'bg-cyan-500/10 text-cyan-500',
    project: 'bg-emerald-500/10 text-emerald-500',
  };
  return map[type] || 'bg-nova/10 text-nova';
}

function timeAgo(date: string): string {
  const diff = Date.now() - new Date(date).getTime();
  if (diff < 60000) return 'Just now';
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
  return `${Math.floor(diff / 8640000)}d ago`;
}

export function NotificationCenter() {
  const { user } = useAppStore();
  const [notifications, setNotifications] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const fetchedRef = useRef(false);

  const fetchNotifications = async () => {
    const token = localStorage.getItem('nova_token');
    if (!token) return;
    try {
      const res = await fetch('/api/notifications', { headers: { authorization: `Bearer ${token}` } });
      if (res.ok) setNotifications(await res.json());
    } catch {} finally { setLoading(false); }
  };

  useEffect(() => {
    if (!fetchedRef.current) { fetchNotifications(); fetchedRef.current = true; }
    const interval = setInterval(fetchNotifications, 30000);
    return () => clearInterval(interval);
  }, []);

  const unreadCount = Math.min(notifications.length, 5);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="w-8 h-8 relative">
          <Bell className="w-4 h-4" />
          {unreadCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-rose-500 text-white text-[9px] font-bold flex items-center justify-center">
              {unreadCount}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0" sideOffset={8}>
        <div className="flex items-center justify-between px-4 py-3 border-b border-border">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold">Notifications</h3>
            {unreadCount > 0 && (
              <Badge variant="secondary" className="text-[10px] px-1.5 h-4">{unreadCount} new</Badge>
            )}
          </div>
          <Button
            variant="ghost" size="sm" className="text-xs h-6 text-muted-foreground"
            onClick={async () => {
              const token = localStorage.getItem('nova_token');
              if (token) { await fetch('/api/notifications', { method: 'PUT', headers: { authorization: `Bearer ${token}` } }); setNotifications([]); }
            }}
          >
            <Check className="w-3 h-3 mr-1" /> Mark all read
          </Button>
        </div>
        <ScrollArea className="max-h-80">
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
          ) : notifications.length === 0 ? (
            <div className="py-12 text-center">
              <Bell className="w-8 h-8 text-muted-foreground/30 mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">No notifications yet</p>
              <p className="text-xs text-muted-foreground/60 mt-1">Activity will appear here</p>
            </div>
          ) : (
            <AnimatePresence>
              {notifications.map((n, i) => {
                const Icon = getActivityIcon(n.type);
                return (
                  <motion.div
                    key={n.id}
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    transition={{ delay: i * 0.03 }}
                    className="flex items-start gap-3 px-4 py-3 hover:bg-muted/30 transition-colors cursor-pointer group border-b border-border/50 last:border-0"
                  >
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${getActivityColor(n.type)}`}>
                      <Icon className="w-3.5 h-3.5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm leading-snug truncate">{n.description}</p>
                      <p className="text-[11px] text-muted-foreground mt-0.5">{timeAgo(n.createdAt)}</p>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          )}
        </ScrollArea>
        <div className="px-4 py-2.5 border-t border-border">
          <button className="w-full text-center text-xs text-muted-foreground hover:text-foreground transition-colors flex items-center justify-center gap-1">
            View all notifications <ExternalLink className="w-3 h-3" />
          </button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
