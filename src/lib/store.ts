import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Business, Workspace, AssistantThread, Section, Activity } from './types';
import type { PermissionAction, WorkspaceRole } from './permissions-client';

interface AppState {
  view: 'auth' | 'app';
  authView: 'login' | 'register' | 'forgot-password';
  currentSection: Section;
  selectedBusinessId: string | null;
  selectedThreadId: string | null;
  selectedPageId: string | null;
  sidebarOpen: boolean;
  threadSidebarOpen: boolean;
  user: { id: string; email: string; name: string | null; image: string | null; role: string; credits: number; createdAt: string } | null;
  workspace: Workspace | null;
  memberRole: WorkspaceRole;
  permissions: PermissionAction[];
  businesses: Business[];
  currentThreads: AssistantThread[];
  currentModel: string;
  notifications: Activity[];
  onboardingDone: boolean;
  commandPaletteOpen: boolean;
  mobileMenuOpen: boolean;
  maintenanceMessage: string;
  showLanding: boolean;
  shortcutsOpen: boolean;

  setView: (view: 'auth' | 'app') => void;
  setAuthView: (view: 'login' | 'register' | 'forgot-password') => void;
  setCurrentSection: (section: Section) => void;
  setSelectedBusinessId: (id: string | null) => void;
  setSelectedThreadId: (id: string | null) => void;
  setSelectedPageId: (id: string | null) => void;
  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;
  toggleThreadSidebar: () => void;
  setUser: (user: AppState['user']) => void;
  setWorkspace: (workspace: Workspace | null) => void;
  setMemberRole: (role: WorkspaceRole) => void;
  setPermissions: (perms: PermissionAction[]) => void;
  setBusinesses: (businesses: Business[]) => void;
  setCurrentThreads: (threads: AssistantThread[]) => void;
  setCurrentModel: (model: string) => void;
  setNotifications: (notifications: Activity[]) => void;
  setOnboardingDone: (done: boolean) => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setMobileMenuOpen: (open: boolean) => void;
  setMaintenanceMode: (msg: string) => void;
  setShowLanding: (v: boolean) => void;
  setShortcutsOpen: (open: boolean) => void;
  reset: () => void;
}

const initialState = {
  view: 'auth' as const,
  authView: 'login' as const,
  currentSection: 'dashboard' as Section,
  selectedBusinessId: null as string | null,
  selectedThreadId: null as string | null,
  selectedPageId: null as string | null,
  sidebarOpen: true,
  threadSidebarOpen: true,
  user: null as AppState['user'],
  workspace: null as Workspace | null,
  memberRole: 'member' as WorkspaceRole,
  permissions: [] as PermissionAction[],
  businesses: [] as Business[],
  currentThreads: [] as AssistantThread[],
  currentModel: 'openai/gpt-4o-mini',
  notifications: [] as Activity[],
  onboardingDone: false,
  commandPaletteOpen: false,
  mobileMenuOpen: false,
  maintenanceMessage: '',
  showLanding: true,
  shortcutsOpen: false,
};

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      ...initialState,
      setView: (view) => set({ view }),
      setAuthView: (authView) => set({ authView }),
      setCurrentSection: (currentSection) => set({ currentSection }),
      setSelectedBusinessId: (selectedBusinessId) => set({ selectedBusinessId }),
      setSelectedThreadId: (selectedThreadId) => set({ selectedThreadId }),
      setSelectedPageId: (selectedPageId) => set({ selectedPageId }),
      toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
      setSidebarOpen: (open) => set({ sidebarOpen: open }),
      toggleThreadSidebar: () => set((s) => ({ threadSidebarOpen: !s.threadSidebarOpen })),
      setUser: (user) => set({ user }),
      setWorkspace: (workspace) => set({ workspace }),
      setMemberRole: (memberRole) => set({ memberRole }),
      setPermissions: (permissions) => set({ permissions }),
      setBusinesses: (businesses) => set({ businesses }),
      setCurrentThreads: (currentThreads) => set({ currentThreads }),
      setCurrentModel: (currentModel) => set({ currentModel }),
      setNotifications: (notifications) => set({ notifications }),
      setOnboardingDone: (onboardingDone) => set({ onboardingDone }),
      setCommandPaletteOpen: (commandPaletteOpen) => set({ commandPaletteOpen }),
      setMobileMenuOpen: (mobileMenuOpen) => set({ mobileMenuOpen }),
      setMaintenanceMode: (maintenanceMessage) => set({ maintenanceMessage }),
      setShowLanding: (showLanding) => set({ showLanding }),
      setShortcutsOpen: (shortcutsOpen) => set({ shortcutsOpen }),
      reset: () => set(initialState),
    }),
    {
      name: 'bh-app-store',
      partialize: (state) => ({
        user: state.user,
        workspace: state.workspace,
        currentModel: state.currentModel,
        sidebarOpen: state.sidebarOpen,
        threadSidebarOpen: state.threadSidebarOpen,
        onboardingDone: state.onboardingDone,
      }),
    }
  )
);
