'use client';

import { useEffect, useState, useMemo, useCallback } from 'react';
import { useAppStore } from '@/lib/store';
import { DOCUMENT_TYPES } from '@/lib/types';
import type { Document } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import {
  Plus,
  FileText,
  Trash2,
  Download,
  Sparkles,
  Loader2,
  MoreHorizontal,
  Bold,
  Italic,
  Underline,
  Strikethrough,
  Heading1,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  Quote,
  Code,
  Minus,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Undo,
  Redo,
  Link2,
  FileSignature,
  PenLine,
  Mail,
  ScrollText,
  Presentation,
  BarChart3,
  User,
  BookOpen,
  Briefcase,
  LayoutTemplate,
  Clock,
  Hash,
  Eye,
} from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from '@/components/ui/dropdown-menu';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import ReactMarkdown from 'react-markdown';

function authHeaders() { return { 'Content-Type': 'application/json', authorization: `Bearer ${localStorage.getItem('nova_token')}` }; }

const DOCUMENT_TEMPLATES = [
  { id: 'blog', label: 'Blog Post', icon: PenLine, color: 'text-purple-500', description: 'Engaging blog article with headings, intro, body, and conclusion' },
  { id: 'meeting-notes', label: 'Meeting Notes', icon: FileSignature, color: 'text-nova', description: 'Structured meeting notes with attendees, agenda, action items' },
  { id: 'technical-spec', label: 'Technical Spec', icon: Code, color: 'text-amber-500', description: 'Technical specification document with requirements and architecture' },
  { id: 'email', label: 'Email', icon: Mail, color: 'text-blue-500', description: 'Professional email template for various purposes' },
  { id: 'report', label: 'Report', icon: BarChart3, color: 'text-emerald-500', description: 'Comprehensive report with executive summary and findings' },
  { id: 'proposal', label: 'Proposal', icon: Presentation, color: 'text-rose-500', description: 'Project or business proposal with problem, solution, and timeline' },
  { id: 'contract', label: 'Contract', icon: ScrollText, color: 'text-orange-500', description: 'Legal contract template with parties, terms, and clauses' },
  { id: 'resume', label: 'Resume', icon: User, color: 'text-teal-500', description: 'Professional resume template for job applications' },
  { id: 'guide', label: 'User Guide', icon: BookOpen, color: 'text-indigo-500', description: 'Step-by-step user guide or tutorial document' },
  { id: 'business-plan', label: 'Business Plan', icon: Briefcase, color: 'text-violet-500', description: 'Business plan with market analysis, strategy, and projections' },
];

function ToolbarButton({ icon: Icon, label, onClick, active }: { icon: typeof Bold; label: string; onClick?: () => void; active?: boolean }) {
  return (
    <button
      onClick={onClick}
      title={label}
      className={`w-8 h-8 flex items-center justify-center rounded-md transition-colors ${
        active ? 'bg-nova/10 text-nova' : 'text-muted-foreground hover:bg-accent hover:text-foreground'
      }`}
    >
      <Icon className="w-4 h-4" />
    </button>
  );
}

function ToolbarDivider() {
  return <div className="w-px h-5 bg-border mx-0.5" />;
}

