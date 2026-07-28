'use client';

import { useEffect } from 'react';
import { useAppStore } from '@/lib/store';
import { ThemeProvider } from 'next-themes';
import { AuthForm } from '@/components/auth/auth-form';
import { AppSidebar } from '@/components/layout/app-sidebar';
import { AppHeader } from '@/components/layout/app-header';
import { DashboardView } from '@/components/dashboard/dashboard-view';
import { ChatView } from '@/components/chat/chat-view';
import { ProjectsView } from '@/components/projects/projects-view';
import { DocumentsView } from '@/components/documents/documents-view';
import { ResearchView } from '@/components/research/research-view';
import { KnowledgeView } from '@/components/knowledge/knowledge-view';
import { ImagesView } from '@/components/images/images-view';
import { VideoView } from '@/components/video/video-view';
import { AgentsView } from '@/components/agents/agents-view';
import { WorkflowsView } from '@/components/workflows/workflows-view';
import { MarketplaceView } from '@/components/marketplace/marketplace-view';
import { BillingView } from '@/components/billing/billing-view';
import { ApiKeysView } from '@/components/apikeys/api-keys-view';
import { SettingsView } from '@/components/settings/settings-view';
import { SupportView } from '@/components/support/support-view';
import { AnimatePresence, motion } from 'framer-motion';

export default function Home() {
  const { view, currentSection, sidebarOpen, user, workspace, setUser, setWorkspace, setView, setCurrentSection, setProjects, setCurrentChats } = useAppStore();

  useEffect(() => {
    const token = localStorage.getItem('nova_token');
    if (!token) { setView('auth'); return; }
    fetch('/api/auth/session', { headers: { authorization: `Bearer ${token}` } })
      .then((r) => r.json())
      .then((data) => {
        if (data.user) {
          setUser(data.user);
          setWorkspace(data.workspace);
          setView('app');
        } else { setView('auth'); }
      })
      .catch(() => setView('auth'));
  }, [setUser, setWorkspace, setView]);

  useEffect(() => {
    if (view !== 'app') return;
    const token = localStorage.getItem('nova_token');
    if (!token) return;
    const h = { authorization: `Bearer ${token}` };
    fetch('/api/projects', { headers: h }).then((r) => r.json()).then(setProjects).catch(() => {});
    fetch('/api/chats', { headers: h }).then((r) => r.json()).then(setCurrentChats).catch(() => {});
  }, [view, setProjects, setCurrentChats]);

  if (view === 'auth') return <AuthForm />;

  const renderSection = () => {
    switch (currentSection) {
      case 'dashboard': return <DashboardView />;
      case 'chat': return <ChatView />;
      case 'projects': return <ProjectsView />;
      case 'documents': return <DocumentsView />;
      case 'research': return <ResearchView />;
      case 'knowledge': return <KnowledgeView />;
      case 'images': return <ImagesView />;
      case 'videos': return <VideoView />;
      case 'agents': return <AgentsView />;
      case 'workflows': return <WorkflowsView />;
      case 'marketplace': return <MarketplaceView />;
      case 'billing': return <BillingView />;
      case 'api-keys': return <ApiKeysView />;
      case 'settings': return <SettingsView />;
      case 'support': return <SupportView />;
      default: return <DashboardView />;
    }
  };

  return (
    <div className="h-screen flex overflow-hidden">
      <AppSidebar collapsed={!sidebarOpen} />
      <div className="flex-1 flex flex-col min-w-0">
        <AppHeader />
        <AnimatePresence mode="wait">
          <motion.div
            key={currentSection}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.15 }}
            className="flex-1 overflow-hidden"
          >
            {renderSection()}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}