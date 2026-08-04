'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search,
  Download,
  Activity,
  Users,
  Zap,
  ShieldCheck,
  Building2,
  Sparkles,
  CreditCard,
  UserPlus,
  Settings,
  Server,
  LogIn,
  LogOut,
  KeyRound,
  ShieldAlert,
  Lock,
  Plus,
  Pencil,
  Trash2,
  Globe,
  MessageSquare,
  ImageIcon,
  FlaskConical,
  Video,
  Crown,
  Banknote,
  Coins,
  Receipt,
  UserMinus,
  ToggleLeft,
  Plug,
  Database,
  Wrench,
  ChevronLeft,
  ChevronRight,
  Clock,
  Monitor,
  MapPin,
  FileText,
  X,
  CircleDot,
  ArrowRight,
} from 'lucide-react';
import { toast } from 'sonner';

import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useAppStore } from '@/lib/store';
import { authHeaders } from '@/hooks/use-auth-headers';

// --- Types ---

type ActivityCategory =
  | 'Authentication'
  | 'Business'
  | 'AI'
  | 'Billing'
  | 'Team'
  | 'Settings'
  | 'System';

type ActivityType =
  | 'Login'
  | 'Logout'
  | 'Password Changed'
  | 'Login Failed'
  | '2FA Enabled'
  | 'Created Business'
  | 'Updated Business'
  | 'Deleted Business'
  | 'Published Page'
  | 'AI Chat Message'
  | 'Image Generated'
  | 'Research Query'
  | 'Video Generated'
  | 'Plan Upgraded'
  | 'Payment Received'
  | 'Credits Purchased'
  | 'Invoice Downloaded'
  | 'Member Invited'
  | 'Member Joined'
  | 'Role Changed'
  | 'Member Removed'
  | 'Workspace Updated'
  | 'API Key Created'
  | 'Integration Connected'
  | 'System Update'
  | 'Maintenance Mode Toggled'
  | 'Backup Created';

interface ActivityEntry {
  id: string;
  category: ActivityCategory;
  type: ActivityType;
  description: string;
  boldPart: string;
  user: {
    name: string;
    email: string;
    role: string;
  };
  timestamp: Date;
  ipAddress: string;
  userAgent: string;
  requestId: string;
  details?: Record<string, string | number | boolean>;
}

// --- Constants ---

const CATEGORY_CONFIG: Record<
  ActivityCategory,
  { color: string; bgColor: string; borderColor: string; icon: React.ElementType }
> = {
  Authentication: {
    color: 'text-purple-600',
    bgColor: 'bg-purple-50',
    borderColor: 'border-l-purple-500',
    icon: ShieldCheck,
  },
  Business: {
    color: 'text-blue-600',
    bgColor: 'bg-blue-50',
    borderColor: 'border-l-blue-500',
    icon: Building2,
  },
  AI: {
    color: 'text-emerald-600',
    bgColor: 'bg-emerald-50',
    borderColor: 'border-l-emerald-500',
    icon: Sparkles,
  },
  Billing: {
    color: 'text-amber-600',
    bgColor: 'bg-amber-50',
    borderColor: 'border-l-amber-500',
    icon: CreditCard,
  },
  Team: {
    color: 'text-cyan-600',
    bgColor: 'bg-cyan-50',
    borderColor: 'border-l-cyan-500',
    icon: Users,
  },
  Settings: {
    color: 'text-gray-600',
    bgColor: 'bg-gray-50',
    borderColor: 'border-l-gray-400',
    icon: Settings,
  },
  System: {
    color: 'text-rose-600',
    bgColor: 'bg-rose-50',
    borderColor: 'border-l-rose-500',
    icon: Server,
  },
};

const TYPE_ICON_MAP: Partial<Record<ActivityType, React.ElementType>> = {
  Login: LogIn,
  Logout: LogOut,
  'Password Changed': KeyRound,
  'Login Failed': ShieldAlert,
  '2FA Enabled': Lock,
  'Created Business': Plus,
  'Updated Business': Pencil,
  'Deleted Business': Trash2,
  'Published Page': Globe,
  'AI Chat Message': MessageSquare,
  'Image Generated': ImageIcon,
  'Research Query': FlaskConical,
  'Video Generated': Video,
  'Plan Upgraded': Crown,
  'Payment Received': Banknote,
  'Credits Purchased': Coins,
  'Invoice Downloaded': Receipt,
  'Member Invited': UserPlus,
  'Member Joined': UserPlus,
  'Role Changed': Users,
  'Member Removed': UserMinus,
  'Workspace Updated': Settings,
  'API Key Created': KeyRound,
  'Integration Connected': Plug,
  'System Update': Wrench,
  'Maintenance Mode Toggled': ToggleLeft,
  'Backup Created': Database,
};

const ITEMS_PER_PAGE = 10;

// --- Mock Data ---

