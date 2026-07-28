'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { useAppStore } from '@/lib/store';
import { AuthForm } from '@/components/auth/auth-form';
import { AppSidebar } from '@/components/layout/app-sidebar';
import { AppHeader } from '@/components/layout/app-header';
import { AnimatePresence, motion } from 'framer-motion';

const DashboardView = dynamic(() => import('@/components/dashboard/dashboard-view').then(m => ({ default: m.DashboardView })), { ssr: false });
const ChatView = dynamic(() => import('@/components/chat/chat-view').then(m => ({ default: m.ChatView })), { ssr: false });
const ProjectsView = dynamic(() => import('@/components/projects/projects-view').then(m => ({ default: m.ProjectsView })), { ssr: false });
const DocumentsView = dynamic(() => import('@/components/documents/documents-view').then(m => ({ default: m.DocumentsView })), { ssr: false });
const ResearchView = dynamic(() => import('@/components/research/research-view').then(m => ({ default: m.ResearchView })), { ssr: false });
const KnowledgeView = dynamic(() => import('@/components/knowledge/knowledge-view').then(m => ({ default: m.KnowledgeView })), { ssr: false });
const ImagesView = dynamic(() => import('@/components/images/images-view').then(m => ({ default: m.ImagesView })), { ssr: false });
const VideoView = dynamic(() => import('@/components/video/video-view').then(m => ({ default: m.VideoView })), { ssr: false });
const AgentsView = dynamic(() => import('@/components/agents/agents-view').then(m => ({ default: m.AgentsView })), { ssr: false });
const WorkflowsView = dynamic(() => import('@/components/workflows/workflows-view').then(m => ({ default: m.WorkflowsView })), { ssr: false });
const MarketplaceView = dynamic(() => import('@/components/marketplace/marketplace-view').then(m => ({ default: m.MarketplaceView })), { ssr: false });
const BillingView = dynamic(() => import('@/components/billing/billing-view').then(m => ({ default: m.BillingView })), { ssr: false });
const ApiKeysView = dynamic(() => import('@/components/apikeys/api-keys-view').then(m => ({ default: m.ApiKeysView })), { ssr: false });
const SettingsView = dynamic(() => import('@/components/settings/settings-view').then(m => ({ default: m.SettingsView })), { ssr: false });
const SupportView = dynamic(() => import('@/components/support/support-view').then(m => ({ default: m.SupportView })), { ssr: false });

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
