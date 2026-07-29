'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  GitBranch,
  Play,
  Plus,
  MoreVertical,
  Clock,
  CheckCircle2,
  AlertCircle,
  Pause,
  Trash2,
  Copy,
  Edit,
  Workflow,
  Loader2,
  Zap,
  FileText,
  Image,
  MessageSquare,
  Database,
  Mail,
  Webhook,
  Settings2,
  GripVertical,
  Sparkles,
  Code,
  BarChart3,
  Headphones,
  ChevronDown,
  ChevronRight,
  XCircle,
  Circle,
  Cpu,
  Network,
  HardDrive,
  Send,
  TrendingUp,
  Timer,
  Layers,
  PackageOpen,
  ArrowRight,
  History,
} from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ScrollArea } from '@/components/ui/scroll-area';
import { WORKFLOW_TEMPLATES } from '@/lib/constants';

/* ------------------------------------------------------------------ */
/*  Node Type Definitions                                              */
/* ------------------------------------------------------------------ */

const NODE_CATEGORIES = [
  { id: 'ai', label: 'AI Models', icon: Cpu },
  { id: 'logic', label: 'Logic & Flow', icon: Network },
  { id: 'data', label: 'Data Sources', icon: HardDrive },
  { id: 'output', label: 'Output', icon: Send },
] as const;

