'use client';

import { useState } from 'react';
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
  ArrowRight,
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
} from 'lucide-react';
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

const NODE_TYPES = [
  { id: 'ai-chat', label: 'AI Chat', icon: MessageSquare, color: 'bg-teal-500/10 text-teal-600 dark:text-teal-400 border-teal-200 dark:border-teal-800' },
  { id: 'generate-text', label: 'Generate Text', icon: FileText, color: 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-800' },
  { id: 'generate-image', label: 'Generate Image', icon: Image, color: 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-200 dark:border-purple-800' },
  { id: 'data-query', label: 'Data Query', icon: Database, color: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-200 dark:border-amber-800' },
  { id: 'webhook', label: 'Webhook', icon: Webhook, color: 'bg-red-500/10 text-red-600 dark:text-red-400 border-red-200 dark:border-red-800' },
  { id: 'send-email', label: 'Send Email', icon: Mail, color: 'bg-pink-500/10 text-pink-600 dark:text-pink-400 border-pink-200 dark:border-pink-800' },
  { id: 'condition', label: 'Condition', icon: GitBranch, color: 'bg-orange-500/10 text-orange-600 dark:text-orange-400 border-orange-200 dark:border-orange-800' },
  { id: 'delay', label: 'Delay', icon: Clock, color: 'bg-zinc-500/10 text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-zinc-800' },
];

interface WorkflowNode {
  id: string;
  type: string;
  name: string;
  config: Record<string, string>;
}

const STATUS_CONFIG: Record<string, { icon: React.ComponentType<{ className?: string }>; color: string; bg: string; label: string }> = {
  active: { icon: CheckCircle2, color: 'text-emerald-500', bg: 'bg-emerald-500/10', label: 'Active' },
  paused: { icon: Pause, color: 'text-amber-500', bg: 'bg-amber-500/10', label: 'Paused' },
  error: { icon: AlertCircle, color: 'text-red-500', bg: 'bg-red-500/10', label: 'Error' },
};

interface WorkflowItem {
  id: string;
  name: string;
  description: string;
  status: 'active' | 'paused' | 'error';
  nodes: number;
  lastRun: string;
  runs: number;
  icon: React.ComponentType<{ className?: string }>;
}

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
  },
];

export default function WorkflowsView() {
  const [workflows, setWorkflows] = useState<WorkflowItem[]>(SAMPLE_WORKFLOWS);
  const [showCreate, setShowCreate] = useState(false);
  const [showBuilder, setShowBuilder] = useState(false);
  const [selectedWorkflow, setSelectedWorkflow] = useState<WorkflowItem | null>(null);
  const [builderNodes, setBuilderNodes] = useState<WorkflowNode[]>([
    { id: 'n1', type: 'ai-chat', name: 'User Input', config: { prompt: '' } },
    { id: 'n2', type: 'generate-text', name: 'AI Response', config: { model: 'gpt-4o' } },
  ]);
  const [newWorkflow, setNewWorkflow] = useState({ name: '', description: '' });
  const [isRunning, setIsRunning] = useState<string | null>(null);

  const handleRun = (id: string) => {
    setIsRunning(id);
    setTimeout(() => {
      setIsRunning(null);
      setWorkflows((prev) =>
        prev.map((w) => (w.id === id ? { ...w, lastRun: 'Just now', runs: w.runs + 1 } : w))
      );
    }, 2000);
  };

  const handleToggleStatus = (id: string) => {
    setWorkflows((prev) =>
      prev.map((w) =>
        w.id === id
          ? { ...w, status: w.status === 'active' ? ('paused' as const) : ('active' as const) }
          : w
      )
    );
  };

  const handleDelete = (id: string) => {
    setWorkflows((prev) => prev.filter((w) => w.id !== id));
  };

  const handleDuplicate = (wf: WorkflowItem) => {
    setWorkflows((prev) => [...prev, { ...wf, id: Date.now().toString(), name: `${wf.name} (Copy)` }]);
  };

  const addNode = (type: string) => {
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
  };

  const removeNode = (id: string) => {
    if (builderNodes.length <= 1) return;
    setBuilderNodes((prev) => prev.filter((n) => n.id !== id));
  };

  return (
    <div className="flex-1 overflow-y-auto p-6 space-y-6">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Workflows</h1>
          <p className="text-muted-foreground mt-1">Automate multi-step AI tasks with visual workflow builder</p>
        </div>
        <Button onClick={() => setShowCreate(true)} className="bg-gradient-to-r from-teal-500 to-emerald-500 hover:from-teal-600 hover:to-emerald-600">
          <Plus className="w-4 h-4 mr-2" />
          New Workflow
        </Button>
      </motion.div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: 'Total Workflows', value: workflows.length, icon: Workflow },
          { label: 'Active', value: workflows.filter((w) => w.status === 'active').length, icon: Play },
          { label: 'Total Runs', value: workflows.reduce((a, w) => a + w.runs, 0), icon: Zap },
          { label: 'Total Nodes', value: workflows.reduce((a, w) => a + w.nodes, 0), icon: GitBranch },
        ].map((stat, i) => (
          <motion.div key={stat.label} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 + i * 0.05 }}>
            <Card className="hover:shadow-md transition-shadow">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs text-muted-foreground">{stat.label}</p>
                    <p className="text-xl font-bold mt-1">{stat.value}</p>
                  </div>
                  <div className="p-2 rounded-lg bg-muted">
                    <stat.icon className="w-4 h-4 text-muted-foreground" />
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      {/* Workflow List */}
      <div className="space-y-3">
        {workflows.map((wf, i) => {
          const statusCfg = STATUS_CONFIG[wf.status] || STATUS_CONFIG.active;
          const StatusIcon = statusCfg.icon;
          const WfIcon = wf.icon;
          return (
            <motion.div
              key={wf.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 + i * 0.05 }}
            >
              <Card className="hover:shadow-md transition-all group">
                <CardContent className="p-4">
                  <div className="flex items-center gap-4">
                    <div className="p-2.5 rounded-xl bg-muted shrink-0">
                      <WfIcon className="w-5 h-5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="font-medium truncate">{wf.name}</h3>
                        <Badge variant="outline" className={`${statusCfg.bg} ${statusCfg.color} border-0 text-[10px] shrink-0`}>
                          <StatusIcon className="w-3 h-3 mr-1" />
                          {statusCfg.label}
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground truncate mt-0.5">{wf.description}</p>
                      <div className="flex items-center gap-3 mt-1.5 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1"><GitBranch className="w-3 h-3" />{wf.nodes} nodes</span>
                        <span className="flex items-center gap-1"><Play className="w-3 h-3" />{wf.runs} runs</span>
                        <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{wf.lastRun}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Switch
                        checked={wf.status === 'active'}
                        onCheckedChange={() => handleToggleStatus(wf.id)}
                      />
                      <Button
                        size="sm"
                        onClick={() => handleRun(wf.id)}
                        disabled={isRunning === wf.id || wf.status !== 'active'}
                        className="bg-gradient-to-r from-teal-500 to-emerald-500 hover:from-teal-600 hover:to-emerald-600"
                      >
                        {isRunning === wf.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Play className="w-3.5 h-3.5 mr-1.5" />
                        )}
                        Run
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => { setSelectedWorkflow(wf); setShowBuilder(true); }}>
                        <Settings2 className="w-3.5 h-3.5" />
                      </Button>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8">
                            <MoreVertical className="w-4 h-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => { setSelectedWorkflow(wf); setShowBuilder(true); }}>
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

      {/* Create Workflow Dialog */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Create New Workflow</DialogTitle>
            <DialogDescription>Set up a new automated workflow</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Workflow Name</label>
              <Input
                placeholder="e.g., Content Pipeline"
                value={newWorkflow.name}
                onChange={(e) => setNewWorkflow({ ...newWorkflow, name: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Description</label>
              <Textarea
                placeholder="Describe what this workflow does..."
                value={newWorkflow.description}
                onChange={(e) => setNewWorkflow({ ...newWorkflow, description: e.target.value })}
                className="min-h-[80px]"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreate(false)}>Cancel</Button>
            <Button
              className="bg-gradient-to-r from-teal-500 to-emerald-500 hover:from-teal-600 hover:to-emerald-600"
              onClick={() => {
                if (newWorkflow.name.trim()) {
                  setWorkflows((prev) => [
                    ...prev,
                    {
                      id: Date.now().toString(),
                      name: newWorkflow.name,
                      description: newWorkflow.description,
                      status: 'active',
                      nodes: 2,
                      lastRun: 'Never',
                      runs: 0,
                      icon: Workflow,
                    },
                  ]);
                  setNewWorkflow({ name: '', description: '' });
                  setShowCreate(false);
                }
              }}
            >
              Create Workflow
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Workflow Builder Dialog */}
      <Dialog open={showBuilder} onOpenChange={setShowBuilder}>
        <DialogContent className="max-w-4xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Settings2 className="w-5 h-5" />
              Workflow Builder
              {selectedWorkflow && <span className="text-muted-foreground font-normal">— {selectedWorkflow.name}</span>}
            </DialogTitle>
            <DialogDescription>Design your workflow by adding and configuring nodes</DialogDescription>
          </DialogHeader>

          {/* Node Palette */}
          <div>
            <p className="text-sm font-medium mb-2">Add Node</p>
            <div className="flex flex-wrap gap-2">
              {NODE_TYPES.map((nt) => (
                <Button
                  key={nt.id}
                  variant="outline"
                  size="sm"
                  className="gap-1.5"
                  onClick={() => addNode(nt.id)}
                >
                  <nt.icon className="w-3.5 h-3.5" />
                  {nt.label}
                </Button>
              ))}
            </div>
          </div>

          <Separator />

          {/* Visual Workflow */}
          <div className="space-y-2">
            {builderNodes.map((node, i) => {
              const nodeType = NODE_TYPES.find((nt) => nt.id === node.type);
              const NodeIcon = nodeType?.icon || Settings2;
              return (
                <motion.div
                  key={node.id}
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="relative"
                >
                  {i > 0 && (
                    <div className="flex justify-center py-1">
                      <div className="flex flex-col items-center">
                        <div className="w-px h-3 bg-border" />
                        <ArrowRight className="w-3 h-3 text-muted-foreground -mt-1.5" />
                      </div>
                    </div>
                  )}
                  <Card className={nodeType?.color || 'border-border'}>
                    <CardContent className="p-3">
                      <div className="flex items-center gap-3">
                        <GripVertical className="w-4 h-4 text-muted-foreground cursor-grab" />
                        <NodeIcon className="w-4 h-4 shrink-0" />
                        <div className="flex-1">
                          <Input
                            value={node.name}
                            onChange={(e) =>
                              setBuilderNodes((prev) =>
                                prev.map((n) => (n.id === node.id ? { ...n, name: e.target.value } : n))
                              )
                            }
                            className="h-7 text-sm border-0 bg-transparent p-0 focus-visible:ring-0 shadow-none"
                          />
                        </div>
                        <Badge variant="outline" className="text-[10px] shrink-0">
                          Step {i + 1}
                        </Badge>
                        <Button variant="ghost" size="icon" className="h-6 w-6 shrink-0" onClick={() => removeNode(node.id)}>
                          <Trash2 className="w-3 h-3 text-muted-foreground hover:text-red-500" />
                        </Button>
                      </div>
                      {node.type === 'ai-chat' && (
                        <div className="mt-2 ml-7">
                          <Textarea
                            placeholder="Enter prompt template..."
                            className="min-h-[60px] text-xs"
                            onChange={(e) =>
                              setBuilderNodes((prev) =>
                                prev.map((n) => (n.id === node.id ? { ...n, config: { ...n.config, prompt: e.target.value } } : n))
                              )
                            }
                          />
                        </div>
                      )}
                      {node.type === 'generate-text' && (
                        <div className="mt-2 ml-7">
                          <Select
                            onValueChange={(val) =>
                              setBuilderNodes((prev) =>
                                prev.map((n) => (n.id === node.id ? { ...n, config: { ...n.config, model: val } } : n))
                              )
                            }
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
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowBuilder(false)}>Cancel</Button>
            <Button
              className="bg-gradient-to-r from-teal-500 to-emerald-500 hover:from-teal-600 hover:to-emerald-600"
              onClick={() => {
                if (selectedWorkflow) {
                  setWorkflows((prev) =>
                    prev.map((w) =>
                      w.id === selectedWorkflow.id ? { ...w, nodes: builderNodes.length } : w
                    )
                  );
                }
                setShowBuilder(false);
              }}
            >
              <Sparkles className="w-4 h-4 mr-2" />
              Save Workflow
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}