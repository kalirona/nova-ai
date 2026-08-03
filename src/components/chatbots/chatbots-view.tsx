'use client';
import { authHeaders } from '@/hooks/use-auth-headers';
import { formatRelativeTime } from '@/lib/utils';

import { useEffect, useState, useMemo } from 'react';
import { useAppStore } from '@/lib/store';
import { AI_MODELS } from '@/lib/types';
import { CHATBOT_TEMPLATES } from '@/lib/constants';
import type { Agent } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Slider } from '@/components/ui/slider';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import {
  Bot, Plus, Trash2, Settings, Loader2, Send, Sparkles, MoreHorizontal,
  MessageSquare, Clock, Zap, ChevronRight, X, Play, LayoutGrid,
  Code, PenLine, BarChart3, Headphones, Languages, Copy, Check, Rocket,
} from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';

const AGENT_CAPABILITIES: string[][] = [
  ['Web Search', 'Code Execution', 'Summarization'],
  ['Image Analysis', 'Data Processing', 'Translation'],
  ['Web Search', 'Translation', 'Summarization'],
  ['Code Execution', 'Data Processing', 'Image Analysis'],
];

const MOCK_STATS: Record<string, { messages: number; avgResponse: string; lastUsed: string; createdDaysAgo: number; usedTimes: number }> = {
  default: { messages: 42, avgResponse: '1.2s', lastUsed: '2h ago', createdDaysAgo: 5, usedTimes: 42 },
};

const TEMPLATE_ICONS: Record<string, typeof Code> = {
  'research-assistant': BarChart3,
  'code-reviewer': Code,
  'content-writer': PenLine,
  'data-analyst': BarChart3,
  'support-bot': Headphones,
  'translator': Languages,
};


type CategoryFilter = 'all' | 'custom' | 'template';
type AgentStatus = 'active' | 'draft' | 'archived';

