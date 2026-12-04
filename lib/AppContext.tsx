'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  AiAgentId,
  AiJob,
  AppState,
  AuditEntry,
  Company,
  DemoEmail,
  Language,
  Persona,
  RouteId,
  Tender,
  ThemeMode,
  ZohoLogEntry,
} from './types';
import { AI_AGENTS_META, createInitialSeedState } from './seedData';
import { clearAllPersistedData, loadPersistedState, savePersistedState } from './storage';

export interface Permissions {
  isWinmentStaff: boolean;
  isWinmentOwner: boolean;
  isCompanyAdmin: boolean;
  isReadOnly: boolean;
  canEditCompany: boolean;
  canEditTenders: boolean;
  canApprove: boolean;
  canAccessActiveCompany: boolean;
}

interface AppContextValue {
  state: AppState;
  hydrated: boolean;
  activePersona: Persona;
  activeCompany: Company;
  activeTender: Tender | undefined;
  permissions: Permissions;
  toast: { id: string; text: string; tone: 'info' | 'success' | 'warning' | 'error' } | null;
  notify: (text: string, tone?: 'info' | 'success' | 'warning' | 'error') => void;
  updateState: (updater: (prev: AppState) => AppState) => void;
  setRoute: (route: RouteId) => void;
  setLanguage: (lang: Language) => void;
  setTheme: (theme: ThemeMode) => void;
  switchPersona: (personaId: string) => void;
  switchCompanyContext: (companyId: string) => void;
  selectTender: (tenderId: string, goToStudio?: boolean) => void;
  openCrossTenantLinkDemo: () => void;
  resetDemo: () => Promise<void>;
  advanceDemoClock: (days: number) => void;
  markCheckCompleted: (checkNum: number) => void;
  logAudit: (
    category: AuditEntry['category'],
    action: string,
    detail: string,
    companyIdOverride?: string | 'platform'
  ) => void;
  addDemoEmail: (email: Omit<DemoEmail, 'id' | 'timestamp' | 'read'>) => void;
  addZohoLog: (entry: Omit<ZohoLogEntry, 'id' | 'timestamp'>) => void;
  runSimulatedAiAgent: (params: {
    agentId: AiAgentId;
    sources: string[];
    onSuccess: (usedFallback: boolean) => string;
  }) => Promise<{ ok: boolean; usedFallback: boolean; job: AiJob }>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>(() => createInitialSeedState());
  const [hydrated, setHydrated] = useState(false);
  const [toast, setToast] = useState<AppContextValue['toast']>(null);

  const notify = useCallback(
    (text: string, tone: 'info' | 'success' | 'warning' | 'error' = 'info') => {
      const id = `t-${Date.now()}`;
      setToast({ id, text, tone });
      setTimeout(() => {
        setToast((cur) => (cur?.id === id ? null : cur));
      }, 4200);
    },
    []
  );