function generateMockActivities(): ActivityEntry[] {
  const now = Date.now();
  const MINUTE = 60_000;
  const HOUR = 3_600_000;
  const DAY = 86_400_000;

  return [
    {
      id: 'act-001',
      category: 'Authentication',
      type: 'Login',
      description: 'Signed in from Chrome on macOS',
      boldPart: 'Signed in',
      user: { name: 'Sarah Chen', email: 'sarah@acmecorp.io', role: 'Admin' },
      timestamp: new Date(now - 2 * MINUTE),
      ipAddress: '192.168.1.42',
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/124.0',
      requestId: 'req_a1b2c3d4-e5f6-7890-abcd-ef1234567890',
      details: { location: 'San Francisco, CA', device: 'Desktop', browser: 'Chrome 124' },
    },
    {
      id: 'act-002',
      category: 'AI',
      type: 'AI Chat Message',
      description: 'Sent a message in AI Assistant conversation',
      boldPart: 'Sent a message',
      user: { name: 'Marcus Rivera', email: 'marcus@acmecorp.io', role: 'Member' },
      timestamp: new Date(now - 8 * MINUTE),
      ipAddress: '10.0.0.15',
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/124.0',
      requestId: 'req_b2c3d4e5-f6a7-8901-bcde-f12345678901',
      details: { model: 'gpt-4o-mini', tokensUsed: 245, conversationId: 'conv_8x9y0z' },
    },
    {
      id: 'act-003',
      category: 'Business',
      type: 'Created Business',
      description: 'Created a new business called "Urban Eats Bakery"',
      boldPart: 'Created a new business',
      user: { name: 'Sarah Chen', email: 'sarah@acmecorp.io', role: 'Admin' },
      timestamp: new Date(now - 15 * MINUTE),
      ipAddress: '192.168.1.42',
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/124.0',
      requestId: 'req_c3d4e5f6-a7b8-9012-cdef-123456789012',
      details: { businessId: 'biz_urban_eats', industry: 'Food & Beverage' },
    },
    {
      id: 'act-004',
      category: 'Billing',
      type: 'Payment Received',
      description: 'Payment of $49.00 received for Business plan',
      boldPart: 'Payment of $49.00 received',
      user: { name: 'System', email: 'billing@businesshub.ai', role: 'System' },
      timestamp: new Date(now - 35 * MINUTE),
      ipAddress: '0.0.0.0',
      userAgent: 'Internal System',
      requestId: 'req_d4e5f6a7-b8c9-0123-defa-234567890123',
      details: { provider: 'Stripe', invoiceId: 'inv_2024_0042', plan: 'Business' },
    },
    {
      id: 'act-005',
      category: 'Team',
      type: 'Member Invited',
      description: 'Invited alex@acmecorp.io to the workspace',
      boldPart: 'Invited alex@acmecorp.io',
      user: { name: 'Sarah Chen', email: 'sarah@acmecorp.io', role: 'Admin' },
      timestamp: new Date(now - 1 * HOUR),
      ipAddress: '192.168.1.42',
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/124.0',
      requestId: 'req_e5f6a7b8-c9d0-1234-efab-345678901234',
      details: { invitedEmail: 'alex@acmecorp.io', role: 'Member' },
    },
    {
      id: 'act-006',
      category: 'Authentication',
      type: '2FA Enabled',
      description: 'Enabled two-factor authentication for their account',
      boldPart: 'Enabled two-factor authentication',
      user: { name: 'James Park', email: 'james@acmecorp.io', role: 'Admin' },
      timestamp: new Date(now - 1.5 * HOUR),
      ipAddress: '172.16.0.88',
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/17.4',
      requestId: 'req_f6a7b8c9-d0e1-2345-fabc-456789012345',
      details: { method: 'TOTP', app: 'Authenticator' },
    },
    {
      id: 'act-007',
      category: 'AI',
      type: 'Image Generated',
      description: 'Generated a product photo using DALL-E 3',
      boldPart: 'Generated a product photo',
      user: { name: 'Lisa Nguyen', email: 'lisa@acmecorp.io', role: 'Member' },
      timestamp: new Date(now - 2 * HOUR),
      ipAddress: '10.0.0.22',
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Firefox/125.0',
      requestId: 'req_a7b8c9d0-e1f2-3456-abcd-567890123456',
      details: { model: 'dall-e-3', creditsUsed: 15, resolution: '1024x1024' },
    },
    {
      id: 'act-008',
      category: 'Settings',
      type: 'API Key Created',
      description: 'Created a new API key named "Production Key"',
      boldPart: 'Created a new API key',
      user: { name: 'Marcus Rivera', email: 'marcus@acmecorp.io', role: 'Member' },
      timestamp: new Date(now - 2.5 * HOUR),
      ipAddress: '10.0.0.15',
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/124.0',
      requestId: 'req_b8c9d0e1-f2a3-4567-bcde-678901234567',
      details: { keyPrefix: 'bh_live_****7f3a', permissions: 'read,write' },
    },
    {
      id: 'act-009',
      category: 'System',
      type: 'System Update',
      description: 'Platform updated to version 2.4.1',
      boldPart: 'Platform updated to v2.4.1',
      user: { name: 'System', email: 'system@businesshub.ai', role: 'System' },
      timestamp: new Date(now - 3 * HOUR),
      ipAddress: '0.0.0.0',
      userAgent: 'Internal System',
      requestId: 'req_c9d0e1f2-a3b4-5678-cdef-789012345678',
      details: { version: '2.4.1', changelog: 'Bug fixes, performance improvements' },
    },
    {
      id: 'act-010',
      category: 'Business',
      type: 'Published Page',
      description: 'Published the "About Us" page for Urban Eats Bakery',
      boldPart: 'Published the "About Us" page',
      user: { name: 'Sarah Chen', email: 'sarah@acmecorp.io', role: 'Admin' },
      timestamp: new Date(now - 4 * HOUR),
      ipAddress: '192.168.1.42',
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/124.0',
      requestId: 'req_d0e1f2a3-b4c5-6789-defa-890123456789',
      details: { pageId: 'page_about_us', url: '/about-us', businessName: 'Urban Eats Bakery' },
    },
    {
      id: 'act-011',
      category: 'Authentication',
      type: 'Login Failed',
      description: 'Failed login attempt with incorrect password',
      boldPart: 'Failed login attempt',
      user: { name: 'Unknown', email: 'unknown@external.com', role: 'Unknown' },
      timestamp: new Date(now - 5 * HOUR),
      ipAddress: '203.0.113.55',
      userAgent: 'Mozilla/5.0 (Linux; Android 14) Chrome/124.0 Mobile',
      requestId: 'req_e1f2a3b4-c5d6-7890-efab-901234567890',
      details: { reason: 'Invalid password', attempts: 3 },
    },
    {
      id: 'act-012',
      category: 'AI',
      type: 'Research Query',
      description: 'Ran a market analysis research query',
      boldPart: 'Ran a market analysis',
      user: { name: 'James Park', email: 'james@acmecorp.io', role: 'Admin' },
      timestamp: new Date(now - 6 * HOUR),
      ipAddress: '172.16.0.88',
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/17.4',
      requestId: 'req_f2a3b4c5-d6e7-8901-fabc-012345678901',
      details: { query: 'Q2 2024 bakery market trends', sources: 12, tokensUsed: 1820 },
    },
    {
      id: 'act-013',
      category: 'Billing',
      type: 'Credits Purchased',
      description: 'Purchased 2,500 credits for $25.00',
      boldPart: 'Purchased 2,500 credits',
      user: { name: 'Lisa Nguyen', email: 'lisa@acmecorp.io', role: 'Member' },
      timestamp: new Date(now - 8 * HOUR),
      ipAddress: '10.0.0.22',
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Firefox/125.0',
      requestId: 'req_a3b4c5d6-e7f8-9012-abcd-123456789012',
      details: { amount: '$25.00', credits: 2500, provider: 'Stripe' },
    },
    {
      id: 'act-014',
      category: 'Team',
      type: 'Role Changed',
      description: 'Changed Marcus Rivera\'s role from Viewer to Member',
      boldPart: 'Changed Marcus Rivera\'s role',
      user: { name: 'Sarah Chen', email: 'sarah@acmecorp.io', role: 'Admin' },
      timestamp: new Date(now - 10 * HOUR),
      ipAddress: '192.168.1.42',
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/124.0',
      requestId: 'req_b4c5d6e7-f8a9-0123-bcde-234567890123',
      details: { targetUser: 'Marcus Rivera', oldRole: 'Viewer', newRole: 'Member' },
    },
    {
      id: 'act-015',
      category: 'Settings',
      type: 'Workspace Updated',
      description: 'Updated workspace name to "Acme Corp HQ"',
      boldPart: 'Updated workspace name',
      user: { name: 'Sarah Chen', email: 'sarah@acmecorp.io', role: 'Admin' },
      timestamp: new Date(now - 12 * HOUR),
      ipAddress: '192.168.1.42',
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/124.0',
      requestId: 'req_c5d6e7f8-a9b0-1234-cdef-345678901234',
      details: { oldName: 'My Workspace', newName: 'Acme Corp HQ' },
    },
    {
      id: 'act-016',
      category: 'AI',
      type: 'Video Generated',
      description: 'Generated a 15-second product showcase video',
      boldPart: 'Generated a product showcase video',
      user: { name: 'Lisa Nguyen', email: 'lisa@acmecorp.io', role: 'Member' },
      timestamp: new Date(now - 1 * DAY - 2 * HOUR),
      ipAddress: '10.0.0.22',
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Firefox/125.0',
      requestId: 'req_d6e7f8a9-b0c1-2345-defa-456789012345',
      details: { duration: '15s', resolution: '1080p', creditsUsed: 50, model: 'video-gen-v1' },
    },
    {
      id: 'act-017',
      category: 'Authentication',
      type: 'Password Changed',
      description: 'Changed their account password',
      boldPart: 'Changed their account password',
      user: { name: 'James Park', email: 'james@acmecorp.io', role: 'Admin' },
      timestamp: new Date(now - 1 * DAY - 4 * HOUR),
      ipAddress: '172.16.0.88',
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/17.4',
      requestId: 'req_e7f8a9b0-c1d2-3456-efab-567890123456',
      details: { method: 'Manual reset' },
    },
    {
      id: 'act-018',
      category: 'Business',
      type: 'Updated Business',
      description: 'Updated contact info for Urban Eats Bakery',
      boldPart: 'Updated contact info',
      user: { name: 'Sarah Chen', email: 'sarah@acmecorp.io', role: 'Admin' },
      timestamp: new Date(now - 1 * DAY - 6 * HOUR),
      ipAddress: '192.168.1.42',
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/124.0',
      requestId: 'req_f8a9b0c1-d2e3-4567-fabc-678901234567',
      details: { businessId: 'biz_urban_eats', fields: 'phone, email, address' },
    },
    {
      id: 'act-019',
      category: 'Team',
      type: 'Member Joined',
      description: 'Alex Thompson joined the workspace',
      boldPart: 'Alex Thompson joined',
      user: { name: 'Alex Thompson', email: 'alex@acmecorp.io', role: 'Member' },
      timestamp: new Date(now - 1 * DAY - 8 * HOUR),
      ipAddress: '10.0.0.33',
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/124.0',
      requestId: 'req_a9b0c1d2-e3f4-5678-abcd-789012345678',
      details: { invitedBy: 'Sarah Chen' },
    },
    {
      id: 'act-020',
      category: 'System',
      type: 'Backup Created',
      description: 'Automated daily backup completed successfully',
      boldPart: 'Automated daily backup completed',
      user: { name: 'System', email: 'system@businesshub.ai', role: 'System' },
      timestamp: new Date(now - 1 * DAY - 10 * HOUR),
      ipAddress: '0.0.0.0',
      userAgent: 'Internal System',
      requestId: 'req_b0c1d2e3-f4a5-6789-bcde-890123456789',
      details: { size: '2.4 GB', duration: '4m 32s', type: 'Full backup' },
    },
    {
      id: 'act-021',
      category: 'Billing',
      type: 'Invoice Downloaded',
      description: 'Downloaded invoice INV-2024-0042 as PDF',
      boldPart: 'Downloaded invoice INV-2024-0042',
      user: { name: 'Sarah Chen', email: 'sarah@acmecorp.io', role: 'Admin' },
      timestamp: new Date(now - 2 * DAY - 1 * HOUR),
      ipAddress: '192.168.1.42',
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/124.0',
      requestId: 'req_c1d2e3f4-a5b6-7890-cdef-901234567890',
      details: { invoiceId: 'INV-2024-0042', amount: '$49.00', format: 'PDF' },
    },
    {
      id: 'act-022',
      category: 'Settings',
      type: 'Integration Connected',
      description: 'Connected Slack integration for notifications',
      boldPart: 'Connected Slack integration',
      user: { name: 'Marcus Rivera', email: 'marcus@acmecorp.io', role: 'Member' },
      timestamp: new Date(now - 2 * DAY - 5 * HOUR),
      ipAddress: '10.0.0.15',
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/124.0',
      requestId: 'req_d2e3f4a5-b6c7-8901-defa-012345678901',
      details: { service: 'Slack', channel: '#activity-alerts' },
    },
    {
      id: 'act-023',
      category: 'Team',
      type: 'Member Removed',
      description: 'Removed john.doe@acmecorp.io from the workspace',
      boldPart: 'Removed john.doe@acmecorp.io',
      user: { name: 'Sarah Chen', email: 'sarah@acmecorp.io', role: 'Admin' },
      timestamp: new Date(now - 3 * DAY - 2 * HOUR),
      ipAddress: '192.168.1.42',
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/124.0',
      requestId: 'req_e3f4a5b6-c7d8-9012-efab-123456789012',
      details: { removedUser: 'john.doe@acmecorp.io', reason: 'Departure' },
    },
    {
      id: 'act-024',
      category: 'Authentication',
      type: 'Logout',
      description: 'Signed out from their session',
      boldPart: 'Signed out',
      user: { name: 'Marcus Rivera', email: 'marcus@acmecorp.io', role: 'Member' },
      timestamp: new Date(now - 3 * DAY - 6 * HOUR),
      ipAddress: '10.0.0.15',
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/124.0',
      requestId: 'req_f4a5b6c7-d8e9-0123-fabc-234567890123',
    },
    {
      id: 'act-025',
      category: 'System',
      type: 'Maintenance Mode Toggled',
      description: 'Disabled maintenance mode after scheduled maintenance',
      boldPart: 'Disabled maintenance mode',
      user: { name: 'System', email: 'system@businesshub.ai', role: 'System' },
      timestamp: new Date(now - 4 * DAY - 1 * HOUR),
      ipAddress: '0.0.0.0',
      userAgent: 'Internal System',
      requestId: 'req_a5b6c7d8-e9f0-1234-abcd-345678901234',
      details: { duration: '25 minutes', reason: 'Database migration' },
    },
    {
      id: 'act-026',
      category: 'Business',
      type: 'Deleted Business',
      description: 'Deleted the business "Old Test Shop"',
      boldPart: 'Deleted the business',
      user: { name: 'Sarah Chen', email: 'sarah@acmecorp.io', role: 'Admin' },
      timestamp: new Date(now - 5 * DAY - 3 * HOUR),
      ipAddress: '192.168.1.42',
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/124.0',
      requestId: 'req_b6c7d8e9-f0a1-2345-bcde-456789012345',
      details: { businessName: 'Old Test Shop', businessId: 'biz_old_test' },
    },
    {
      id: 'act-027',
      category: 'AI',
      type: 'Image Generated',
      description: 'Generated a logo concept for Urban Eats Bakery',
      boldPart: 'Generated a logo concept',
      user: { name: 'Sarah Chen', email: 'sarah@acmecorp.io', role: 'Admin' },
      timestamp: new Date(now - 5 * DAY - 7 * HOUR),
      ipAddress: '192.168.1.42',
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/124.0',
      requestId: 'req_c7d8e9f0-a1b2-3456-cdef-567890123456',
      details: { model: 'dall-e-3', creditsUsed: 15, prompt: 'Minimalist bakery logo' },
    },
    {
      id: 'act-028',
      category: 'Billing',
      type: 'Plan Upgraded',
      description: 'Upgraded from Starter to Business plan',
      boldPart: 'Upgraded to Business plan',
      user: { name: 'Sarah Chen', email: 'sarah@acmecorp.io', role: 'Admin' },
      timestamp: new Date(now - 6 * DAY - 2 * HOUR),
      ipAddress: '192.168.1.42',
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/124.0',
      requestId: 'req_d8e9f0a1-b2c3-4567-defa-678901234567',
      details: { oldPlan: 'Starter', newPlan: 'Business', price: '$49/mo' },
    },
  ];
}

