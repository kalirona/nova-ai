'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { ProjectContext, type ProjectContextValue } from '@/hooks/use-project';
import { authHeaders } from '@/hooks/use-auth-headers';
import { useUrlParam, pushUrlParams, clearUrlParams } from '@/lib/url-store';
import { toast } from 'sonner';
import type { Project } from '@/lib/types';

const VALID_TABS = ['overview', 'chat', 'documents', 'knowledge', 'research', 'media', 'employees', 'activity'] as const;
type ProjectTab = (typeof VALID_TABS)[number];

function isValidTab(tab: string): tab is ProjectTab {
  return (VALID_TABS as readonly string[]).includes(tab);
}

export function ProjectProvider({ children }: { children: React.ReactNode }) {
  const projectId = useUrlParam('project');
  const rawTab = useUrlParam('tab');
  const tab: ProjectTab = rawTab && isValidTab(rawTab) ? rawTab : 'overview';

  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const fetchProject = useCallback(async () => {
    if (!projectId) {
      setProject(null);
      setError(null);
      return;
    }
    setLoading(true);
    setError(null);
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const res = await fetch(`/api/businesses/${projectId}`, { headers: authHeaders(), signal: controller.signal });
      if (!res.ok) {
        if (res.status === 404 || res.status === 403) {
          setError('Project not found');
          setProject(null);
          return;
        }
        setError('Failed to load project');
        return;
      }
      const data = await res.json();
      setProject(data);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setError('Network error');
    } finally {
      if (abortRef.current === controller) {
        setLoading(false);
      }
    }
  }, [projectId]);

  useEffect(() => {
    fetchProject();
  }, [fetchProject]);

  const refreshProject = useCallback(() => {
    fetchProject();
  }, [fetchProject]);

  const updateProject = useCallback(async (data: Partial<Project>) => {
    if (!projectId) return;
    try {
      const res = await fetch(`/api/businesses/${projectId}`, {
        method: 'PUT',
        headers: { ...authHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        toast.error(d.error || 'Update failed');
        return;
      }
      const updated = await res.json();
      setProject(updated);
      toast.success('Project updated');
    } catch {
      toast.error('Network error');
    }
  }, [projectId]);

  const closeProject = useCallback(() => {
    clearUrlParams();
  }, []);

  const setTab = useCallback((t: string) => {
    const validTab = isValidTab(t) ? t : 'overview';
    pushUrlParams({ tab: validTab });
  }, []);

  const isArchived = project?.status === 'archived' || false;

  const value: ProjectContextValue = {
    project,
    projectId,
    workspaceId: project?.workspaceId ?? null,
    tab,
    loading,
    error,
    isArchived,
    refreshProject,
    updateProject,
    setTab,
    closeProject,
  };

  return <ProjectContext.Provider value={value}>{children}</ProjectContext.Provider>;
}
