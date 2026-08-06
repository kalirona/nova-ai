'use client';
import { authHeaders } from '@/hooks/use-auth-headers';

import { useState, useEffect, useCallback } from 'react';
import { useAppStore } from '@/lib/store';
import { PLAN_DETAILS } from '@/lib/constants';
import { CREDIT_PACKS } from '@/lib/payment/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Check,
  Sparkles,
  Zap,
  CreditCard,
  Download,
  Calendar,
  TrendingUp,
  MessageSquare,
  ImageIcon,
  FileText,
  Receipt,
  X,
  Shield,
  Crown,
  ChevronRight,
  CircleDollarSign,
  Bot,
  Loader2,
  ShoppingCart,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import { Skeleton } from '@/components/ui/skeleton';

// --- Types for billing API response ---
interface BillingPlanInfo {
  name: string;
  price: number;
  credits: number;
  features: string[];
}

interface BillingUsage {
  chats: number;
  documents: number;
  images: number;
  agents: number;
}

interface BillingSubscription {
  id: string;
  plan: string;
  status: string;
  provider: string;
  currentPeriodEnd: string | null;
  cancelledAt?: string | null;
  createdAt?: string;
}

interface BillingPayment {
  id: string;
  amount: number;
  status: string;
  description: string | null;
  provider: string;
  createdAt: string;
}

interface BillingInvoice {
  id: string;
  amount: number;
  status: string;
  plan: string;
  date: string;
  paymentId?: string;
  description?: string | null;
}

interface BillingData {
  plan: string;
  credits: number;
  planDetails: {
    free: BillingPlanInfo;
    pro: BillingPlanInfo;
    business: BillingPlanInfo;
    enterprise: BillingPlanInfo;
  };
  usage: BillingUsage;
  subscription: BillingSubscription | null;
  recentPayments: BillingPayment[];
  invoices: BillingInvoice[];
  creditPacks: Array<{ id: string; credits: number; price: number; label: string; popular: boolean }>;
  billingAgreementStatus?: string | null;
}

type PlanKey = 'free' | 'pro' | 'business' | 'enterprise';

const ALL_FEATURES = [
  { name: 'AI Credits', free: '100/mo', pro: '5,000/mo', business: '25,000/mo', enterprise: 'Unlimited' },
  { name: 'Projects', free: '5', pro: 'Unlimited', business: 'Unlimited', enterprise: 'Unlimited' },
  { name: 'AI Models', free: 'Basic', pro: 'All', business: 'All', enterprise: 'All + Custom' },
  { name: 'Storage', free: '1 GB', pro: '50 GB', business: '500 GB', enterprise: 'Unlimited' },
  { name: 'Support', free: 'Community', pro: 'Priority', business: 'Priority', enterprise: 'Dedicated' },
  { name: 'API Access', free: false, pro: true, business: true, enterprise: true },
  { name: 'Custom Agents', free: false, pro: true, business: true, enterprise: true },
  { name: 'Team Collaboration', free: false, pro: false, business: true, enterprise: true },
  { name: 'Advanced Analytics', free: false, pro: false, business: true, enterprise: true },
  { name: 'SSO/SAML', free: false, pro: false, business: true, enterprise: true },
  { name: 'SLA Guarantee', free: false, pro: false, business: false, enterprise: true },
  { name: 'Custom Integrations', free: false, pro: false, business: false, enterprise: true },
];

const PLAN_ORDER = ['free', 'pro', 'business', 'enterprise'] as const;

// --- Loading skeleton ---
function BillingSkeleton() {
  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <Skeleton className="h-7 w-40" />
          <Skeleton className="h-4 w-64" />
        </div>
        <Skeleton className="h-7 w-20" />
      </div>
      <Skeleton className="h-10 w-80" />
      <div className="grid md:grid-cols-3 gap-4">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-32 rounded-lg" />
        ))}
      </div>
      <Skeleton className="h-64 rounded-lg" />
    </div>
  );
}

// --- Credit Donut Indicator ---
function CreditDonut({ credits, total }: { credits: number; total: number }) {
  const percentage = total > 0 ? Math.min((credits / total) * 100, 100) : 0;
  const remaining = Math.max(total - credits, 0);
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (percentage / 100) * circumference;

  return (
    <div className="flex flex-col items-center">
      <div className="relative w-32 h-32">
        <svg className="w-full h-full -rotate-90" viewBox="0 0 120 120">
          {/* Background track */}
          <circle
            cx="60"
            cy="60"
            r={radius}
            fill="none"
            strokeWidth="10"
            className="stroke-muted"
          />
          {/* Remaining credits arc */}
          <motion.circle
            cx="60"
            cy="60"
            r={radius}
            fill="none"
            strokeWidth="10"
            strokeLinecap="round"
            className="stroke-bh"
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset: dashOffset }}
            transition={{ duration: 1.2, ease: 'easeOut' as const }}
          />
        </svg>
        {/* Center text */}
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-bold">{remaining.toLocaleString()}</span>
          <span className="text-[10px] text-muted-foreground">remaining</span>
        </div>
      </div>
      <p className="text-sm text-muted-foreground mt-2">
        <span className="font-semibold text-foreground">{credits.toLocaleString()}</span> of {total.toLocaleString()} credits used
      </p>
    </div>
  );
}

