'use client';

import { useEffect, useState, useRef, useCallback, type DragEvent } from 'react';
import { useAppStore } from '@/lib/store';
import type { KnowledgeBase } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Brain, Upload, Trash2, FileText, Plus, MessageSquare, Loader2, X, Send, Sparkles, FileSpreadsheet, FileType, FileCode, Network, Search, Lightbulb, Database, Clock, FileStack } from 'lucide-react';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import ReactMarkdown from 'react-markdown';

function authHeaders() { return { 'Content-Type': 'application/json', authorization: `Bearer ${localStorage.getItem('nova_token')}` }; }

const FILE_TYPE_CONFIG: Record<string, { icon: typeof FileText; color: string; label: string }> = {
  pdf: { icon: FileType, color: 'text-red-500', label: 'PDF' },
  txt: { icon: FileText, color: 'text-nova', label: 'TXT' },
  md: { icon: FileCode, color: 'text-purple-500', label: 'MD' },
  csv: { icon: FileSpreadsheet, color: 'text-emerald-500', label: 'CSV' },
  json: { icon: FileCode, color: 'text-amber-500', label: 'JSON' },
};

function getFileTypeInfo(fileType: string) {
  return FILE_TYPE_CONFIG[fileType.toLowerCase()] || { icon: FileText, color: 'text-muted-foreground', label: fileType.toUpperCase() };
}

const CONTEXT_SUGGESTIONS = [
  { label: 'Summarize the key points', prompt: 'Summarize the key points of this document' },
  { label: 'What are the main topics?', prompt: 'What are the main topics covered in this knowledge base?' },
  { label: 'Extract important facts', prompt: 'Extract all the important facts and data points' },
  { label: 'Find contradictions', prompt: 'Are there any contradictions or inconsistencies in the content?' },
];

// Knowledge Graph mock data
const GRAPH_NODES = [
  { id: '1', x: 150, y: 80, label: 'Core API', size: 28 },
  { id: '2', x: 80, y: 180, label: 'Auth', size: 22 },
  { id: '3', x: 240, y: 160, label: 'Database', size: 24 },
  { id: '4', x: 60, y: 300, label: 'OAuth', size: 16 },
  { id: '5', x: 160, y: 310, label: 'JWT', size: 16 },
  { id: '6', x: 300, y: 80, label: 'Models', size: 20 },
  { id: '7', x: 340, y: 200, label: 'ORM', size: 18 },
  { id: '8', x: 260, y: 300, label: 'Migrations', size: 16 },
  { id: '9', x: 130, y: 40, label: 'Routes', size: 18 },
  { id: '10', x: 50, y: 100, label: 'Middleware', size: 14 },
];

const GRAPH_EDGES = [
  { from: '1', to: '2' }, { from: '1', to: '3' }, { from: '1', to: '9' },
  { from: '2', to: '4' }, { from: '2', to: '5' }, { from: '3', to: '7' },
  { from: '3', to: '8' }, { from: '1', to: '6' }, { from: '6', to: '7' },
  { from: '9', to: '10' }, { from: '1', to: '10' }, { from: '7', to: '8' },
];