export function ChatbotsView() {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [open, setOpen] = useState(false);
  const [dialogStep, setDialogStep] = useState<'template' | 'custom'>('template');
  const [selectedTemplate, setSelectedTemplate] = useState<typeof CHATBOT_TEMPLATES[number] | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [instructions, setInstructions] = useState('');
  const [model, setModel] = useState('openai/gpt-4o-mini');
  const [temperature, setTemperature] = useState(0.7);
  const [creating, setCreating] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [agentStatuses, setAgentStatuses] = useState<Record<string, AgentStatus>>({});
  const [wizardStep, setWizardStep] = useState(1);

  // Inline chat (Try button)
  const [tryAgent, setTryAgent] = useState<Agent | null>(null);
  const [tryChatInput, setTryChatInput] = useState('');
  const [tryChatMessages, setTryChatMessages] = useState<Array<{ role: string; content: string }>>([]);
  const [tryChatting, setTryChatting] = useState(false);

  const load = () => {
    fetch('/api/chatbots', { headers: authHeaders() })
      .then((r) => r.json())
      .then(setAgents)
      .catch(() => toast.error('Failed to load agents'));
  };

  useEffect(() => { load(); }, []);

  const handleTemplateSelect = (t: typeof CHATBOT_TEMPLATES[number]) => {
    setSelectedTemplate(t);
    setName(t.name);
    setDescription(t.description);
    setInstructions(t.instructions);
    setModel(t.model);
    setDialogStep('custom');
  };

  const createAgent = async () => {
    if (!name.trim()) return;
    setCreating(true);
    try {
      const res = await fetch('/api/chatbots', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ name, description, instructions, model, temperature }),
      });
      if (!res.ok) { toast.error('Failed'); return; }
      toast.success('Agent created!');
      setOpen(false);
      resetDialog();
      load();
    } catch { toast.error('Failed'); } finally { setCreating(false); }
  };

  const deleteAgent = async (id: string) => {
    await fetch(`/api/chatbots/${id}`, { method: 'DELETE', headers: authHeaders() });
    load();
    toast.success('Deleted');
  };

  const duplicateAgent = async (agent: Agent) => {
    try {
      const res = await fetch('/api/chatbots', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ name: `${agent.name} (Copy)`, description: agent.description, instructions: agent.instructions, model: agent.model, temperature: agent.temperature, avatar: agent.avatar }),
      });
      if (!res.ok) { toast.error('Failed to duplicate agent'); return; }
      const newAgent = await res.json();
      setAgents((prev) => [newAgent, ...prev]);
      setAgentStatuses((prev) => ({ ...prev, [newAgent.id]: 'draft' }));
      toast.success('Agent duplicated');
    } catch { toast.error('Failed to duplicate agent'); }
  };

  const resetDialog = () => {
    setDialogStep('template');
    setSelectedTemplate(null);
    setName('');
    setDescription('');
    setInstructions('');
    setModel('openai/gpt-4o-mini');
    setTemperature(0.7);
    setWizardStep(1);
  };

  const getStatusColor = (status: AgentStatus) => {
    if (status === 'active') return 'bg-emerald-500';
    if (status === 'draft') return 'bg-amber-500';
    return 'bg-gray-400';
  };

  const chatWithAgent = async () => {
    if (!tryChatInput.trim() || !tryAgent) return;
    const userMsg = tryChatInput.trim();
    setTryChatInput('');
    setTryChatMessages((prev) => [...prev, { role: 'user', content: userMsg }]);
    setTryChatting(true);
    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          messages: [
            { role: 'system', content: tryAgent.instructions || 'You are a helpful assistant.' },
            ...tryChatMessages,
          ],
          model: tryAgent.model,
        }),
      });
      // Read SSE stream — accumulate content chunks
      let fullContent = '';
      if (res.body) {
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';
          for (const line of lines) {
            if (line.startsWith('data: ') && line !== 'data: [DONE]') {
              try {
                const parsed = JSON.parse(line.slice(6));
                if (parsed.error) {
                  fullContent = parsed.message || 'An error occurred';
                  break;
                }
                if (parsed.content) fullContent += parsed.content;
              } catch { /* skip malformed */ }
            }
          }
        }
      }
      setTryChatMessages((prev) => [...prev, { role: 'assistant', content: fullContent || 'No response received.' }]);
    } catch {
      setTryChatMessages((prev) => [...prev, { role: 'assistant', content: 'Failed to get response.' }]);
    } finally { setTryChatting(false); }
  };

  const filteredAgents = useMemo(() => {
    if (categoryFilter === 'all') return agents;
    if (categoryFilter === 'template') return agents.filter((a) => CHATBOT_TEMPLATES.some((t) => t.name === a.name));
    return agents.filter((a) => !CHATBOT_TEMPLATES.some((t) => t.name === a.name));
  }, [agents, categoryFilter]);

  return (
    <div className="flex-1 min-h-0 overflow-y-auto p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h2 className="text-xl font-bold">AI Agents</h2>
            <p className="text-sm text-muted-foreground">Create reusable AI agents for any task.</p>
          </div>
          <Dialog
            open={open}
            onOpenChange={(v) => { setOpen(v); if (!v) resetDialog(); }}
          >
            <DialogTrigger asChild>
              <Button className="bg-bh hover:bg-bh/90 text-bh-foreground">
                <Plus className="w-4 h-4 mr-2" />New Agent
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle>{dialogStep === 'template' ? 'Choose a Template' : 'Create AI Agent'}</DialogTitle>
              </DialogHeader>

              {/* Wizard Step Indicator */}
              {dialogStep === 'custom' && (
                <div className="flex items-center justify-center gap-0 py-2">
                  {['Basic Info', 'Configuration', 'Preview'].map((step, idx) => {
                    const stepNum = idx + 1;
                    const isCompleted = wizardStep > stepNum;
                    const isActive = wizardStep === stepNum;
                    return (
                      <div key={step} className="flex items-center">
                        <div className="flex flex-col items-center">
                          <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-medium transition-colors ${
                            isActive ? 'bg-bh text-bh-foreground' : isCompleted ? 'bg-bh/20 text-bh' : 'bg-muted text-muted-foreground'
                          }`}>
                            {isCompleted ? <Check className="w-3.5 h-3.5" /> : stepNum}
                          </div>
                          <span className={`text-[10px] mt-1 ${isActive ? 'text-bh font-medium' : 'text-muted-foreground'}`}>{step}</span>
                        </div>
                        {idx < 2 && (
                          <div className={`w-12 h-0.5 mx-1 mb-4 ${wizardStep > stepNum ? 'bg-bh/40' : 'bg-muted'}`} />
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {dialogStep === 'template' ? (
                <div className="space-y-3 mt-2">
                  {CHATBOT_TEMPLATES.map((t) => {
                    const TIcon = TEMPLATE_ICONS[t.id] || Bot;
                    return (
                      <motion.button
                        key={t.id}
                        whileHover={{ scale: 1.01 }}
                        whileTap={{ scale: 0.99 }}
                        className="w-full p-3 rounded-xl border border-border/50 hover:border-bh/40 transition-colors text-left group flex items-center gap-4"
                        onClick={() => handleTemplateSelect(t)}
                      >
                        <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: t.avatarColor + '15' }}>
                          <TIcon className="w-5 h-5" style={{ color: t.avatarColor }} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <h3 className="font-semibold text-sm">{t.name}</h3>
                          <p className="text-xs text-muted-foreground line-clamp-1">{t.description}</p>
                        </div>
                        <Badge variant="secondary" className="text-[10px] shrink-0">{t.model.split('/').pop()}</Badge>
                        <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-bh transition-colors shrink-0" />
                      </motion.button>
                    );
                  })}
                  <Separator />
                  <Button variant="outline" className="w-full" onClick={() => { setDialogStep('custom'); setName(''); setDescription(''); setInstructions(''); }}>
                    <Sparkles className="w-4 h-4 mr-2" />
                    Start from scratch
                  </Button>
                </div>
              ) : (
                <div className="space-y-4 mt-2">
                  <Button variant="ghost" size="sm" onClick={() => setDialogStep('template')} className="-ml-2">
                    <ChevronRight className="w-4 h-4 mr-1 rotate-180" />Back to templates
                  </Button>
                  {selectedTemplate && (
                    <Badge variant="outline" className="text-xs">Based on: {selectedTemplate.name}</Badge>
                  )}
                  <div className="space-y-2">
                    <Label>Name</Label>
                    <Input placeholder="e.g. Marketing Agent" value={name} onChange={(e) => { setName(e.target.value); setWizardStep(1); }} />
                  </div>
                  <div className="space-y-2">
                    <Label>Description</Label>
                    <Input placeholder="What this agent does" value={description} onChange={(e) => { setDescription(e.target.value); setWizardStep(1); }} />
                  </div>
                  <div className="space-y-2">
                    <Label>Instructions</Label>
                    <Textarea placeholder="System instructions for the agent..." value={instructions} onChange={(e) => { setInstructions(e.target.value); setWizardStep(2); }} rows={4} />
                  </div>
                  <div className="space-y-2">
                    <Label>Model</Label>
                    <Select value={model} onValueChange={(v) => { setModel(v); setWizardStep(2); }}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>{AI_MODELS.map((m) => (<SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>))}</SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Temperature: {temperature}</Label>
                    <Slider value={[temperature]} onValueChange={([v]) => { setTemperature(v); setWizardStep(2); }} min={0} max={2} step={0.1} />
                  </div>
                  <Button onClick={() => { setWizardStep(3); createAgent(); }} disabled={creating || !name.trim()} className="w-full bg-bh hover:bg-bh/90 text-bh-foreground">
                    {creating ? 'Creating...' : 'Create Agent'}
                  </Button>
                </div>
              )}
            </DialogContent>
          </Dialog>
        </div>

        {/* Category Tabs */}
        <Tabs value={categoryFilter} onValueChange={(v) => setCategoryFilter(v as CategoryFilter)}>
          <TabsList>
            <TabsTrigger value="all" className="gap-1.5">
              <LayoutGrid className="w-3.5 h-3.5" />
              All
              <Badge variant="secondary" className="ml-1 text-[10px] px-1.5">{agents.length}</Badge>
            </TabsTrigger>
            <TabsTrigger value="custom" className="gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              Custom
            </TabsTrigger>
            <TabsTrigger value="template" className="gap-1.5">
              <Zap className="w-3.5 h-3.5" />
              Template
            </TabsTrigger>
          </TabsList>
        </Tabs>

        {/* Empty State */}
        {filteredAgents.length === 0 ? (
          <div className="text-center py-16">
            <Bot className="w-12 h-12 text-muted-foreground/30 mx-auto mb-3" />
            <h3 className="font-medium">
              {categoryFilter === 'all' ? 'No agents yet' : categoryFilter === 'custom' ? 'No custom agents' : 'No template agents'}
            </h3>
            <p className="text-sm text-muted-foreground mt-1">
              {categoryFilter === 'all' ? 'Create your first AI agent or start from a template.' : 'Create one from the New Agent dialog.'}
            </p>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredAgents.map((agent, i) => {
              const stats = MOCK_STATS[agent.id] || MOCK_STATS.default;
              const template = CHATBOT_TEMPLATES.find((t) => t.name === agent.name);
              const agentColor = template?.avatarColor || '#8b5cf6';
              const status = agentStatuses[agent.id] || 'active' as AgentStatus;
              return (
                <motion.div key={agent.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}>
                  <Card className="border-border/50 hover:border-border transition-colors group">
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between mb-3">
                        <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ backgroundColor: agentColor + '15' }}>
                          <Bot className="w-5 h-5" style={{ color: agentColor }} />
                        </div>
                        <div className="flex items-center gap-1.5">
                          <div className={`w-2.5 h-2.5 rounded-full ${getStatusColor(status)} shrink-0`} title={status} />
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <button className="p-1 rounded hover:bg-accent opacity-0 group-hover:opacity-100 transition-opacity" aria-label="Agent options">
                                <MoreHorizontal className="w-4 h-4" />
                              </button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={() => { setTryAgent(agent); setTryChatMessages([]); setTryChatInput(''); }}>
                                <Send className="w-4 h-4 mr-2" />Chat
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => duplicateAgent(agent)}>
                                <Copy className="w-4 h-4 mr-2" />Duplicate
                              </DropdownMenuItem>
                              <DropdownMenuItem className="text-destructive" onClick={() => deleteAgent(agent.id)}>
                                <Trash2 className="w-4 h-4 mr-2" />Delete
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </div>
                      <h3 className="font-semibold text-sm mb-1">{agent.name}</h3>
                      <div className="flex items-center gap-1.5 mb-1">
                        {template && (
                          <Badge variant="outline" className="text-[9px] px-1.5 py-0 border-bh/20 text-bh">Template</Badge>
                        )}
                        {!template && (
                          <Badge variant="outline" className="text-[9px] px-1.5 py-0">Custom</Badge>
                        )}
                      </div>
                      {agent.description && (
                        <p className="text-xs text-muted-foreground line-clamp-2 mb-2">{agent.description}</p>
                      )}
                      <div className="flex flex-wrap gap-1 mb-2">
                        {AGENT_CAPABILITIES[i % AGENT_CAPABILITIES.length].map((cap) => (
                          <span key={cap} className="text-[10px] rounded-full bg-muted px-2 py-0.5 text-muted-foreground">{cap}</span>
                        ))}
                      </div>
                      <div className="flex items-center gap-3 text-[10px] text-muted-foreground mb-2">
                        <span className="flex items-center gap-1"><Clock className="w-3 h-3" />Created {stats.createdDaysAgo} days ago</span>
                        <span className="flex items-center gap-1"><Zap className="w-3 h-3" />Used {stats.usedTimes} times</span>
                      </div>
                      <div className="flex items-center gap-3 text-[10px] text-muted-foreground mb-3">
                        <span className="flex items-center gap-1"><MessageSquare className="w-3 h-3" />{stats.messages} messages</span>
                        <span className="flex items-center gap-1"><Zap className="w-3 h-3" />avg {stats.avgResponse}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className="text-[10px]">{agent.model.split('/').pop()}</Badge>
                          <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                            <Clock className="w-2.5 h-2.5" />{stats.lastUsed}
                          </span>
                        </div>
                        <Button size="sm" variant="outline" className="h-7 text-xs gap-1 px-2" onClick={() => { setTryAgent(agent); setTryChatMessages([]); setTryChatInput(''); }}>
                          <Play className="w-3 h-3" />Try
                        </Button>
                          <button
                            onClick={() => toast.info('Deploy is coming soon — embed your chatbot on your website')}
                            className="h-7 text-[11px] bg-bh/10 text-bh hover:bg-bh/20 rounded-md px-2 transition-colors inline-flex items-center gap-1"
                          >
                            <Rocket className="w-3 h-3" />
                            Deploy
                          </button>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              );
            })}
          </div>
        )}

        {/* Inline Try Chat */}
        <AnimatePresence>
          {tryAgent && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              className="fixed bottom-6 right-6 w-[380px] max-w-[calc(100vw-3rem)] rounded-2xl border border-border/50 bg-background shadow-2xl z-50 overflow-hidden"
            >
              <div className="flex items-center gap-3 p-3 border-b bg-gradient-to-r from-bh/5 to-transparent">
                <div className="w-8 h-8 rounded-lg bg-bh/10 flex items-center justify-center">
                  <Bot className="w-4 h-4 text-bh" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-sm truncate">{tryAgent.name}</h3>
                  <p className="text-[10px] text-muted-foreground">{tryAgent.model.split('/').pop()} · Quick Test</p>
                </div>
                <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0" onClick={() => setTryAgent(null)}>
                  <X className="w-3.5 h-3.5" />
                </Button>
              </div>
              <ScrollArea className="h-[300px] p-3">
                <div className="space-y-3">
                  {tryChatMessages.length === 0 && (
                    <div className="text-center py-8">
                      <Bot className="w-8 h-8 text-muted-foreground/30 mx-auto mb-2" />
                      <p className="text-xs text-muted-foreground">Test {tryAgent.name} with a quick message</p>
                    </div>
                  )}
                  {tryChatMessages.map((m, i) => (
                    <div key={i} className={`flex gap-2 ${m.role === 'user' ? 'flex-row-reverse' : ''}`}>
                      <div className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${m.role === 'user' ? 'bg-secondary' : 'bg-bh/10'}`}>
                        {m.role === 'user' ? <span className="text-[10px] font-medium">U</span> : <Bot className="w-3 h-3 text-bh" />}
                      </div>
                      <div className={`rounded-xl px-3 py-2 text-xs max-w-[85%] ${m.role === 'user' ? 'bg-secondary' : 'bg-muted'}`}>{m.content}</div>
                    </div>
                  ))}
                </div>
              </ScrollArea>
              <div className="p-3 border-t">
                <div className="flex gap-2">
                  <Input placeholder="Test message..." value={tryChatInput} onChange={(e) => setTryChatInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && chatWithAgent()} className="h-8 text-xs" />
                  <Button size="icon" className="h-8 w-8 bg-bh hover:bg-bh/90 text-bh-foreground shrink-0" onClick={chatWithAgent} disabled={tryChatting || !tryChatInput.trim()}>
                    {tryChatting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                  </Button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