export function BillingView() {
  const { workspace, user } = useAppStore();
  const currentPlan = workspace?.plan || 'free';

  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>('monthly');
  const [upgradingPlan, setUpgradingPlan] = useState<string | null>(null);
  const [buyingPack, setBuyingPack] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);

  // API data state
  const [billingData, setBillingData] = useState<BillingData | null>(null);
  const [loading, setLoading] = useState(true);
  const [pendingRedirect, setPendingRedirect] = useState<string | null>(null);

  // Handle redirect via state + effect to satisfy lint immutability rule
  useEffect(() => {
    if (pendingRedirect) {
      window.location.href = pendingRedirect;
    }
  }, [pendingRedirect]);

  // Fetch billing data from API (does not set loading - used for refresh)
  const refreshBillingData = useCallback(() => {
    fetch('/api/billing', {
      headers: authHeaders(),
    })
      .then((r) => r.json())
      .then((data) => {
        setBillingData(data);
      })
      .catch(() => {
        // silently fail on refresh
      });
  }, []);

  // Check billing URL params on mount
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const billingStatus = params.get('billing');
    if (billingStatus === 'success') {
      toast.success('Payment completed successfully! Your plan has been updated.');
    } else if (billingStatus === 'cancelled') {
      toast.info('Payment was cancelled. No changes were made to your account.');
    }
    // Clean URL params
    if (billingStatus) {
      const url = new URL(window.location.href);
      url.searchParams.delete('billing');
      window.history.replaceState({}, '', url.toString());
    }
  }, []);

  // Fetch billing data on mount
  useEffect(() => {
    let cancelled = false;
    fetch('/api/billing', {
      headers: authHeaders(),
    })
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled) {
          setBillingData(data);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, []);

  // Derived data from API or fallback
  const apiCredits = billingData?.credits ?? user?.credits ?? 100;
  const apiPlan = billingData?.plan ?? currentPlan;
  const apiPlanDetails = billingData?.planDetails;
  const apiUsage = billingData?.usage;
  const subscription = billingData?.subscription ?? null;
  const payments = billingData?.recentPayments ?? [];
  const invoices = billingData?.invoices ?? [];
  const creditPacks = billingData?.creditPacks ?? CREDIT_PACKS;

  // Build usage bars from API data
  const usageBars = apiUsage
    ? [
        { feature: 'Chats', credits: apiUsage.chats, icon: MessageSquare },
        { feature: 'Documents', credits: apiUsage.documents, icon: FileText },
        { feature: 'Images', credits: apiUsage.images, icon: ImageIcon },
        { feature: 'Agents', credits: apiUsage.agents, icon: Bot },
      ]
    : [];

  const maxUsage = Math.max(...usageBars.map((u) => u.credits), 1);

  // Total credits for the current plan
  const totalCredits = apiPlanDetails
    ? apiPlanDetails[apiPlan as keyof typeof apiPlanDetails]?.credits || 100
    : PLAN_DETAILS[apiPlan as keyof typeof PLAN_DETAILS]?.credits || 100;

  // Donut: used = totalCredits - remaining
  const usedCredits = totalCredits > 0 ? Math.max(totalCredits - apiCredits, 0) : 0;

  const annualDiscount = 0.2;
  const getPrice = (priceStr: string) => {
    if (priceStr === 'Custom' || priceStr === '$0') return priceStr;
    const num = parseFloat(priceStr.replace('$', ''));
    if (billingCycle === 'annual') {
      return `$${(num * (1 - annualDiscount)).toFixed(0)}`;
    }
    return priceStr;
  };
  const getPeriod = (periodStr: string, priceStr: string) => {
    if (priceStr === 'Custom' || priceStr === '$0') return periodStr;
    return billingCycle === 'annual' ? '/month (billed annually)' : periodStr;
  };

  // Handle plan upgrade
  const handleUpgrade = async (planKey: string, cycle: 'monthly' | 'annual') => {
    if (planKey === 'enterprise') {
      toast.info('Contact sales@businesshub.ai for Enterprise plan');
      return;
    }

    setUpgradingPlan(planKey);
    try {
      const res = await fetch('/api/billing/checkout', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ plan: planKey, billingCycle: cycle }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Failed to initiate checkout');
        setUpgradingPlan(null);
        return;
      }
      // Redirect to PayPal approval URL
      if (data.approvalUrl) {
        setPendingRedirect(data.approvalUrl);
      } else {
        toast.error('No approval URL returned');
        setUpgradingPlan(null);
      }
    } catch {
      toast.error('Failed to initiate checkout. Please try again.');
      setUpgradingPlan(null);
    }
  };

  // Handle credit pack purchase
  const handleBuyCredits = async (packId: string) => {
    setBuyingPack(packId);
    try {
      const res = await fetch('/api/billing/credits', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ packId }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Failed to initiate credit purchase');
        setBuyingPack(null);
        return;
      }
      if (data.approvalUrl) {
        setPendingRedirect(data.approvalUrl);
      } else {
        toast.error('No approval URL returned');
        setBuyingPack(null);
      }
    } catch {
      toast.error('Failed to initiate credit purchase. Please try again.');
      setBuyingPack(null);
    }
  };

  // Handle subscription cancellation
  const handleCancelSubscription = async () => {
    setCancelling(true);
    try {
      const res = await fetch('/api/billing/manage', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ action: 'cancel' }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Failed to cancel subscription');
        setCancelling(false);
        return;
      }
      toast.success(data.message || 'Subscription cancelled successfully');
      refreshBillingData();
    } catch {
      toast.error('Failed to cancel subscription. Please try again.');
    }
    setCancelling(false);
  };

  // Format date helper
  const formatDate = (dateStr: string) => {
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    } catch {
      return dateStr;
    }
  };

  const isSubscriptionActive = subscription && (subscription.status === 'active' || subscription.status === 'trialing');

  // --- Show loading skeleton ---
  if (loading) {
    return (
      <div className="flex-1 min-h-0 overflow-y-auto p-6">
        <BillingSkeleton />
      </div>
    );
  }

  // --- Plans that are "better" than current (for upgrade CTA) ---
  const currentPlanIdx = PLAN_ORDER.indexOf(apiPlan as typeof PLAN_ORDER[number]);
  const upgradePlans = PLAN_ORDER.filter((_, i) => i > currentPlanIdx);

  return (
    <div className="flex-1 min-h-0 overflow-y-auto p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold">Billing & Plans</h2>
            <p className="text-sm text-muted-foreground">Manage your subscription, usage, and payment methods.</p>
          </div>
          <Badge className="bg-bh/10 text-bh border-bh/20 capitalize text-sm">{apiPlan} Plan</Badge>
        </div>

        <Tabs defaultValue="overview" className="space-y-6">
          <TabsList>
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="plans">Plans</TabsTrigger>
            <TabsTrigger value="usage">Usage</TabsTrigger>
            <TabsTrigger value="payment">Payment</TabsTrigger>
            <TabsTrigger value="invoices">Invoices</TabsTrigger>
          </TabsList>

          {/* ===== OVERVIEW TAB ===== */}
          <TabsContent value="overview" className="space-y-6">
            {/* Top row: Donut + Stats */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Credit Donut Card */}
              <Card className="border-bh/30 bh-glow">
                <CardContent className="p-6 flex flex-col items-center justify-center">
                  <p className="text-sm font-semibold mb-3 flex items-center gap-2">
                    <CircleDollarSign className="w-4 h-4 text-bh" />
                    Credit Usage
                  </p>
                  <CreditDonut credits={usedCredits} total={totalCredits} />
                </CardContent>
              </Card>

              {/* Stats Cards */}
              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-9 h-9 rounded-lg bg-purple-500/10 flex items-center justify-center">
                      <TrendingUp className="w-5 h-5 text-purple-600" />
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">This Month</p>
                      <p className="text-lg font-bold">+23%</p>
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground">Compared to last month</p>
                  <div className="h-8 w-full mt-3">
                    <svg viewBox="0 0 120 32" className="w-full h-full" preserveAspectRatio="none">
                      <polygon
                        points="0,28 20,18 40,24 60,10 80,20 100,14 120,26 120,32 0,32"
                        fill="oklch(0.696 0.17 162.48)"
                        fillOpacity="0.1"
                      />
                      <polyline
                        points="0,28 20,18 40,24 60,10 80,20 100,14 120,26"
                        fill="none"
                        stroke="oklch(0.696 0.17 162.48)"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-9 h-9 rounded-lg bg-amber-500/10 flex items-center justify-center">
                      <Calendar className="w-5 h-5 text-amber-600" />
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Avg Daily</p>
                      <p className="text-lg font-bold">
                        {totalCredits > 0 ? Math.round(usedCredits / 30) : 0}
                      </p>
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground">Credits per day</p>
                </CardContent>
              </Card>
            </div>

            {/* Usage Breakdown Bar Chart — "Current Usage This Month" */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Current Usage This Month</CardTitle>
                <CardDescription>Activity across your workspace features.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {usageBars.length > 0 ? usageBars.map((item) => (
                  <div key={item.feature} className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-md bg-muted flex items-center justify-center">
                          <item.icon className="w-3.5 h-3.5 text-bh" />
                        </div>
                        <span className="text-sm font-medium">{item.feature}</span>
                      </div>
                      <span className="text-sm font-semibold">{item.credits.toLocaleString()}</span>
                    </div>
                    <div className="h-3 bg-muted rounded-full overflow-hidden">
                      <motion.div
                        className="h-full rounded-full bg-bh"
                        initial={{ width: 0 }}
                        animate={{ width: `${(item.credits / maxUsage) * 100}%` }}
                        transition={{ duration: 0.8, delay: 0.2 }}
                      />
                    </div>
                  </div>
                )) : (
                  <p className="text-sm text-muted-foreground text-center py-4">No usage data available yet.</p>
                )}
              </CardContent>
            </Card>

            {/* Buy More Credits Section */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <ShoppingCart className="w-4 h-4 text-bh" />
                  Buy More Credits
                </CardTitle>
                <CardDescription>Need more credits? Purchase a credit pack anytime.</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {creditPacks.map((pack) => (
                    <motion.div key={pack.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
                      <div className={`relative rounded-lg border p-4 flex flex-col items-center text-center h-full ${pack.popular ? 'border-bh/40 bh-glow' : 'border-border'}`}>
                        {pack.popular && (
                          <div className="absolute -top-2.5 left-1/2 -translate-x-1/2">
                            <Badge className="bg-bh text-bh-foreground text-[9px] px-2 py-0">Popular</Badge>
                          </div>
                        )}
                        <p className="text-xl font-bold mt-1">{pack.credits.toLocaleString()}</p>
                        <p className="text-xs text-muted-foreground">credits</p>
                        <p className="text-lg font-bold mt-2">${pack.price}</p>
                        <Button
                          size="sm"
                          className={`w-full mt-3 bg-bh hover:bg-bh/90 text-bh-foreground text-xs ${pack.popular ? '' : ''}`}
                          disabled={buyingPack === pack.id}
                          onClick={() => handleBuyCredits(pack.id)}
                        >
                          {buyingPack === pack.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            'Buy'
                          )}
                        </Button>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Payment Method — PayPal */}
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center gap-3 bg-muted/30 rounded-lg p-3">
                  <CreditCard className="w-5 h-5 text-muted-foreground" />
                  <div className="flex-1">
                    <p className="text-sm font-medium">
                      {isSubscriptionActive ? 'PayPal Connected' : 'PayPal'}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {isSubscriptionActive
                        ? subscription.currentPeriodEnd
                          ? `Active until ${formatDate(subscription.currentPeriodEnd)}`
                          : 'Subscription active'
                        : subscription?.status === 'cancelled'
                          ? 'Subscription cancelled'
                          : 'No active subscription'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {isSubscriptionActive ? (
                      <Badge variant="outline" className="text-[10px] bg-emerald-500/10 text-emerald-600 border-emerald-500/20">Active</Badge>
                    ) : subscription ? (
                      <Badge variant="outline" className="text-[10px] bg-amber-500/10 text-amber-600 border-amber-500/20">Cancelled</Badge>
                    ) : (
                      <Badge variant="outline" className="text-[10px] bg-muted text-muted-foreground border-border">None</Badge>
                    )}
                    {isSubscriptionActive && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-xs text-destructive hover:text-destructive"
                        disabled={cancelling}
                        onClick={handleCancelSubscription}
                      >
                        {cancelling ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Cancel'}
                      </Button>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Billing History */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Billing History</CardTitle>
                <CardDescription>Recent billing events and transactions.</CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Description</TableHead>
                      <TableHead>Amount</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {payments.length > 0 ? payments.map((item, idx) => (
                      <TableRow key={item.id} className={idx % 2 === 1 ? 'bg-muted/30' : ''}>
                        <TableCell className="text-sm text-muted-foreground">{formatDate(item.createdAt)}</TableCell>
                        <TableCell className="text-sm font-medium">{item.description || 'Payment'}</TableCell>
                        <TableCell className="text-sm font-medium">
                          ${item.amount.toFixed(2)}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant="outline"
                            className={`text-[10px] ${
                              item.status === 'completed'
                                ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20'
                                : item.status === 'pending'
                                  ? 'bg-amber-500/10 text-amber-600 border-amber-500/20'
                                  : 'bg-red-500/10 text-red-600 border-red-500/20'
                            }`}
                          >
                            {item.status.charAt(0).toUpperCase() + item.status.slice(1)}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => {
                            const invoiceText = `Invoice ${item?.id}
Amount: $${item?.amount?.toFixed(2)}
Date: ${item?.createdAt}
Status: ${item?.status}

Thank you for your business.`;
                            const blob = new Blob([invoiceText], { type: 'text/plain' });
                            const url = URL.createObjectURL(blob);
                            const a = document.createElement('a');
                            a.href = url; a.download = `invoice-${item?.id}.txt`; a.click();
                            URL.revokeObjectURL(url);
                            toast.success('Invoice downloaded');
                          }}>
                            <Download className="w-3.5 h-3.5" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    )) : (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center text-sm text-muted-foreground py-8">
                          No billing history yet.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>

            {/* Upgrade CTA Cards */}
            {upgradePlans.length > 0 && (
              <div>
                <h3 className="text-base font-semibold mb-4">Upgrade Your Plan</h3>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {upgradePlans.map((key) => {
                    const planInfo = PLAN_DETAILS[key];
                    const features = planInfo.features.slice(0, 3);
                    const isLoading = upgradingPlan === key;
                    return (
                      <motion.div key={key} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
                        <Card className="hover:shadow-md transition-all duration-200 h-full flex flex-col">
                          <CardHeader className="pb-3">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <div className="w-8 h-8 rounded-lg bh-gradient flex items-center justify-center">
                                  {key === 'pro' ? (
                                    <Sparkles className="w-4 h-4 text-white" />
                                  ) : key === 'business' ? (
                                    <Crown className="w-4 h-4 text-white" />
                                  ) : (
                                    <Shield className="w-4 h-4 text-white" />
                                  )}
                                </div>
                                <CardTitle className="text-base">{planInfo.name}</CardTitle>
                              </div>
                            </div>
                            <div className="flex items-baseline gap-1 mt-1">
                              <span className="text-2xl font-bold">{getPrice(planInfo.price)}</span>
                              <span className="text-sm text-muted-foreground">{getPeriod(planInfo.period, planInfo.price)}</span>
                            </div>
                          </CardHeader>
                          <CardContent className="flex-1 flex flex-col">
                            <ul className="space-y-2 flex-1">
                              {features.map((f) => (
                                <li key={f} className="flex items-start gap-2 text-xs text-muted-foreground">
                                  <Check className="w-3.5 h-3.5 text-bh shrink-0 mt-0.5" />
                                  {f}
                                </li>
                              ))}
                            </ul>
                            <Button
                              className="w-full mt-4 bg-bh hover:bg-bh/90 text-bh-foreground"
                              disabled={isLoading}
                              onClick={() => handleUpgrade(key, billingCycle)}
                            >
                              {isLoading ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              ) : (
                                <>
                                  Upgrade
                                  <ChevronRight className="w-4 h-4 ml-1" />
                                </>
                              )}
                            </Button>
                          </CardContent>
                        </Card>
                      </motion.div>
                    );
                  })}
                </div>
              </div>
            )}
          </TabsContent>

          {/* ===== PLANS TAB ===== */}
          <TabsContent value="plans" className="space-y-6">
            {/* Current Plan Summary */}
            <Card className="border-bh/30 bh-glow">
              <CardContent className="p-5 flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-xl bh-gradient flex items-center justify-center">
                    <Zap className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <p className="font-semibold">Current Plan: {PLAN_DETAILS[apiPlan as keyof typeof PLAN_DETAILS]?.name || 'Free'}</p>
                    <p className="text-sm text-muted-foreground">
                      {apiCredits.toLocaleString()} credits remaining{isSubscriptionActive && subscription.currentPeriodEnd ? ` · Renews ${formatDate(subscription.currentPeriodEnd)}` : ''}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right hidden sm:block">
                    <p className="text-xs text-muted-foreground">Monthly spend</p>
                    <p className="font-semibold text-lg">${apiPlan === 'free' ? '0' : apiPlan === 'pro' ? '49' : apiPlan === 'business' ? '149' : 'Custom'}</p>
                  </div>
                  {isSubscriptionActive ? (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="outline" size="sm" className="gap-2">
                          <CreditCard className="w-4 h-4" />
                          Manage
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          className="text-destructive focus:text-destructive"
                          disabled={cancelling}
                          onClick={handleCancelSubscription}
                        >
                          {cancelling ? (
                            <Loader2 className="w-4 h-4 animate-spin mr-2" />
                          ) : (
                            <X className="w-4 h-4 mr-2" />
                          )}
                          Cancel Subscription
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  ) : (
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-2"
                      onClick={() => {
                        if (apiPlan === 'enterprise') {
                          toast.info('Contact sales@businesshub.ai for Enterprise plan');
                        } else {
                          toast.info('Select a plan above to subscribe.');
                        }
                      }}
                    >
                      <CreditCard className="w-4 h-4" />
                      Subscribe
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Billing Cycle Toggle */}
            <div className="flex items-center justify-center gap-4">
              <span className={`text-sm font-medium ${billingCycle === 'monthly' ? 'text-foreground' : 'text-muted-foreground'}`}>Monthly</span>
              <button
                onClick={() => setBillingCycle(billingCycle === 'monthly' ? 'annual' : 'monthly')}
                className={`relative inline-flex h-7 w-14 items-center rounded-full transition-colors ${
                  billingCycle === 'annual' ? 'bg-bh' : 'bg-input'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 rounded-full bg-background shadow-sm transition-transform ${
                    billingCycle === 'annual' ? 'translate-x-8' : 'translate-x-1'
                  }`}
                />
              </button>
              <span className={`text-sm font-medium ${billingCycle === 'annual' ? 'text-foreground' : 'text-muted-foreground'}`}>Annual</span>
              {billingCycle === 'annual' && (
                <Badge className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20 text-[10px]">Save 20%</Badge>
              )}
            </div>

            {/* Plan Cards */}
            <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
              {(Object.entries(PLAN_DETAILS) as [keyof typeof PLAN_DETAILS, typeof PLAN_DETAILS.free][]).map(([key, plan], i) => {
                const isCurrent = apiPlan === key;
                const isPopular = key === 'pro';
                const isEnterprise = key === 'enterprise';
                const isLoading = upgradingPlan === key;
                const PlanIcon: React.ElementType = key === 'free' ? Zap : key === 'pro' ? Sparkles : key === 'business' ? Crown : Shield;
                return (
                  <motion.div key={key} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
                    <Card className={`border-border/50 h-full flex flex-col ${isPopular ? 'border-bh/40 bh-glow relative' : ''} ${isCurrent ? 'ring-2 ring-bh/30' : ''}`}>
                      {isPopular && (
                        <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                          <Badge className="bg-bh text-bh-foreground text-[10px]">Most Popular</Badge>
                        </div>
                      )}
                      <CardHeader className="pb-3">
                        <div className="flex items-center gap-2">
                          <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${isCurrent ? 'bh-gradient' : 'bg-muted'}`}>
                            <PlanIcon className={`w-4 h-4 ${isCurrent ? 'text-white' : 'text-muted-foreground'}`} />
                          </div>
                          <CardTitle className="text-base">{plan.name}</CardTitle>
                        </div>
                        <div className="flex items-baseline gap-1">
                          <span className="text-2xl font-bold">{getPrice(plan.price)}</span>
                          <span className="text-sm text-muted-foreground">{getPeriod(plan.period, plan.price)}</span>
                        </div>
                        {billingCycle === 'annual' && plan.price !== '$0' && plan.price !== 'Custom' && (
                          <p className="text-[11px] text-emerald-600">
                            {(parseFloat(String(plan.price).replace('$', '')) * 12 * (1 - annualDiscount)).toFixed(0)}/year — Save ${(parseFloat(String(plan.price).replace('$', '')) * 12 * annualDiscount).toFixed(0)}
                          </p>
                        )}
                      </CardHeader>
                      <CardContent className="flex-1 flex flex-col">
                        <ul className="space-y-2 flex-1">
                          {plan.features.map((f) => (
                            <li key={f} className="flex items-start gap-2 text-xs text-muted-foreground">
                              <Check className="w-3.5 h-3.5 text-bh shrink-0 mt-0.5" />{f}
                            </li>
                          ))}
                        </ul>
                        <Button
                          variant={isCurrent ? 'outline' : isPopular ? 'default' : 'outline'}
                          className={`w-full mt-4 ${isPopular && !isCurrent ? 'bg-bh hover:bg-bh/90 text-bh-foreground' : ''}`}
                          disabled={isCurrent || isLoading}
                          onClick={() => {
                            if (isCurrent) return;
                            if (isEnterprise) {
                              toast.info('Contact sales@businesshub.ai for Enterprise plan');
                            } else {
                              handleUpgrade(key, billingCycle);
                            }
                          }}
                        >
                          {isLoading ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : isCurrent ? (
                            'Current Plan'
                          ) : isEnterprise ? (
                            'Contact Sales'
                          ) : (
                            <>
                              Upgrade
                              <ChevronRight className="w-4 h-4 ml-1" />
                            </>
                          )}
                        </Button>
                      </CardContent>
                    </Card>
                  </motion.div>
                );
              })}
            </div>

            {/* Feature Comparison Table */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Feature Comparison</CardTitle>
                <CardDescription>See what's included in each plan.</CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-[200px]">Feature</TableHead>
                        <TableHead className="text-center">
                          <span className="text-xs font-medium">Free</span>
                        </TableHead>
                        <TableHead className="text-center">
                          <span className="text-xs font-medium text-bh">Pro</span>
                        </TableHead>
                        <TableHead className="text-center">
                          <span className="text-xs font-medium">Business</span>
                        </TableHead>
                        <TableHead className="text-center">
                          <span className="text-xs font-medium">Enterprise</span>
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {ALL_FEATURES.map((feature) => (
                        <TableRow key={feature.name}>
                          <TableCell className="font-medium text-sm">{feature.name}</TableCell>
                          {(['free', 'pro', 'business', 'enterprise'] as const).map((planKey) => {
                            const val = feature[planKey];
                            const isPlanCurrent = apiPlan === planKey;
                            return (
                              <TableCell key={planKey} className={`text-center text-sm ${isPlanCurrent ? 'bg-bh/5' : ''}`}>
                                {typeof val === 'boolean' ? (
                                  val ? (
                                    <Check className="w-4 h-4 text-bh mx-auto" />
                                  ) : (
                                    <X className="w-4 h-4 text-muted-foreground/40 mx-auto" />
                                  )
                                ) : (
                                  <span className={typeof val === 'string' && val.includes('Unlimited') ? 'text-bh font-medium' : 'text-muted-foreground'}>
                                    {val}
                                  </span>
                                )}
                              </TableCell>
                            );
                          })}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* ===== USAGE TAB ===== */}
          <TabsContent value="usage" className="space-y-6">
            {/* Credits Overview */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Card className="border-bh/30 bh-glow">
                <CardContent className="p-4">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-9 h-9 rounded-lg bh-gradient flex items-center justify-center">
                      <CircleDollarSign className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Credits Used</p>
                      <p className="text-lg font-bold">{usedCredits.toLocaleString()} <span className="text-sm font-normal text-muted-foreground">/ {totalCredits.toLocaleString()}</span></p>
                    </div>
                  </div>
                  <div className="h-2 bg-muted rounded-full overflow-hidden">
                    <div className="h-full bh-gradient rounded-full" style={{ width: `${totalCredits > 0 ? (usedCredits / totalCredits) * 100 : 0}%` }} />
                  </div>
                  <p className="text-[11px] text-muted-foreground mt-2">
                    {isSubscriptionActive && subscription.currentPeriodEnd
                      ? `Resets on ${formatDate(subscription.currentPeriodEnd)}`
                      : 'Resets at billing cycle end'}
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-9 h-9 rounded-lg bg-purple-500/10 flex items-center justify-center">
                      <TrendingUp className="w-5 h-5 text-purple-600" />
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">This Month</p>
                      <p className="text-lg font-bold">+23%</p>
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground">Compared to last month</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-9 h-9 rounded-lg bg-amber-500/10 flex items-center justify-center">
                      <Calendar className="w-5 h-5 text-amber-600" />
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Avg Daily</p>
                      <p className="text-lg font-bold">
                        {totalCredits > 0 ? Math.round(usedCredits / 30) : 0}
                      </p>
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground">Credits per day</p>
                </CardContent>
              </Card>
            </div>

            {/* Usage Breakdown Bar Chart */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Usage Breakdown</CardTitle>
                <CardDescription>Credits consumed per feature this billing period.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                {usageBars.length > 0 ? usageBars.map((item) => {
                  const pct = maxUsage > 0 ? (item.credits / maxUsage) * 100 : 0;
                  return (
                    <div key={item.feature} className="space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-md bg-muted flex items-center justify-center">
                            <item.icon className="w-3.5 h-3.5 text-bh" />
                          </div>
                          <span className="text-sm font-medium">{item.feature}</span>
                        </div>
                        <div className="text-right">
                          <span className="text-sm font-semibold">{item.credits.toLocaleString()}</span>
                          <span className="text-xs text-muted-foreground ml-1">credits</span>
                        </div>
                      </div>
                      <div className="h-3 bg-muted rounded-full overflow-hidden">
                        <motion.div
                          className="h-full rounded-full bg-bh"
                          initial={{ width: 0 }}
                          animate={{ width: `${pct}%` }}
                          transition={{ duration: 0.8, delay: 0.2 }}
                        />
                      </div>
                      <p className="text-[11px] text-muted-foreground">{pct.toFixed(1)}% of total credits</p>
                    </div>
                  );
                }) : (
                  <p className="text-sm text-muted-foreground text-center py-8">No usage data available yet.</p>
                )}
                <Separator className="my-4" />
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">Total Used</span>
                  <span className="text-sm font-bold">{usageBars.reduce((s, i) => s + i.credits, 0).toLocaleString()} credits</span>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* ===== PAYMENT TAB ===== */}
          <TabsContent value="payment" className="space-y-6">
            {/* Payment Provider — PayPal */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Payment Provider</CardTitle>
                <CardDescription>Your subscription is managed through PayPal.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* PayPal Connection Status */}
                <div className="rounded-lg border p-4 flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-8 rounded-md bg-gradient-to-br from-blue-600 to-blue-800 flex items-center justify-center">
                      <CreditCard className="w-5 h-5 text-white/80" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-medium">PayPal</p>
                        {isSubscriptionActive ? (
                          <Badge variant="outline" className="text-[10px] bg-emerald-500/10 text-emerald-600 border-emerald-500/20">Connected</Badge>
                        ) : (
                          <Badge variant="outline" className="text-[10px] bg-muted text-muted-foreground border-border">Not Connected</Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {isSubscriptionActive
                          ? subscription.currentPeriodEnd
                            ? `Active until ${formatDate(subscription.currentPeriodEnd)}`
                            : 'Subscription active'
                          : subscription?.status === 'cancelled'
                            ? 'Subscription was cancelled'
                            : 'No active subscription'}
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    {isSubscriptionActive && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="text-xs text-destructive hover:text-destructive border-destructive/30 hover:border-destructive/50"
                        disabled={cancelling}
                        onClick={handleCancelSubscription}
                      >
                        {cancelling ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" />
                            Cancelling…
                          </>
                        ) : (
                          'Cancel Subscription'
                        )}
                      </Button>
                    )}
                  </div>
                </div>

                {/* Subscription Details */}
                {subscription && (
                  <div className="rounded-lg border p-4 space-y-3">
                    <h4 className="text-sm font-semibold">Subscription Details</h4>
                    <div className="grid grid-cols-2 gap-3 text-sm">
                      <div>
                        <p className="text-xs text-muted-foreground">Plan</p>
                        <p className="font-medium capitalize">{subscription.plan}</p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">Status</p>
                        <p className="font-medium capitalize">{subscription.status}</p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">Provider</p>
                        <p className="font-medium capitalize">{subscription.provider}</p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">Period End</p>
                        <p className="font-medium">
                          {subscription.currentPeriodEnd
                            ? formatDate(subscription.currentPeriodEnd)
                            : 'N/A'}
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Billing Address */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Billing Address</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="rounded-lg border p-4">
                  <p className="text-sm font-medium">John Doe</p>
                  <p className="text-sm text-muted-foreground">123 Innovation Drive</p>
                  <p className="text-sm text-muted-foreground">San Francisco, CA 94105</p>
                  <p className="text-sm text-muted-foreground">United States</p>
                  <Button variant="link" size="sm" className="text-bh mt-2 p-0 h-auto" onClick={() => toast.info('Address editing coming soon')}>Edit address</Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* ===== INVOICES TAB ===== */}
          <TabsContent value="invoices" className="space-y-6">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-base">Invoice History</CardTitle>
                    <CardDescription>View and download your past invoices.</CardDescription>
                  </div>
                  <Receipt className="w-5 h-5 text-muted-foreground" />
                </div>
              </CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Invoice</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead>Plan</TableHead>
                      <TableHead>Amount</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {invoices.length > 0 ? invoices.map((invoice) => (
                      <TableRow key={invoice.id}>
                        <TableCell className="font-medium text-sm">{invoice.id}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">{formatDate(invoice.date)}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className="text-[10px]">{invoice.plan}</Badge>
                        </TableCell>
                        <TableCell className="text-sm font-medium">${invoice.amount.toFixed(2)}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className={`text-[10px] ${
                            invoice.status === 'paid' || invoice.status === 'completed'
                              ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20'
                              : invoice.status === 'pending'
                                ? 'bg-amber-500/10 text-amber-600 border-amber-500/20'
                                : 'bg-red-500/10 text-red-600 border-red-500/20'
                          }`}>
                            {invoice.status.charAt(0).toUpperCase() + invoice.status.slice(1)}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => {
                            const invoiceText = `Invoice ${invoice?.id}
Amount: $${invoice?.amount?.toFixed(2)}
Date: ${invoice?.date}
Status: ${invoice?.status}

Thank you for your business.`;
                            const blob = new Blob([invoiceText], { type: 'text/plain' });
                            const url = URL.createObjectURL(blob);
                            const a = document.createElement('a');
                            a.href = url; a.download = `invoice-${invoice?.id}.txt`; a.click();
                            URL.revokeObjectURL(url);
                            toast.success('Invoice downloaded');
                          }}>
                            <Download className="w-3.5 h-3.5" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    )) : (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center text-sm text-muted-foreground py-8">
                          No invoices yet.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
