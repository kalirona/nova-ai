'use client';

import { useEffect, useState, useMemo } from 'react';
import { useAppStore } from '@/lib/store';
import type { Project } from '@/lib/types';
import { PROJECT_COLORS } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import {
  Plus, FolderKanban, MessageSquare, FileText, Image as ImageIcon, Star,
  MoreHorizontal, Trash2, Search, LayoutGrid, List, Folder,
  Code, Megaphone, FlaskConical, Clock, ArrowUpDown, Sparkles,
  ChevronRight, Archive, MapPin, BookOpen,
} from 'lucide-react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

function authHeaders() {
  return { 'Content-Type': 'application/json', authorization: `Bearer ${localStorage.getItem('nova_token')}` };
}

const PROJECT_TEMPLATES = [
  { id: 'blank', name: 'Blank Project', description: 'Start from scratch with a clean workspace', icon: Folder, color: '#10b981', prefill: { icon: 'folder' } },
  { id: 'software', name: 'Software Project', description: 'Organize code, docs, and AI-assisted development', icon: Code, color: '#8b5cf6', prefill: { icon: 'code' } },
  { id: 'marketing', name: 'Marketing Campaign', description: 'Plan campaigns, create content, and track results', icon: Megaphone, color: '#f59e0b', prefill: { icon: 'megaphone' } },
  { id: 'research', name: 'Research Project', description: 'Gather sources, analyze data, and write reports', icon: FlaskConical, color: '#06b6d4', prefill: { icon: 'flask' } },
];

const MEMBER_COLORS = ['#10b981', '#f59e0b', '#8b5cf6', '#06b6d4', '#ec4899', '#ef4444', '#0ea5e9', '#84cc16'];

function formatRelativeTime(dateStr: string): string {
  const now = Date.now();
  const then = new Date(dateStr).getTime();
  const diffMs = now - then;
  const diffMin = Math.floor(diffMs / 60000);
  const diffHr = Math.floor(diffMs / 3600000);
  const diffDay = Math.floor(diffMs / 86400000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffHr < 24) return `${diffHr}h ago`;
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Date(dateStr).toLocaleDateString();
}

type SortOption = 'updated' | 'name' | 'created';
type ViewMode = 'grid' | 'list';

