import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { User, Workspace, Project, Chat, Section, Activity } from './types';
import type { PermissionAction, WorkspaceRole } from './permissions-client';

interface AppState {
  view: 'auth' | 'app';
  authView: 'login' | 'register';
  currentSection: Section;
  selectedProjectId: string | null;
  selectedChatId: string | null;
  selectedDocumentId: string | null;
  sidebarOpen: boolean;
  chatSidebarOpen: boolean;
  user: User | null;
  workspace: Workspace | null;
  memberRole: WorkspaceRole;
  permissions: PermissionAction[];
  projects: Project[];
  currentChats: Chat[];
  currentModel: string;
  notifications: Activity[];
  onboardingDone: boolean;
  commandPaletteOpen: boolean;
  mobileMenuOpen: boolean;

  setView: (view: 'auth' | 'app') => void;
  setAuthView: (view: 'login' | 'register') => void;
  setCurrentSection: (section: Section) => void;
  setSelectedProjectId: (id: string | null) => void;
  setSelectedChatId: (id: string | null) => void;
  setSelectedDocumentId: (id: string | null) => void;
  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;
  toggleChatSidebar: () => void;
  setUser: (user: User | null) => void;
  setWorkspace: (workspace: Workspace | null) => void;
  setMemberRole: (role: WorkspaceRole) => void;
  setPermissions: (perms: PermissionAction[]) => void;
  setProjects: (projects: Project[]) => void;
  setCurrentChats: (chats: Chat[]) => void;
  setCurrentModel: (model: string) => void;
  setNotifications: (notifications: Activity[]) => void;
  setOnboardingDone: (done: boolean) => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setMobileMenuOpen: (open: boolean) => void;
  reset: () => void;
}

const initialState = {
  view: 'auth' as const,
  authView: 'login' as const,
  currentSection: 'dashboard' as Section,
  selectedProjectId: null as string | null,
  selectedChatId: null as string | null,
  selectedDocumentId: null as string | null,
  sidebarOpen: true,
  chatSidebarOpen: true,
  user: null as User | null,
  workspace: null as Workspace | null,
  memberRole: 'owner' as WorkspaceRole,
  permissions: [] as PermissionAction[],
  projects: [] as Project[],
  currentChats: [] as Chat[],
  currentModel: 'openai/gpt-4o-mini',
  notifications: [] as Activity[],
  onboardingDone: false,
  commandPaletteOpen: false,
  mobileMenuOpen: false,
};

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      ...initialState,
      setView: (view) => set({ view }),
      setAuthView: (authView) => set({ authView }),
      setCurrentSection: (currentSection) => set({ currentSection }),
      setSelectedProjectId: (selectedProjectId) => set({ selectedProjectId }),
      setSelectedChatId: (selectedChatId) => set({ selectedChatId }),
      setSelectedDocumentId: (selectedDocumentId) => set({ selectedDocumentId }),
      toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
      setSidebarOpen: (open) => set({ sidebarOpen: open }),
      toggleChatSidebar: () => set((s) => ({ chatSidebarOpen: !s.chatSidebarOpen })),
      setUser: (user) => set({ user }),
      setWorkspace: (workspace) => set({ workspace }),
      setMemberRole: (memberRole) => set({ memberRole }),
      setPermissions: (permissions) => set({ permissions }),
      setProjects: (projects) => set({ projects }),
      setCurrentChats: (currentChats) => set({ currentChats }),
      setCurrentModel: (currentModel) => set({ currentModel }),
      setNotifications: (notifications) => set({ notifications }),
      setOnboardingDone: (onboardingDone) => set({ onboardingDone }),
      setCommandPaletteOpen: (commandPaletteOpen) => set({ commandPaletteOpen }),
      setMobileMenuOpen: (mobileMenuOpen) => set({ mobileMenuOpen }),
      reset: () => set(initialState),
    }),
    {
      name: 'nova-app-store',
      partialize: (state) => ({
        user: state.user,
        workspace: state.workspace,
        currentModel: state.currentModel,
        sidebarOpen: state.sidebarOpen,
        chatSidebarOpen: state.chatSidebarOpen,
        onboardingDone: state.onboardingDone,
      }),
    }
  )
);
