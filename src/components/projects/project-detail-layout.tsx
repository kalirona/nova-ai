'use client';

import { useState, useEffect, useCallback } from 'react';
import { useProject } from '@/hooks/use-project';
import { ProjectProvider } from '@/components/projects/project-provider';
import { usePermission } from '@/hooks/use-permission';
import { authHeaders } from '@/hooks/use-auth-headers';
import { formatRelativeTime, cn } from '@/lib/utils';
import { BUSINESS_COLORS, BUSINESS_ICONS } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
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
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import {
  ChevronLeft,
  FolderKanban,
  Star,
  Pencil,
  MoreHorizontal,
  Archive,
  Trash2,
  LayoutDashboard,
  MessageSquare,
  FileText,
  BookOpen,
  FlaskConical,
  Image as ImageIcon,
  Bot,
  Activity,
  Plus,
  Clock,
  Undo2,
  ChevronRight,
  ShieldAlert,
  Inbox,
  FolderOpen,
  Brain,
  Camera,
  Users,
  History,
  SearchX,
  Building2,
  Rocket,
  Zap,
  Globe,
  Code,
  Lightbulb,
  Target,
  Shield,
  Crown,
  Heart,
  Megaphone,
} from 'lucide-react';

/* ─── Icon map for BUSINESS_ICONS → Lucide component ─── */
const ICON_MAP: Record<string, React.ElementType> = {
  'building-2': Building2,
  'rocket': Rocket,
  'star': Star,
  'heart': Heart,
  'zap': Zap,
  'globe': Globe,
  'code': Code,
  'book': BookOpen,
  'lightbulb': Lightbulb,
  'target': Target,
  'shield': Shield,
  'crown': Crown,
  folder: FolderKanban,
  megaphone: Megaphone,
  flask: FlaskConical,
};

/* ─── Tab definitions ─── */
const PROJECT_TABS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'chat', label: 'Chat', icon: MessageSquare },
  { id: 'documents', label: 'Documents', icon: FileText },
  { id: 'knowledge', label: 'Knowledge', icon: BookOpen },
  { id: 'research', label: 'Research', icon: FlaskConical },
  { id: 'media', label: 'Media', icon: ImageIcon },
  { id: 'employees', label: 'AI Employees', icon: Bot },
  { id: 'activity', label: 'Activity', icon: Activity },
] as const;

type TabId = (typeof PROJECT_TABS)[number]['id'];

/* ─── Summary types ─── */
interface SummaryCounts {
  chats: number;
  documents: number;
  knowledge: number;
  images: number;
  agents: number;
}

interface SummaryActivity {
  id: string;
  type: string;
  description: string;
  createdAt: string;
}

interface ProjectSummary {
  project: {
    id: string;
    name: string;
    description: string | null;
    icon: string | null;
    color: string | null;
    isFavorite: boolean;
    status: string;
    createdAt: string;
    updatedAt: string;
    workspaceId: string;
  };
  counts: SummaryCounts;
  recentActivity: SummaryActivity[];
}

/* ─── Placeholder component for non-overview tabs ─── */
function PlaceholderTab({
  icon: Icon,
  title,
  description,
  actionLabel,
  onAction,
  projectId,
  workspaceId,
}: {
  icon: React.ElementType;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  projectId?: string | null;
  workspaceId?: string | null;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="flex flex-col items-center justify-center py-20 text-center max-w-lg mx-auto"
    >
      <div
        className="w-16 h-16 rounded-2xl bg-bh/10 flex items-center justify-center mb-6"
      >
        <Icon className="w-8 h-8 text-bh/60" />
      </div>
      <h2 className="text-lg font-semibold mb-2">{title}</h2>
      <p className="text-sm text-muted-foreground mb-6 max-w-sm">
        {description}
      </p>
      {actionLabel && onAction && (
        <Button
          className="bg-bh hover:bg-bh/90 text-bh-foreground"
          onClick={onAction}
        >
          <Plus className="w-4 h-4 mr-2" />
          {actionLabel}
        </Button>
      )}
      <p className="text-xs text-muted-foreground/60 mt-8">
        Resources will be scoped to this project automatically.
      </p>
      {projectId && workspaceId && (
        <div className="mt-4 flex gap-2">
          <Badge variant="secondary" className="text-[10px]">
            Project: {projectId.slice(0, 8)}…
          </Badge>
          <Badge variant="secondary" className="text-[10px]">
            Workspace: {workspaceId.slice(0, 8)}…
          </Badge>
        </div>
      )}
    </motion.div>
  );
}

