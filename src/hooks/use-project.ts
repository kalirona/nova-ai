'use client';

import { createContext, useContext } from 'react';
import type { Project } from '@/lib/types';

export interface ProjectContextValue {
  project: Project | null;
  projectId: string | null;
  workspaceId: string | null;
  tab: string;
  loading: boolean;
  error: string | null;
  isArchived: boolean;
  refreshProject: () => void;
  updateProject: (data: Partial<Project>) => Promise<void>;
  setTab: (tab: string) => void;
  closeProject: () => void;
}

export const ProjectContext = createContext<ProjectContextValue | null>(null);

export function useProject(): ProjectContextValue {
  const ctx = useContext(ProjectContext);
  if (!ctx) {
    throw new Error('useProject must be used within a <ProjectProvider>');
  }
  return ctx;
}