const NODE_TYPES = [
  { id: 'ai-chat', label: 'AI Chat', icon: MessageSquare, category: 'ai', color: 'bg-teal-500/10 text-teal-600 dark:text-teal-400 border-teal-200 dark:border-teal-800' },
  { id: 'generate-text', label: 'Generate Text', icon: FileText, category: 'ai', color: 'bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-200 dark:border-sky-800' },
  { id: 'generate-image', label: 'Generate Image', icon: Image, category: 'ai', color: 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-200 dark:border-purple-800' },
  { id: 'condition', label: 'Condition', icon: GitBranch, category: 'logic', color: 'bg-orange-500/10 text-orange-600 dark:text-orange-400 border-orange-200 dark:border-orange-800' },
  { id: 'delay', label: 'Delay', icon: Clock, category: 'logic', color: 'bg-zinc-500/10 text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-zinc-800' },
  { id: 'data-query', label: 'Data Query', icon: Database, category: 'data', color: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-200 dark:border-amber-800' },
  { id: 'webhook', label: 'Webhook', icon: Webhook, category: 'data', color: 'bg-red-500/10 text-red-600 dark:text-red-400 border-red-200 dark:border-red-800' },
  { id: 'send-email', label: 'Send Email', icon: Mail, category: 'output', color: 'bg-pink-500/10 text-pink-600 dark:text-pink-400 border-pink-200 dark:border-pink-800' },
];

/* ------------------------------------------------------------------ */
/*  Status Configurations                                              */
/* ------------------------------------------------------------------ */

type NodeStatus = 'idle' | 'running' | 'completed' | 'failed';

const NODE_STATUS_CONFIG: Record<NodeStatus, { icon: React.ComponentType<{ className?: string }>; color: string; bg: string; label: string; animate?: boolean }> = {
  idle: { icon: Circle, color: 'text-muted-foreground', bg: 'bg-muted', label: 'Idle' },
  running: { icon: Loader2, color: 'text-nova', bg: 'bg-nova/10', label: 'Running', animate: true },
  completed: { icon: CheckCircle2, color: 'text-emerald-500', bg: 'bg-emerald-500/10', label: 'Completed' },
  failed: { icon: XCircle, color: 'text-red-500', bg: 'bg-red-500/10', label: 'Failed' },
};

const WORKFLOW_STATUS_CONFIG: Record<string, { icon: React.ComponentType<{ className?: string }>; color: string; bg: string; label: string }> = {
  active: { icon: CheckCircle2, color: 'text-emerald-500', bg: 'bg-emerald-500/10', label: 'Active' },
  paused: { icon: Pause, color: 'text-amber-500', bg: 'bg-amber-500/10', label: 'Paused' },
  error: { icon: AlertCircle, color: 'text-red-500', bg: 'bg-red-500/10', label: 'Error' },
};

/* ------------------------------------------------------------------ */
/*  Template Helpers                                                   */
/* ------------------------------------------------------------------ */

const TEMPLATE_ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  FileText,
  Code,
  BarChart3,
  Headphones,
  Mail,
};

const TEMPLATE_NODES_MAP: Record<string, { type: string; name: string; config: Record<string, string> }[]> = {
  'content-pipeline': [
    { type: 'webhook', name: 'Content Request', config: {} },
    { type: 'ai-chat', name: 'Research Topics', config: { prompt: 'Find trending topics in {{topic}}' } },
    { type: 'generate-text', name: 'Draft Article', config: { model: 'gpt-4o' } },
    { type: 'send-email', name: 'Publish & Notify', config: {} },
  ],
  'code-review': [
    { type: 'webhook', name: 'PR Event Hook', config: {} },
    { type: 'ai-chat', name: 'Code Review', config: { prompt: 'Review this code for bugs, performance, and best practices' } },
    { type: 'condition', name: 'Approval Gate', config: {} },
  ],
  'data-analysis': [
    { type: 'data-query', name: 'Fetch Raw Data', config: {} },
    { type: 'data-query', name: 'Clean & Transform', config: {} },
    { type: 'ai-chat', name: 'Analyze Trends', config: { prompt: 'Identify key patterns and insights' } },
    { type: 'generate-text', name: 'Generate Report', config: { model: 'claude-3.5' } },
  ],
  'customer-support': [
    { type: 'webhook', name: 'New Ticket', config: {} },
    { type: 'condition', name: 'Classify Priority', config: {} },
    { type: 'ai-chat', name: 'Draft Response', config: { prompt: 'Write a helpful, empathetic response' } },
    { type: 'send-email', name: 'Send Reply', config: {} },
  ],
  'email-campaign': [
    { type: 'generate-text', name: 'Create Email Copy', config: { model: 'gpt-4o' } },
    { type: 'ai-chat', name: 'Personalize Content', config: { prompt: 'Personalize this email for {{recipient}}' } },
    { type: 'send-email', name: 'Send Batch', config: {} },
  ],
};

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

interface WorkflowNode {
  id: string;
  type: string;
  name: string;
  config: Record<string, string>;
}

interface RunRecord {
  id: string;
  status: 'success' | 'failed';
  duration: string;
  timestamp: string;
}

interface WorkflowItem {
  id: string;
  name: string;
  description: string;
  status: 'active' | 'paused' | 'error';
  nodes: number;
  lastRun: string;
  runs: number;
  icon: React.ComponentType<{ className?: string }>;
  runHistory: RunRecord[];
  nodeList: WorkflowNode[];
}

/* ------------------------------------------------------------------ */
/*  Mock Data                                                          */
/* ------------------------------------------------------------------ */

const SAMPLE_WORKFLOWS: WorkflowItem[] = [
  {
    id: '1',
    name: 'Content Pipeline',
    description: 'Generate blog post ideas, create outlines, and draft content',
    status: 'active',
    nodes: 5,
    lastRun: '2 hours ago',
    runs: 142,
    icon: FileText,
    nodeList: [
      { id: 'n1', type: 'webhook', name: 'Content Request', config: {} },
      { id: 'n2', type: 'ai-chat', name: 'Research Topics', config: { prompt: 'Find trending topics' } },
      { id: 'n3', type: 'generate-text', name: 'Draft Article', config: { model: 'gpt-4o' } },
      { id: 'n4', type: 'generate-text', name: 'Edit & Refine', config: { model: 'claude-3.5' } },
      { id: 'n5', type: 'send-email', name: 'Publish', config: {} },
    ],
    runHistory: [
      { id: 'r1', status: 'success', duration: '4.2s', timestamp: 'Jan 15, 2:30 PM' },
      { id: 'r2', status: 'success', duration: '3.8s', timestamp: 'Jan 15, 12:15 PM' },
      { id: 'r3', status: 'failed', duration: '6.1s', timestamp: 'Jan 15, 10:00 AM' },
      { id: 'r4', status: 'success', duration: '4.5s', timestamp: 'Jan 14, 10:45 PM' },
      { id: 'r5', status: 'success', duration: '3.9s', timestamp: 'Jan 14, 6:30 PM' },
    ],
  },
  {
    id: '2',
    name: 'Image Generation Batch',
    description: 'Batch process image generation requests with style presets',
    status: 'active',
    nodes: 3,
    lastRun: '30 min ago',
    runs: 89,
    icon: Image,
    nodeList: [
      { id: 'n1', type: 'webhook', name: 'Batch Trigger', config: {} },
      { id: 'n2', type: 'generate-image', name: 'Generate Images', config: {} },
      { id: 'n3', type: 'send-email', name: 'Deliver Results', config: {} },
    ],
    runHistory: [
      { id: 'r1', status: 'success', duration: '8.3s', timestamp: 'Jan 15, 3:00 PM' },
      { id: 'r2', status: 'success', duration: '7.1s', timestamp: 'Jan 15, 1:30 PM' },
      { id: 'r3', status: 'success', duration: '9.0s', timestamp: 'Jan 15, 11:00 AM' },
      { id: 'r4', status: 'failed', duration: '12.4s', timestamp: 'Jan 14, 8:20 PM' },
      { id: 'r5', status: 'success', duration: '7.8s', timestamp: 'Jan 14, 4:00 PM' },
    ],
  },
  {
    id: '3',
    name: 'Customer Support Auto-Reply',
    description: 'Classify support tickets and generate contextual responses',
    status: 'paused',
    nodes: 4,
    lastRun: '1 day ago',
    runs: 567,
    icon: MessageSquare,
    nodeList: [
      { id: 'n1', type: 'webhook', name: 'New Ticket', config: {} },
      { id: 'n2', type: 'condition', name: 'Classify Priority', config: {} },
      { id: 'n3', type: 'ai-chat', name: 'Draft Response', config: { prompt: 'Write a helpful response' } },
      { id: 'n4', type: 'send-email', name: 'Reply to Customer', config: {} },
    ],
    runHistory: [
      { id: 'r1', status: 'success', duration: '2.1s', timestamp: 'Jan 14, 5:00 PM' },
      { id: 'r2', status: 'success', duration: '1.8s', timestamp: 'Jan 14, 3:45 PM' },
      { id: 'r3', status: 'success', duration: '2.4s', timestamp: 'Jan 14, 1:20 PM' },
      { id: 'r4', status: 'success', duration: '1.9s', timestamp: 'Jan 14, 11:00 AM' },
      { id: 'r5', status: 'failed', duration: '5.2s', timestamp: 'Jan 14, 8:30 AM' },
    ],
  },
  {
    id: '4',
    name: 'Daily Report Generator',
    description: 'Compile data and generate daily summary reports',
    status: 'active',
    nodes: 6,
    lastRun: '5 hours ago',
    runs: 45,
    icon: Zap,
    nodeList: [
      { id: 'n1', type: 'webhook', name: 'Schedule Trigger', config: {} },
      { id: 'n2', type: 'data-query', name: 'Fetch Metrics', config: {} },
      { id: 'n3', type: 'data-query', name: 'Fetch Logs', config: {} },
      { id: 'n4', type: 'ai-chat', name: 'Summarize Data', config: { prompt: 'Create a concise summary' } },
      { id: 'n5', type: 'generate-text', name: 'Format Report', config: { model: 'gpt-4o' } },
      { id: 'n6', type: 'send-email', name: 'Distribute Report', config: {} },
    ],
    runHistory: [
      { id: 'r1', status: 'success', duration: '5.7s', timestamp: 'Jan 15, 8:00 AM' },
      { id: 'r2', status: 'success', duration: '5.2s', timestamp: 'Jan 14, 8:00 AM' },
      { id: 'r3', status: 'success', duration: '6.0s', timestamp: 'Jan 13, 8:00 AM' },
      { id: 'r4', status: 'success', duration: '5.5s', timestamp: 'Jan 12, 8:00 AM' },
      { id: 'r5', status: 'failed', duration: '11.3s', timestamp: 'Jan 11, 8:00 AM' },
    ],
  },
];

/* ------------------------------------------------------------------ */
/*  Animated Connection Line Component                                  */
/* ------------------------------------------------------------------ */

function AnimatedConnection({ active = true }: { active?: boolean }) {
  return (
    <div className="flex justify-center py-1">
      <svg width="20" height="28" viewBox="0 0 20 28" className="overflow-visible">
        <motion.line
          x1="10"
          y1="0"
          x2="10"
          y2="28"
          stroke="currentColor"
          strokeWidth="2"
          strokeDasharray="6 4"
          strokeLinecap="round"
          className={active ? 'text-nova/40' : 'text-border'}
          animate={active ? { strokeDashoffset: [0, -20] } : {}}
          transition={active ? { duration: 1.5, repeat: Infinity, ease: 'linear' } : {}}
        />
        {active && (
          <motion.circle
            cx="10"
            r="3"
            fill="currentColor"
            className="text-nova"
            animate={{ cy: [0, 28] }}
            transition={{ duration: 1.5, repeat: Infinity, ease: 'linear' }}
          />
        )}
      </svg>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Node Status Indicator Component                                    */
/* ------------------------------------------------------------------ */

function NodeStatusIndicator({ status }: { status: NodeStatus }) {
  const cfg = NODE_STATUS_CONFIG[status];
  const Icon = cfg.icon;
  return (
    <div
      className={`w-6 h-6 rounded-full flex items-center justify-center ${cfg.bg}`}
      title={cfg.label}
    >
      <Icon className={`w-3.5 h-3.5 ${cfg.color} ${cfg.animate ? 'animate-spin' : ''}`} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Main Component                                                     */
/* ------------------------------------------------------------------ */

export default function WorkflowsView() {
  const [workflows, setWorkflows] = useState<WorkflowItem[]>(SAMPLE_WORKFLOWS);
  const [showTemplateSelector, setShowTemplateSelector] = useState(false);
  const [showBuilder, setShowBuilder] = useState(false);
  const [selectedWorkflow, setSelectedWorkflow] = useState<WorkflowItem | null>(null);
  const [builderNodes, setBuilderNodes] = useState<WorkflowNode[]>([]);
  const [nodeStatuses, setNodeStatuses] = useState<Record<string, NodeStatus>>({});
  const [isBuilderRunning, setIsBuilderRunning] = useState(false);
  const [isRunning, setIsRunning] = useState<string | null>(null);
  const [expandedHistory, setExpandedHistory] = useState<string | null>(null);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const timeoutRefs = useRef<ReturnType<typeof setTimeout>[]>([]);

  // Cleanup timeouts on unmount
  useEffect(() => {
    return () => {
      timeoutRefs.current.forEach(clearTimeout);
    };
  }, []);

  // Compute stats from mock data
  const allRunRecords = workflows.flatMap((w) => w.runHistory);
  const successCount = allRunRecords.filter((r) => r.status === 'success').length;
  const totalRunsCount = allRunRecords.length;
  const successRate = totalRunsCount > 0 ? Math.round((successCount / totalRunsCount) * 100) : 0;
  const avgDuration =
    totalRunsCount > 0
      ? (allRunRecords.reduce((a, r) => a + parseFloat(r.duration), 0) / totalRunsCount).toFixed(1)
      : '0';

  /* ---- Handlers ---- */

  const handleRun = useCallback((id: string) => {
    setIsRunning(id);
    setTimeout(() => {
      setIsRunning(null);
      const success = Math.random() > 0.15;
      const duration = (Math.random() * 8 + 1).toFixed(1);
      setWorkflows((prev) =>
        prev.map((w) =>
          w.id === id
            ? {
                ...w,
                lastRun: 'Just now',
                runs: w.runs + 1,
                runHistory: [
                  {
                    id: `r${Date.now()}`,
                    status: success ? 'success' : 'failed',
                    duration: `${duration}s`,
                    timestamp: new Date().toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }),
                  },
                  ...w.runHistory.slice(0, 4),
                ],
              }
            : w
        )
      );
    }, 2000);
  }, []);

  const handleToggleStatus = useCallback((id: string) => {
    setWorkflows((prev) =>
      prev.map((w) =>
        w.id === id
          ? { ...w, status: w.status === 'active' ? ('paused' as const) : ('active' as const) }
          : w
      )
    );
  }, []);

  const handleDelete = useCallback((id: string) => {
    setWorkflows((prev) => prev.filter((w) => w.id !== id));
  }, []);

  const handleDuplicate = useCallback((wf: WorkflowItem) => {
    setWorkflows((prev) => [
      ...prev,
      { ...wf, id: Date.now().toString(), name: `${wf.name} (Copy)`, runHistory: [] },
    ]);
    toast.success('Workflow duplicated!');
  }, []);

  const addNode = useCallback((type: string) => {
    const typeInfo = NODE_TYPES.find((t) => t.id === type);
    setBuilderNodes((prev) => [
      ...prev,
      {
        id: `n${Date.now()}`,
        type,
        name: typeInfo?.label || 'New Node',
        config: {},
      },
    ]);
  }, []);

  const removeNode = useCallback((id: string) => {
    setBuilderNodes((prev) => {
      if (prev.length <= 1) return prev;
      return prev.filter((n) => n.id !== id);
    });
  }, []);

  const openBuilder = useCallback(
    (wf: WorkflowItem) => {
      setSelectedWorkflow(wf);
      setBuilderNodes(wf.nodeList.length > 0 ? [...wf.nodeList.map((n) => ({ ...n }))] : [
        { id: 'n1', type: 'ai-chat', name: 'User Input', config: { prompt: '' } },
        { id: 'n2', type: 'generate-text', name: 'AI Response', config: { model: 'gpt-4o' } },
      ]);
      const statuses: Record<string, NodeStatus> = {};
      (wf.nodeList.length > 0 ? wf.nodeList : [
        { id: 'n1' }, { id: 'n2' },
      ]).forEach((n) => {
        statuses[n.id] = 'idle';
      });
      setNodeStatuses(statuses);
      setIsBuilderRunning(false);
      setShowBuilder(true);
    },
    []
  );

  const runBuilderSimulation = useCallback(() => {
    if (isBuilderRunning || builderNodes.length === 0) return;
    timeoutRefs.current.forEach(clearTimeout);
    timeoutRefs.current = [];

    const statuses: Record<string, NodeStatus> = {};
    builderNodes.forEach((n) => {
      statuses[n.id] = 'idle';
    });
    setNodeStatuses({ ...statuses });
    setIsBuilderRunning(true);

    const runNode = (index: number) => {
      if (index >= builderNodes.length) {
        const t = setTimeout(() => setIsBuilderRunning(false), 500);
        timeoutRefs.current.push(t);
        return;
      }

      const nodeId = builderNodes[index].id;
      setNodeStatuses((prev) => ({ ...prev, [nodeId]: 'running' }));

      const delay = 800 + Math.random() * 600;
      const t = setTimeout(() => {
        const failed = Math.random() < 0.12;
        setNodeStatuses((prev) => ({
          ...prev,
          [nodeId]: failed ? 'failed' : 'completed',
        }));

        if (failed) {
          const t2 = setTimeout(() => setIsBuilderRunning(false), 600);
          timeoutRefs.current.push(t2);
        } else {
          runNode(index + 1);
        }
      }, delay);
      timeoutRefs.current.push(t);
    };

    runNode(0);
  }, [isBuilderRunning, builderNodes]);

  const createWorkflowFromTemplate = useCallback(
    (templateId: string) => {
      const template = WORKFLOW_TEMPLATES.find((t) => t.id === templateId);
      if (!template) return;

      const icon = TEMPLATE_ICON_MAP[template.icon] || Workflow;
      const nodeList = TEMPLATE_NODES_MAP[templateId] || [
        { type: 'ai-chat', name: 'Start', config: {} },
        { type: 'generate-text', name: 'Process', config: {} },
      ];

      const newWf: WorkflowItem = {
        id: Date.now().toString(),
        name: template.name,
        description: template.description,
        status: 'active',
        nodes: nodeList.length,
        lastRun: 'Never',
        runs: 0,
        icon,
        runHistory: [],
        nodeList: nodeList.map((n, i) => ({ ...n, id: `n${i + 1}` })),
      };

      setWorkflows((prev) => [...prev, newWf]);
      setShowTemplateSelector(false);
    },
    []
  );

  const createBlankWorkflow = useCallback(() => {
    const newWf: WorkflowItem = {
      id: Date.now().toString(),
      name: 'Untitled Workflow',
      description: 'A new blank workflow',
      status: 'active',
      nodes: 2,
      lastRun: 'Never',
      runs: 0,
      icon: Workflow,
      runHistory: [],
      nodeList: [
        { id: 'n1', type: 'ai-chat', name: 'Start', config: { prompt: '' } },
        { id: 'n2', type: 'generate-text', name: 'Process', config: { model: 'gpt-4o' } },
      ],
    };
    setWorkflows((prev) => [...prev, newWf]);
    setShowTemplateSelector(false);
  }, []);

  /* ---- Render ---- */

  return (
    <div className="flex-1 min-h-0 overflow-y-auto p-6 space-y-6">
      {/* ====== Header ====== */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-center justify-between"
      >
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Workflows</h1>
          <p className="text-muted-foreground mt-1">Automate multi-step AI tasks with visual workflow builder</p>
        </div>
        <Button
          onClick={() => setShowTemplateSelector(true)}
          className="bg-nova hover:bg-nova/90 text-nova-foreground"
        >
          <Plus className="w-4 h-4 mr-2" />
          New Workflow
        </Button>
      </motion.div>

      {/* ====== Stats Grid ====== */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'Total Workflows', value: workflows.length, icon: Workflow },
          { label: 'Active', value: workflows.filter((w) => w.status === 'active').length, icon: Play },
          { label: 'Total Runs', value: workflows.reduce((a, w) => a + w.runs, 0), icon: Zap },
          { label: 'Total Nodes', value: workflows.reduce((a, w) => a + w.nodes, 0), icon: GitBranch },
          { label: 'Success Rate', value: `${successRate}%`, icon: TrendingUp },
          { label: 'Avg Duration', value: `${avgDuration}s`, icon: Timer },
        ].map((stat, i) => (
          <motion.div
            key={stat.label}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05 + i * 0.04 }}
          >
            <Card className="hover:shadow-md transition-shadow">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs text-muted-foreground">{stat.label}</p>
                    <p className="text-xl font-bold mt-1">{stat.value}</p>
                  </div>
                  <div className="p-2 rounded-lg bg-nova/10">
                    <stat.icon className="w-4 h-4 text-nova" />
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      {/* ====== Empty State ====== */}
      {workflows.length === 0 && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col items-center justify-center py-16"
        >
          <div className="w-20 h-20 rounded-2xl bg-nova/10 flex items-center justify-center mb-6">
            <PackageOpen className="w-10 h-10 text-nova/50" />
          </div>
          <h2 className="text-xl font-semibold mb-2">No workflows yet</h2>
          <p className="text-muted-foreground text-center max-w-md mb-8">
            Get started by choosing a template below, or create a blank workflow to build from scratch.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 w-full max-w-3xl">
            {WORKFLOW_TEMPLATES.map((tmpl) => {
              const TmplIcon = TEMPLATE_ICON_MAP[tmpl.icon] || Workflow;
              return (
                <motion.button
                  key={tmpl.id}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => createWorkflowFromTemplate(tmpl.id)}
                  className="text-left rounded-xl border border-border hover:border-nova/40 hover:shadow-md transition-all p-4 bg-card"
                >
                  <div className="flex items-start gap-3">
                    <div className="p-2 rounded-lg bg-nova/10 shrink-0">
                      <TmplIcon className="w-5 h-5 text-nova" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-medium text-sm truncate">{tmpl.name}</h3>
                      <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{tmpl.description}</p>
                      <div className="flex items-center gap-2 mt-2">
                        <Badge variant="outline" className="text-[10px] border-nova/20 text-nova">
                          {tmpl.nodeCount} nodes
                        </Badge>
                        <Badge variant="secondary" className="text-[10px]">
                          {tmpl.category}
                        </Badge>
                      </div>
                    </div>
                  </div>
                </motion.button>
              );
            })}
          </div>
          <Button
            variant="outline"
            className="mt-6 border-nova/20 text-nova hover:bg-nova/10"
            onClick={createBlankWorkflow}
          >
            <Plus className="w-4 h-4 mr-2" />
            Start Blank
          </Button>
        </motion.div>
      )}

      {/* ====== Workflow List ====== */}
      <div className="space-y-3">
        {workflows.map((wf, i) => {
          const statusCfg = WORKFLOW_STATUS_CONFIG[wf.status] || WORKFLOW_STATUS_CONFIG.active;
          const StatusIcon = statusCfg.icon;
          const WfIcon = wf.icon;
          const isExpanded = expandedHistory === wf.id;

          return (
            <motion.div
              key={wf.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 + i * 0.04 }}
            >
              <Card className="hover:shadow-md transition-all group">
                <CardContent className="p-4">
                  <div className="flex items-start gap-4">
                    {/* Icon */}
                    <div className="p-2.5 rounded-xl bg-nova/10 shrink-0">
                      <WfIcon className="w-5 h-5 text-nova" />
                    </div>

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <div className="flex items-center gap-2"><div className={`w-2 h-2 rounded-full ${wf.status === 'active' ? 'bg-emerald-500' : wf.status === 'error' ? 'bg-rose-500' : 'bg-muted-foreground/40'}`} /><h3 className="font-medium truncate">{wf.name}</h3><span className={`text-[10px] ${wf.status === 'active' ? 'text-emerald-500' : wf.status === 'error' ? 'text-rose-500' : 'text-muted-foreground'}`}>{wf.status === 'active' ? 'Active' : wf.status === 'error' ? 'Error' : 'Draft'}</span></div>
                        <Badge
                          variant="outline"
                          className={`${statusCfg.bg} ${statusCfg.color} border-0 text-[10px] shrink-0`}
                        >
                          <StatusIcon className="w-3 h-3 mr-1" />
                          {statusCfg.label}
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground truncate mt-0.5">{wf.description}</p>
                      <div className="flex items-center gap-3 mt-1.5 text-xs text-muted-foreground flex-wrap">
                        <Badge variant="secondary" className="text-[10px] gap-1 h-5"><Play className="w-2.5 h-2.5" />Ran {wf.runs} times</Badge>
                        <span className="flex items-center gap-1">
                          <GitBranch className="w-3 h-3" />
                          {wf.nodes} nodes
                        </span>
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {wf.lastRun}
                        </span>
                        <Badge variant="outline" className="text-[10px] px-1.5 py-0 gap-0.5">
                          <TrendingUp className="w-2.5 h-2.5 text-nova" />
                          {wf.runHistory.length > 0
                            ? `${Math.round((wf.runHistory.filter(r => r.status === 'success').length / wf.runHistory.length) * 100)}% success`
                            : 'No runs'}
                        </Badge>
                      </div>

                      {/* Run History Toggle */}
                      {wf.runHistory.length > 0 && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-6 text-xs text-muted-foreground hover:text-nova mt-1 px-0"
                          onClick={() => setExpandedHistory(isExpanded ? null : wf.id)}
                        >
                          <History className="w-3 h-3 mr-1" />
                          Run History
                          <ChevronDown
                            className={`w-3 h-3 ml-1 transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`}
                          />
                        </Button>
                      )}

                      {/* Expandable Run History */}
                      <AnimatePresence>
                        {isExpanded && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.2 }}
                            className="overflow-hidden"
                          >
                            <div className="border-t mt-2 pt-2 space-y-1.5">
                              <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                                Last {wf.runHistory.length} Runs
                              </p>
                              <ScrollArea className="max-h-36">
                                <div className="space-y-1">
                                  {wf.runHistory.map((run) => (
                                    <div
                                      key={run.id}
                                      className="flex items-center gap-2 text-xs py-1 px-2 rounded-md hover:bg-muted/50 transition-colors"
                                    >
                                      {run.status === 'success' ? (
                                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                                      ) : (
                                        <XCircle className="w-3.5 h-3.5 text-red-500 shrink-0" />
                                      )}
                                      <Badge
                                        variant="outline"
                                        className={`text-[10px] border-0 shrink-0 ${
                                          run.status === 'success'
                                            ? 'bg-emerald-500/10 text-emerald-600'
                                            : 'bg-red-500/10 text-red-600'
                                        }`}
                                      >
                                        {run.status === 'success' ? 'Success' : 'Failed'}
                                      </Badge>
                                      <span className="text-muted-foreground flex items-center gap-1">
                                        <Timer className="w-3 h-3" />
                                        {run.duration}
                                      </span>
                                      <span className="text-muted-foreground ml-auto shrink-0">{run.timestamp}</span>
                                    </div>
                                  ))}
                                </div>
                              </ScrollArea>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-2 shrink-0">
                      <Switch
                        checked={wf.status === 'active'}
                        onCheckedChange={() => handleToggleStatus(wf.id)}
                      />
                      <Button
                        size="sm"
                        onClick={() => handleRun(wf.id)}
                        disabled={isRunning === wf.id || wf.status !== 'active'}
                        className="bg-nova hover:bg-nova/90 text-nova-foreground"
                      >
                        {isRunning === wf.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Play className="w-3.5 h-3.5 mr-1.5" />
                        )}
                        Run
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openBuilder(wf)}
                        className="hover:border-nova/40 hover:text-nova"
                      >
                        <Settings2 className="w-3.5 h-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7"
                        onClick={() => handleDuplicate(wf)}
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </Button>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8">
                            <MoreVertical className="w-4 h-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => openBuilder(wf)}>
                            <Edit className="w-4 h-4 mr-2" /> Edit
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleDuplicate(wf)}>
                            <Copy className="w-4 h-4 mr-2" /> Duplicate
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem onClick={() => handleDelete(wf.id)} className="text-red-500">
                            <Trash2 className="w-4 h-4 mr-2" /> Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          );
        })}
      </div>

      {/* ====== Template Selector Dialog ====== */}
      <Dialog open={showTemplateSelector} onOpenChange={setShowTemplateSelector}>
        <DialogContent className="max-w-2xl max-h-[85vh]">
          <DialogHeader>
            <DialogTitle>Create New Workflow</DialogTitle>
            <DialogDescription>Choose a template to get started quickly, or start from scratch</DialogDescription>
          </DialogHeader>

          <ScrollArea className="max-h-[60vh] pr-3">
            <div className="space-y-4 pb-2">
              {/* Blank option */}
              <button
                onClick={createBlankWorkflow}
                className="w-full text-left rounded-xl border-2 border-dashed border-border hover:border-nova/40 hover:bg-nova/5 transition-all p-4 group"
              >
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-muted group-hover:bg-nova/10 transition-colors shrink-0">
                    <Plus className="w-5 h-5 text-muted-foreground group-hover:text-nova transition-colors" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-medium group-hover:text-nova transition-colors">Blank Workflow</h3>
                    <p className="text-sm text-muted-foreground">Start from scratch and build your workflow step by step</p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-muted-foreground ml-auto shrink-0 group-hover:text-nova group-hover:translate-x-1 transition-all" />
                </div>
              </button>

              <Separator />

              {/* Template cards */}
              <p className="text-sm font-medium text-muted-foreground">Templates</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {WORKFLOW_TEMPLATES.map((tmpl) => {
                  const TmplIcon = TEMPLATE_ICON_MAP[tmpl.icon] || Workflow;
                  return (
                    <motion.button
                      key={tmpl.id}
                      whileHover={{ scale: 1.01 }}
                      whileTap={{ scale: 0.99 }}
                      onClick={() => createWorkflowFromTemplate(tmpl.id)}
                      className="text-left rounded-xl border border-border hover:border-nova/40 hover:shadow-md transition-all p-4 bg-card group"
                    >
                      <div className="flex items-start gap-3">
                        <div className="p-2 rounded-lg bg-nova/10 shrink-0 group-hover:bg-nova/20 transition-colors">
                          <TmplIcon className="w-5 h-5 text-nova" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <h3 className="font-medium text-sm truncate group-hover:text-nova transition-colors">
                              {tmpl.name}
                            </h3>
                          </div>
                          <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{tmpl.description}</p>
                          <div className="flex items-center gap-2 mt-2">
                            <Badge variant="outline" className="text-[10px] border-nova/20 text-nova">
                              <Layers className="w-2.5 h-2.5 mr-1" />
                              {tmpl.nodeCount} nodes
                            </Badge>
                            <Badge variant="secondary" className="text-[10px]">
                              {tmpl.category}
                            </Badge>
                          </div>
                        </div>
                        <ArrowRight className="w-4 h-4 text-muted-foreground shrink-0 opacity-0 group-hover:opacity-100 group-hover:text-nova group-hover:translate-x-1 transition-all mt-1" />
                      </div>
                    </motion.button>
                  );
                })}
              </div>
            </div>
          </ScrollArea>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowTemplateSelector(false)}>
              Cancel
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ====== Workflow Builder Dialog ====== */}
      <Dialog open={showBuilder} onOpenChange={(open) => { if (!open) { setShowBuilder(false); setIsBuilderRunning(false); } }}>
        <DialogContent className="max-w-5xl max-h-[90vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Settings2 className="w-5 h-5 text-nova" />
              Workflow Builder
              {selectedWorkflow && (
                <span className="text-muted-foreground font-normal text-sm">— {selectedWorkflow.name}</span>
              )}
            </DialogTitle>
            <DialogDescription>Design your workflow by adding and configuring nodes</DialogDescription>
          </DialogHeader>

          <div className="flex-1 overflow-hidden flex gap-4">
            {/* ---- Node Palette (grouped by category) ---- */}
            <div className="w-56 shrink-0 border rounded-xl p-3 bg-muted/30 hidden md:block">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">
                Node Palette
              </p>
              <ScrollArea className="h-[calc(90vh-220px)]">
                <div className="space-y-4 pr-2">
                  {NODE_CATEGORIES.map((cat) => {
                    const CatIcon = cat.icon;
                    const catNodes = NODE_TYPES.filter((nt) => nt.category === cat.id);
                    return (
                      <div key={cat.id}>
                        <div className="flex items-center gap-1.5 mb-1.5">
                          <CatIcon className="w-3 h-3 text-nova" />
                          <span className="text-xs font-medium">{cat.label}</span>
                          <span className="text-[10px] text-muted-foreground">({catNodes.length})</span>
                        </div>
                        <div className="space-y-1">
                          {catNodes.map((nt) => (
                            <button
                              key={nt.id}
                              onClick={() => addNode(nt.id)}
                              disabled={isBuilderRunning}
                              className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs border border-transparent hover:border-nova/30 hover:bg-nova/5 transition-all text-left disabled:opacity-50"
                            >
                              <div className={`w-5 h-5 rounded flex items-center justify-center shrink-0 ${nt.color}`}>
                                <nt.icon className="w-3 h-3" />
                              </div>
                              <span className="truncate">{nt.label}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </ScrollArea>
            </div>

            {/* ---- Visual Workflow Canvas ---- */}
            <div className="flex-1 overflow-hidden flex flex-col">
              {/* Mobile node palette (compact) */}
              <div className="md:hidden mb-3">
                <p className="text-xs font-medium text-muted-foreground mb-2">Add Node</p>
                <ScrollArea className="w-full">
                  <div className="flex flex-wrap gap-1.5 pb-1">
                    {NODE_TYPES.map((nt) => (
                      <Button
                        key={nt.id}
                        variant="outline"
                        size="sm"
                        className="h-7 gap-1 text-xs"
                        onClick={() => addNode(nt.id)}
                        disabled={isBuilderRunning}
                      >
                        <nt.icon className="w-3 h-3" />
                        {nt.label}
                      </Button>
                    ))}
                  </div>
                </ScrollArea>
              </div>

              {/* Workflow nodes */}
              <ScrollArea className="flex-1">
                <div className="space-y-0 pr-3 pb-4">
                  {builderNodes.map((node, i) => {
                    const nodeType = NODE_TYPES.find((nt) => nt.id === node.type);
                    const NodeIcon = nodeType?.icon || Settings2;
                    const nodeStatus: NodeStatus = nodeStatuses[node.id] || 'idle';

                    return (
                      <motion.div
                        key={node.id}
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="relative"
                      >
                        {/* Animated connection line */}
                        {i > 0 && <AnimatedConnection active={!isBuilderRunning || (nodeStatuses[builderNodes[i - 1]?.id] === 'completed')} />}

                        {/* Node card */}
                        <Card
                          className={`transition-all ${nodeType?.color || 'border-border'} ${
                            nodeStatus === 'running'
                              ? 'ring-2 ring-nova/50 shadow-lg shadow-nova/10'
                              : nodeStatus === 'failed'
                              ? 'ring-2 ring-red-500/50'
                              : ''
                          }`}
                        >
                          <CardContent className="p-3">
                            <div className="flex items-center gap-3">
                              {/* Status indicator */}
                              <NodeStatusIndicator status={nodeStatus} />

                              {/* Drag handle */}
                              <GripVertical className="w-4 h-4 text-muted-foreground cursor-grab shrink-0" />

                              {/* Node icon */}
                              <NodeIcon className="w-4 h-4 shrink-0" />

                              {/* Name input */}
                              <div className="flex-1 min-w-0">
                                <Input
                                  value={node.name}
                                  onChange={(e) =>
                                    setBuilderNodes((prev) =>
                                      prev.map((n) => (n.id === node.id ? { ...n, name: e.target.value } : n))
                                    )
                                  }
                                  disabled={isBuilderRunning}
                                  className="h-7 text-sm border-0 bg-transparent p-0 focus-visible:ring-0 shadow-none disabled:opacity-70"
                                />
                              </div>

                              {/* Step badge */}
                              <Badge variant="outline" className="text-[10px] shrink-0">
                                Step {i + 1}
                              </Badge>

                              {/* Delete */}
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-6 w-6 shrink-0"
                                onClick={() => removeNode(node.id)}
                                disabled={builderNodes.length <= 1 || isBuilderRunning}
                              >
                                <Trash2 className="w-3 h-3 text-muted-foreground hover:text-red-500" />
                              </Button>
                            </div>

                            {/* Node-specific config */}
                            {node.type === 'ai-chat' && (
                              <div className="mt-2 ml-16">
                                <Textarea
                                  placeholder="Enter prompt template..."
                                  className="min-h-[56px] text-xs"
                                  onChange={(e) =>
                                    setBuilderNodes((prev) =>
                                      prev.map((n) =>
                                        n.id === node.id ? { ...n, config: { ...n.config, prompt: e.target.value } } : n
                                      )
                                    )
                                  }
                                  disabled={isBuilderRunning}
                                />
                              </div>
                            )}
                            {node.type === 'generate-text' && (
                              <div className="mt-2 ml-16">
                                <Select
                                  onValueChange={(val) =>
                                    setBuilderNodes((prev) =>
                                      prev.map((n) =>
                                        n.id === node.id ? { ...n, config: { ...n.config, model: val } } : n
                                      )
                                    )
                                  }
                                  disabled={isBuilderRunning}
                                >
                                  <SelectTrigger className="h-8 text-xs">
                                    <SelectValue placeholder="Select model" />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="gpt-4o">GPT-4o</SelectItem>
                                    <SelectItem value="claude-3.5">Claude 3.5</SelectItem>
                                    <SelectItem value="gemini-pro">Gemini Pro</SelectItem>
                                  </SelectContent>
                                </Select>
                              </div>
                            )}
                          </CardContent>
                        </Card>
                      </motion.div>
                    );
                  })}

                  {/* Add node placeholder */}
                  {!isBuilderRunning && (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="flex justify-center mt-2"
                    >
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-xs text-muted-foreground hover:text-nova border border-dashed border-border hover:border-nova/30"
                        onClick={() => addNode('ai-chat')}
                      >
                        <Plus className="w-3 h-3 mr-1" />
                        Add Node
                      </Button>
                    </motion.div>
                  )}
                </div>
              </ScrollArea>
            </div>
          </div>

          <DialogFooter className="border-t pt-4 mt-2">
            <div className="flex items-center gap-2 w-full justify-between">
              <div className="flex items-center gap-2">
                {/* Node status legend */}
                <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
                  <NodeStatusIndicator status="idle" />
                  <span>Idle</span>
                </div>
                <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
                  <NodeStatusIndicator status="running" />
                  <span>Running</span>
                </div>
                <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
                  <NodeStatusIndicator status="completed" />
                  <span>Done</span>
                </div>
                <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
                  <NodeStatusIndicator status="failed" />
                  <span>Failed</span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Button variant="outline" onClick={() => { setShowBuilder(false); setIsBuilderRunning(false); }}>
                  Cancel
                </Button>
                <Button
                  variant="outline"
                  onClick={runBuilderSimulation}
                  disabled={isBuilderRunning || builderNodes.length === 0}
                  className="hover:border-nova/40 hover:text-nova"
                >
                  {isBuilderRunning ? (
                    <Loader2 className="w-4 h-4 animate-spin mr-2" />
                  ) : (
                    <Play className="w-4 h-4 mr-2" />
                  )}
                  {isBuilderRunning ? 'Running...' : 'Test Run'}
                </Button>
                <Button
                  className="bg-nova hover:bg-nova/90 text-nova-foreground"
                  onClick={() => {
                    if (selectedWorkflow) {
                      setWorkflows((prev) =>
                        prev.map((w) =>
                          w.id === selectedWorkflow.id
                            ? { ...w, nodes: builderNodes.length, nodeList: builderNodes.map((n) => ({ ...n })) }
                            : w
                        )
                      );
                    }
                    setShowBuilder(false);
                    setIsBuilderRunning(false);
                  }}
                >
                  <Sparkles className="w-4 h-4 mr-2" />
                  Save Workflow
                </Button>
              </div>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ====== Keyboard Shortcuts ====== */}
      <Card className="border-border/50">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm flex items-center gap-2">
              <Zap className="w-4 h-4 text-nova" />
              Keyboard Shortcuts
            </CardTitle>
            <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => setShowShortcuts(!showShortcuts)}>
              {showShortcuts ? 'Hide' : 'Show'}
            </Button>
          </div>
        </CardHeader>
        {showShortcuts && (
          <CardContent className="pt-0">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
              {[
                { keys: 'Ctrl+S', label: 'Save' },
                { keys: 'Ctrl+Z', label: 'Undo' },
                { keys: 'Ctrl+Shift+Z', label: 'Redo' },
                { keys: 'Delete', label: 'Remove Node' },
                { keys: 'Ctrl+A', label: 'Select All' },
              ].map((shortcut) => (
                <div key={shortcut.keys} className="flex items-center gap-2 p-2 rounded-lg bg-muted/50">
                  <kbd className="px-2 py-0.5 rounded bg-background border border-border text-[10px] font-mono">{shortcut.keys}</kbd>
                  <span className="text-xs text-muted-foreground">{shortcut.label}</span>
                </div>
              ))}
            </div>
          </CardContent>
        )}
      </Card>
    </div>
  );
}