function parseHeadings(content: string): { level: number; text: string; id: string }[] {
  const lines = content.split('\n');
  const headings: { level: number; text: string; id: string }[] = [];
  lines.forEach((line, index) => {
    const match = line.match(/^(#{1,6})\s+(.+)$/);
    if (match) {
      const level = match[1].length;
      const text = match[2].replace(/\*\*/g, '').trim();
      headings.push({ level, text, id: `heading-${index}` });
    }
  });
  return headings;
}

function countWords(text: string): number {
  return text.trim() ? text.trim().split(/\s+/).length : 0;
}

function estimateReadingTime(wordCount: number): string {
  const minutes = Math.max(1, Math.ceil(wordCount / 225));
  return `${minutes} min read`;
}

export function DocumentsView() {
  const [docs, setDocs] = useState<Document[]>([]);
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [type, setType] = useState('article');
  const [prompt, setPrompt] = useState('');
  const [generating, setGenerating] = useState(false);
  const [selectedDoc, setSelectedDoc] = useState<Document | null>(null);
  const [editing, setEditing] = useState(false);
  const [showToc, setShowToc] = useState(true);
  const [previewMode, setPreviewMode] = useState(false);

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

      const templateInfo = DOCUMENT_TEMPLATES.find(t => t.id === type);
      const userPrompt = prompt || `Write a professional ${templateInfo?.label || type} titled "${title}". ${templateInfo?.description || ''}`;
      const aiRes = await fetch('/api/ai/chat', {
        method: 'POST', headers: authHeaders(),
        body: JSON.stringify({
          messages: [
            { role: 'system', content: `You are a professional writer. Write a ${templateInfo?.label || type}. Use proper formatting with headers, bullet points, and structure. Output in markdown.` },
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
      setEditing(false);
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

  const insertMarkdown = useCallback((prefix: string, suffix: string = '') => {
    if (!selectedDoc) return;
    const textarea = document.querySelector('textarea') as HTMLTextAreaElement | null;
    if (textarea) {
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      const selectedText = selectedDoc.content.substring(start, end);
      const newContent = selectedDoc.content.substring(0, start) + prefix + selectedText + suffix + selectedDoc.content.substring(end);
      setSelectedDoc({ ...selectedDoc, content: newContent });
    }
  }, [selectedDoc]);

  const headings = useMemo(() => {
    if (!selectedDoc?.content) return [];
    return parseHeadings(selectedDoc.content);
  }, [selectedDoc?.content]);

  const wordCount = useMemo(() => {
    if (!selectedDoc?.content) return 0;
    return countWords(selectedDoc.content);
  }, [selectedDoc?.content]);

  const readingTime = useMemo(() => estimateReadingTime(wordCount), [wordCount]);

  if (selectedDoc) {
    const templateInfo = DOCUMENT_TEMPLATES.find(t => t.id === selectedDoc.type);
    const TemplateIcon = templateInfo?.icon || FileText;
    return (
      <div className="flex-1 flex flex-col h-screen overflow-hidden">
        {/* Toolbar */}
        <div className="border-b border-border shrink-0">
          <div className="h-12 flex items-center justify-between px-4">
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="sm" onClick={() => { setSelectedDoc(null); setEditing(false); setPreviewMode(false); }}>
                ← Back
              </Button>
              <Separator orientation="vertical" className="h-6" />
              <span className="text-sm font-medium">{selectedDoc.title}</span>
              <Badge variant="outline" className="text-[10px] gap-1">
                <TemplateIcon className="w-3 h-3" />
                {selectedDoc.type}
              </Badge>
            </div>
            <div className="flex items-center gap-2">
              {/* Toggle TOC */}
              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setShowToc(!showToc)} title="Toggle Table of Contents">
                <List className="w-4 h-4" />
              </Button>
              {/* Preview mode toggle */}
              {editing && (
                <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setPreviewMode(!previewMode)} title={previewMode ? 'Edit mode' : 'Preview mode'}>
                  {previewMode ? <Eye className="w-4 h-4" /> : <Code className="w-4 h-4" />}
                </Button>
              )}
              {editing ? (
                <Button size="sm" className="bg-nova hover:bg-nova/90 text-nova-foreground" onClick={saveDoc}>Save</Button>
              ) : (
                <Button size="sm" variant="outline" onClick={() => setEditing(true)}>Edit</Button>
              )}
            </div>
          </div>

          {/* Formatting toolbar (when editing) */}
          {editing && !previewMode && (
            <div className="px-4 pb-2 flex items-center gap-0.5 flex-wrap">
              <ToolbarButton icon={Undo} label="Undo" onClick={() => {}} />
              <ToolbarButton icon={Redo} label="Redo" onClick={() => {}} />
              <ToolbarDivider />

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className="w-8 h-8 flex items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground transition-colors" title="Headings">
                    <Heading1 className="w-4 h-4" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-40">
                  <DropdownMenuItem onClick={() => insertMarkdown('# ', '\n')}>
                    <Heading1 className="w-4 h-4 mr-2" /> Heading 1
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => insertMarkdown('## ', '\n')}>
                    <Heading2 className="w-4 h-4 mr-2" /> Heading 2
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => insertMarkdown('### ', '\n')}>
                    <Heading3 className="w-4 h-4 mr-2" /> Heading 3
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              <ToolbarDivider />

              <ToolbarButton icon={Bold} label="Bold" onClick={() => insertMarkdown('**', '**')} />
              <ToolbarButton icon={Italic} label="Italic" onClick={() => insertMarkdown('*', '*')} />
              <ToolbarButton icon={Underline} label="Underline" onClick={() => insertMarkdown('<u>', '</u>')} />
              <ToolbarButton icon={Strikethrough} label="Strikethrough" onClick={() => insertMarkdown('~~', '~~')} />
              <ToolbarDivider />

              <ToolbarButton icon={List} label="Bullet List" onClick={() => insertMarkdown('- ', '\n')} />
              <ToolbarButton icon={ListOrdered} label="Numbered List" onClick={() => insertMarkdown('1. ', '\n')} />
              <ToolbarButton icon={Quote} label="Blockquote" onClick={() => insertMarkdown('> ', '\n')} />
              <ToolbarButton icon={Code} label="Inline Code" onClick={() => insertMarkdown('`', '`')} />
              <ToolbarDivider />

              <ToolbarButton icon={Link2} label="Link" onClick={() => insertMarkdown('[', '](url)')} />
              <ToolbarButton icon={Minus} label="Horizontal Rule" onClick={() => insertMarkdown('\n---\n', '')} />
              <ToolbarDivider />

              <ToolbarButton icon={AlignLeft} label="Align Left" />
              <ToolbarButton icon={AlignCenter} label="Align Center" />
              <ToolbarButton icon={AlignRight} label="Align Right" />
            </div>
          )}
        </div>

        {/* Content area */}
        <div className="flex-1 flex overflow-hidden">
          {/* TOC Sidebar */}
          {showToc && headings.length > 0 && (
            <div className="w-56 border-r border-border p-4 overflow-y-auto shrink-0 hidden lg:block">
              <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3 flex items-center gap-1.5">
                <LayoutTemplate className="w-3 h-3" />
                Contents
              </h4>
              <nav className="space-y-1">
                {headings.map((heading, i) => (
                  <button
                    key={heading.id}
                    className={`block w-full text-left text-xs transition-colors rounded px-2 py-1 hover:bg-accent ${
                      heading.level === 1
                        ? 'font-semibold'
                        : heading.level === 2
                          ? 'font-medium pl-4'
                          : 'pl-8 text-muted-foreground'
                    }`}
                  >
                    <span className="text-muted-foreground mr-1.5">{i + 1}.</span>
                    {heading.text}
                  </button>
                ))}
              </nav>
            </div>
          )}

          <ScrollArea className="flex-1">
            <div className={`max-w-3xl mx-auto p-6 ${showToc && headings.length > 0 ? 'lg:max-w-none lg:pl-6' : ''}`}>
              {editing ? (
                previewMode ? (
                  <div className="prose-nova">{selectedDoc.content ? <ReactMarkdown>{selectedDoc.content}</ReactMarkdown> : <p className="text-muted-foreground">Empty document</p>}</div>
                ) : (
                  <Textarea
                    value={selectedDoc.content}
                    onChange={(e) => setSelectedDoc({ ...selectedDoc, content: e.target.value })}
                    className="min-h-[500px] font-mono text-sm resize-none"
                    placeholder="Start writing..."
                  />
                )
              ) : (
                <div className="prose-nova">{selectedDoc.content ? <ReactMarkdown>{selectedDoc.content}</ReactMarkdown> : <p className="text-muted-foreground">Empty document</p>}</div>
              )}
            </div>
          </ScrollArea>
        </div>

        {/* Status Bar */}
        <div className="h-8 border-t border-border flex items-center justify-between px-4 text-[11px] text-muted-foreground shrink-0">
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1">
              <Hash className="w-3 h-3" />
              {wordCount.toLocaleString()} words
            </span>
            <span className="flex items-center gap-1">
              <Clock className="w-3 h-3" />
              {readingTime}
            </span>
            {selectedDoc.content && (
              <span className="flex items-center gap-1">
                {selectedDoc.content.length.toLocaleString()} characters
              </span>
            )}
          </div>
          <div className="flex items-center gap-3">
            {editing && <span className="text-nova">Editing</span>}
            <span>{new Date(selectedDoc.updatedAt).toLocaleDateString()}</span>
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
            <h2 className="text-xl font-bold">Documents</h2>
            <p className="text-sm text-muted-foreground">AI-powered document generation.</p>
          </div>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button className="bg-nova hover:bg-nova/90 text-nova-foreground"><Sparkles className="w-4 h-4 mr-2" />Generate</Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Generate Document</DialogTitle>
              </DialogHeader>
              <div className="space-y-5 mt-2">
                {/* Template Gallery */}
                <div>
                  <Label className="text-sm font-medium mb-3 block">Choose a Template</Label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {DOCUMENT_TEMPLATES.map((template) => {
                      const isSelected = type === template.id;
                      return (
                        <button
                          key={template.id}
                          onClick={() => setType(template.id)}
                          className={`relative flex flex-col items-start gap-1 rounded-lg border p-3 text-left transition-all ${
                            isSelected
                              ? 'border-nova/50 bg-nova/5 ring-1 ring-nova/30'
                              : 'border-border/50 hover:border-border hover:bg-accent/50'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <template.icon className={`w-4 h-4 ${isSelected ? 'text-nova' : template.color}`} />
                            <span className={`text-xs font-medium ${isSelected ? 'text-nova' : ''}`}>{template.label}</span>
                          </div>
                          <p className="text-[10px] text-muted-foreground line-clamp-2 leading-relaxed">{template.description}</p>
                          {isSelected && (
                            <div className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-nova" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2"><Label>Title</Label><Input placeholder="Document title" value={title} onChange={(e) => setTitle(e.target.value)} /></div>
                <div className="space-y-2"><Label>Custom Prompt (optional)</Label><Textarea placeholder="Add specific instructions for the AI..." value={prompt} onChange={(e) => setPrompt(e.target.value)} rows={3} /></div>
                <Button onClick={generateDocument} disabled={generating || !title.trim()} className="w-full bg-nova hover:bg-nova/90 text-nova-foreground">
                  {generating ? <><Loader2 className="w-4 h-4 animate-spin mr-2" />Generating...</> : <><Sparkles className="w-4 h-4 mr-2" />Generate with AI</>}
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
            {docs.map((doc, i) => {
              const templateInfo = DOCUMENT_TEMPLATES.find(t => t.id === doc.type);
              const DocIcon = templateInfo?.icon || FileText;
              const docColor = templateInfo?.color || 'text-nova';
              return (
                <motion.div key={doc.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}>
                  <Card className="border-border/50 hover:border-border transition-colors cursor-pointer group" onClick={() => setSelectedDoc(doc)}>
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between mb-2">
                        <div className="w-10 h-10 rounded-lg bg-muted flex items-center justify-center">
                          <DocIcon className={`w-5 h-5 ${docColor}`} />
                        </div>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                            <button className="p-1 rounded hover:bg-accent opacity-0 group-hover:opacity-100 transition-opacity"><MoreHorizontal className="w-4 h-4" /></button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={(e) => { e.stopPropagation(); setSelectedDoc(doc); }}>
                              <Eye className="w-4 h-4 mr-2" />View
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={(e) => { e.stopPropagation(); setSelectedDoc(doc); setEditing(true); }}>
                              <Code className="w-4 h-4 mr-2" />Edit
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem className="text-destructive" onClick={(e) => { e.stopPropagation(); deleteDoc(doc.id); }}>
                              <Trash2 className="w-4 h-4 mr-2" />Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                      <h3 className="font-semibold text-sm mb-1 truncate">{doc.title}</h3>
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="text-[10px] gap-1">
                          <DocIcon className={`w-3 h-3 ${docColor}`} />
                          {templateInfo?.label || doc.type}
                        </Badge>
                        {doc.content && (
                          <span className="text-[11px] text-muted-foreground">{countWords(doc.content)} words</span>
                        )}
                      </div>
                      <p className="text-[11px] text-muted-foreground mt-2">{new Date(doc.updatedAt).toLocaleDateString()}</p>
                    </CardContent>
                  </Card>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