// --- Simulated live activities ---

const SIMULATED_ACTIVITIES: Omit<ActivityEntry, 'id' | 'timestamp'>[] = [
  {
    category: 'AI',
    type: 'AI Chat Message',
    description: 'Sent a message in AI Assistant conversation',
    boldPart: 'Sent a message',
    user: { name: 'Alex Thompson', email: 'alex@acmecorp.io', role: 'Member' },
    ipAddress: '10.0.0.33',
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/124.0',
    requestId: 'req_sim_001',
    details: { model: 'gpt-4o-mini', tokensUsed: 180 },
  },
  {
    category: 'Authentication',
    type: 'Login',
    description: 'Signed in from Firefox on Windows',
    boldPart: 'Signed in',
    user: { name: 'Lisa Nguyen', email: 'lisa@acmecorp.io', role: 'Member' },
    ipAddress: '10.0.0.22',
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Firefox/125.0',
    requestId: 'req_sim_002',
    details: { location: 'New York, NY', device: 'Desktop', browser: 'Firefox 125' },
  },
  {
    category: 'Business',
    type: 'Published Page',
    description: 'Published the "Menu" page for Urban Eats Bakery',
    boldPart: 'Published the "Menu" page',
    user: { name: 'Sarah Chen', email: 'sarah@acmecorp.io', role: 'Admin' },
    ipAddress: '192.168.1.42',
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/124.0',
    requestId: 'req_sim_003',
    details: { pageId: 'page_menu', url: '/menu' },
  },
];

