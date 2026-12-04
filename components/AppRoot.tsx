'use client';

import React, { useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import { AppProvider, useApp } from '@/lib/AppContext';
import { t } from '@/lib/i18n';
import PublicLanding from './PublicLanding';
import AuthFlow from './AuthFlow';
import AppShell from './AppShell';
import DashboardView from './DashboardView';
import Stage1Onboarding from './Stage1Onboarding';
import Stage2Analysis from './Stage2Analysis';
import Stage3Library from './Stage3Library';
import TendersListView from './TendersListView';
import ConceptStudio from './ConceptStudio';
import AccountAndSettings from './AccountAndSettings';
import AiOpsAndHelp from './AiOpsAndHelp';
import WinmentAdminView from './WinmentAdminView';
import { ChecklistModal, TechnicalTourModal } from './TechnicalTourModal';

function RouterContent() {
  const { state, hydrated, setRoute } = useApp();
  const tr = t(state.language);
  const [tourOpen, setTourOpen] = useState(false);
  const [checklistOpen, setChecklistOpen] = useState(false);

  if (!hydrated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7F5FA] dark:bg-[#100B19]">
        <div className="text-center space-y-2">
          <p className="font-display text-2xl font-semibold text-[#1C122D] dark:text-white">
            KonzeptWerk
          </p>
          <p className="text-xs text-[#5A4E6E] dark:text-[#B9AECB]">
            Lade lokalen Arbeitsbereich aus IndexedDB...
          </p>
        </div>
      </div>
    );
  }

  if (state.route === 'landing') {
    return (
      <>
        <PublicLanding onOpenTour={() => setTourOpen(true)} />
        {tourOpen && <TechnicalTourModal onClose={() => setTourOpen(false)} />}
      </>
    );
  }

  if (state.route === 'auth') {
    return <AuthFlow />;
  }

  const renderPage = () => {
    switch (state.route) {
      case 'dashboard':
        return (
          <DashboardView
            onOpenTour={() => setTourOpen(true)}
            onOpenChecklist={() => setChecklistOpen(true)}
          />
        );
      case 'onboarding':
        return <Stage1Onboarding />;
      case 'analysis_opt':
        return <Stage2Analysis />;
      case 'library':
        return <Stage3Library />;
      case 'tenders':
        return <TendersListView />;
      case 'concept_studio':
        return <ConceptStudio key="concept_studio" />;
      case 'layout_export':
        return <ConceptStudio key="layout_export" initialStep={5} />;
      case 'ai_ops':
        return <AiOpsAndHelp mode="ops" />;
      case 'how_ai_works':
        return <AiOpsAndHelp mode="how_ai_works" />;
      case 'account':
        return <AccountAndSettings />;
      case 'roadmap':
        return <AccountAndSettings showRoadmapOnly />;
      case 'winment_admin':
        return <WinmentAdminView />;
      case 'cross_tenant_404':
        return (
          <div className="max-w-xl mx-auto my-12 rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-8 text-center space-y-4">
            <ShieldAlert className="w-10 h-10 mx-auto text-[#B91C1C] dark:text-[#F87171]" />
            <p className="font-mono text-xs text-[#6C5D85]">HTTP 404 · TENANT_ISOLATION_GUARD</p>
            <h1 className="font-display text-2xl font-semibold">{tr.labels.crossTenantTitle}</h1>
            <p className="text-sm text-[#5A4E6E] dark:text-[#B9AECB]">
              {tr.labels.crossTenantDesc}
            </p>
            <button
              type="button"
              onClick={() => setRoute('dashboard')}
              className="px-4 py-2 rounded-lg bg-[#231738] text-white dark:bg-[#D4A843] dark:text-[#191224] text-xs font-semibold"
            >
              {tr.labels.backToDashboard}
            </button>
          </div>
        );
      default:
        return (
          <DashboardView
            onOpenTour={() => setTourOpen(true)}
            onOpenChecklist={() => setChecklistOpen(true)}
          />
        );
    }
  };

  return (
    <AppShell
      onOpenTour={() => setTourOpen(true)}
      onOpenChecklist={() => setChecklistOpen(true)}
    >
      {renderPage()}
      {tourOpen && <TechnicalTourModal onClose={() => setTourOpen(false)} />}
      {checklistOpen && <ChecklistModal onClose={() => setChecklistOpen(false)} />}
    </AppShell>
  );
}

export default function AppRoot() {
  return (
    <AppProvider>
      <RouterContent />
    </AppProvider>
  );
}