function KnowledgeGraphPlaceholder() {
  return (
    <div className="relative w-full h-[280px] bg-muted/30 rounded-lg border border-dashed overflow-hidden">
      <svg width="100%" height="100%" viewBox="0 0 400 360" className="opacity-80">
        {/* Edges */}
        {GRAPH_EDGES.map((edge, i) => {
          const from = GRAPH_NODES.find(n => n.id === edge.from)!;
          const to = GRAPH_NODES.find(n => n.id === edge.to)!;
          return (
            <line key={i} x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke="currentColor" className="text-nova/20" strokeWidth="1.5" />
          );
        })}
        {/* Nodes */}
        {GRAPH_NODES.map((node) => (
          <g key={node.id}>
            <circle cx={node.x} cy={node.y} r={node.size / 2} fill="currentColor" className="text-nova/15" stroke="currentColor" strokeWidth="1.5" />
            <text x={node.x} y={node.y + 1} textAnchor="middle" dominantBaseline="central" className="fill-current text-[9px] font-medium text-foreground" fontSize="9">
              {node.label}
            </text>
          </g>
        ))}
      </svg>
      <div className="absolute bottom-3 left-0 right-0 flex justify-center">
        <Badge variant="outline" className="text-[10px] bg-background/80 backdrop-blur-sm">
          <Network className="w-3 h-3 mr-1" />
          Knowledge Graph — {GRAPH_NODES.length} entities, {GRAPH_EDGES.length} relations
        </Badge>
      </div>
    </div>
  );
}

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
  const [chatHistory, setChatHistory] = useState<{ role: 'user' | 'assistant'; content: string }[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Floating chat panel state
  const [floatingChatOpen, setFloatingChatOpen] = useState(false);
  const [floatingChatQuery, setFloatingChatQuery] = useState('');
  const [floatingChatResponse, setFloatingChatResponse] = useState('');
  const [floatingChatting, setFloatingChatting] = useState(false);
  const [floatingChatHistory, setFloatingChatHistory] = useState<{ role: 'user' | 'assistant'; content: string }[]>([]);

  const fileRef = useRef<HTMLInputElement>(null);
  const dragCounter = useRef(0);

  const load = () => {
    fetch('/api/knowledge', { headers: authHeaders() }).then((r) => r.json()).then(setItems).catch(() => {});
  };

  useEffect(() => { load(); }, []);

  // Filter items by search query
  const filteredItems = searchQuery.trim()
    ? items.filter((item) => item.name.toLowerCase().includes(searchQuery.toLowerCase()))
    : items;

  // Stats: total documents across all knowledge bases, last updated
  const totalDocs = items.length;
  const lastUpdated = items.length > 0
    ? new Date(Math.max(...items.map((i) => new Date(i.updatedAt).getTime()))).toLocaleDateString()
    : 'N/A';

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
    const ext = file.name.split('.').pop()?.toLowerCase() || 'txt';
    toast.success(`File "${file.name}" loaded (${(file.size / 1024).toFixed(1)} KB)`);
  };

  const handleDragEnter = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current++;
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current--;
    if (dragCounter.current === 0) setIsDragging(false);
  }, []);

  const handleDragOver = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const handleDrop = useCallback(async (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    dragCounter.current = 0;

    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    const text = await file.text();
    setName(file.name);
    setContent(text);
    const ext = file.name.split('.').pop()?.toLowerCase() || 'txt';
    if (['pdf', 'txt', 'md', 'csv', 'json'].includes(ext)) {
      toast.success(`File "${file.name}" loaded successfully`);
      setOpen(true);
    } else {
      toast.error(`Unsupported file type: .${ext}. Use PDF, TXT, MD, CSV, or JSON.`);
    }
  }, []);

  const chatWithKnowledge = async (query?: string) => {
    const q = query || chatQuery;
    if (!q.trim() || !selectedItem) return;
    setChatting(true);
    setChatQuery('');
    setChatResponse('');
    const newHistory = [...chatHistory, { role: 'user' as const, content: q }];
    setChatHistory(newHistory);
    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST', headers: authHeaders(),
        body: JSON.stringify({
          messages: [
            { role: 'system', content: `You are a helpful assistant. Answer questions based on this knowledge base context. If the answer isn't in the context, say so.\n\nContext:\n${selectedItem.content}` },
            ...newHistory.slice(-6),
          ],
          model: 'openai/gpt-4o-mini',
        }),
      });
      const data = await res.json();
      const response = data.content || JSON.stringify(data);
      setChatResponse(response);
      setChatHistory(prev => [...prev, { role: 'assistant' as const, content: response }]);
    } catch { setChatResponse('Failed to get response.'); } finally { setChatting(false); }
  };

  // Floating chat with knowledge
  const floatingChatSend = async () => {
    const q = floatingChatQuery.trim();
    if (!q) return;
    setFloatingChatting(true);
    const newHistory = [...floatingChatHistory, { role: 'user' as const, content: q }];
    setFloatingChatHistory(newHistory);
    setFloatingChatQuery('');

    // Simulate a brief delay for mock response
    setTimeout(() => {
      const topic = q.toLowerCase().includes('topic') ? q : q.split(' ').slice(0, 5).join(' ');
      const knowledgeNames = items.map((i) => i.name);
      const mockResponse = knowledgeNames.length > 0
        ? `Based on your knowledge base, I found relevant information about "${topic}" in your documents: ${knowledgeNames.slice(0, 3).join(', ')}. These sources contain key data points that relate to your query. Would you like me to elaborate on any specific aspect?`
        : `I don't have any knowledge bases to search yet. Upload some documents to start building your knowledge.`;
      setFloatingChatResponse(mockResponse);
      setFloatingChatHistory(prev => [...prev, { role: 'assistant' as const, content: mockResponse }]);
      setFloatingChatting(false);
    }, 1000);
  };

  const deleteItem = async (id: string) => {
    await fetch(`/api/knowledge/${id}`, { method: 'DELETE', headers: authHeaders() });
    if (selectedItem?.id === id) setSelectedItem(null);
    load();
  };

  if (selectedItem) {
    const fileTypeInfo = getFileTypeInfo(selectedItem.fileType);
    const FileIcon = fileTypeInfo.icon;
    return (
      <div className="flex-1 flex flex-col lg:flex-row h-screen overflow-hidden">
        <div className="flex-1 min-h-0 overflow-y-auto p-6">
          <Button variant="ghost" size="sm" className="mb-4" onClick={() => { setSelectedItem(null); setChatResponse(''); setChatHistory([]); }}>
            ← Back
          </Button>
          <div className="flex items-center gap-3 mb-4">
            <div className={`w-10 h-10 rounded-lg flex items-center justify-center bg-muted`}>
              <FileIcon className={`w-5 h-5 ${fileTypeInfo.color}`} />
            </div>
            <div>
              <h3 className="text-lg font-bold">{selectedItem.name}</h3>
              <div className="flex items-center gap-2 mt-0.5">
                <Badge variant="outline" className="text-[10px]">{selectedItem.fileType}</Badge>
                {selectedItem.fileSize && <span className="text-[11px] text-muted-foreground">{(selectedItem.fileSize / 1024).toFixed(1)} KB</span>}
                <span className="text-[11px] text-muted-foreground">· {new Date(selectedItem.updatedAt).toLocaleDateString()}</span>
              </div>
            </div>
          </div>

          {/* Knowledge Graph */}
          <div className="mb-6">
            <h4 className="text-sm font-semibold mb-2 flex items-center gap-2">
              <Network className="w-4 h-4 text-nova" />
              Knowledge Graph
            </h4>
            <KnowledgeGraphPlaceholder />
          </div>

          <Separator className="my-4" />

          <h4 className="text-sm font-semibold mb-2">Content Preview</h4>
          <ScrollArea className="h-[calc(100vh-520px)]">
            <pre className="text-sm text-muted-foreground whitespace-pre-wrap font-sans">{selectedItem.content.slice(0, 5000)}</pre>
          </ScrollArea>
        </div>

        {/* Chat Panel */}
        <div className="w-full lg:w-[420px] border-t lg:border-t-0 lg:border-l border-border flex flex-col">
          <div className="p-4 border-b border-border">
            <h4 className="text-sm font-semibold flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-nova" />
              Chat with Knowledge
            </h4>
            <p className="text-[11px] text-muted-foreground mt-0.5">Ask questions about this document</p>
          </div>

          <ScrollArea className="flex-1 p-4">
            {/* Chat history */}
            <div className="space-y-4">
              {chatHistory.map((msg, i) => (
                <div key={i} className={`${msg.role === 'user' ? 'ml-auto max-w-[85%]' : 'max-w-[90%]'}`}>
                  <div className={`rounded-lg px-3 py-2 text-sm ${
                    msg.role === 'user'
                      ? 'bg-nova text-nova-foreground ml-auto'
                      : 'bg-muted'
                  }`}>
                    {msg.role === 'assistant' ? <ReactMarkdown>{msg.content}</ReactMarkdown> : msg.content}
                  </div>
                </div>
              ))}
              {chatting && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Thinking...</span>
                </div>
              )}
              {chatHistory.length === 0 && !chatting && (
                <div className="space-y-3">
                  <p className="text-sm text-muted-foreground">Ask a question about this knowledge base.</p>
                  <div className="space-y-2">
                    <p className="text-[11px] text-muted-foreground font-medium flex items-center gap-1">
                      <Lightbulb className="w-3 h-3" />
                      Suggested questions
                    </p>
                    {CONTEXT_SUGGESTIONS.map((s, i) => (
                      <button
                        key={i}
                        className="block w-full text-left text-xs bg-muted/50 hover:bg-muted rounded-md px-3 py-2 transition-colors"
                        onClick={() => chatWithKnowledge(s.prompt)}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </ScrollArea>

          <div className="p-4 border-t border-border flex gap-2">
            <Input
              placeholder="Ask a question..."
              value={chatQuery}
              onChange={(e) => setChatQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && chatWithKnowledge()}
              className="flex-1"
            />
            <Button size="icon" className="bg-nova hover:bg-nova/90 text-nova-foreground shrink-0" onClick={() => chatWithKnowledge()} disabled={chatting || !chatQuery.trim()}>
              {chatting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="flex-1 min-h-0 overflow-y-auto p-6"
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
    >
      <AnimatePresence>
        {isDragging && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-nova/10 backdrop-blur-sm flex items-center justify-center pointer-events-none"
          >
            <div className="bg-background border-2 border-dashed border-nova rounded-2xl p-12 flex flex-col items-center gap-4 shadow-2xl">
              <div className="w-16 h-16 rounded-2xl nova-gradient flex items-center justify-center">
                <Upload className="w-8 h-8 text-white" />
              </div>
              <p className="text-lg font-semibold">Drop files here</p>
              <p className="text-sm text-muted-foreground">Supports PDF, TXT, MD, CSV, JSON</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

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
                  <Input ref={fileRef} type="file" accept=".txt,.md,.csv,.json,.pdf" onChange={handleFileUpload} />
                </div>
                <div className="space-y-2"><Label>Or paste content</Label><Textarea placeholder="Paste text content..." value={content} onChange={(e) => setContent(e.target.value)} rows={4} /></div>
                <Button onClick={create} disabled={creating || !name.trim()} className="w-full bg-nova hover:bg-nova/90 text-nova-foreground">
                  {creating ? 'Adding...' : 'Add Knowledge'}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {/* Stats Bar */}
        <div className="flex flex-wrap items-center gap-3">
          <Badge variant="outline" className="text-xs gap-1.5 px-3 py-1.5 bg-muted/50">
            <Database className="w-3.5 h-3.5 text-nova" />
            {totalDocs} {totalDocs === 1 ? 'base' : 'bases'}
          </Badge>
          <Badge variant="outline" className="text-xs gap-1.5 px-3 py-1.5 bg-muted/50">
            <FileStack className="w-3.5 h-3.5 text-nova" />
            {totalDocs} {totalDocs === 1 ? 'document' : 'documents'}
          </Badge>
          <Badge variant="outline" className="text-xs gap-1.5 px-3 py-1.5 bg-muted/50">
            <Clock className="w-3.5 h-3.5 text-nova" />
            Last updated {lastUpdated}
          </Badge>
        </div>

        {/* Drag and Drop Upload Zone */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className={`relative rounded-xl border-2 border-dashed p-8 text-center transition-all cursor-pointer ${
            isDragging
              ? 'border-nova bg-nova/5'
              : 'border-border/50 hover:border-nova/40 hover:bg-muted/30'
          }`}
          onClick={() => fileRef.current?.click()}
        >
          <div className="flex flex-col items-center gap-3">
            <div className={`w-14 h-14 rounded-xl bg-muted flex items-center justify-center ${isDragging ? 'animate-float' : ''}`}>
              <Upload className="w-7 h-7 text-muted-foreground" />
            </div>
            <div>
              <p className="font-medium text-sm">Drag & drop files here or click to browse</p>
              <p className="text-xs text-muted-foreground mt-1">Accepted formats: .txt, .md, .json, .csv</p>
            </div>
            <div className="flex gap-2 mt-1">
              {Object.entries(FILE_TYPE_CONFIG).map(([key, config]) => (
                <Badge key={key} variant="outline" className="text-[10px] gap-1">
                  <config.icon className={`w-3 h-3 ${config.color}`} />
                  {config.label}
                </Badge>
              ))}
            </div>
          </div>
        </motion.div>

        {/* Search / Filter for Knowledge Items */}
        {items.length > 0 && (
          <div className="flex items-center gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search knowledge bases..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>
            <span className="text-xs text-muted-foreground">
              {filteredItems.length} {filteredItems.length === 1 ? 'item' : 'items'}
              {searchQuery.trim() && ` matching "${searchQuery}"`}
            </span>
          </div>
        )}

        {items.length === 0 ? (
          <motion.div 
            initial={{ opacity: 0, y: 10 }} 
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col items-center justify-center py-16 text-center"
          >
            {/* CSS Art - brain-like overlapping circles */}
            <div className="relative w-[120px] h-[120px] mb-6">
              <div className="absolute top-0 left-1/2 -translate-x-1/2 w-20 h-20 rounded-full bg-nova/10 border border-nova/15" />
              <div className="absolute bottom-2 left-4 w-14 h-14 rounded-full bg-nova/5 border border-nova/10" />
              <div className="absolute bottom-2 right-4 w-14 h-14 rounded-full bg-nova/5 border border-nova/10" />
            </div>
            <h3 className="text-lg font-semibold mb-2">Build your knowledge base</h3>
            <p className="text-sm text-muted-foreground max-w-md mb-6">Upload documents to give AI context about your business, products, or research</p>
            <div className="flex flex-wrap justify-center gap-2">
              {['.txt', '.md', '.json', '.csv', '.pdf'].map((ext) => (
                <span key={ext} className="rounded-full bg-muted px-2.5 py-1 text-[11px] text-muted-foreground">{ext}</span>
              ))}
            </div>
          </motion.div>
        ) : filteredItems.length === 0 ? (
          <div className="text-center py-16">
            <Search className="w-12 h-12 text-muted-foreground/30 mx-auto mb-3" />
            <h3 className="font-medium">No results found</h3>
            <p className="text-sm text-muted-foreground mt-1">Try adjusting your search query.</p>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredItems.map((item, i) => {
              const fileTypeInfo = getFileTypeInfo(item.fileType);
              const FileIcon = fileTypeInfo.icon;
              return (
                <motion.div key={item.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}>
                  <Card className="border-border/50 hover:border-border transition-colors cursor-pointer group" onClick={() => { setSelectedItem(item); setChatHistory([]); setChatResponse(''); }}>
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between mb-2">
                        <div className={`w-10 h-10 rounded-lg flex items-center justify-center bg-muted`}>
                          <FileIcon className={`w-5 h-5 ${fileTypeInfo.color}`} />
                        </div>
                        <Button variant="ghost" size="icon" className="w-7 h-7 opacity-0 group-hover:opacity-100 transition-opacity" onClick={(e) => { e.stopPropagation(); deleteItem(item.id); }}>
                          <Trash2 className="w-3.5 h-3.5 text-destructive" />
                        </Button>
                      </div>
                      <h3 className="font-semibold text-sm mb-1 truncate">{item.name}</h3>
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="text-[10px] gap-1">
                          <FileIcon className={`w-3 h-3 ${fileTypeInfo.color}`} />
                          {fileTypeInfo.label}
                        </Badge>
                        {item.fileSize && <span className="text-[11px] text-muted-foreground">{(item.fileSize / 1024).toFixed(1)} KB</span>}
                      </div>
                      <p className="text-[11px] text-muted-foreground mt-2">{new Date(item.updatedAt).toLocaleDateString()}</p>
                    </CardContent>
                  </Card>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>

      {/* Floating "Chat with Knowledge" Button */}
      <AnimatePresence>
        {floatingChatOpen && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className="fixed bottom-24 right-6 w-80 sm:w-96 rounded-xl border border-border shadow-lg bg-background z-50 flex flex-col overflow-hidden"
            style={{ maxHeight: '480px' }}
          >
            {/* Panel Header */}
            <div className="p-4 border-b border-border flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg nova-gradient flex items-center justify-center">
                  <MessageSquare className="w-4 h-4 text-white" />
                </div>
                <div>
                  <h4 className="text-sm font-semibold">Ask about your knowledge</h4>
                  <p className="text-[10px] text-muted-foreground">Powered by AI</p>
                </div>
              </div>
              <Button variant="ghost" size="icon" className="w-7 h-7 shrink-0" onClick={() => setFloatingChatOpen(false)}>
                <X className="w-4 h-4" />
              </Button>
            </div>

            {/* Chat Messages */}
            <ScrollArea className="flex-1 p-4 min-h-[200px]">
              <div className="space-y-3">
                {floatingChatHistory.map((msg, i) => (
                  <div key={i} className={msg.role === 'user' ? 'ml-auto max-w-[85%]' : 'max-w-[90%]'}>
                    <div className={`rounded-lg px-3 py-2 text-sm ${
                      msg.role === 'user'
                        ? 'bg-nova text-nova-foreground ml-auto'
                        : 'bg-muted'
                    }`}>
                      {msg.content}
                    </div>
                  </div>
                ))}
                {floatingChatting && (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Thinking...</span>
                  </div>
                )}
                {floatingChatHistory.length === 0 && !floatingChatting && (
                  <p className="text-sm text-muted-foreground text-center py-4">
                    Ask anything about your knowledge base.
                  </p>
                )}
              </div>
            </ScrollArea>

            {/* Chat Input */}
            <div className="p-3 border-t border-border flex gap-2 shrink-0">
              <Input
                placeholder="Ask about your knowledge..."
                value={floatingChatQuery}
                onChange={(e) => setFloatingChatQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && floatingChatSend()}
                className="flex-1 text-sm"
              />
              <Button size="icon" className="bg-nova hover:bg-nova/90 text-nova-foreground shrink-0" onClick={floatingChatSend} disabled={floatingChatting || !floatingChatQuery.trim()}>
                {floatingChatting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Action Button */}
      {!floatingChatOpen && (
        <motion.button
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0, opacity: 0 }}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={() => setFloatingChatOpen(true)}
          className="fixed bottom-6 right-6 w-14 h-14 rounded-full nova-gradient shadow-lg flex items-center justify-center z-50"
        >
          <MessageSquare className="w-6 h-6 text-white" />
        </motion.button>
      )}
    </div>
  );
}
