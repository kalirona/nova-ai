'use client';

import { useEffect } from 'react';
import { useIsMobile } from '@/hooks/use-mobile';
import { useUrlParam } from '@/lib/url-store';
import dynamic from 'next/dynamic';
import { useAppStore } from '@/lib/store';
import { getPermissionSet, type WorkspaceRole } from '@/lib/permissions-client';
import { AuthForm } from '@/components/auth/auth-form';
import { AppSidebar } from '@/components/layout/app-sidebar';
import { AppHeader } from '@/components/layout/app-header';
import { AppFooter } from '@/components/layout/app-footer';
import { AnimatePresence, motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { Menu } from 'lucide-react';

// ---------------------------------------------------------------------------
// Error fallback for dynamic imports
// ---------------------------------------------------------------------------
function SectionErrorFallback() {
  return (
    <div className="flex-1 flex items-center justify-center text-muted-foreground text-sm">
      This section failed to load. Try switching to another section.
    </div>
  );
}

// ---------------------------------------------------------------------------
// Section views - keep exact import patterns (named-export vs default)
// All have .catch() to prevent one broken view from crashing the whole app
// ---------------------------------------------------------------------------
const DashboardView = dynamic(() => import('@/components/dashboard/dashboard-view').then(m => ({ default: m.DashboardView })).catch(() => ({ default: SectionErrorFallback })), { ssr: false });
const ConversationsView = dynamic(() => import('@/components/conversations/conversations-view').then(m => ({ default: m.ConversationsView })).catch(() => ({ default: SectionErrorFallback })), { ssr: false });
const AssistantView = dynamic(() => import('@/components/assistant/assistant-view').then(m => ({ default: m.AssistantView })).catch(() => ({ default: SectionErrorFallback })), { ssr: false });
const BusinessesView = dynamic(() => import('@/components/businesses/businesses-view').then(m => ({ default: m.BusinessesView })).catch(() => ({ default: SectionErrorFallback })), { ssr: false });
const PagesView = dynamic(() => import('@/components/pages/pages-view').then(m => ({ default: m.PagesView })).catch(() => ({ default: SectionErrorFallback })), { ssr: false });
const KnowledgeView = dynamic(() => import('@/components/knowledge/knowledge-view').then(m => ({ default: m.KnowledgeView })).catch(() => ({ default: SectionErrorFallback })), { ssr: false });
const MediaView = dynamic(() => import('@/components/media/media-view').then(m => ({ default: m.MediaView })).catch(() => ({ default: SectionErrorFallback })), { ssr: false });
const ChatbotsView = dynamic(() => import('@/components/chatbots/chatbots-view').then(m => ({ default: m.ChatbotsView })).catch(() => ({ default: SectionErrorFallback })), { ssr: false });
const BillingView = dynamic(() => import('@/components/billing/billing-view').then(m => ({ default: m.BillingView })).catch(() => ({ default: SectionErrorFallback })), { ssr: false });
const SettingsView = dynamic(() => import('@/components/settings/settings-view').then(m => ({ default: m.SettingsView })).catch(() => ({ default: SectionErrorFallback })), { ssr: false });
const SupportView = dynamic(() => import('@/components/support/support-view').then(m => ({ default: m.SupportView })).catch(() => ({ default: SectionErrorFallback })), { ssr: false });

// Hidden module views
const ResearchView = dynamic(() => import('@/components/research/research-view').then(m => ({ default: m.ResearchView })).catch(() => ({ default: SectionErrorFallback })), { ssr: false });
const VideoView = dynamic(() => import('@/components/video/video-view').then(m => ({ default: m.VideoView })).catch(() => ({ default: SectionErrorFallback })), { ssr: false });
const WorkflowsView = dynamic(() => import('@/components/workflows/workflows-view').catch(() => ({ default: SectionErrorFallback })), { ssr: false });
const MarketplaceView = dynamic(() => import('@/components/marketplace/marketplace-view').then(m => ({ default: m.MarketplaceView })).catch(() => ({ default: SectionErrorFallback })), { ssr: false });
const ApiKeysView = dynamic(() => import('@/components/apikeys/api-keys-view').then(m => ({ default: m.ApiKeysView })).catch(() => ({ default: SectionErrorFallback })), { ssr: false });
const PlatformAdminView = dynamic(() => import('@/components/platform-admin/platform-admin-view').then(m => ({ default: m.PlatformAdminView })).catch(() => ({ default: SectionErrorFallback })), { ssr: false });
const ActivityView = dynamic(() => import('@/components/activity/activity-view').then(m => ({ default: m.ActivityView })).catch(() => ({ default: SectionErrorFallback })), { ssr: false });
const AiInfraView = dynamic(() => import('@/components/ai-infra/ai-infra-view').then(m => ({ default: m.AiInfraView })).catch(() => ({ default: SectionErrorFallback })), { ssr: false });
const LandingPage = dynamic(() => import('@/components/landing/landing-page').then(m => ({ default: m.LandingPage })).catch(() => ({ default: SectionErrorFallback })), { ssr: false });

// Project workspace
const ProjectDetailLayout = dynamic(() => import('@/components/projects/project-detail-layout').then(m => ({ default: m.ProjectDetailLayout })).catch(() => ({ default: SectionErrorFallback })), { ssr: false });

// ---------------------------------------------------------------------------
// Layout components - graceful fallback on failure
// ---------------------------------------------------------------------------
function FallbackNull() {
  return null;
}

const CommandPalette = dynamic(
  () =>
    import('@/components/layout/command-palette')
      .then(m => ({ default: m.CommandPalette }))
      .catch(() => ({ default: FallbackNull })),
  { ssr: false }
);

const OnboardingTour = dynamic(
  () =>
    import('@/components/layout/onboarding-tour')
      .then(m => ({ default: m.OnboardingTour }))
      .catch(() => ({ default: FallbackNull })),
  { ssr: false }
);

const ShortcutsDialog = dynamic(
  () =>
    import('@/components/layout/shortcuts-dialog')
      .then(m => ({ default: m.ShortcutsDialog }))
      .catch(() => ({ default: FallbackNull })),
  { ssr: false }
);


// ---------------------------------------------------------------------------
// Main Page
// ---------------------------------------------------------------------------
export default function Home() {
  const {
    view,
    currentSection,
    sidebarOpen,
    onboardingDone,
    mobileMenuOpen,
    maintenanceMessage,
    setMaintenanceMode,
    setUser,
    setWorkspace,
    setView,
    setBusinesses,
    setCurrentThreads,
    setMobileMenuOpen,
    setMemberRole,
    setPermissions,
    showLanding,
    setShowLanding,
  } = useAppStore();

  const isMobile = useIsMobile();
  const activeProjectId = useUrlParam('project');

  // ---- Auth: validate session on mount ----
  useEffect(() => {
    const token = localStorage.getItem('bh_token');
    if (!token) { setView('auth'); return; }
    fetch('/api/auth/session', { headers: { authorization: `Bearer ${token}` } })
      .then((r) => r.json())
      .then((data) => {
        if (data.user) {
          setUser(data.user);
          setWorkspace(data.workspace);
          const role = (data.memberRole || 'member') as WorkspaceRole;
          setMemberRole(role);
          setPermissions(getPermissionSet(role));
          if (data.maintenanceMode && data.user.role !== 'owner' && data.user.role !== 'admin') {
            setMaintenanceMode(data.maintenanceMessage || 'We\'ll be back soon!');
          }
          setView('app');
        } else { setView('auth'); }
      })
      .catch(() => setView('auth'));
  }, [setUser, setWorkspace, setView, setMemberRole, setPermissions, setMaintenanceMode]);

  // ---- Load businesses & threads when entering app ----
  useEffect(() => {
    if (view !== 'app') return;
    const token = localStorage.getItem('bh_token');
    if (!token) return;
    const h = { authorization: `Bearer ${token}` };
    fetch('/api/businesses', { headers: h }).then((r) => r.json()).then(setBusinesses).catch(() => {});
    fetch('/api/assistant', { headers: h }).then((r) => r.json()).then(setCurrentThreads).catch(() => {});
  }, [view, setBusinesses, setCurrentThreads]);

  // ---- Close mobile menu on section change ----
  useEffect(() => {
    if (isMobile && mobileMenuOpen) {
      setMobileMenuOpen(false);
    }
  }, [currentSection, isMobile, mobileMenuOpen, setMobileMenuOpen]);

  // ---- Cmd+K / Ctrl+K - prevent browser default so CommandPalette can handle it ----
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
      }
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, []);

  // ---- Auth view ----
  if (view === 'auth') {
    if (showLanding) return <LandingPage onGetStarted={() => setShowLanding(false)} />;
    return <AuthForm />;
  }

  // ---- Project Workspace: when ?project= is in the URL, show ProjectDetailLayout ----
  const isInProjectWorkspace = !!activeProjectId && view === 'app';

  // ---- Section renderer ----
  const renderSection = () => {
    switch (currentSection) {
      case 'dashboard': return <DashboardView />;
      case 'conversations': return <ConversationsView />;
      case 'assistant': return <AssistantView />;
      case 'businesses': return <BusinessesView />;
      case 'pages': return <PagesView />;
      case 'knowledge': return <KnowledgeView />;
      case 'media': return <MediaView />;
      case 'chatbots': return <ChatbotsView />;
      case 'billing': return <BillingView />;
      case 'settings': return <SettingsView />;
      case 'support': return <SupportView />;
      case 'research': return <ResearchView />;
      case 'videos': return <VideoView />;
      case 'workflows': return <WorkflowsView />;
      case 'marketplace': return <MarketplaceView />;
      case 'api-keys': return <ApiKeysView />;
      case 'platform-admin': return <PlatformAdminView />;
      case 'activity': return <ActivityView />;
      case 'ai-infra': return <AiInfraView />;
      default: return <DashboardView />;
    }
  };

  // ---- Sidebar content (shared between desktop and mobile) ----
  const sidebarContent = (
    <AppSidebar collapsed={isMobile ? false : !sidebarOpen} />
  );

  return (
    <div className="h-screen flex overflow-hidden">
      {/* Desktop sidebar */}
      {!isMobile && sidebarContent}

      {/* Mobile sidebar - Sheet overlay */}
      {isMobile && (
        <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
          <SheetContent side="left" className="w-64 p-0 pt-0">
            <SheetTitle className="sr-only">Navigation Menu</SheetTitle>
            {sidebarContent}
          </SheetContent>
        </Sheet>
      )}

      {/* Main content area */}
      <main className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <div className="relative">
          {isMobile && (
            <Button
              variant="ghost"
              size="icon"
              className="absolute left-2 top-1/2 -translate-y-1/2 z-10 w-8 h-8"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </Button>
          )}
          <AppHeader />
        </div>

        {/* Onboarding tour (only shows if not completed and not in project workspace) */}
        {!onboardingDone && !isInProjectWorkspace && <OnboardingTour />}

        {/* Content: Project Workspace or normal section */}
        <div id="main-content" role="region" aria-label="Main content" className="flex-1 min-h-0 flex flex-col">
        <AnimatePresence mode="wait">
          <motion.div
            key={isInProjectWorkspace ? `project-${activeProjectId}` : currentSection}
            initial={{ opacity: 0, y: 8, scale: 0.995 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.995 }}
            transition={{ duration: 0.2, ease: [0.25, 0.1, 0.25, 1] }}
            className="flex-1 min-h-0 flex flex-col overflow-hidden"
          >
            {isInProjectWorkspace ? <ProjectDetailLayout /> : renderSection()}
          </motion.div>
        </AnimatePresence>
        </div>

        {/* Status bar footer */}
        <AppFooter />
      </main>

      {/* Command palette */}
      <CommandPalette />

      {/* Global keyboard shortcuts dialog */}
      <ShortcutsDialog />

      {/* Maintenance mode overlay */}
      {maintenanceMessage && view === 'app' && (
        <div className="fixed inset-0 z-[100] bg-background/80 backdrop-blur-sm flex items-center justify-center">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-card border rounded-2xl shadow-2xl p-8 max-w-md w-full mx-4 text-center"
          >
            <div className="w-16 h-16 rounded-full bg-amber-500/10 flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-amber-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" /></svg>
            </div>
            <h2 className="text-lg font-bold mb-2">Under Maintenance</h2>
            <p className="text-sm text-muted-foreground mb-6">{maintenanceMessage}</p>
            <Button variant="outline" size="sm" onClick={() => setMaintenanceMode('')}>Dismiss</Button>
          </motion.div>
        </div>
      )}
    </div>
  );
}
