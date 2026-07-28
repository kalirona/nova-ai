'use client';

import { useEffect, useState, useRef } from 'react';
import { useAppStore } from '@/lib/store';
import type { KnowledgeBase } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Brain, Upload, Trash2, FileText, Search, Plus, MessageSquare, Loader2, X, Send, Sparkles } from 'lucide-react';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import ReactMarkdown from 'react-markdown';

function authHeaders() { return { 'Content-Type': 'application/json', authorization: `Bearer ${localStorage.getItem('nova_token')}` }; }

export function KnowledgeView() {
  const [items, setItems] = useState<KnowledgeBase[]>([]);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [content, setContent] = useState('');
  const [creating, setCreating] = useState(false);
  const [selectedItem, setSelectedItem] = useState<KnowledgeBase | null>(null);
  const [chatQuery, setChatQuery] = useState('');
  const [chatResponse, setChatResponse] = useState('');
  const [chatting, setChatting] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = () => {
    fetch('/api/knowledge', { headers: authHeaders() }).then((r) => r.json()).then(setItems).catch(() => {});
  };

  useEffect(() => { load(); }, []);

  const create = async () => {
    if (!name.trim()) return;
    setCreating(true);
    try {
      const res = await fetch('/api/knowledge', { method: 'POST', headers: authHeaders(), body: JSON.stringify({ name, content, fileType: 'text' }) });
      if (!res.ok) { toast.error('Failed'); return; }
      toast.success('Added to knowledge base');
      setOpen(false); setName(''); setContent(''); load();
    } catch { toast.error('Failed'); } finally { setCreating(false); }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setName(file.name);
    setContent(text);
  };

  const chatWithKnowledge = async () => {
    if (!chatQuery.trim() || !selectedItem) return;
    setChatting(true);
    setChatResponse('');
    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST', headers: authHeaders(),
        body: JSON.stringify({
          messages: [
            { role: 'system', content: `You are a helpful assistant. Answer questions based on this knowledge base context. If the answer isn't in the context, say so.\n\nContext:\n${selectedItem.content}` },
            { role: 'user', content: chatQuery },
          ],
          model: 'openai/gpt-4o-mini',
        }),
      });
      const data = await res.json();
      setChatResponse(data.content || JSON.stringify(data));
    } catch { setChatResponse('Failed to get response.'); } finally { setChatting(false); }
  };

  const deleteItem = async (id: string) => {
    await fetch(`/api/knowledge/${id}`, { method: 'DELETE', headers: authHeaders() });
    if (selectedItem?.id === id) setSelectedItem(null);
    load();
  };

  if (selectedItem) {
    return (
      <div className="flex-1 flex flex-col lg:flex-row h-screen overflow-hidden">
        <div className="flex-1 overflow-y-auto p-6">
          <Button variant="ghost" size="sm" className="mb-4" onClick={() => { setSelectedItem(null); setChatResponse(''); }}>
            ← Back
          </Button>
          <h3 className="text-lg font-bold mb-2">{selectedItem.name}</h3>
          <Badge variant="outline" className="text-[10px] mb-4">{selectedItem.fileType}</Badge>
          <ScrollArea className="h-[calc(100vh-200px)]">
            <pre className="text-sm text-muted-foreground whitespace-pre-wrap font-sans">{selectedItem.content.slice(0, 5000)}</pre>
          </ScrollArea>
        </div>
        <div className="w-full lg:w-96 border-t lg:border-t-0 lg:border-l border-border flex flex-col">
          <div className="p-4 border-b border-border"><h4 className="text-sm font-semibold flex items-center gap-2"><MessageSquare className="w-4 h-4 text-nova" />Chat with Knowledge</h4></div>
          <ScrollArea className="flex-1 p-4">
            {chatResponse ? (
              <div className="prose-nova text-sm"><ReactMarkdown>{chatResponse}</ReactMarkdown></div>
            ) : (
              <p className="text-sm text-muted-foreground">Ask a question about this knowledge base.</p>
            )}
          </ScrollArea>
          <div className="p-4 border-t border-border flex gap-2">
            <Input placeholder="Ask a question..." value={chatQuery} onChange={(e) => setChatQuery(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && chatWithKnowledge()} />
            <Button size="icon" className="bg-nova hover:bg-nova/90 text-nova-foreground shrink-0" onClick={chatWithKnowledge} disabled={chatting || !chatQuery.trim()}>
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
            <h2 className="text-xl font-bold">Knowledge Base</h2>
            <p className="text-sm text-muted-foreground">Upload documents and chat with your knowledge.</p>
          </div>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button className="bg-nova hover:bg-nova/90 text-nova-foreground"><Plus className="w-4 h-4 mr-2" />Add Knowledge</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Add to Knowledge Base</DialogTitle></DialogHeader>
              <div className="space-y-4 mt-2">
                <div className="space-y-2"><Label>Name</Label><Input placeholder="Knowledge name" value={name} onChange={(e) => setName(e.target.value)} /></div>
                <div className="space-y-2">
                  <Label>Upload File</Label>
                  <Input ref={fileRef} type="file" accept=".txt,.md,.csv,.json" onChange={handleFileUpload} />
                </div>
                <div className="space-y-2"><Label>Or paste content</Label><Textarea placeholder="Paste text content..." value={content} onChange={(e) => setContent(e.target.value)} rows={4} /></div>
                <Button onClick={create} disabled={creating || !name.trim()} className="w-full bg-nova hover:bg-nova/90 text-nova-foreground">
                  {creating ? 'Adding...' : 'Add Knowledge'}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {items.length === 0 ? (
          <div className="text-center py-16">
            <Brain className="w-12 h-12 text-muted-foreground/30 mx-auto mb-3" />
            <h3 className="font-medium">No knowledge yet</h3>
            <p className="text-sm text-muted-foreground mt-1">Upload documents to build your knowledge base.</p>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {items.map((item, i) => (
              <motion.div key={item.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}>
                <Card className="border-border/50 hover:border-border transition-colors cursor-pointer group" onClick={() => setSelectedItem(item)}>
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between mb-2">
                      <FileText className="w-5 h-5 text-nova" />
                      <Button variant="ghost" size="icon" className="w-7 h-7 opacity-0 group-hover:opacity-100 transition-opacity" onClick={(e) => { e.stopPropagation(); deleteItem(item.id); }}>
                        <Trash2 className="w-3.5 h-3.5 text-destructive" />
                      </Button>
                    </div>
                    <h3 className="font-semibold text-sm mb-1 truncate">{item.name}</h3>
                    <Badge variant="outline" className="text-[10px]">{item.fileType}</Badge>
                    {item.fileSize && <p className="text-[11px] text-muted-foreground mt-2">{(item.fileSize / 1024).toFixed(1)} KB</p>}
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