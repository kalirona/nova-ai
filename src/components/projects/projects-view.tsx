'use client';

import { useEffect, useState } from 'react';
import { useAppStore } from '@/lib/store';
import type { Project } from '@/lib/types';
import { PROJECT_COLORS, PROJECT_ICONS } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Plus, FolderKanban, MessageSquare, FileText, Image, Brain, Bot, Star, MoreHorizontal, Trash2, Search } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

function authHeaders() { return { 'Content-Type': 'application/json', authorization: `Bearer ${localStorage.getItem('nova_token')}` }; }

export function ProjectsView() {
  const { projects, setProjects, setCurrentSection, setSelectedProjectId, setSelectedChatId } = useAppStore();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [color, setColor] = useState(PROJECT_COLORS[0]);
  const [icon, setIcon] = useState('folder');
  const [search, setSearch] = useState('');
  const [creating, setCreating] = useState(false);

  const loadProjects = () => {
    fetch('/api/projects', { headers: authHeaders() }).then((r) => r.json()).then(setProjects).catch(() => {});
  };

  useEffect(() => { loadProjects(); }, []);

  const createProject = async () => {
    if (!name.trim()) return;
    setCreating(true);
    try {
      const res = await fetch('/api/projects', { method: 'POST', headers: authHeaders(), body: JSON.stringify({ name, description: desc, icon, color }) });
      if (!res.ok) { const d = await res.json(); toast.error(d.error); return; }
      toast.success('Project created!');
      setOpen(false); setName(''); setDesc(''); loadProjects();
    } catch { toast.error('Failed'); } finally { setCreating(false); }
  };

  const deleteProject = async (id: string) => {
    await fetch(`/api/projects/${id}`, { method: 'DELETE', headers: authHeaders() });
    loadProjects();
    toast.success('Project deleted');
  };

  const toggleFavorite = async (p: Project) => {
    await fetch(`/api/projects/${p.id}`, { method: 'PUT', headers: authHeaders(), body: JSON.stringify({ isFavorite: !p.isFavorite }) });
    loadProjects();
  };

  const openProject = (p: Project) => {
    setSelectedProjectId(p.id);
    setCurrentSection('chat');
  };

  const filtered = projects.filter((p) => !search || p.name.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="flex-1 overflow-y-auto p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold">Projects</h2>
            <p className="text-sm text-muted-foreground">Organize your AI work into projects.</p>
          </div>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button className="bg-nova hover:bg-nova/90 text-nova-foreground"><Plus className="w-4 h-4 mr-2" />New Project</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Create Project</DialogTitle></DialogHeader>
              <div className="space-y-4 mt-2">
                <div className="space-y-2"><Label>Name</Label><Input placeholder="My Project" value={name} onChange={(e) => setName(e.target.value)} /></div>
                <div className="space-y-2"><Label>Description</Label><Textarea placeholder="Optional description" value={desc} onChange={(e) => setDesc(e.target.value)} rows={3} /></div>
                <div className="space-y-2"><Label>Color</Label><div className="flex gap-2 flex-wrap">{PROJECT_COLORS.map((c) => (<button key={c} className={`w-6 h-6 rounded-full border-2 transition-transform ${color === c ? 'border-foreground scale-110' : 'border-transparent'}`} style={{ backgroundColor: c }} onClick={() => setColor(c)} />))}</div></div>
                <Button onClick={createProject} disabled={creating || !name.trim()} className="w-full bg-nova hover:bg-nova/90 text-nova-foreground">
                  {creating ? 'Creating...' : 'Create Project'}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Search projects..." className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>

        {filtered.length === 0 ? (
          <div className="text-center py-16">
            <FolderKanban className="w-12 h-12 text-muted-foreground/30 mx-auto mb-3" />
            <h3 className="font-medium">No projects yet</h3>
            <p className="text-sm text-muted-foreground mt-1">Create your first project to get started.</p>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((project, i) => (
              <motion.div key={project.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}>
                <Card className="border-border/50 hover:border-border transition-all cursor-pointer group" onClick={() => openProject(project)}>
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between mb-3">
                      <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ backgroundColor: (project.color || PROJECT_COLORS[0]) + '15' }}>
                        <FolderKanban className="w-5 h-5" style={{ color: project.color || PROJECT_COLORS[0] }} />
                      </div>
                      <div className="flex items-center gap-1">
                        <button onClick={(e) => { e.stopPropagation(); toggleFavorite(project); }} className="p-1 rounded hover:bg-accent">
                          <Star className={`w-4 h-4 ${project.isFavorite ? 'fill-amber-400 text-amber-400' : 'text-muted-foreground'}`} />
                        </button>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                            <button className="p-1 rounded hover:bg-accent opacity-0 group-hover:opacity-100 transition-opacity"><MoreHorizontal className="w-4 h-4" /></button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem className="text-destructive" onClick={(e) => { e.stopPropagation(); deleteProject(project.id); }}>
                              <Trash2 className="w-4 h-4 mr-2" />Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </div>
                    <h3 className="font-semibold text-sm mb-1 truncate">{project.name}</h3>
                    {project.description && <p className="text-xs text-muted-foreground line-clamp-2 mb-3">{project.description}</p>}
                    <div className="flex items-center gap-3 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1"><MessageSquare className="w-3 h-3" />{project._count?.chats ?? 0}</span>
                      <span className="flex items-center gap-1"><FileText className="w-3 h-3" />{project._count?.documents ?? 0}</span>
                      <span className="flex items-center gap-1"><Image className="w-3 h-3" />{project._count?.images ?? 0}</span>
                    </div>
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