  useEffect(() => {
    let active = true;
    loadPersistedState().then((loaded) => {
      if (!active) return;
      if (loaded && loaded.version === 1 && Array.isArray(loaded.companies) && loaded.companies.length > 0) {
        setState(loaded);
      }
      setHydrated(true);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    savePersistedState(state);
  }, [state, hydrated]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    if (state.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    root.lang = state.language === 'ua' ? 'uk' : state.language;
  }, [state.theme, state.language]);

  const activePersona = useMemo(
    () => state.personas.find((p) => p.id === state.activePersonaId) || state.personas[0],
    [state.personas, state.activePersonaId]
  );

  const activeCompany = useMemo(
    () => state.companies.find((c) => c.id === state.activeCompanyId) || state.companies[0],
    [state.companies, state.activeCompanyId]
  );

  const activeTender = useMemo(() => {
    const companyTenders = state.tenders.filter((t) => t.companyId === activeCompany.id);
    return (
      companyTenders.find((t) => t.id === state.activeTenderId) ||
      companyTenders[0]
    );
  }, [state.tenders, activeCompany.id, state.activeTenderId]);

  const permissions = useMemo<Permissions>(() => {
    const r = activePersona.role;
    const isWinmentStaff = r === 'winment_moderator' || r === 'winment_owner';
    const isWinmentOwner = r === 'winment_owner';
    const isCompanyAdmin = r === 'company_admin';
    const isReadOnly = r === 'read_only';
    const belongsToCompany = activePersona.companyId === activeCompany.id;
    const canAccessActiveCompany = isWinmentStaff
      ? activeCompany.winmentAccessGranted
      : belongsToCompany;

    return {
      isWinmentStaff,
      isWinmentOwner,
      isCompanyAdmin,
      isReadOnly,
      canEditCompany: canAccessActiveCompany && (isCompanyAdmin || isWinmentStaff),
      canEditTenders: canAccessActiveCompany && !isReadOnly,
      canApprove: canAccessActiveCompany && (r === 'approver' || r === 'company_admin' || isWinmentStaff),
      canAccessActiveCompany,
    };
  }, [activePersona, activeCompany]);

  const updateState = useCallback((updater: (prev: AppState) => AppState) => {
    setState((prev) => updater(prev));
  }, []);

  const setRoute = useCallback((route: RouteId) => {
    setState((prev) => ({ ...prev, route }));
  }, []);

  const setLanguage = useCallback((language: Language) => {
    setState((prev) => ({ ...prev, language }));
  }, []);

  const setTheme = useCallback((theme: ThemeMode) => {
    setState((prev) => ({ ...prev, theme }));
  }, []);

  const logAudit = useCallback(
    (
      category: AuditEntry['category'],
      action: string,
      detail: string,
      companyIdOverride?: string | 'platform'
    ) => {
      setState((prev) => {
        const persona = prev.personas.find((p) => p.id === prev.activePersonaId);
        const nowStr = `${prev.demoDate} ${new Date().toTimeString().slice(0, 5)}`;
        const entry: AuditEntry = {
          id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          timestamp: nowStr,
          companyId: companyIdOverride ?? prev.activeCompanyId,
          actorName: persona?.name || 'Öffentlicher Besucher',
          actorRole: prev.isAuthenticated && persona ? persona.role : 'public',
          category,
          action,
          detail,
        };
        return { ...prev, auditLog: [entry, ...prev.auditLog] };
      });
    },
    []
  );

  const switchPersona = useCallback((personaId: string) => {
    setState((prev) => {
      const target = prev.personas.find((p) => p.id === personaId);
      if (!target) return prev;
      const nextCompanyId = target.companyId ?? prev.activeCompanyId;
      const matchingTender = prev.tenders.find((t) => t.companyId === nextCompanyId);
      const nextRoute: RouteId =
        prev.route === 'winment_admin' &&
        target.role !== 'winment_moderator' &&
        target.role !== 'winment_owner'
          ? 'dashboard'
          : prev.route === 'landing' || prev.route === 'auth'
            ? 'dashboard'
            : prev.route;

      return {
        ...prev,
        isAuthenticated: true,
        activePersonaId: target.id,
        activeCompanyId: nextCompanyId,
        activeTenderId: matchingTender?.id || prev.activeTenderId,
        route: nextRoute,
      };
    });
  }, []);

  const switchCompanyContext = useCallback((companyId: string) => {
    setState((prev) => {
      const targetCompany = prev.companies.find((c) => c.id === companyId);
      if (!targetCompany) return prev;
      const matchingTender = prev.tenders.find((t) => t.companyId === companyId);
      return {
        ...prev,
        activeCompanyId: companyId,
        activeTenderId: matchingTender?.id || '',
      };
    });
  }, []);

  const selectTender = useCallback((tenderId: string, goToStudio = false) => {
    setState((prev) => {
      const tender = prev.tenders.find((t) => t.id === tenderId);
      if (!tender) return prev;
      const persona = prev.personas.find((p) => p.id === prev.activePersonaId);
      const isWinment = persona?.role === 'winment_moderator' || persona?.role === 'winment_owner';
      if (!isWinment && persona?.companyId !== tender.companyId) {
        return { ...prev, route: 'cross_tenant_404' };
      }
      return {
        ...prev,
        activeTenderId: tenderId,
        route: goToStudio ? 'concept_studio' : prev.route,
      };
    });
  }, []);

  const openCrossTenantLinkDemo = useCallback(() => {
    setState((prev) => ({ ...prev, route: 'cross_tenant_404' }));
  }, []);

  const resetDemo = useCallback(async () => {
    await clearAllPersistedData();
    const fresh = createInitialSeedState();
    setState(fresh);
    notify('Demo-Zustand wurde vollständig auf die Ausgangsdaten zurückgesetzt.', 'success');
  }, [notify]);

  const advanceDemoClock = useCallback(
    (days: number) => {
      setState((prev) => {
        const dt = new Date(`${prev.demoDate}T00:00:00Z`);
        dt.setUTCDate(dt.getUTCDate() + days);
        const nextDate = dt.toISOString().slice(0, 10);
        const entry: AuditEntry = {
          id: `aud-clk-${Date.now()}`,
          timestamp: `${nextDate} 09:00`,
          companyId: 'platform',
          actorName: prev.personas.find((p) => p.id === prev.activePersonaId)?.name || 'System',
          actorRole: prev.personas.find((p) => p.id === prev.activePersonaId)?.role || 'company_admin',
          category: 'System',
          action: `Demo-Datum um ${days > 0 ? `+${days}` : days} Tage verschoben`,
          detail: `Neues Demo-Datum: ${nextDate} (Frist-, Zertifikats- und Testphasen-Prüfungen neu berechnet).`,
        };
        return {
          ...prev,
          demoDate: nextDate,
          auditLog: [entry, ...prev.auditLog],
        };
      });
      notify(`Demo-Datum aktualisiert (${days > 0 ? `+${days}` : days} Tage).`, 'info');
    },
    [notify]
  );

  const markCheckCompleted = useCallback((checkNum: number) => {
    setState((prev) => {
      if (prev.completedChecks.includes(checkNum)) return prev;
      return { ...prev, completedChecks: [...prev.completedChecks, checkNum] };
    });
  }, []);

  const addDemoEmail = useCallback((email: Omit<DemoEmail, 'id' | 'timestamp' | 'read'>) => {
    setState((prev) => ({
      ...prev,
      demoInbox: [
        {
          ...email,
          id: `mail-${Date.now()}`,
          timestamp: `${prev.demoDate} ${new Date().toTimeString().slice(0, 5)}`,
          read: false,
        },
        ...prev.demoInbox,
      ],
    }));
  }, []);

  const addZohoLog = useCallback((entry: Omit<ZohoLogEntry, 'id' | 'timestamp'>) => {
    setState((prev) => ({
      ...prev,
      zohoLogs: [
        {
          ...entry,
          id: `zoho-${Date.now()}`,
          timestamp: `${prev.demoDate} ${new Date().toTimeString().slice(0, 5)}`,
        },
        ...prev.zohoLogs,
      ],
    }));
  }, []);

  const runSimulatedAiAgent = useCallback(
    async ({
      agentId,
      sources,
      onSuccess,
    }: {
      agentId: AiAgentId;
      sources: string[];
      onSuccess: (usedFallback: boolean) => string;
    }): Promise<{ ok: boolean; usedFallback: boolean; job: AiJob }> => {
      const meta = AI_AGENTS_META.find((a) => a.id === agentId) || AI_AGENTS_META[0];
      const jobId = `job-${Date.now()}`;
      const nowStr = `${state.demoDate} ${new Date().toTimeString().slice(0, 5)}`;

      const isLibraryOnly = activeCompany.serviceMode === 'library_only';
      const limitReached = activeCompany.aiRunsUsed >= activeCompany.aiRunsLimit;
      const shouldUseFallback = !state.aiEnabled || isLibraryOnly;

      // Queued state
      const queuedJob: AiJob = {
        id: jobId,
        companyId: activeCompany.id,
        agentId,
        agentName: meta.name,
        promptVersion: meta.version,
        status: 'queued',
        usedFallback: shouldUseFallback,
        createdAt: nowStr,
        durationMs: 0,
        tokensSimulated: 0,
        costEurSimulated: 0,
        sources,
        outputSummary: shouldUseFallback
          ? 'Regelbasierter Fallback in Warteschlange...'
          : 'KI-Auftrag in Warteschlange...',
        schemaValid: true,
        validationNotes: 'Ausstehend',
        reviewerDecision: 'pending',
      };

      setState((prev) => ({ ...prev, aiJobs: [queuedJob, ...prev.aiJobs] }));
      await new Promise((r) => setTimeout(r, 240));

      // Running state
      setState((prev) => ({
        ...prev,
        aiJobs: prev.aiJobs.map((j) =>
          j.id === jobId ? { ...j, status: 'running', outputSummary: 'Verarbeitung & Quellenabgleich...' } : j
        ),
      }));
      await new Promise((r) => setTimeout(r, 340));

      // Check limit reached or simulated failure when AI is enabled
      if (!shouldUseFallback && (limitReached || state.simulateNextAiFailure)) {
        const errMsg = limitReached
          ? `Monatliches KI-Limit erreicht (${activeCompany.aiRunsUsed}/${activeCompany.aiRunsLimit} Läufe). Bitte Limit erhöhen oder regelbasierten Fallback nutzen.`
          : 'Simulierter Schema-Validierungsfehler (ungültiges JSON-Feld). Wiederholung oder Regel-Fallback möglich.';
        const failedJob: AiJob = {
          ...queuedJob,
          status: 'failed',
          durationMs: 580,
          schemaValid: false,
          outputSummary: errMsg,
          validationNotes: 'Schema-/Limit-Prüfung fehlgeschlagen.',
          errorMessage: errMsg,
        };
        setState((prev) => ({
          ...prev,
          simulateNextAiFailure: false,
          aiJobs: prev.aiJobs.map((j) => (j.id === jobId ? failedJob : j)),
        }));
        notify(errMsg, 'error');
        return { ok: false, usedFallback: false, job: failedJob };
      }

      // Validating state
      setState((prev) => ({
        ...prev,
        aiJobs: prev.aiJobs.map((j) =>
          j.id === jobId ? { ...j, status: 'validating', outputSummary: 'Schema- & Nachweisprüfung...' } : j
        ),
      }));
      await new Promise((r) => setTimeout(r, 220));

      const summary = onSuccess(shouldUseFallback);

      const doneJob: AiJob = {
        ...queuedJob,
        status: shouldUseFallback ? 'fallback_completed' : 'completed',
        usedFallback: shouldUseFallback,
        durationMs: shouldUseFallback ? 320 : 810,
        tokensSimulated: shouldUseFallback ? 0 : meta.avgTokens,
        costEurSimulated: shouldUseFallback ? 0 : meta.avgCostEur,
        outputSummary: summary,
        schemaValid: true,
        validationNotes: shouldUseFallback
          ? 'Deterministischer Regel-Fallback erfolgreich ohne KI-Tokens.'
          : `Schema ${meta.version} bestanden · Alle Quellen referenziert.`,
      };

      setState((prev) => ({
        ...prev,
        aiJobs: prev.aiJobs.map((j) => (j.id === jobId ? doneJob : j)),
        companies: prev.companies.map((c) =>
          c.id === activeCompany.id && !shouldUseFallback
            ? { ...c, aiRunsUsed: c.aiRunsUsed + 1 }
            : c
        ),
      }));

      logAudit(
        'KI-Auftrag',
        `${meta.name} (${shouldUseFallback ? 'Regel-Fallback' : meta.version})`,
        summary
      );

      return { ok: true, usedFallback: shouldUseFallback, job: doneJob };
    },
    [state.demoDate, state.aiEnabled, state.simulateNextAiFailure, activeCompany, logAudit, notify]
  );

  const value = useMemo<AppContextValue>(
    () => ({
      state,
      hydrated,
      activePersona,
      activeCompany,
      activeTender,
      permissions,
      toast,
      notify,
      updateState,
      setRoute,
      setLanguage,
      setTheme,
      switchPersona,
      switchCompanyContext,
      selectTender,
      openCrossTenantLinkDemo,
      resetDemo,
      advanceDemoClock,
      markCheckCompleted,
      logAudit,
      addDemoEmail,
      addZohoLog,
      runSimulatedAiAgent,
    }),
    [
      state,
      hydrated,
      activePersona,
      activeCompany,
      activeTender,
      permissions,
      toast,
      notify,
      updateState,
      setRoute,
      setLanguage,
      setTheme,
      switchPersona,
      switchCompanyContext,
      selectTender,
      openCrossTenantLinkDemo,
      resetDemo,
      advanceDemoClock,
      markCheckCompleted,
      logAudit,
      addDemoEmail,
      addZohoLog,
      runSimulatedAiAgent,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