export function ProjectsView() {
  const { projects, setProjects, setCurrentSection, setSelectedProjectId, setSelectedChatId } = useAppStore();
  const [open, setOpen] = useState(false);
  const [templateStep, setTemplateStep] = useState(true);
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [color, setColor] = useState(PROJECT_COLORS[0]);
  const [icon, setIcon] = useState('folder');
  const [search, setSearch] = useState('');
  const [creating, setCreating] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [sortBy, setSortBy] = useState<SortOption>('updated');
  const [filterColor, setFilterColor] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'all' | 'starred' | 'recent'>('all');
  const [archiveDialogOpen, setArchiveDialogOpen] = useState(false);
  const [projectToArchive, setProjectToArchive] = useState<Project | null>(null);

  const loadProjects = () => {
    fetch('/api/projects', { headers: authHeaders() }).then((r) => r.json()).then(setProjects).catch(() => {});
  };

  useEffect(() => { loadProjects(); }, []);

  const handleTemplateSelect = (template: typeof PROJECT_TEMPLATES[number]) => {
    setTemplateStep(false);
    setIcon(template.prefill.icon);
    if (template.id === 'blank') return;
    setName(template.name);
  };

  const createProject = async () => {
    if (!name.trim()) return;
    setCreating(true);
    try {
      const res = await fetch('/api/projects', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ name, description: desc, icon, color }),
      });
      if (!res.ok) {
        const d = await res.json();
        toast.error(d.error);
        return;
      }
      toast.success('Project created!');
      setOpen(false);
      setName('');
      setDesc('');
      setTemplateStep(true);
      loadProjects();
    } catch {
      toast.error('Failed');
    } finally {
      setCreating(false);
    }
  };

  const deleteProject = async (id: string) => {
    await fetch(`/api/projects/${id}`, { method: 'DELETE', headers: authHeaders() });
    loadProjects();
    toast.success('Project deleted');
  };

  const toggleFavorite = async (p: Project) => {
    await fetch(`/api/projects/${p.id}`, {
      method: 'PUT',
      headers: authHeaders(),
      body: JSON.stringify({ isFavorite: !p.isFavorite }),
    });
    loadProjects();
  };

  const openProject = (p: Project) => {
    setSelectedProjectId(p.id);
    setCurrentSection('chat');
  };

  const filteredAndSorted = useMemo(() => {
    let list = projects.filter((p) => !search || p.name.toLowerCase().includes(search.toLowerCase()));
    if (filterColor) {
      list = list.filter((p) => p.color === filterColor);
    }
    if (activeTab === 'starred') {
      list = list.filter((p) => p.isFavorite);
    }
    switch (sortBy) {
      case 'updated':
        list.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
        break;
      case 'name':
        list.sort((a, b) => a.name.localeCompare(b.name));
        break;
      case 'created':
        list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        break;
    }
    return list;
  }, [projects, search, filterColor, sortBy, activeTab]);

  const archiveProject = (project: Project) => {
    setProjects(projects.filter((p) => p.id !== project.id));
    toast.success('Project archived');
  };

  const resetDialog = () => {
    setTemplateStep(true);
    setName('');
    setDesc('');
    setIcon('folder');
    setColor(PROJECT_COLORS[0]);
  };

  return (
    <div className="flex-1 min-h-0 overflow-y-auto p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h2 className="text-xl font-bold">Projects</h2>
            <p className="text-sm text-muted-foreground">Organize your AI work into projects.</p>
          </div>
          <Dialog
            open={open}
            onOpenChange={(v) => { setOpen(v); if (!v) resetDialog(); }}
          >
            <DialogTrigger asChild>
              <Button className="bg-nova hover:bg-nova/90 text-nova-foreground">
                <Plus className="w-4 h-4 mr-2" />New Project
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle>{templateStep ? 'Choose a Template' : 'Create Project'}</DialogTitle>
              </DialogHeader>

              {templateStep ? (
                <div className="grid grid-cols-2 gap-3 mt-2">
                  {PROJECT_TEMPLATES.map((t) => (
                    <motion.button
                      key={t.id}
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      className="p-4 rounded-xl border border-border/50 hover:border-nova/40 transition-colors text-left group"
                      onClick={() => handleTemplateSelect(t)}
                    >
                      <div
                        className="w-10 h-10 rounded-lg flex items-center justify-center mb-3"
                        style={{ backgroundColor: t.color + '15' }}
                      >
                        <t.icon className="w-5 h-5" style={{ color: t.color }} />
                      </div>
                      <h3 className="font-semibold text-sm mb-1">{t.name}</h3>
                      <p className="text-xs text-muted-foreground line-clamp-2">{t.description}</p>
                    </motion.button>
                  ))}
                </div>
              ) : (
                <div className="space-y-4 mt-2">
                  <Button variant="ghost" size="sm" onClick={() => setTemplateStep(true)} className="-ml-2">
                    <ChevronRight className="w-4 h-4 mr-1 rotate-180" />Back to templates
                  </Button>
                  <div className="space-y-2">
                    <Label>Name</Label>
                    <Input
                      placeholder="My Project"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Description</Label>
                    <Textarea
                      placeholder="Optional description"
                      value={desc}
                      onChange={(e) => setDesc(e.target.value)}
                      rows={3}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Color</Label>
                    <div className="flex gap-2 flex-wrap">
                      {PROJECT_COLORS.map((c) => (
                        <button
                          key={c}
                          className={`w-6 h-6 rounded-full border-2 transition-transform ${color === c ? 'border-foreground scale-110' : 'border-transparent'}`}
                          style={{ backgroundColor: c }}
                          onClick={() => setColor(c)}
                        />
                      ))}
                    </div>
                  </div>
                  <Button
                    onClick={createProject}
                    disabled={creating || !name.trim()}
                    className="w-full bg-nova hover:bg-nova/90 text-nova-foreground"
                  >
                    {creating ? 'Creating...' : 'Create Project'}
                  </Button>
                </div>
              )}
            </DialogContent>
          </Dialog>
        </div>

        {/* Filter Tabs */}
        <div className="flex items-center gap-2 flex-wrap">
          {(['all', 'starred', 'recent'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
                activeTab === tab
                  ? 'bg-nova text-nova-foreground'
                  : 'bg-muted/50 text-muted-foreground hover:bg-muted hover:text-foreground'
              }`}
            >
              {tab === 'all' ? 'All' : tab === 'starred' ? 'Starred' : 'Recent'}
            </button>
          ))}
        </div>

        {/* Search + Sort + View Toggle */}
        <div className="flex items-center gap-3 flex-wrap">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search projects..."
              className="pl-9"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <span className="text-sm text-muted-foreground whitespace-nowrap"><span className="text-nova font-semibold">{filteredAndSorted.length}</span> projects</span>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm">
                <ArrowUpDown className="w-3.5 h-3.5 mr-1.5" />
                {sortBy === 'updated' ? 'Recently Updated' : sortBy === 'name' ? 'Name A-Z' : 'Created Date'}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <DropdownMenuItem onClick={() => setSortBy('updated')}>Recently Updated</DropdownMenuItem>
              <DropdownMenuItem onClick={() => setSortBy('name')}>Name A-Z</DropdownMenuItem>
              <DropdownMenuItem onClick={() => setSortBy('created')}>Created Date</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <div className="flex border rounded-md">
            <Button
              variant={viewMode === 'grid' ? 'secondary' : 'ghost'}
              size="sm"
              className="rounded-r-none"
              onClick={() => setViewMode('grid')}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </Button>
            <Button
              variant={viewMode === 'list' ? 'secondary' : 'ghost'}
              size="sm"
              className="rounded-l-none"
              onClick={() => setViewMode('list')}
            >
              <List className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>

        {/* Color Filter Dots */}
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs text-muted-foreground mr-1">Filter by color:</span>
          <button
            className={`w-5 h-5 rounded-full border-2 transition-all ${!filterColor ? 'border-foreground scale-110' : 'border-transparent bg-muted'}`}
            onClick={() => setFilterColor(null)}
          >
            {filterColor === null && (
              <span className="block w-full h-full rounded-full bg-gradient-to-br from-red-400 via-green-400 to-blue-400" />
            )}
          </button>
          {PROJECT_COLORS.map((c) => (
            <button
              key={c}
              className={`w-5 h-5 rounded-full border-2 transition-all ${filterColor === c ? 'border-foreground scale-110' : 'border-transparent'}`}
              style={{ backgroundColor: c }}
              onClick={() => setFilterColor(filterColor === c ? null : c)}
            />
          ))}
        </div>

        {/* Empty State */}
        {filteredAndSorted.length === 0 ? (
          projects.length === 0 ? (
            <motion.div 
              initial={{ opacity: 0, y: 10 }} 
              animate={{ opacity: 1, y: 0 }}
              className="flex flex-col items-center justify-center py-16 text-center"
            >
              {/* CSS Art - 2 overlapping folder shapes */}
              <div className="relative w-[120px] h-[120px] mb-6">
                <div className="absolute bottom-2 left-0 w-20 h-16 rounded-xl bg-nova/5 border border-nova/10 -rotate-6" />
                <div className="absolute top-0 right-0 w-20 h-16 rounded-xl bg-nova/10 border border-nova/15 rotate-3">
                  <div className="w-5 h-4 rounded-sm bg-nova/15 mx-auto mt-3" />
                </div>
              </div>
              <h3 className="text-lg font-semibold mb-2">No projects yet</h3>
              <p className="text-sm text-muted-foreground max-w-md mb-6">Create your first project to organize your work</p>
              {/* Template project cards */}
              <div className="grid grid-cols-3 gap-3 max-w-lg mx-auto">
                {[
                  { name: 'Marketing Campaign', icon: <Megaphone className="w-5 h-5 text-nova" />, desc: 'Plan and track campaigns' },
                  { name: 'Product Roadmap', icon: <MapPin className="w-5 h-5 text-nova" />, desc: 'Feature planning and milestones' },
                  { name: 'Research Notes', icon: <BookOpen className="w-5 h-5 text-nova" />, desc: 'Organize research findings' },
                ].map((tmpl) => (
                  <button
                    key={tmpl.name}
                    onClick={() => { setName(tmpl.name); createProject(); }}
                    className="border border-dashed border-border rounded-xl p-4 text-center hover:border-nova/40 hover:bg-nova/5 transition-all cursor-pointer"
                  >
                    <div className="w-8 h-8 rounded-lg bg-nova/10 flex items-center justify-center mx-auto mb-2">
                      {tmpl.icon}
                    </div>
                    <p className="text-xs font-medium mb-0.5">{tmpl.name}</p>
                    <p className="text-[10px] text-muted-foreground">{tmpl.desc}</p>
                  </button>
                ))}
              </div>
            </motion.div>
          ) : (
            <div className="text-center py-16">
              <FolderKanban className="w-16 h-16 text-muted-foreground/30 mx-auto mb-4" />
              <h3 className="font-semibold text-lg mb-2">No matching projects</h3>
              <p className="text-sm text-muted-foreground mb-4">Try adjusting your search or filters.</p>
            </div>
          )
        ) : (
          <AnimatePresence mode="wait">
            {viewMode === 'grid' ? (
              <motion.div
                key="grid"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4"
              >
                {filteredAndSorted.map((project, i) => (
                  <motion.div
                    key={project.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.03 }}
                  >
                    <Card
                      className="border-border/50 hover:border-border hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200 cursor-pointer group"
                      onClick={() => openProject(project)}
                    >
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between mb-3">
                          <div
                            className="w-10 h-10 rounded-xl flex items-center justify-center"
                            style={{ backgroundColor: (project.color || PROJECT_COLORS[0]) + '15' }}
                          >
                            <FolderKanban className="w-5 h-5" style={{ color: project.color || PROJECT_COLORS[0] }} />
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              onClick={(e) => { e.stopPropagation(); toggleFavorite(project); }}
                              className="p-1 rounded hover:bg-accent"
                              aria-label={project.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
                            >
                              <Star
                                className={`w-4 h-4 ${project.isFavorite ? 'fill-amber-400 text-amber-400' : 'text-muted-foreground'}`}
                              />
                            </button>
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                                <button className="p-1 rounded hover:bg-accent opacity-0 group-hover:opacity-100 transition-opacity" aria-label="Project options">
                                  <MoreHorizontal className="w-4 h-4" />
                                </button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem
                                  onClick={(e) => { e.stopPropagation(); setProjectToArchive(project); setArchiveDialogOpen(true); }}
                                >
                                  <Archive className="w-4 h-4 mr-2" />Archive
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  className="text-destructive"
                                  onClick={(e) => { e.stopPropagation(); deleteProject(project.id); }}
                                >
                                  <Trash2 className="w-4 h-4 mr-2" />Delete
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
                        </div>
                        <h3 className="font-semibold text-sm mb-1 truncate">{project.name}</h3>
                        {project.description && (
                          <p className="text-xs text-muted-foreground line-clamp-2 mb-3">{project.description}</p>
                        )}
                        {/* Item count badges */}
                        <div className="flex items-center gap-2 text-xs text-muted-foreground mb-3">
                          <Badge variant="secondary" className="text-[10px] px-1.5 py-0 gap-1">
                            <MessageSquare className="w-2.5 h-2.5" />{project._count?.chats ?? 0}
                          </Badge>
                          <Badge variant="secondary" className="text-[10px] px-1.5 py-0 gap-1">
                            <FileText className="w-2.5 h-2.5" />{project._count?.documents ?? 0}
                          </Badge>
                          <Badge variant="secondary" className="text-[10px] px-1.5 py-0 gap-1">
                            <ImageIcon className="w-2.5 h-2.5" />{project._count?.images ?? 0}
                          </Badge>
                        </div>
                        {/* Bottom row: member avatars + last updated */}
                        <div className="flex items-center justify-between">
                          <div className="flex -space-x-1.5">
                            {MEMBER_COLORS.slice(0, 3).map((mc, mi) => (
                              <Tooltip key={mi}>
                                <TooltipTrigger asChild>
                                  <div
                                    className="w-5 h-5 rounded-full border-2 border-background flex items-center justify-center text-[8px] font-bold text-white"
                                    style={{ backgroundColor: mc }}
                                  >
                                    {String.fromCharCode(65 + mi)}
                                  </div>
                                </TooltipTrigger>
                                <TooltipContent side="bottom" className="text-[10px]">
                                  Team Member {mi + 1}
                                </TooltipContent>
                              </Tooltip>
                            ))}
                            {(project._count?.chats ?? 0) > 0 && (
                              <div className="w-5 h-5 rounded-full border-2 border-background bg-muted flex items-center justify-center text-[8px] text-muted-foreground">
                                +
                              </div>
                            )}
                          </div>
                          <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                            <Clock className="w-2.5 h-2.5" />
                            {formatRelativeTime(project.updatedAt)}
                          </span>
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                ))}
              </motion.div>
            ) : (
              <motion.div
                key="list"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="space-y-2"
              >
                {filteredAndSorted.map((project, i) => (
                  <motion.div
                    key={project.id}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.02 }}
                  >
                    <Card
                      className="border-border/50 hover:border-border hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200 cursor-pointer group"
                      onClick={() => openProject(project)}
                    >
                      <CardContent className="p-3">
                        <div className="flex items-center gap-4">
                          {/* Color dot + icon */}
                          <div
                            className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
                            style={{ backgroundColor: (project.color || PROJECT_COLORS[0]) + '15' }}
                          >
                            <FolderKanban className="w-4 h-4" style={{ color: project.color || PROJECT_COLORS[0] }} />
                          </div>
                          {/* Name + description */}
                          <div className="flex-1 min-w-0">
                            <h3 className="font-semibold text-sm truncate">{project.name}</h3>
                            {project.description && (
                              <p className="text-xs text-muted-foreground truncate">{project.description}</p>
                            )}
                          </div>
                          {/* Badges */}
                          <div className="hidden sm:flex items-center gap-2">
                            <Badge variant="secondary" className="text-[10px] px-1.5 py-0 gap-1">
                              <MessageSquare className="w-2.5 h-2.5" />{project._count?.chats ?? 0}
                            </Badge>
                            <Badge variant="secondary" className="text-[10px] px-1.5 py-0 gap-1">
                              <FileText className="w-2.5 h-2.5" />{project._count?.documents ?? 0}
                            </Badge>
                            <Badge variant="secondary" className="text-[10px] px-1.5 py-0 gap-1">
                              <ImageIcon className="w-2.5 h-2.5" />{project._count?.images ?? 0}
                            </Badge>
                          </div>
                          {/* Member avatars */}
                          <div className="hidden md:flex -space-x-1.5">
                            {MEMBER_COLORS.slice(0, 3).map((mc, mi) => (
                              <div
                                key={mi}
                                className="w-5 h-5 rounded-full border-2 border-background flex items-center justify-center text-[8px] font-bold text-white"
                                style={{ backgroundColor: mc }}
                              >
                                {String.fromCharCode(65 + mi)}
                              </div>
                            ))}
                          </div>
                          {/* Last updated */}
                          <span className="text-[10px] text-muted-foreground flex items-center gap-1 shrink-0 hidden lg:flex">
                            <Clock className="w-2.5 h-2.5" />
                            {formatRelativeTime(project.updatedAt)}
                          </span>
                          {/* Favorite + menu */}
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              onClick={(e) => { e.stopPropagation(); toggleFavorite(project); }}
                              className="p-1 rounded hover:bg-accent"
                              aria-label={project.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
                            >
                              <Star
                                className={`w-4 h-4 ${project.isFavorite ? 'fill-amber-400 text-amber-400' : 'text-muted-foreground'}`}
                              />
                            </button>
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                                <button className="p-1 rounded hover:bg-accent opacity-0 group-hover:opacity-100 transition-opacity" aria-label="Project options">
                                  <MoreHorizontal className="w-4 h-4" />
                                </button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem
                                  onClick={(e) => { e.stopPropagation(); setProjectToArchive(project); setArchiveDialogOpen(true); }}
                                >
                                  <Archive className="w-4 h-4 mr-2" />Archive
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  className="text-destructive"
                                  onClick={(e) => { e.stopPropagation(); deleteProject(project.id); }}
                                >
                                  <Trash2 className="w-4 h-4 mr-2" />Delete
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        )}

        {/* Archive Confirmation Dialog */}
        <AlertDialog open={archiveDialogOpen} onOpenChange={setArchiveDialogOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Archive Project</AlertDialogTitle>
              <AlertDialogDescription>
                Are you sure you want to archive &quot;{projectToArchive?.name}&quot;? This will remove it from your active projects list. You can restore it later from the archive.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => {
                  if (projectToArchive) archiveProject(projectToArchive);
                  setArchiveDialogOpen(false);
                  setProjectToArchive(null);
                }}
                className="bg-nova text-nova-foreground hover:bg-nova/90"
              >
                Archive
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </div>
  );
}
