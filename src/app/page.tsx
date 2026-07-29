'use client';

import { useEffect, useState } from 'react';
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
// Section views - keep exact import patterns (named-export vs default)
// ---------------------------------------------------------------------------
const DashboardView = dynamic(() => import('@/components/dashboard/dashboard-view').then(m => ({ default: m.DashboardView })), { ssr: false });
const AssistantView = dynamic(() => import('@/components/assistant/assistant-view').then(m => ({ default: m.AssistantView })), { ssr: false });
const BusinessesView = dynamic(() => import('@/components/businesses/businesses-view').then(m => ({ default: m.BusinessesView })), { ssr: false });
const PagesView = dynamic(() => import('@/components/pages/pages-view').then(m => ({ default: m.PagesView })), { ssr: false });
const KnowledgeView = dynamic(() => import('@/components/knowledge/knowledge-view').then(m => ({ default: m.KnowledgeView })), { ssr: false });
const MediaView = dynamic(() => import('@/components/media/media-view').then(m => ({ default: m.MediaView })), { ssr: false });
const ChatbotsView = dynamic(() => import('@/components/chatbots/chatbots-view').then(m => ({ default: m.ChatbotsView })), { ssr: false });
const BillingView = dynamic(() => import('@/components/billing/billing-view').then(m => ({ default: m.BillingView })), { ssr: false });
const SettingsView = dynamic(() => import('@/components/settings/settings-view').then(m => ({ default: m.SettingsView })), { ssr: false });
const SupportView = dynamic(() => import('@/components/support/support-view'), { ssr: false });

// Hidden module views (kept but not in sidebar)
const ResearchView = dynamic(() => import('@/components/research/research-view'), { ssr: false });
const VideoView = dynamic(() => import('@/components/video/video-view'), { ssr: false });
const WorkflowsView = dynamic(() => import('@/components/workflows/workflows-view'), { ssr: false });
const MarketplaceView = dynamic(() => import('@/components/marketplace/marketplace-view'), { ssr: false });
const ApiKeysView = dynamic(() => import('@/components/apikeys/api-keys-view').then(m => ({ default: m.ApiKeysView })), { ssr: false });

// ---------------------------------------------------------------------------
// New layout components - dynamic import with graceful fallback on failure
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



// ---------------------------------------------------------------------------
// Mobile breakpoint - matches Tailwind md (768px)
// ---------------------------------------------------------------------------
const MOBILE_BREAKPOINT = 768;

function useIsMobile() {
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < MOBILE_BREAKPOINT);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  return isMobile;
}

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
    setUser,
    setWorkspace,
    setView,
    setBusinesses,
    setCurrentThreads,
    setMobileMenuOpen,
    setMemberRole,
    setPermissions,
  } = useAppStore();

  const isMobile = useIsMobile();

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
          setView('app');
        } else { setView('auth'); }
      })
      .catch(() => setView('auth'));
  }, [setUser, setWorkspace, setView, setMemberRole, setPermissions]);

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
  if (view === 'auth') return <AuthForm />;

  // ---- Section renderer ----
  const renderSection = () => {
    switch (currentSection) {
      case 'dashboard': return <DashboardView />;
      case 'assistant': return <AssistantView />;
      case 'businesses': return <BusinessesView />;
      case 'pages': return <PagesView />;
      case 'knowledge': return <KnowledgeView />;
      case 'media': return <MediaView />;
      case 'chatbots': return <ChatbotsView />;
      case 'billing': return <BillingView />;
      case 'settings': return <SettingsView />;
      case 'support': return <SupportView />;
      // Hidden modules
      case 'research': return <ResearchView />;
      case 'videos': return <VideoView />;
      case 'workflows': return <WorkflowsView />;
      case 'marketplace': return <MarketplaceView />;
      case 'api-keys': return <ApiKeysView />;
      default: return <DashboardView />;
    }
  };

  // ---- Sidebar content (shared between desktop and mobile) ----
  const sidebarContent = (
    <AppSidebar collapsed={isMobile ? false : !sidebarOpen} />
  );

  return (
    <div className="h-screen flex overflow-hidden">
      {/* Desktop sidebar - always visible, collapsible */}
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
        {/* Header with mobile hamburger */}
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

        {/* Onboarding tour (only shows if not completed) */}
        {!onboardingDone && <OnboardingTour />}

        {/* Section content with transitions */}
        <div id="main-content" role="region" aria-label="Main content" className="flex-1 min-h-0 flex flex-col">
        <AnimatePresence mode="wait">
          <motion.div
            key={currentSection}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.15 }}
            className="flex-1 min-h-0 flex flex-col overflow-hidden"
          >
            {renderSection()}
          </motion.div>
        </AnimatePresence>
        </div>

        {/* Status bar footer */}
        <AppFooter />
      </main>

      {/* Command palette - handles its own Cmd+K listener */}
      <CommandPalette />
    </div>
  );
}