// --- Helpers ---

function getRelativeTime(date: Date): string {
  const now = Date.now();
  const diff = now - date.getTime();
  const seconds = Math.floor(diff / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (seconds < 60) return 'Just now';
  if (minutes === 1) return '1 minute ago';
  if (minutes < 60) return `${minutes} minutes ago`;
  if (hours === 1) return '1 hour ago';
  if (hours < 24) {
    const timeStr = date.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
    return `Today at ${timeStr}`;
  }
  if (days === 1) {
    const timeStr = date.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
    return `Yesterday at ${timeStr}`;
  }
  if (days < 7) {
    const timeStr = date.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
    return `${days} days ago at ${timeStr}`;
  }
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

function getFullTimestamp(date: Date): string {
  return date.toLocaleString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
}

function getInitials(name: string): string {
  return name
    .split(' ')
    .map((w) => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

// --- Animation variants ---

const containerVariants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.04 } },
};

const itemVariants = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: { type: 'spring' as const, stiffness: 300, damping: 24 } },
};

const newItemVariants = {
  initial: { opacity: 0, y: -20, scale: 0.95, backgroundColor: 'rgba(16, 185, 129, 0.1)' },
  animate: {
    opacity: 1, y: 0, scale: 1, backgroundColor: 'transparent',
    transition: { duration: 0.6, ease: 'easeOut' as const },
  },
};

