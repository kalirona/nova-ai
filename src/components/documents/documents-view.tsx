'use client';

import { useEffect, useState, useMemo, useCallback, useRef } from 'react';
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
  CheckCircle2,
  Save,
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

// Quick-start templates for the template selector dialog
const QUICK_TEMPLATES = [
  {
    id: 'blank',
    label: 'Blank',
    icon: FileText,
    description: 'Start from scratch',
    content: '',
  },
  {
    id: 'blog-post',
    label: 'Blog Post',
    icon: PenLine,
    description: 'Structured blog article with intro, headings, and conclusion',
    content: `# Blog Post Title

Write an engaging introduction that hooks the reader and introduces the main topic...

## Key Points

- **Point one**: Elaborate on your first key insight
- **Point two**: Provide evidence or examples
- **Point three**: Share your unique perspective

## Deep Dive

Expand on your most important point here. Add data, quotes, or examples to support your argument.

## Conclusion

Summarize the key takeaways and end with a call to action.`,
  },
  {
    id: 'meeting-notes',
    label: 'Meeting Notes',
    icon: FileSignature,
    description: 'Date, attendees, agenda items, and action items format',
    content: `# Meeting Notes

**Date:** [Date]
**Time:** [Time]
**Attendees:** [Names]
**Objective:** [Purpose]

---

## Agenda

1. Opening & context
2. Main discussion topic
3. Decisions needed
4. Action items review

## Discussion Notes

### Topic 1: [Title]
- Key points discussed
- Decisions made: [summary]

### Topic 2: [Title]
- Key points discussed
- Decisions made: [summary]

## Action Items

| Task | Owner | Due Date | Status |
|------|-------|----------|--------|
| [Task 1] | [Name] | [Date] | Todo |
| [Task 2] | [Name] | [Date] | Todo |

## Next Meeting

**Date:** [Date]
**Topic:** [Preview]`,
  },
  {
    id: 'technical-doc',
    label: 'Technical Doc',
    icon: Code,
    description: 'Overview, requirements, implementation sections',
    content: `# Technical Document

## Overview

Describe the system, feature, or component at a high level. What problem does it solve?

## Requirements

### Functional Requirements
- FR-1: [Requirement description]
- FR-2: [Requirement description]
- FR-3: [Requirement description]

### Non-Functional Requirements
- NFR-1: [Performance/security/scalability requirement]
- NFR-2: [Requirement description]

## Architecture

Describe the system architecture, components, and how they interact.

## Implementation

### Phase 1: Foundation
- Set up the basic structure
- Implement core functionality

### Phase 2: Features
- Build out additional features
- Add integration points

## Testing Strategy

- Unit tests for core logic
- Integration tests for component interaction
- E2E tests for critical user flows`,
  },
  {
    id: 'email',
    label: 'Email',
    icon: Mail,
    description: 'To, subject, body structure for professional emails',
    content: `# Email Draft

**To:** [Recipient]
**Subject:** [Email Subject Line]
**CC:** [Optional]

---

Hi [Name],

I hope this message finds you well. I'm writing to [state the purpose].

## Main Points

1. **[Key point 1]**: [Explanation]
2. **[Key point 2]**: [Explanation]
3. **[Key point 3]**: [Explanation]

## Next Steps

- [Action item 1]
- [Action item 2]

Please let me know if you have any questions or need additional information.

Best regards,
[Your Name]`,
  },
];

