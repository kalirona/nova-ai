'use client';

import { useEffect, useState } from 'react';
import { useAppStore } from '@/lib/store';
import { DOCUMENT_TYPES } from '@/lib/types';
import type { Document } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Plus, FileText, Trash2, Download, Sparkles, Loader2, MoreHorizontal } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import ReactMarkdown from 'react-markdown';

function authHeaders() { return { 'Content-Type': 'application/json', authorization: `Bearer ${localStorage.getItem('nova_token')}` }; }

export function DocumentsView() {
  const [docs, setDocs] = useState<Document[]>([]);
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [type, setType] = useState('article');
  const [prompt, setPrompt] = useState('');
  const [generating, setGenerating] = useState(false);
  const [selectedDoc, setSelectedDoc] = useState<Document | null>(null);
  const [editing, setEditing] = useState(false);

  const loadDocs = () => {
    fetch('/api/documents', { headers: authHeaders() }).then((r) => r.json()).then(setDocs).catch(() => {});
  };

  useEffect(() => { loadDocs(); }, []);

  const generateDocument = async () => {
    if (!title.trim()) return;
    setGenerating(true);
    try {
      const res = await fetch('/api/documents', {
        method: 'POST', headers: authHeaders(),
        body: JSON.stringify({ title, type }),
      });
      if (!res.ok) { toast.error('Failed to create'); return; }
      const doc = await res.json();
      setSelectedDoc(doc);

      const userPrompt = prompt || `Write a professional ${type} titled "${title}"`;
      const aiRes = await fetch('/api/ai/chat', {
        method: 'POST', headers: authHeaders(),
        body: JSON.stringify({
          messages: [
            { role: 'system', content: `You are a professional writer. Write a ${type}. Use proper formatting with headers, bullet points, and structure. Output in markdown.` },
            { role: 'user', content: userPrompt },
          ],
          model: 'openai/gpt-4o-mini',
        }),
      });
      if (!aiRes.ok) { toast.error('Failed to generate'); return; }
      const data = await aiRes.json();
      const content = data.content || JSON.stringify(data);
      const updated = await fetch(`/api/documents/${doc.id}`, {
        method: 'PUT', headers: authHeaders(), body: JSON.stringify({ content, status: 'completed' }),
      }).then((r) => r.json());

      setSelectedDoc(updated);
      loadDocs();
      setOpen(false); setTitle(''); setPrompt('');
      toast.success('Document generated!');
    } catch (e) {
      console.error(e);
      toast.error('Failed to generate');
    } finally { setGenerating(false); }
  };

  const saveDoc = async () => {
    if (!selectedDoc) return;
    const updated = await fetch(`/api/documents/${selectedDoc.id}`, {
      method: 'PUT', headers: authHeaders(), body: JSON.stringify({ content: selectedDoc.content }),
    }).then((r) => r.json());
    setSelectedDoc(updated);
    setEditing(false);
    loadDocs();
    toast.success('Saved!');
  };

  const deleteDoc = async (id: string) => {
    await fetch(`/api/documents/${id}`, { method: 'DELETE', headers: authHeaders() });
    if (selectedDoc?.id === id) { setSelectedDoc(null); }
    loadDocs();
    toast.success('Deleted');
  };

  if (selectedDoc) {
    return (
      <div className="flex-1 flex flex-col h-screen overflow-hidden">
        <div className="h-12 border-b border-border flex items-center justify-between px-4 shrink-0">
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={() => { setSelectedDoc(null); setEditing(false); }}>
              ← Back
            </Button>
            <span className="text-sm font-medium">{selectedDoc.title}</span>
            <Badge variant="outline" className="text-[10px]">{selectedDoc.type}</Badge>
          </div>
          <div className="flex items-center gap-2">
            {editing ? (
              <Button size="sm" className="bg-nova hover:bg-nova/90 text-nova-foreground" onClick={saveDoc}>Save</Button>
            ) : (
              <Button size="sm" variant="outline" onClick={() => setEditing(true)}>Edit</Button>
            )}
          </div>
        </div>
        <ScrollArea className="flex-1 p-6">
          <div className="max-w-3xl mx-auto">
            {editing ? (
              <Textarea
                value={selectedDoc.content}
                onChange={(e) => setSelectedDoc({ ...selectedDoc, content: e.target.value })}
                className="min-h-[500px] font-mono text-sm"
              />
            ) : (
              <div className="prose-nova">{selectedDoc.content ? <ReactMarkdown>{selectedDoc.content}</ReactMarkdown> : <p className="text-muted-foreground">Empty document</p>}</div>
            )}
          </div>
        </ScrollArea>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold">Documents</h2>
            <p className="text-sm text-muted-foreground">AI-powered document generation.</p>
          </div>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button className="bg-nova hover:bg-nova/90 text-nova-foreground"><Sparkles className="w-4 h-4 mr-2" />Generate</Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader><DialogTitle>Generate Document</DialogTitle></DialogHeader>
              <div className="space-y-4 mt-2">
                <div className="space-y-2"><Label>Title</Label><Input placeholder="Document title" value={title} onChange={(e) => setTitle(e.target.value)} /></div>
                <div className="space-y-2">
                  <Label>Type</Label>
                  <Select value={type} onValueChange={setType}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {DOCUMENT_TYPES.map((t) => (<SelectItem key={t.id} value={t.id}>{t.label}</SelectItem>))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2"><Label>Custom Prompt (optional)</Label><Textarea placeholder="Describe what you want..." value={prompt} onChange={(e) => setPrompt(e.target.value)} rows={3} /></div>
                <Button onClick={generateDocument} disabled={generating || !title.trim()} className="w-full bg-nova hover:bg-nova/90 text-nova-foreground">
                  {generating ? <><Loader2 className="w-4 h-4 animate-spin mr-2" />Generating...</> : <><Sparkles className="w-4 h-4 mr-2" />Generate</>}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {docs.length === 0 ? (
          <div className="text-center py-16">
            <FileText className="w-12 h-12 text-muted-foreground/30 mx-auto mb-3" />
            <h3 className="font-medium">No documents yet</h3>
            <p className="text-sm text-muted-foreground mt-1">Generate your first document with AI.</p>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {docs.map((doc, i) => (
              <motion.div key={doc.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}>
                <Card className="border-border/50 hover:border-border transition-colors cursor-pointer group" onClick={() => setSelectedDoc(doc)}>
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between mb-2">
                      <FileText className="w-5 h-5 text-nova" />
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                          <button className="p-1 rounded hover:bg-accent opacity-0 group-hover:opacity-100 transition-opacity"><MoreHorizontal className="w-4 h-4" /></button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem className="text-destructive" onClick={(e) => { e.stopPropagation(); deleteDoc(doc.id); }}><Trash2 className="w-4 h-4 mr-2" />Delete</DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                    <h3 className="font-semibold text-sm mb-1 truncate">{doc.title}</h3>
                    <Badge variant="outline" className="text-[10px]">{doc.type}</Badge>
                    <p className="text-[11px] text-muted-foreground mt-2">{new Date(doc.updatedAt).toLocaleDateString()}</p>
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