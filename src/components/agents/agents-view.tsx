'use client';

import { useEffect, useState } from 'react';
import { useAppStore } from '@/lib/store';
import { AI_MODELS } from '@/lib/types';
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
import { Bot, Plus, Trash2, Settings, Loader2, Send, Sparkles, MoreHorizontal } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { ScrollArea } from '@/components/ui/scroll-area';

function authHeaders() { return { 'Content-Type': 'application/json', authorization: `Bearer ${localStorage.getItem('nova_token')}` }; }

export function AgentsView() {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [instructions, setInstructions] = useState('');
  const [model, setModel] = useState('openai/gpt-4o-mini');
  const [temperature, setTemperature] = useState(0.7);
  const [creating, setCreating] = useState(false);
  const [chatAgent, setChatAgent] = useState<Agent | null>(null);
  const [chatInput, setChatInput] = useState('');
  const [chatMessages, setChatMessages] = useState<Array<{ role: string; content: string }>>([]);
  const [chatting, setChatting] = useState(false);

  const load = () => { fetch('/api/agents', { headers: authHeaders() }).then((r) => r.json()).then(setAgents).catch(() => {}); };
  useEffect(() => { load(); }, []);

  const createAgent = async () => {
    if (!name.trim()) return;
    setCreating(true);
    try {
      const res = await fetch('/api/agents', { method: 'POST', headers: authHeaders(), body: JSON.stringify({ name, description, instructions, model, temperature }) });
      if (!res.ok) { toast.error('Failed'); return; }
      toast.success('Agent created!');
      setOpen(false); setName(''); setDescription(''); setInstructions(''); load();
    } catch { toast.error('Failed'); } finally { setCreating(false); }
  };

  const deleteAgent = async (id: string) => {
    await fetch(`/api/agents/${id}`, { method: 'DELETE', headers: authHeaders() });
    load();
    toast.success('Deleted');
  };

  const chatWithAgent = async () => {
    if (!chatInput.trim() || !chatAgent) return;
    const userMsg = chatInput.trim();
    setChatInput('');
    setChatMessages((prev) => [...prev, { role: 'user', content: userMsg }]);
    setChatting(true);

    try {
      const { llmChat } = await import('z-ai-web-dev-sdk');
      const msgs = [...chatMessages, { role: 'user', content: userMsg }];
      const result = await llmChat({
        model: chatAgent.model,
        messages: [
          { role: 'system', content: chatAgent.instructions || 'You are a helpful assistant.' },
          ...msgs,
        ],
        stream: false,
      });
      setChatMessages((prev) => [...prev, { role: 'assistant', content: typeof result === 'string' ? result : JSON.stringify(result) }]);
    } catch { setChatMessages((prev) => [...prev, { role: 'assistant', content: 'Failed to get response.' }]); }
    finally { setChatting(false); }
  };

  if (chatAgent) {
    return (
      <div className="flex-1 flex flex-col h-screen overflow-hidden">
        <div className="h-12 border-b border-border flex items-center gap-3 px-4 shrink-0">
          <Button variant="ghost" size="sm" onClick={() => { setChatAgent(null); setChatMessages([]); }}>← Back</Button>
          <Bot className="w-4 h-4 text-nova" />
          <span className="text-sm font-medium">{chatAgent.name}</span>
          <Badge variant="outline" className="text-[10px]">{chatAgent.model.split('/').pop()}</Badge>
        </div>
        <ScrollArea className="flex-1 p-6">
          <div className="max-w-3xl mx-auto space-y-4">
            {chatMessages.length === 0 && (
              <div className="text-center py-12">
                <Bot className="w-10 h-10 text-muted-foreground/30 mx-auto mb-2" />
                <p className="text-sm text-muted-foreground">Chat with {chatAgent.name}</p>
              </div>
            )}
            {chatMessages.map((m, i) => (
              <div key={i} className={`flex gap-3 ${m.role === 'user' ? 'flex-row-reverse' : ''}`}>
                <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${m.role === 'user' ? 'bg-secondary' : 'bg-nova/10'}`}>
                  {m.role === 'user' ? <span className="text-xs font-medium">U</span> : <Bot className="w-4 h-4 text-nova" />}
                </div>
                <div className={`rounded-2xl px-4 py-2.5 text-sm max-w-[80%] ${m.role === 'user' ? 'bg-secondary' : 'bg-muted'}`}>{m.content}</div>
              </div>
            ))}
          </div>
        </ScrollArea>
        <div className="border-t border-border p-4">
          <div className="max-w-3xl mx-auto flex gap-2">
            <Input placeholder="Message agent..." value={chatInput} onChange={(e) => setChatInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && chatWithAgent()} />
            <Button size="icon" className="bg-nova hover:bg-nova/90 text-nova-foreground shrink-0" onClick={chatWithAgent} disabled={chatting || !chatInput.trim()}>
              {chatting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold">AI Agents</h2>
            <p className="text-sm text-muted-foreground">Create reusable AI agents for any task.</p>
          </div>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button className="bg-nova hover:bg-nova/90 text-nova-foreground"><Plus className="w-4 h-4 mr-2" />New Agent</Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader><DialogTitle>Create AI Agent</DialogTitle></DialogHeader>
              <div className="space-y-4 mt-2">
                <div className="space-y-2"><Label>Name</Label><Input placeholder="e.g. Marketing Agent" value={name} onChange={(e) => setName(e.target.value)} /></div>
                <div className="space-y-2"><Label>Description</Label><Input placeholder="What this agent does" value={description} onChange={(e) => setDescription(e.target.value)} /></div>
                <div className="space-y-2"><Label>Instructions</Label><Textarea placeholder="System instructions for the agent..." value={instructions} onChange={(e) => setInstructions(e.target.value)} rows={4} /></div>
                <div className="space-y-2">
                  <Label>Model</Label>
                  <Select value={model} onValueChange={setModel}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{AI_MODELS.map((m) => (<SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>))}</SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Temperature: {temperature}</Label>
                  <Slider value={[temperature]} onValueChange={([v]) => setTemperature(v)} min={0} max={2} step={0.1} />
                </div>
                <Button onClick={createAgent} disabled={creating || !name.trim()} className="w-full bg-nova hover:bg-nova/90 text-nova-foreground">
                  {creating ? 'Creating...' : 'Create Agent'}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {agents.length === 0 ? (
          <div className="text-center py-16">
            <Bot className="w-12 h-12 text-muted-foreground/30 mx-auto mb-3" />
            <h3 className="font-medium">No agents yet</h3>
            <p className="text-sm text-muted-foreground mt-1">Create your first AI agent.</p>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {agents.map((agent, i) => (
              <motion.div key={agent.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}>
                <Card className="border-border/50 hover:border-border transition-colors group">
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between mb-2">
                      <div className="w-10 h-10 rounded-xl bg-nova/10 flex items-center justify-center"><Bot className="w-5 h-5 text-nova" /></div>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <button className="p-1 rounded hover:bg-accent opacity-0 group-hover:opacity-100 transition-opacity"><MoreHorizontal className="w-4 h-4" /></button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => setChatAgent(agent)}><Send className="w-4 h-4 mr-2" />Chat</DropdownMenuItem>
                          <DropdownMenuItem className="text-destructive" onClick={() => deleteAgent(agent.id)}><Trash2 className="w-4 h-4 mr-2" />Delete</DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                    <h3 className="font-semibold text-sm mb-1">{agent.name}</h3>
                    {agent.description && <p className="text-xs text-muted-foreground line-clamp-2 mb-2">{agent.description}</p>}
                    <Badge variant="outline" className="text-[10px]">{agent.model.split('/').pop()}</Badge>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}