/* ─── Overview tab ─── */
function OverviewTab({
  projectId,
  projectDescription,
  setTab,
}: {
  projectId: string | null;
  projectDescription: string | null;
  setTab: (tab: string) => void;
}) {
  const [summary, setSummary] = useState<ProjectSummary | null>(null);
  const [loadingSummary, setLoadingSummary] = useState(true);

  const fetchSummary = useCallback(async () => {
    if (!projectId) return;
    setLoadingSummary(true);
    try {
      const res = await fetch(`/api/businesses/${projectId}/summary`, {
        headers: authHeaders(),
      });
      if (!res.ok) return;
      const data = await res.json();
      setSummary(data);
    } catch {
      /* summary is non-critical */
    } finally {
      setLoadingSummary(false);
    }
  }, [projectId]);

  useEffect(() => {
    fetchSummary();
  }, [fetchSummary]);

  const quickActions = [
    { label: 'New Chat', icon: MessageSquare, tab: 'chat' as const },
    { label: 'Create Document', icon: FileText, tab: 'documents' as const },
    { label: 'Add Knowledge', icon: BookOpen, tab: 'knowledge' as const },
    { label: 'Create AI Employee', icon: Bot, tab: 'employees' as const },
  ];

  const resourceCards = [
    { label: 'Chats', icon: MessageSquare, key: 'chats' as const },
    { label: 'Documents', icon: FileText, key: 'documents' as const },
    { label: 'Knowledge', icon: BookOpen, key: 'knowledge' as const },
    { label: 'Images', icon: ImageIcon, key: 'images' as const },
    { label: 'AI Employees', icon: Bot, key: 'agents' as const },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="space-y-8"
    >
      {/* Description */}
      <div>
        <h2 className="text-base font-semibold mb-2">About this project</h2>
        <p className={cn('text-sm', projectDescription ? 'text-muted-foreground' : 'text-muted-foreground italic')}>
          {projectDescription || 'No description'}
        </p>
      </div>

      <Separator />

      {/* Quick Actions */}
      <div>
        <h2 className="text-base font-semibold mb-3">Quick Actions</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {quickActions.map((action) => (
            <Button
              key={action.tab}
              variant="outline"
              className="h-auto py-3 flex-col gap-2 hover:border-bh/40 hover:bg-bh/5 transition-colors"
              onClick={() => setTab(action.tab)}
            >
              <action.icon className="w-5 h-5 text-bh" />
              <span className="text-xs font-medium">{action.label}</span>
            </Button>
          ))}
        </div>
      </div>

      <Separator />

      {/* Resource Counts */}
      <div>
        <h2 className="text-base font-semibold mb-3">Resources</h2>
        {loadingSummary ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {resourceCards.map((c) => (
              <Card key={c.key} className="py-4 gap-0">
                <CardContent className="p-4">
                  <Skeleton className="w-8 h-8 rounded-lg mb-3" />
                  <Skeleton className="h-4 w-12 mb-1" />
                  <Skeleton className="h-6 w-8" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {resourceCards.map((card) => (
              <motion.div
                key={card.key}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.05 * resourceCards.indexOf(card) }}
              >
                <Card className="py-4 gap-0">
                  <CardContent className="p-4">
                    <div className="w-8 h-8 rounded-lg bg-bh/10 flex items-center justify-center mb-3">
                      <card.icon className="w-4 h-4 text-bh" />
                    </div>
                    <p className="text-xs text-muted-foreground mb-1">{card.label}</p>
                    <p className="text-2xl font-bold">
                      {summary?.counts?.[card.key] ?? 0}
                    </p>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        )}
      </div>

      <Separator />

      {/* Recent Activity */}
      <div>
        <h2 className="text-base font-semibold mb-3">Recent Activity</h2>
        {loadingSummary ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="flex items-center gap-3">
                <Skeleton className="w-8 h-8 rounded-full shrink-0" />
                <div className="flex-1 space-y-1">
                  <Skeleton className="h-4 w-full max-w-xs" />
                  <Skeleton className="h-3 w-16" />
                </div>
              </div>
            ))}
          </div>
        ) : summary?.recentActivity && summary.recentActivity.length > 0 ? (
          <div className="space-y-1">
            {summary.recentActivity.map((item) => (
              <div
                key={item.id}
                className="flex items-center gap-3 py-2 px-3 rounded-lg hover:bg-muted/50 transition-colors"
              >
                <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center shrink-0">
                  <Activity className="w-3.5 h-3.5 text-muted-foreground" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm truncate">{item.description}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatRelativeTime(item.createdAt)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center py-8 text-center">
            <Inbox className="w-10 h-10 text-muted-foreground/30 mb-3" />
            <p className="text-sm text-muted-foreground">No recent activity</p>
          </div>
        )}
      </div>
    </motion.div>
  );
}

/* ─── Main inner component (uses project context) ─── */
function ProjectDetailInner() {
  const {
    project,
    projectId,
    workspaceId,
    tab,
    loading,
    error,
    isArchived,
    refreshProject,
    updateProject,
    setTab,
    closeProject,
  } = useProject();

  const can = usePermission();

  /* ── Edit dialog state ── */
  const [editOpen, setEditOpen] = useState(false);
  const [editName, setEditName] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editColor, setEditColor] = useState(BUSINESS_COLORS[0]);
  const [editIcon, setEditIcon] = useState('building-2');

  /* ── Archive / Delete dialog state ── */
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  /* ── Restore loading ── */
  const [restoring, setRestoring] = useState(false);

  /* Populate edit form when dialog opens */
  useEffect(() => {
    if (editOpen && project) {
      setEditName(project.name);
      setEditDescription(project.description || '');
      setEditColor(project.color || BUSINESS_COLORS[0]);
      setEditIcon(project.icon || 'building-2');
    }
  }, [editOpen, project]);

  /* Get the project icon component */
  const ProjectIcon = project?.icon
    ? ICON_MAP[project.icon]
    : FolderKanban;

  /* Get the active tab label */
  const activeTabLabel =
    PROJECT_TABS.find((t) => t.id === tab)?.label ?? 'Overview';

  /* ── Save edit ── */
  const handleSaveEdit = async () => {
    if (!editName.trim()) return;
    await updateProject({
      name: editName.trim(),
      description: editDescription.trim() || null,
      color: editColor,
      icon: editIcon,
    });
    setEditOpen(false);
  };

  /* ── Archive ── */
  const handleArchive = async () => {
    if (!projectId) return;
    setActionLoading(true);
    try {
      const res = await fetch(`/api/businesses/${projectId}`, {
        method: 'DELETE',
        headers: { ...authHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'archive' }),
      });
      if (!res.ok) {
        toast.error('Failed to archive project');
        return;
      }
      toast.success('Project archived');
      setArchiveOpen(false);
      closeProject();
    } catch {
      toast.error('Network error');
    } finally {
      setActionLoading(false);
    }
  };

  /* ── Delete ── */
  const handleDelete = async () => {
    if (!projectId) return;
    setActionLoading(true);
    try {
      const res = await fetch(`/api/businesses/${projectId}`, {
        method: 'DELETE',
        headers: { ...authHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'delete' }),
      });
      if (!res.ok) {
        toast.error('Failed to delete project');
        return;
      }
      toast.success('Project permanently deleted');
      setDeleteOpen(false);
      closeProject();
    } catch {
      toast.error('Network error');
    } finally {
      setActionLoading(false);
    }
  };

  /* ── Restore ── */
  const handleRestore = async () => {
    if (!projectId) return;
    setRestoring(true);
    try {
      const res = await fetch(`/api/businesses/${projectId}`, {
        method: 'PATCH',
        headers: { ...authHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'restore' }),
      });
      if (!res.ok) {
        toast.error('Failed to restore project');
        return;
      }
      toast.success('Project restored');
      refreshProject();
    } catch {
      toast.error('Network error');
    } finally {
      setRestoring(false);
    }
  };

  /* ── Toggle favorite ── */
  const handleToggleFavorite = () => {
    if (project) {
      updateProject({ isFavorite: !project.isFavorite });
    }
  };

  /* ═══════════════════════════════════════════
     LOADING STATE
     ═══════════════════════════════════════════ */
  if (loading) {
    return (
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
        {/* Header skeleton */}
        <div className="shrink-0 border-b px-4 sm:px-6 py-4">
          <div className="flex items-center gap-3">
            <Skeleton className="w-8 h-8 rounded-lg" />
            <Skeleton className="w-10 h-10 rounded-xl shrink-0" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-5 w-48 max-w-full" />
              <Skeleton className="h-4 w-64 max-w-full hidden sm:block" />
            </div>
            <div className="flex gap-2">
              <Skeleton className="w-8 h-8 rounded-lg" />
              <Skeleton className="w-8 h-8 rounded-lg" />
              <Skeleton className="w-8 h-8 rounded-lg" />
            </div>
          </div>
        </div>
        {/* Tab bar skeleton */}
        <div className="shrink-0 border-b px-4 sm:px-6">
          <div className="flex gap-6 py-2">
            {[1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} className="h-5 w-20" />
            ))}
          </div>
        </div>
        {/* Content skeleton */}
        <div className="flex-1 min-h-0 overflow-y-auto p-6">
          <div className="max-w-4xl mx-auto space-y-6">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-20 w-full max-w-lg" />
            <Separator />
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[1, 2, 3, 4].map((i) => (
                <Skeleton key={i} className="h-24 rounded-xl" />
              ))}
            </div>
            <Separator />
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
              {[1, 2, 3, 4, 5].map((i) => (
                <Skeleton key={i} className="h-28 rounded-xl" />
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* ═══════════════════════════════════════════
     ERROR STATE
     ═══════════════════════════════════════════ */
  if (error) {
    const isNotFound = error === 'Project not found';
    return (
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
        <div className="flex-1 min-h-0 flex items-center justify-center p-6">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="flex flex-col items-center text-center max-w-sm"
          >
            <div className="w-16 h-16 rounded-2xl bg-destructive/10 flex items-center justify-center mb-4">
              {isNotFound ? (
                <SearchX className="w-8 h-8 text-destructive/60" />
              ) : (
                <ShieldAlert className="w-8 h-8 text-destructive/60" />
              )}
            </div>
            <h2 className="text-lg font-semibold mb-2">
              {isNotFound ? 'Project Not Found' : 'Something went wrong'}
            </h2>
            <p className="text-sm text-muted-foreground mb-6">
              {isNotFound
                ? 'The project you are looking for does not exist or you do not have access to it.'
                : error}
            </p>
            <Button variant="outline" onClick={closeProject}>
              <ChevronLeft className="w-4 h-4 mr-2" />
              Back to Projects
            </Button>
          </motion.div>
        </div>
      </div>
    );
  }

  /* ═══════════════════════════════════════════
     PROJECT LOADED — Main layout
     ═══════════════════════════════════════════ */
  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
      {/* ── Archived banner ── */}
      <AnimatePresence>
        {isArchived && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="shrink-0 overflow-hidden"
          >
            <div className="bg-amber-50 dark:bg-amber-950/30 border-b border-amber-200 dark:border-amber-800 px-4 sm:px-6 py-2.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm text-amber-800 dark:text-amber-200">
                <Archive className="w-4 h-4 shrink-0" />
                <span className="font-medium">This project is archived</span>
              </div>
              {can('project:update') && (
                <Button
                  variant="outline"
                  size="sm"
                  className="border-amber-300 dark:border-amber-700 hover:bg-amber-100 dark:hover:bg-amber-900/40 text-amber-800 dark:text-amber-200 h-7 text-xs"
                  onClick={handleRestore}
                  disabled={restoring}
                >
                  <Undo2 className="w-3.5 h-3.5 mr-1.5" />
                  {restoring ? 'Restoring…' : 'Restore Project'}
                </Button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Project header ── */}
      <header className="shrink-0 border-b px-4 sm:px-6 py-3">
        <div className="flex items-center gap-3">
          <TooltipProvider delayDuration={300}>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="w-8 h-8 shrink-0"
                  onClick={closeProject}
                  aria-label="Back to projects"
                >
                  <ChevronLeft className="w-4 h-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Back to projects</TooltipContent>
            </Tooltip>
          </TooltipProvider>

          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
            style={{
              backgroundColor: (project?.color || BUSINESS_COLORS[0]) + '15',
            }}
          >
            {ProjectIcon ? (
              <ProjectIcon
                className="w-4.5 h-4.5"
                style={{ color: project?.color || BUSINESS_COLORS[0] }}
              />
            ) : (
              <FolderKanban
                className="w-4.5 h-4.5"
                style={{ color: project?.color || BUSINESS_COLORS[0] }}
              />
            )}
          </div>

          <div className="min-w-0 flex-1">
            <h1 className="text-lg font-bold truncate leading-tight">
              {project?.name}
            </h1>
            {project?.description && (
              <p className="text-sm text-muted-foreground truncate hidden sm:block leading-tight mt-0.5">
                {project.description}
              </p>
            )}
          </div>

          {/* Actions */}
          <div className="flex items-center gap-1 shrink-0">
            <TooltipProvider delayDuration={300}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="w-8 h-8"
                    onClick={handleToggleFavorite}
                    aria-label={
                      project?.isFavorite
                        ? 'Remove from favorites'
                        : 'Add to favorites'
                    }
                  >
                    <Star
                      className={cn(
                        'w-4 h-4',
                        project?.isFavorite
                          ? 'fill-amber-400 text-amber-400'
                          : 'text-muted-foreground'
                      )}
                    />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>
                  {project?.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>

            {can('project:update') && (
              <TooltipProvider delayDuration={300}>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="w-8 h-8"
                      onClick={() => setEditOpen(true)}
                      aria-label="Edit project"
                    >
                      <Pencil className="w-4 h-4" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>Edit project</TooltipContent>
                </Tooltip>
              </TooltipProvider>
            )}

            {(can('project:update') || can('project:delete')) && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="w-8 h-8"
                    aria-label="More actions"
                  >
                    <MoreHorizontal className="w-4 h-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {can('project:update') && !isArchived && (
                    <>
                      <DropdownMenuItem onClick={() => setArchiveOpen(true)}>
                        <Archive className="w-4 h-4 mr-2" />
                        Archive
                      </DropdownMenuItem>
                    </>
                  )}
                  {can('project:delete') && (
                    <DropdownMenuItem
                      className="text-destructive focus:text-destructive"
                      onClick={() => setDeleteOpen(true)}
                    >
                      <Trash2 className="w-4 h-4 mr-2" />
                      Delete Permanently
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </div>
      </header>

      {/* ── Breadcrumbs ── */}
      <nav className="shrink-0 hidden sm:block px-4 sm:px-6 py-1.5" aria-label="Breadcrumb">
        <ol className="flex items-center gap-1 text-xs text-muted-foreground">
          <li>
            <button
              onClick={closeProject}
              className="hover:text-foreground transition-colors"
            >
              Projects
            </button>
          </li>
          <li>
            <ChevronRight className="w-3 h-3 inline" />
          </li>
          <li>
            <button
              onClick={() => setTab('overview')}
              className="hover:text-foreground transition-colors truncate max-w-[180px]"
            >
              {project?.name}
            </button>
          </li>
          <li>
            <ChevronRight className="w-3 h-3 inline" />
          </li>
          <li>
            <span className="text-foreground font-medium">{activeTabLabel}</span>
          </li>
        </ol>
      </nav>

      {/* ── Tab bar ── */}
      <div className="shrink-0 border-b">
        <div className="overflow-x-auto scrollbar-none">
          <div className="flex px-4 sm:px-6 gap-1 min-w-max" role="tablist" aria-label="Project tabs">
            {PROJECT_TABS.map((t) => {
              const isActive = tab === t.id;
              return (
                <button
                  key={t.id}
                  role="tab"
                  aria-selected={isActive}
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => setTab(t.id)}
                  className={cn(
                    'flex items-center gap-1.5 px-3 py-2.5 text-sm font-medium whitespace-nowrap border-b-2 transition-colors -mb-px',
                    isActive
                      ? 'text-bh border-bh'
                      : 'text-muted-foreground border-transparent hover:text-foreground hover:border-border'
                  )}
                >
                  <t.icon className="w-4 h-4" />
                  <span className="hidden sm:inline">{t.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* ── Content area ── */}
      <ScrollArea className="flex-1 min-h-0">
        <div className="p-6">
          <div className="max-w-4xl mx-auto">
            <AnimatePresence mode="wait">
              {tab === 'overview' && (
                <OverviewTab
                  key="overview"
                  projectId={projectId}
                  projectDescription={project?.description ?? null}
                  setTab={setTab}
                />
              )}
              {tab === 'chat' && (
                <PlaceholderTab
                  key="chat"
                  icon={MessageSquare}
                  title="Project Chat"
                  description="Select or create a conversation. All chats in this project are grouped together for easy access."
                  actionLabel="New Chat"
                  onAction={() => setTab('chat')}
                  projectId={projectId}
                  workspaceId={workspaceId}
                />
              )}
              {tab === 'documents' && (
                <PlaceholderTab
                  key="documents"
                  icon={FileText}
                  title="Project Documents"
                  description="Create and manage documents scoped to this project. Draft pages, articles, and more."
                  actionLabel="Create Document"
                  onAction={() => setTab('documents')}
                  projectId={projectId}
                  workspaceId={workspaceId}
                />
              )}
              {tab === 'knowledge' && (
                <PlaceholderTab
                  key="knowledge"
                  icon={BookOpen}
                  title="Project Knowledge"
                  description="Add knowledge bases and reference documents that your AI assistants can use within this project."
                  actionLabel="Add Knowledge"
                  onAction={() => setTab('knowledge')}
                  projectId={projectId}
                  workspaceId={workspaceId}
                />
              )}
              {tab === 'research' && (
                <PlaceholderTab
                  key="research"
                  icon={FlaskConical}
                  title="Project Research"
                  description="Deep-dive into topics with AI-powered research. Coming soon — this feature will let you analyze data and generate reports."
                  projectId={projectId}
                  workspaceId={workspaceId}
                />
              )}
              {tab === 'media' && (
                <PlaceholderTab
                  key="media"
                  icon={ImageIcon}
                  title="Project Media"
                  description="Generate and manage AI images within this project. All media will be automatically organized here."
                  actionLabel="Generate Image"
                  onAction={() => setTab('media')}
                  projectId={projectId}
                  workspaceId={workspaceId}
                />
              )}
              {tab === 'employees' && (
                <PlaceholderTab
                  key="employees"
                  icon={Bot}
                  title="Project AI Employees"
                  description="Create AI-powered chatbot employees with custom personalities, knowledge, and capabilities for this project."
                  actionLabel="Create AI Employee"
                  onAction={() => setTab('employees')}
                  projectId={projectId}
                  workspaceId={workspaceId}
                />
              )}
              {tab === 'activity' && (
                <PlaceholderTab
                  key="activity"
                  icon={Activity}
                  title="Project Activity"
                  description="View a complete log of all actions and changes made within this project."
                  actionLabel="View All Activity"
                  onAction={() => setTab('activity')}
                  projectId={projectId}
                  workspaceId={workspaceId}
                />
              )}
            </AnimatePresence>
          </div>
        </div>
      </ScrollArea>

      {/* ═══════════════════════════════════════════
          EDIT PROJECT DIALOG
          ═══════════════════════════════════════════ */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit Project</DialogTitle>
            <DialogDescription>
              Update your project details, color, and icon.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-2">
            <div className="space-y-2">
              <Label htmlFor="edit-name">Name</Label>
              <Input
                id="edit-name"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                placeholder="Project name"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-description">Description</Label>
              <Textarea
                id="edit-description"
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                placeholder="Optional description"
                rows={3}
              />
            </div>
            <div className="space-y-2">
              <Label>Color</Label>
              <div className="flex gap-2 flex-wrap">
                {BUSINESS_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    className={cn(
                      'w-6 h-6 rounded-full border-2 transition-transform',
                      editColor === c
                        ? 'border-foreground scale-110'
                        : 'border-transparent'
                    )}
                    style={{ backgroundColor: c }}
                    onClick={() => setEditColor(c)}
                    aria-label={`Color ${c}`}
                  />
                ))}
              </div>
            </div>
            <div className="space-y-2">
              <Label>Icon</Label>
              <div className="flex gap-2 flex-wrap">
                {BUSINESS_ICONS.map((iconId) => {
                  const Ic = ICON_MAP[iconId] || FolderKanban;
                  return (
                    <button
                      key={iconId}
                      type="button"
                      className={cn(
                        'w-9 h-9 rounded-lg flex items-center justify-center transition-colors border',
                        editIcon === iconId
                          ? 'border-bh bg-bh/10'
                          : 'border-transparent hover:bg-muted'
                      )}
                      onClick={() => setEditIcon(iconId)}
                      aria-label={`Icon ${iconId}`}
                    >
                      <Ic className="w-4 h-4" />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setEditOpen(false)}>
              Cancel
            </Button>
            <Button
              className="bg-bh hover:bg-bh/90 text-bh-foreground"
              onClick={handleSaveEdit}
              disabled={!editName.trim()}
            >
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ═══════════════════════════════════════════
          ARCHIVE CONFIRMATION
          ═══════════════════════════════════════════ */}
      <AlertDialog open={archiveOpen} onOpenChange={setArchiveOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Archive Project</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to archive &quot;{project?.name}&quot;?
              The project will be hidden from your active list but can be
              restored later. All associated resources will remain intact.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleArchive}
              disabled={actionLoading}
              className="bg-amber-600 hover:bg-amber-700 text-white focus:ring-amber-600"
            >
              {actionLoading ? 'Archiving…' : 'Archive Project'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* ═══════════════════════════════════════════
          DELETE CONFIRMATION
          ═══════════════════════════════════════════ */}
      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="text-destructive">
              Delete Project Permanently
            </AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete
              &quot;{project?.name}&quot; and all its associated data including
              chats, documents, knowledge, images, and AI employees.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={actionLoading}
              className="bg-destructive hover:bg-destructive/90 text-destructive-foreground focus:ring-destructive"
            >
              {actionLoading ? 'Deleting…' : 'Delete Permanently'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

/* ═══════════════════════════════════════════
   Exported component — wraps inner in provider
   ═══════════════════════════════════════════ */
export function ProjectDetailLayout() {
  return (
    <ProjectProvider>
      <ProjectDetailInner />
    </ProjectProvider>
  );
}