// Filter pills for document types
const FILTER_PILLS = [
  { id: 'all', label: 'All' },
  { id: 'article', label: 'Article' },
  { id: 'blog', label: 'Blog' },
  { id: 'email', label: 'Email' },
  { id: 'report', label: 'Report' },
  { id: 'guide', label: 'Guide' },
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

  // Template selector dialog
  const [templateDialogOpen, setTemplateDialogOpen] = useState(false);

  // Auto-save state
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prevContentRef = useRef<string>('');

  // Document type filter
  const [activeFilter, setActiveFilter] = useState('all');

  const loadDocs = () => {
    fetch('/api/documents', { headers: authHeaders() }).then((r) => r.json()).then(setDocs).catch(() => {});
  };

  useEffect(() => { loadDocs(); }, []);

  // Auto-save with debounce
  useEffect(() => {
    if (!selectedDoc || !editing) return;

    if (selectedDoc.content !== prevContentRef.current) {
      setSaveStatus('saving');

      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(async () => {
        try {
          await fetch(`/api/documents/${selectedDoc.id}`, {
            method: 'PUT',
            headers: authHeaders(),
            body: JSON.stringify({ content: selectedDoc.content }),
          });
          setSaveStatus('saved');
          prevContentRef.current = selectedDoc.content;
          // Reset to idle after 2s
          setTimeout(() => setSaveStatus('idle'), 2000);
        } catch {
          setSaveStatus('idle');
        }
      }, 2000);
    }

    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [selectedDoc?.content, selectedDoc?.id, editing]);

  // Reset save status when selecting a new doc
  useEffect(() => {
    if (selectedDoc) {
      prevContentRef.current = selectedDoc.content;
      setSaveStatus('idle');
    }
  }, [selectedDoc?.id]);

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

  // Create from quick template
  const createFromTemplate = async (templateId: string) => {
    const template = QUICK_TEMPLATES.find((t) => t.id === templateId);
    if (!template) return;

    const docTitle = template.id === 'blank' ? 'Untitled Document' : `${template.label} - ${new Date().toLocaleDateString()}`;
    const docType = template.id === 'blog-post' ? 'blog'
      : template.id === 'meeting-notes' ? 'article'
        : template.id === 'technical-doc' ? 'report'
          : template.id === 'email' ? 'email'
            : 'article';

    try {
      const res = await fetch('/api/documents', {
        method: 'POST', headers: authHeaders(),
        body: JSON.stringify({ title: docTitle, type: docType }),
      });
      if (!res.ok) { toast.error('Failed to create document'); return; }
      const doc = await res.json();

      if (template.content) {
        const updated = await fetch(`/api/documents/${doc.id}`, {
          method: 'PUT', headers: authHeaders(), body: JSON.stringify({ content: template.content, status: 'completed' }),
        }).then((r) => r.json());
        setSelectedDoc(updated);
        prevContentRef.current = updated.content;
      } else {
        setSelectedDoc(doc);
        setEditing(true);
        prevContentRef.current = doc.content;
      }

      loadDocs();
      setTemplateDialogOpen(false);
      toast.success(`Created ${template.label}`);
    } catch {
      toast.error('Failed to create document');
    }
  };

  const saveDoc = async () => {
    if (!selectedDoc) return;
    const updated = await fetch(`/api/documents/${selectedDoc.id}`, {
      method: 'PUT', headers: authHeaders(), body: JSON.stringify({ content: selectedDoc.content }),
    }).then((r) => r.json());
    setSelectedDoc(updated);
    prevContentRef.current = updated.content;
    setEditing(false);
    setSaveStatus('idle');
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

  // Filtered docs
  const filteredDocs = activeFilter === 'all'
    ? docs
    : docs.filter((d) => d.type === activeFilter);

  if (selectedDoc) {
    const templateInfo = DOCUMENT_TEMPLATES.find(t => t.id === selectedDoc.type);
    const TemplateIcon = templateInfo?.icon || FileText;
    return (
      <div className="flex-1 flex flex-col h-screen overflow-hidden">
        {/* Toolbar */}
        <div className="border-b border-border shrink-0">
          <div className="h-12 flex items-center justify-between px-4">
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="sm" onClick={() => { setSelectedDoc(null); setEditing(false); setPreviewMode(false); setSaveStatus('idle'); }}>
                ← Back
              </Button>
              <Separator orientation="vertical" className="h-6" />
              <span className="text-sm font-medium">{selectedDoc.title}</span>
              <Badge variant="outline" className="text-[10px] gap-1">
                <TemplateIcon className="w-3 h-3" />
                {selectedDoc.type}
              </Badge>
              {/* Live word count in editor header */}
              <Badge variant="secondary" className="text-[10px] gap-1 hidden sm:inline-flex">
                <Hash className="w-3 h-3" />
                {wordCount.toLocaleString()} words
              </Badge>
            </div>
            <div className="flex items-center gap-2">
              {/* Auto-save indicator */}
              {editing && (
                <div className="flex items-center gap-1.5 text-xs mr-1">
                  {saveStatus === 'saving' && (
                    <>
                      <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                      <span className="text-amber-600">Saving...</span>
                    </>
                  )}
                  {saveStatus === 'saved' && (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                      <span className="text-emerald-600">Saved</span>
                    </>
                  )}
                </div>
              )}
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
    <div className="flex-1 min-h-0 overflow-y-auto p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold">Documents</h2>
            <p className="text-sm text-muted-foreground">AI-powered document generation.</p>
          </div>
          <div className="flex items-center gap-2">
            {/* Template Selector Button */}
            <Button variant="outline" className="gap-2" onClick={() => setTemplateDialogOpen(true)}>
              <LayoutTemplate className="w-4 h-4" />
              From Template
            </Button>
            <Dialog open={templateDialogOpen} onOpenChange={setTemplateDialogOpen}>
              <DialogContent className="max-w-lg">
                <DialogHeader>
                  <DialogTitle>Choose a Template</DialogTitle>
                </DialogHeader>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-2">
                  {QUICK_TEMPLATES.map((template) => {
                    const TIcon = template.icon;
                    return (
                      <motion.button
                        key={template.id}
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                        onClick={() => createFromTemplate(template.id)}
                        className={`flex items-start gap-3 rounded-lg border p-4 text-left transition-all hover:border-nova/50 hover:bg-nova/5 ${
                          template.id === 'blank' ? 'border-dashed border-border/50' : 'border-border/50'
                        }`}
                      >
                        <div className="w-10 h-10 rounded-lg bg-muted flex items-center justify-center shrink-0">
                          <TIcon className="w-5 h-5 text-nova" />
                        </div>
                        <div>
                          <p className="text-sm font-semibold">{template.label}</p>
                          <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-2">{template.description}</p>
                        </div>
                      </motion.button>
                    );
                  })}
                </div>
              </DialogContent>
            </Dialog>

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
        </div>

        {/* Document Type Filter Pills */}
        <div className="flex items-center gap-2 flex-wrap">
          {FILTER_PILLS.map((pill) => (
            <button
              key={pill.id}
              onClick={() => setActiveFilter(pill.id)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all duration-200 ${
                activeFilter === pill.id
                  ? 'bg-nova text-nova-foreground'
                  : 'bg-muted/50 text-muted-foreground hover:bg-muted hover:text-foreground'
              }`}
            >
              {pill.label}
              {activeFilter === pill.id && pill.id !== 'all' && (
                <span className="ml-1.5 text-[10px] opacity-80">({filteredDocs.length})</span>
              )}
            </button>
          ))}
        </div>

        {filteredDocs.length === 0 ? (
          docs.length === 0 ? (
            <motion.div 
              initial={{ opacity: 0, y: 10 }} 
              animate={{ opacity: 1, y: 0 }}
              className="flex flex-col items-center justify-center py-16 text-center"
            >
              {/* CSS Art - 3 overlapping document shapes */}
              <div className="relative w-[120px] h-[120px] mb-6">
                <div className="absolute bottom-0 left-0 w-16 h-20 rounded-xl bg-nova/[0.03] border border-nova/10 -rotate-3" />
                <div className="absolute bottom-1 right-2 w-16 h-20 rounded-xl bg-nova/5 border border-nova/10 rotate-2" />
                <div className="absolute top-0 left-5 w-16 h-20 rounded-xl bg-nova/10 border border-nova/15 -rotate-1">
                  <div className="flex flex-col gap-1 px-3 pt-4">
                    <div className="h-1.5 w-8 rounded bg-nova/20" />
                    <div className="h-1.5 w-10 rounded bg-nova/15" />
                    <div className="h-1.5 w-6 rounded bg-nova/10" />
                  </div>
                </div>
              </div>
              <h3 className="text-lg font-semibold mb-2">Your first document awaits</h3>
              <p className="text-sm text-muted-foreground max-w-md mb-6">Create articles, blogs, reports, and more with AI assistance</p>
              <div className="flex items-center gap-3">
                <Button onClick={() => createFromTemplate('blank')} className="bg-nova hover:bg-nova/90 text-nova-foreground h-10 px-6">
                  <Plus className="w-4 h-4 mr-2" />Start Writing
                </Button>
                <Button variant="outline" className="h-10 px-6" onClick={() => setTemplateDialogOpen(true)}>
                  <LayoutTemplate className="w-4 h-4 mr-2" />Use Template
                </Button>
              </div>
            </motion.div>
          ) : (
            <div className="text-center py-16">
              <FileText className="w-12 h-12 text-muted-foreground/30 mx-auto mb-3" />
              <h3 className="font-medium">No documents match this filter</h3>
              <p className="text-sm text-muted-foreground mt-1">Try a different filter or create a new document.</p>
            </div>
          )
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredDocs.map((doc, i) => {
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