// --- Main Component ---

export function ActivityView() {
  const { user } = useAppStore();

  const [activities, setActivities] = useState<ActivityEntry[]>(() => generateMockActivities());
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [dateRange, setDateRange] = useState<string>('7d');
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedActivity, setSelectedActivity] = useState<ActivityEntry | null>(null);
  const [liveIndex, setLiveIndex] = useState(0);

  // Simulate live activity every 30s
  useEffect(() => {
    const interval = setInterval(() => {
      setLiveIndex((prev) => {
        const template = SIMULATED_ACTIVITIES[prev % SIMULATED_ACTIVITIES.length];
        const newEntry: ActivityEntry = {
          ...template,
          id: `act-live-${Date.now()}`,
          timestamp: new Date(),
        };
        setActivities((prev) => [newEntry, ...prev]);
        toast.info(`New activity: ${template.boldPart}`, {
          description: `by ${template.user.name}`,
          duration: 4000,
        });
        return prev + 1;
      });
    }, 30_000);

    return () => clearInterval(interval);
  }, []);

  // Filter logic
  const filteredActivities = useMemo(() => {
    let result = [...activities];

    // Category filter
    if (categoryFilter !== 'all') {
      result = result.filter((a) => a.category === categoryFilter);
    }

    // Date range filter
    const now = Date.now();
    let cutoff = 0;
    switch (dateRange) {
      case 'today':
        cutoff = now - 24 * 60 * 60 * 1000;
        break;
      case '7d':
        cutoff = now - 7 * 24 * 60 * 60 * 1000;
        break;
      case '30d':
        cutoff = now - 30 * 24 * 60 * 60 * 1000;
        break;
      case '90d':
        cutoff = now - 90 * 24 * 60 * 60 * 1000;
        break;
      case 'all':
      default:
        cutoff = 0;
        break;
    }
    if (cutoff > 0) {
      result = result.filter((a) => a.timestamp.getTime() >= cutoff);
    }

    // Search filter
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (a) =>
          a.description.toLowerCase().includes(q) ||
          a.user.name.toLowerCase().includes(q) ||
          a.type.toLowerCase().includes(q) ||
          (a.details &&
            Object.values(a.details).some((v) => String(v).toLowerCase().includes(q)))
      );
    }

    // Sort by timestamp descending
    result.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());

    return result;
  }, [activities, categoryFilter, dateRange, searchQuery]);

  // Pagination
  const totalPages = Math.max(1, Math.ceil(filteredActivities.length / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedActivities = filteredActivities.slice(
    (safePage - 1) * ITEMS_PER_PAGE,
    safePage * ITEMS_PER_PAGE
  );
  const showingStart = filteredActivities.length > 0 ? (safePage - 1) * ITEMS_PER_PAGE + 1 : 0;
  const showingEnd = Math.min(safePage * ITEMS_PER_PAGE, filteredActivities.length);

  // Reset page on filter change
  useEffect(() => {
    setCurrentPage(1);
  }, [categoryFilter, dateRange, searchQuery]);

  // Stats
  const stats = useMemo(() => {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

    const totalActivities = activities.length;
    const todayActivities = activities.filter((a) => a.timestamp.getTime() >= todayStart).length;
    const todayUsers = new Set(
      activities
        .filter((a) => a.timestamp.getTime() >= todayStart)
        .map((a) => a.user.email)
    ).size;

    // Most common action
    const typeCounts: Record<string, number> = {};
    for (const a of activities) {
      typeCounts[a.type] = (typeCounts[a.type] || 0) + 1;
    }
    const mostCommon = Object.entries(typeCounts).sort((a, b) => b[1] - a[1])[0];

    return { totalActivities, todayActivities, todayUsers, mostCommon: mostCommon?.[0] ?? 'N/A' };
  }, [activities]);

  // CSV Export
  const handleExport = useCallback(() => {
    const headers = ['Timestamp', 'Category', 'Type', 'User', 'Email', 'Description', 'IP Address', 'Request ID'];
    const rows = filteredActivities.map((a) => [
      a.timestamp.toISOString(),
      a.category,
      a.type,
      a.user.name,
      a.user.email,
      a.description,
      a.ipAddress,
      a.requestId,
    ]);
    const csvContent = [headers, ...rows].map((row) => row.map((cell) => `"${cell}"`).join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `activity-log-${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success('Activity log exported', { description: `${filteredActivities.length} entries exported as CSV` });
  }, [filteredActivities]);

  return (
    <div className="flex flex-col gap-6 p-4 md:p-6 lg:p-8 max-w-7xl mx-auto w-full">
      {/* Header */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-bh/10">
            <Activity className="w-5 h-5 text-bh" />
          </div>
          <div className="flex-1">
            <h1 className="text-2xl font-bold tracking-tight">Activity Log</h1>
            <p className="text-sm text-muted-foreground">Track all actions and changes across your workspace</p>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
              </span>
              <span className="text-xs font-medium text-emerald-700">Live</span>
            </div>
          </div>
        </div>
      </div>

      {/* Stats Cards */}
      <motion.div
        className="grid grid-cols-2 lg:grid-cols-4 gap-4"
        variants={containerVariants}
        initial="hidden"
        animate="show"
      >
        <motion.div variants={itemVariants}>
          <Card className="border-0 shadow-sm bg-gradient-to-br from-slate-50 to-white">
            <CardContent className="p-4 flex items-center gap-3">
              <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-bh/10">
                <Activity className="w-5 h-5 text-bh" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats.totalActivities}</p>
                <p className="text-xs text-muted-foreground">Total Activities</p>
              </div>
            </CardContent>
          </Card>
        </motion.div>
        <motion.div variants={itemVariants}>
          <Card className="border-0 shadow-sm bg-gradient-to-br from-emerald-50/50 to-white">
            <CardContent className="p-4 flex items-center gap-3">
              <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-emerald-100">
                <Zap className="w-5 h-5 text-emerald-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats.todayActivities}</p>
                <p className="text-xs text-muted-foreground">Today's Activities</p>
              </div>
            </CardContent>
          </Card>
        </motion.div>
        <motion.div variants={itemVariants}>
          <Card className="border-0 shadow-sm bg-gradient-to-br from-cyan-50/50 to-white">
            <CardContent className="p-4 flex items-center gap-3">
              <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-cyan-100">
                <Users className="w-5 h-5 text-cyan-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats.todayUsers}</p>
                <p className="text-xs text-muted-foreground">Active Users Today</p>
              </div>
            </CardContent>
          </Card>
        </motion.div>
        <motion.div variants={itemVariants}>
          <Card className="border-0 shadow-sm bg-gradient-to-br from-amber-50/50 to-white">
            <CardContent className="p-4 flex items-center gap-3">
              <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-amber-100">
                <FileText className="w-5 h-5 text-amber-600" />
              </div>
              <div>
                <p className="text-lg font-bold truncate max-w-[140px]" title={stats.mostCommon}>
                  {stats.mostCommon}
                </p>
                <p className="text-xs text-muted-foreground">Most Common Action</p>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </motion.div>

      {/* Filter Bar - Sticky */}
      <div className="sticky top-0 z-10 bg-background/80 backdrop-blur-sm -mx-4 md:-mx-6 lg:-mx-8 px-4 md:px-6 lg:px-8 py-3 border-b">
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center max-w-7xl mx-auto">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search actions, users, or details..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 h-9"
            />
          </div>
          <div className="flex gap-2 items-center flex-wrap">
            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <SelectTrigger className="w-[160px] h-9">
                <SelectValue placeholder="Category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Categories</SelectItem>
                <SelectItem value="Authentication">Authentication</SelectItem>
                <SelectItem value="Business">Business</SelectItem>
                <SelectItem value="AI">AI</SelectItem>
                <SelectItem value="Billing">Billing</SelectItem>
                <SelectItem value="Team">Team</SelectItem>
                <SelectItem value="Settings">Settings</SelectItem>
                <SelectItem value="System">System</SelectItem>
              </SelectContent>
            </Select>
            <Select value={dateRange} onValueChange={setDateRange}>
              <SelectTrigger className="w-[160px] h-9">
                <SelectValue placeholder="Date Range" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="today">Today</SelectItem>
                <SelectItem value="7d">Last 7 Days</SelectItem>
                <SelectItem value="30d">Last 30 Days</SelectItem>
                <SelectItem value="90d">Last 90 Days</SelectItem>
                <SelectItem value="all">All Time</SelectItem>
              </SelectContent>
            </Select>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="outline" size="sm" className="h-9 gap-2" onClick={handleExport}>
                  <Download className="w-4 h-4" />
                  <span className="hidden sm:inline">Export CSV</span>
                </Button>
              </TooltipTrigger>
              <TooltipContent>Download filtered activity log as CSV</TooltipContent>
            </Tooltip>
          </div>
        </div>
      </div>

      {/* Activity List */}
      <Card className="border-0 shadow-sm overflow-hidden">
        <AnimatePresence mode="popLayout">
          {paginatedActivities.length === 0 ? (
            <motion.div
              key="empty"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="flex flex-col items-center justify-center py-16 px-4"
            >
              <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-4">
                <Activity className="w-8 h-8 text-muted-foreground" />
              </div>
              <h3 className="text-lg font-semibold mb-1">No activities found</h3>
              <p className="text-sm text-muted-foreground text-center max-w-sm">
                No activity entries match your current filters. Try adjusting your search or category filter.
              </p>
              <Button
                variant="outline"
                size="sm"
                className="mt-4"
                onClick={() => {
                  setSearchQuery('');
                  setCategoryFilter('all');
                  setDateRange('7d');
                }}
              >
                Clear Filters
              </Button>
            </motion.div>
          ) : (
            <motion.div
              key="list"
              className="divide-y"
              variants={containerVariants}
              initial="hidden"
              animate="show"
            >
              {paginatedActivities.map((activity, index) => {
                const catConfig = CATEGORY_CONFIG[activity.category];
                const TypeIcon = TYPE_ICON_MAP[activity.type] || Activity;
                const CatIcon = catConfig.icon;
                const isNew = activity.id.startsWith('act-live-');
                const initials = getInitials(activity.user.name);

                return (
                  <motion.div
                    key={activity.id}
                    variants={isNew ? newItemVariants : itemVariants}
                    initial={isNew ? 'initial' : 'hidden'}
                    animate="show"
                    exit={{ opacity: 0, height: 0 }}
                    className={`group relative border-l-4 ${catConfig.borderColor} cursor-pointer transition-colors hover:bg-muted/30`}
                    onClick={() => setSelectedActivity(activity)}
                  >
                    <div className="flex items-start gap-3 px-4 py-3.5">
                      {/* Category icon */}
                      <div
                        className={`flex items-center justify-center w-9 h-9 rounded-lg ${catConfig.bgColor} shrink-0 mt-0.5`}
                      >
                        <CatIcon className={`w-4 h-4 ${catConfig.color}`} />
                      </div>

                      {/* Content */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-start gap-2 min-w-0">
                            <TypeIcon className={`w-4 h-4 ${catConfig.color} shrink-0 mt-0.5`} />
                            <p className="text-sm leading-snug">
                              <span className="font-semibold">{activity.boldPart}</span>{' '}
                              <span className="text-muted-foreground">
                                {activity.description.replace(activity.boldPart, '')}
                              </span>
                            </p>
                          </div>
                          <Badge
                            variant="secondary"
                            className={`shrink-0 text-[10px] px-1.5 py-0 ${catConfig.bgColor} ${catConfig.color} border-0`}
                          >
                            {activity.category}
                          </Badge>
                        </div>

                        <div className="flex items-center gap-3 mt-1.5">
                          {/* User avatar + name */}
                          <div className="flex items-center gap-1.5">
                            <div
                              className={`w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-bold text-white shrink-0 ${
                                activity.user.role === 'System'
                                  ? 'bg-gray-400'
                                  : activity.user.role === 'Admin'
                                    ? 'bg-bh'
                                    : 'bg-slate-500'
                              }`}
                            >
                              {initials}
                            </div>
                            <span className="text-xs text-muted-foreground truncate max-w-[140px]">
                              {activity.user.name}
                            </span>
                          </div>
                          <Separator orientation="vertical" className="h-3" />
                          {/* Timestamp */}
                          <div className="flex items-center gap-1 text-xs text-muted-foreground">
                            <Clock className="w-3 h-3" />
                            <span>{getRelativeTime(activity.timestamp)}</span>
                          </div>
                          {/* Click hint */}
                          <ArrowRight className="w-3 h-3 text-muted-foreground/0 group-hover:text-muted-foreground transition-colors ml-auto" />
                        </div>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Pagination */}
        {filteredActivities.length > 0 && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 border-t bg-muted/20">
            <p className="text-xs text-muted-foreground">
              Showing <span className="font-medium text-foreground">{showingStart}-{showingEnd}</span> of{' '}
              <span className="font-medium text-foreground">{filteredActivities.length}</span> activities
            </p>
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="icon"
                className="h-8 w-8"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="w-4 h-4" />
              </Button>
              {Array.from({ length: totalPages }, (_, i) => i + 1)
                .filter((p) => {
                  if (totalPages <= 7) return true;
                  if (p === 1 || p === totalPages) return true;
                  if (Math.abs(p - safePage) <= 1) return true;
                  return false;
                })
                .reduce<(number | 'ellipsis')[]>((acc, p, i, arr) => {
                  if (i > 0 && p - (arr[i - 1] as number) > 1) {
                    acc.push('ellipsis');
                  }
                  acc.push(p);
                  return acc;
                }, [])
                .map((item, idx) =>
                  item === 'ellipsis' ? (
                    <span key={`ellipsis-${idx}`} className="px-1 text-muted-foreground text-xs">
                      …
                    </span>
                  ) : (
                    <Button
                      key={item}
                      variant={safePage === item ? 'default' : 'outline'}
                      size="icon"
                      className={`h-8 w-8 text-xs ${safePage === item ? 'bg-bh hover:bg-bh/90 text-white' : ''}`}
                      onClick={() => setCurrentPage(item)}
                    >
                      {item}
                    </Button>
                  )
                )}
              <Button
                variant="outline"
                size="icon"
                className="h-8 w-8"
                disabled={safePage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              >
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}
      </Card>

      {/* Detail Panel Dialog */}
      <Dialog open={!!selectedActivity} onOpenChange={(open) => !open && setSelectedActivity(null)}>
        <DialogContent className="sm:max-w-lg">
          {selectedActivity && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2 text-base">
                  {(() => {
                    const catConfig = CATEGORY_CONFIG[selectedActivity.category];
                    const TypeIcon = TYPE_ICON_MAP[selectedActivity.type] || Activity;
                    return (
                      <>
                        <div
                          className={`flex items-center justify-center w-8 h-8 rounded-lg ${catConfig.bgColor}`}
                        >
                          <TypeIcon className={`w-4 h-4 ${catConfig.color}`} />
                        </div>
                        <span>Activity Details</span>
                      </>
                    );
                  })()}
                </DialogTitle>
              </DialogHeader>

              <div className="space-y-4 mt-2">
                {/* Description */}
                <div>
                  <p className="text-sm text-muted-foreground mb-1">Description</p>
                  <p className="text-sm font-medium">
                    <span className="font-semibold">{selectedActivity.boldPart}</span>{' '}
                    {selectedActivity.description.replace(selectedActivity.boldPart, '')}
                  </p>
                </div>

                <Separator />

                {/* Category & Type */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">Category</p>
                    <Badge
                      variant="secondary"
                      className={`${CATEGORY_CONFIG[selectedActivity.category].bgColor} ${CATEGORY_CONFIG[selectedActivity.category].color} border-0`}
                    >
                      {selectedActivity.category}
                    </Badge>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">Action Type</p>
                    <p className="text-sm font-medium">{selectedActivity.type}</p>
                  </div>
                </div>

                <Separator />

                {/* User Info */}
                <div>
                  <p className="text-xs text-muted-foreground mb-2">User</p>
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold text-white ${
                        selectedActivity.user.role === 'System'
                          ? 'bg-gray-400'
                          : selectedActivity.user.role === 'Admin'
                            ? 'bg-bh'
                            : 'bg-slate-500'
                      }`}
                    >
                      {getInitials(selectedActivity.user.name)}
                    </div>
                    <div>
                      <p className="text-sm font-medium">{selectedActivity.user.name}</p>
                      <p className="text-xs text-muted-foreground">{selectedActivity.user.email}</p>
                    </div>
                    <Badge variant="outline" className="ml-auto text-xs">
                      {selectedActivity.user.role}
                    </Badge>
                  </div>
                </div>

                <Separator />

                {/* Metadata Grid */}
                <div className="space-y-3">
                  <div className="flex items-start gap-3">
                    <Clock className="w-4 h-4 text-muted-foreground mt-0.5 shrink-0" />
                    <div>
                      <p className="text-xs text-muted-foreground">Timestamp</p>
                      <p className="text-sm font-medium">{getFullTimestamp(selectedActivity.timestamp)}</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <MapPin className="w-4 h-4 text-muted-foreground mt-0.5 shrink-0" />
                    <div>
                      <p className="text-xs text-muted-foreground">IP Address</p>
                      <p className="text-sm font-mono">{selectedActivity.ipAddress}</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <Monitor className="w-4 h-4 text-muted-foreground mt-0.5 shrink-0" />
                    <div>
                      <p className="text-xs text-muted-foreground">User Agent</p>
                      <p className="text-xs font-mono break-all text-muted-foreground">
                        {selectedActivity.userAgent}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <CircleDot className="w-4 h-4 text-muted-foreground mt-0.5 shrink-0" />
                    <div>
                      <p className="text-xs text-muted-foreground">Request ID</p>
                      <p className="text-xs font-mono text-muted-foreground">{selectedActivity.requestId}</p>
                    </div>
                  </div>
                </div>

                {/* Additional Details */}
                {selectedActivity.details && Object.keys(selectedActivity.details).length > 0 && (
                  <>
                    <Separator />
                    <div>
                      <p className="text-xs text-muted-foreground mb-2">Additional Details</p>
                      <div className="bg-muted/50 rounded-lg p-3 space-y-2">
                        {Object.entries(selectedActivity.details).map(([key, value]) => (
                          <div key={key} className="flex justify-between items-start gap-4">
                            <span className="text-xs text-muted-foreground capitalize font-medium">
                              {key.replace(/([A-Z])/g, ' $1').trim()}
                            </span>
                            <span className="text-xs font-mono text-right break-all">{String(value)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
