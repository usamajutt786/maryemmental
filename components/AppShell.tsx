'use client';

import React, { useState } from 'react';
import {
  BookOpen,
  Bot,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  FileCheck2,
  FileStack,
  HelpCircle,
  Home,
  Inbox,
  Layers,
  LogOut,
  Menu,
  MessageSquarePlus,
  Moon,
  RotateCcw,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Sun,
  UserCog,
  X,
} from 'lucide-react';
import { useApp } from '@/lib/AppContext';
import { t } from '@/lib/i18n';
import { Language, RouteId } from '@/lib/types';

export default function AppShell({
  children,
  onOpenTour,
  onOpenChecklist,
}: {
  children: React.ReactNode;
  onOpenTour: () => void;
  onOpenChecklist: () => void;
}) {
  const {
    state,
    activePersona,
    activeCompany,
    permissions,
    toast,
    setRoute,
    setLanguage,
    setTheme,
    switchPersona,
    switchCompanyContext,
    resetDemo,
    advanceDemoClock,
    updateState,
    notify,
  } = useApp();
  const tr = t(state.language);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [inboxOpen, setInboxOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

  // Feedback form
  const [fbText, setFbText] = useState('');
  const [fbRating, setFbRating] = useState(5);

  // Floating AI Guide local Q&A
  const [guideQuery, setGuideQuery] = useState('');
  const [guideMessages, setGuideMessages] = useState<
    { role: 'guide' | 'user'; text: string; linkRoute?: RouteId; linkLabel?: string }[]
  >([
    {
      role: 'guide',
      text: 'Willkommen im lokalen KI-Hilfe-Guide (Demo-Modus). Fragen Sie z. B. nach „Freigabe“, „Änderungsmitteilung“, „Fallback“, „Export“ oder „WINMENT-Zugriff“.',
    },
  ]);

  const unreadInboxCount = state.demoInbox.filter((m) => !m.read).length;

  const navGroups: {
    label: string;
    items: { id: RouteId; label: string; icon: React.ComponentType<{ className?: string }> }[];
  }[] = [
    {
      label: tr.nav.start,
      items: [{ id: 'dashboard', label: tr.nav.dashboard, icon: Home }],
    },
    {
      label: tr.nav.myLibrary,
      items: [
        { id: 'onboarding', label: tr.nav.stage1, icon: Building2 },
        { id: 'analysis_opt', label: tr.nav.stage2, icon: SlidersHorizontal },
        { id: 'library', label: tr.nav.stage3, icon: FileStack },
      ],
    },
    {
      label: tr.nav.tendersGroup,
      items: [
        { id: 'tenders', label: tr.nav.tendersList, icon: Briefcase },
        { id: 'concept_studio', label: tr.nav.conceptStudio, icon: Layers },
      ],
    },
    {
      label: tr.nav.layoutExport,
      items: [{ id: 'layout_export', label: tr.nav.layoutExport, icon: FileCheck2 }],
    },
    {
      label: tr.nav.accountGroup,
      items: [
        { id: 'account', label: tr.nav.accountSettings, icon: UserCog },
        { id: 'ai_ops', label: tr.nav.aiOps, icon: Bot },
        { id: 'how_ai_works', label: tr.nav.howAiWorks, icon: BookOpen },
        { id: 'roadmap', label: tr.nav.roadmap, icon: Compass },
      ],
    },
  ];

  if (permissions.isWinmentStaff) {
    navGroups.push({
      label: tr.nav.winmentGroup,
      items: [{ id: 'winment_admin', label: tr.nav.winmentAdmin, icon: Shield }],
    });
  }

  const handleGuideAsk = (e: React.FormEvent) => {
    e.preventDefault();
    const q = guideQuery.trim();
    if (!q) return;
    const lower = q.toLowerCase();
    let answer =
      'Alle Arbeitsschritte laufen lokal im Browser. Im Demo-Modus sind KI-Läufe, E-Mails und Zoho-Logs simuliert, während Datei-Uploads (IndexedDB) und Office/PDF-Exporte echte Browser-Dateien sind.';
    let linkRoute: RouteId | undefined = 'how_ai_works';
    let linkLabel: string | undefined = 'So funktioniert die KI öffnen';

    if (lower.includes('freigab') || lower.includes('vier') || lower.includes('approve')) {
      answer =
        'Im Vier-Augen-Prinzip (Schritt 4 · Prüfung) kann der Autor seinen eigenen Entwurf nicht selbst freigeben. Wechseln Sie oben auf „Dr. Katrin Brandt (approver)“, um einen blockerfreien Entwurf als Snapshot freizugeben.';
      linkRoute = 'concept_studio';
      linkLabel = 'Zum Konzept-Studio (Prüfung)';
    } else if (lower.includes('änder') || lower.includes('amend')) {
      answer =
        'Änderungsmitteilungen werden in der Ausschreibungsliste oder im Konzept-Studio verglichen und übernommen. Betroffene Anforderungen und Kapitel springen automatisch zurück in den Prüfstatus.';
      linkRoute = 'tenders';
      linkLabel = 'Zur Ausschreibungsliste';
    } else if (lower.includes('fallback') || lower.includes('ki aus') || lower.includes('limit')) {
      answer =
        'Schalten Sie unter „KI-Agenten & Protokoll“ den Schalter „Simulierte KI“ aus. Der regelbasierte Fallback erstellt weiterhin eine Ausschreibungskarte und Bausteinzuordnung ohne KI-Kontingent.';
      linkRoute = 'ai_ops';
      linkLabel = 'Zu KI-Agenten & Fallback';
    } else if (lower.includes('export') || lower.includes('pptx') || lower.includes('docx') || lower.includes('21')) {
      answer =
        'In Schritt 5 & 6 erstellen Sie echte, öffenbare DOCX-, PPTX- und PDF-Dateien. Der Endexport ist erst möglich, wenn ein aktueller freigegebener Snapshot vorliegt und kein Seitenlimit- oder Nachweis-Blocker offen ist.';
      linkRoute = 'layout_export';
      linkLabel = 'Zu Layout & Abgabe';
    } else if (lower.includes('zugriff') || lower.includes('winment') || lower.includes('zoho')) {
      answer =
        'WINMENT-Mitarbeitende sehen Kundendaten erst, nachdem ein Unternehmens-Admin unter „Konto, Team & Datenschutz“ den Support-Zugriff erteilt hat. Der Widerruf wirkt sofort.';
      linkRoute = 'account';
      linkLabel = 'Zu Konto & Datenzugriff';
    }

    setGuideMessages((prev) => [
      ...prev,
      { role: 'user', text: q },
      { role: 'guide', text: answer, linkRoute, linkLabel },
    ]);
    setGuideQuery('');
  };

  const handleFeedbackSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fbText.trim()) return;
    updateState((prev) => ({
      ...prev,
      feedbackItems: [
        {
          id: `fb-${Date.now()}`,
          date: prev.demoDate,
          actor: activePersona.name,
          route: prev.route,
          message: fbText.trim(),
          rating: fbRating,
        },
        ...prev.feedbackItems,
      ],
    }));
    setFbText('');
    setFeedbackOpen(false);
    notify('Feedback lokal protokolliert. Vielen Dank!', 'success');
  };

  const SidebarContent = (
    <div className="flex flex-col h-full bg-[#1C122D] text-[#EDE7F6] select-none">
      <div className="px-5 h-16 flex items-center justify-between border-b border-white/10">
        <button
          type="button"
          onClick={() => {
            setRoute('dashboard');
            setMobileMenuOpen(false);
          }}
          className="font-display text-xl font-semibold tracking-tight text-white whitespace-nowrap"
        >
          KonzeptWerk
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 text-white/70 hover:text-white"
          aria-label="Menü schließen"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Active Tenant Indicator in Sidebar */}
      <div className="px-4 py-3 border-b border-white/10 bg-white/[0.03]">
        <p className="text-[11px] text-[#B8A9D1]">{tr.labels.companyContext}</p>
        {permissions.isWinmentStaff ? (
          <select
            aria-label="Mandant wechseln"
            value={activeCompany.id}
            onChange={(e) => switchCompanyContext(e.target.value)}
            className="mt-1 w-full bg-[#2A1D42] text-white text-xs font-medium rounded-md px-2.5 py-1.5 border border-white/15"
          >
            {state.companies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} {c.winmentAccessGranted ? '✓' : '(kein Zugriff)'}
              </option>
            ))}
          </select>
        ) : (
          <p className="text-xs font-semibold text-white truncate mt-0.5">{activeCompany.name}</p>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {navGroups.map((group) => (
          <div key={group.label}>
            <p className="px-2.5 mb-1.5 text-[11px] font-semibold text-[#9F8EC0]">
              {group.label}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = state.route === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setRoute(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors text-left ${
                      active
                        ? 'bg-[#D4A843] text-[#191224] font-semibold'
                        : 'text-[#DCD3EC] hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Bottom Utility Actions */}
      <div className="p-3 border-t border-white/10 space-y-1.5 text-xs">
        <button
          type="button"
          onClick={() => {
            onOpenTour();
            setMobileMenuOpen(false);
          }}
          className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-[#F3D98B] font-medium"
        >
          <Sparkles className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">{tr.actions.tour}</span>
        </button>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setFeedbackOpen(true)}
            className="flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg hover:bg-white/10 text-[#CFC5E3]"
          >
            <MessageSquarePlus className="w-3.5 h-3.5" />
            <span>{tr.actions.feedback}</span>
          </button>
          <button
            type="button"
            onClick={() => setRoute('landing')}
            className="flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg hover:bg-white/10 text-[#CFC5E3]"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Landing</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F7F5FA] text-[#191224] dark:bg-[#100B19] dark:text-[#F4F1FA]">
      {/* Fixed Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 fixed inset-y-0 left-0 z-30">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-72 max-w-[85vw] h-full shadow-2xl">{SidebarContent}</div>
          <button
            type="button"
            aria-label="Hintergrund schließen"
            className="flex-1 bg-black/50"
            onClick={() => setMobileMenuOpen(false)}
          />
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-64">
        {/* Top Workspace Header */}
        <header className="sticky top-0 z-20 border-b border-[#E2DCEB] dark:border-[#2D2342] bg-white/95 dark:bg-[#150E22]/95 backdrop-blur-sm">
          <div className="px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden p-2 rounded-lg border border-[#D4CBE3] dark:border-[#372B50]"
                aria-label="Navigation öffnen"
              >
                <Menu className="w-4 h-4" />
              </button>
              <span className="text-xs font-semibold text-[#231738] dark:text-[#E2B957] whitespace-nowrap">
                {tr.demoMode}
              </span>
              <span aria-hidden="true" className="hidden sm:inline text-[#B7A9CE]">·</span>
              <div className="hidden sm:flex items-center gap-1.5 text-xs text-[#5A4E6E] dark:text-[#B9AECB]">
                <Calendar className="w-3.5 h-3.5" />
                <span className="font-mono tabular-nums">{state.demoDate}</span>
                <button
                  type="button"
                  onClick={() => advanceDemoClock(30)}
                  title="Demo-Datum um 30 Tage vorspulen"
                  className="ml-1 px-1.5 py-0.5 text-[11px] rounded border border-[#D4CBE3] dark:border-[#372B50] hover:border-[#D4A843]"
                >
                  +30T
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Demo Persona Switcher */}
              <select
                aria-label={tr.labels.personaSwitcher}
                value={activePersona.id}
                onChange={(e) => switchPersona(e.target.value)}
                className="max-w-[200px] sm:max-w-[250px] px-2.5 py-1.5 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-[#FAF8FC] dark:bg-[#1A1328] text-xs font-medium truncate"
              >
                {state.personas.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.role})
                  </option>
                ))}
              </select>

              {/* Demo Inbox */}
              <button
                type="button"
                onClick={() => {
                  setInboxOpen(true);
                  updateState((prev) => ({
                    ...prev,
                    demoInbox: prev.demoInbox.map((m) => ({ ...m, read: true })),
                  }));
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#1A1328] text-xs font-medium hover:border-[#D4A843] whitespace-nowrap"
              >
                <Inbox className="w-3.5 h-3.5" />
                <span className="hidden md:inline">{tr.actions.inbox}</span>
                {unreadInboxCount > 0 && (
                  <span className="font-mono text-[11px] font-semibold text-[#B45309] dark:text-[#E2B957]">
                    ({unreadInboxCount})
                  </span>
                )}
              </button>

              {/* Language Switcher */}
              <div className="inline-flex items-center rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#1A1328] p-0.5">
                {(['de', 'en', 'ru', 'ua'] as Language[]).map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setLanguage(lang)}
                    className={`px-1.5 py-1 text-[11px] font-semibold rounded transition-colors ${
                      state.language === lang
                        ? 'bg-[#231738] text-white dark:bg-[#D4A843] dark:text-[#191224]'
                        : 'text-[#5A4E6E] dark:text-[#B9AECB]'
                    }`}
                  >
                    {lang.toUpperCase()}
                  </button>
                ))}
              </div>

              {/* Theme Toggle */}
              <button
                type="button"
                onClick={() => setTheme(state.theme === 'dark' ? 'light' : 'dark')}
                aria-label="Hell-/Dunkelmodus wechseln"
                className="p-1.5 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#1A1328] text-[#231738] dark:text-[#E2B957]"
              >
                {state.theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              </button>

              {/* Reset Demo */}
              <button
                type="button"
                onClick={() => void resetDemo()}
                title={tr.resetDemo}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#1A1328] text-xs hover:border-[#B91C1C] whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="hidden xl:inline">{tr.resetDemo}</span>
              </button>
            </div>
          </div>

          {/* Contextual State Banners (Read-Only or Fallback Mode) */}
          {(permissions.isReadOnly || !state.aiEnabled) && (
            <div className="px-4 sm:px-6 py-1.5 border-t border-[#EFEBF6] dark:border-[#2D2342] bg-[#FAF8FC] dark:bg-[#1A1328] flex flex-wrap items-center gap-4 text-xs">
              {permissions.isReadOnly && (
                <span className="font-medium text-[#B45309] dark:text-[#FBBF24]">
                  {tr.labels.readOnlyBanner}
                </span>
              )}
              {!state.aiEnabled && (
                <span className="font-medium text-[#231738] dark:text-[#E2B957]">
                  {tr.labels.aiFallbackBanner}
                </span>
              )}
            </div>
          )}
        </header>

        {/* Main Content Viewport */}
        <main className="flex-1 max-w-[1400px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          {/* Guard WINMENT Staff without company admin grant on company routes */}
          {!permissions.canAccessActiveCompany &&
          state.route !== 'winment_admin' &&
          state.route !== 'how_ai_works' &&
          state.route !== 'roadmap' &&
          state.route !== 'cross_tenant_404' ? (
            <div className="max-w-xl mx-auto my-12 rounded-xl border border-[#B91C1C]/30 bg-white dark:bg-[#1A1328] p-8 text-center space-y-4">
              <Shield className="w-10 h-10 mx-auto text-[#B91C1C] dark:text-[#F87171]" />
              <h2 className="font-display text-2xl font-semibold">{tr.labels.noAccessTitle}</h2>
              <p className="text-sm text-[#5A4E6E] dark:text-[#B9AECB]">
                Mandant <strong>{activeCompany.name}</strong> hat den WINMENT-Zugriff derzeit nicht freigegeben. {tr.labels.noAccessDesc}
              </p>
              <div className="flex flex-wrap justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => switchCompanyContext('comp-rheinwacht')}
                  className="px-4 py-2 rounded-lg bg-[#231738] text-white dark:bg-[#D4A843] dark:text-[#191224] text-xs font-semibold"
                >
                  Zu RheinWacht wechseln (Zugriff erteilt)
                </button>
                <button
                  type="button"
                  onClick={() => setRoute('winment_admin')}
                  className="px-4 py-2 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] text-xs font-semibold"
                >
                  Zum WINMENT Adminbereich
                </button>
              </div>
            </div>
          ) : (
            children
          )}
        </main>
      </div>

      {/* Floating Persistent AI Help Guide & Checklist Triggers */}
      <div className="fixed bottom-4 right-4 z-40 flex items-center gap-2">
        <button
          type="button"
          onClick={onOpenChecklist}
          className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#1A1328] shadow-lg text-xs font-semibold hover:border-[#D4A843]"
        >
          <ClipboardCheck className="w-4 h-4 text-[#D4A843]" />
          Prüfpfad ({state.completedChecks.length}/12)
        </button>
        <button
          type="button"
          onClick={() => setGuideOpen((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-[#231738] text-white dark:bg-[#D4A843] dark:text-[#191224] shadow-lg text-xs font-semibold"
        >
          <HelpCircle className="w-4 h-4" />
          {tr.actions.help}
        </button>
      </div>

      {/* Floating AI Guide Drawer */}
      {guideOpen && (
        <div className="fixed bottom-16 right-4 z-50 w-[340px] max-w-[calc(100vw-2rem)] rounded-xl border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#1A1328] shadow-2xl flex flex-col max-h-[70vh]">
          <div className="px-4 py-3 border-b border-[#EFEBF6] dark:border-[#2D2342] flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold">KI-Hilfe-Guide (Lokal)</p>
              <p className="text-[11px] text-[#5A4E6E] dark:text-[#B9AECB]">Antwortet aus lokaler Wissensbasis</p>
            </div>
            <button type="button" onClick={() => setGuideOpen(false)} aria-label="Hilfe schließen">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="p-3 overflow-y-auto space-y-2.5 flex-1 text-xs">
            {guideMessages.map((m, idx) => (
              <div
                key={idx}
                className={`p-2.5 rounded-lg ${
                  m.role === 'user'
                    ? 'bg-[#231738] text-white ml-6'
                    : 'bg-[#F7F5FA] dark:bg-[#120C1E] mr-4 border border-[#EFEBF6] dark:border-[#2D2342]'
                }`}
              >
                <p>{m.text}</p>
                {m.linkRoute && (
                  <button
                    type="button"
                    onClick={() => {
                      setRoute(m.linkRoute!);
                      setGuideOpen(false);
                    }}
                    className="mt-1.5 underline font-semibold text-[#231738] dark:text-[#E2B957]"
                  >
                    {m.linkLabel} →
                  </button>
                )}
              </div>
            ))}
          </div>
          <form onSubmit={handleGuideAsk} className="p-2.5 border-t border-[#EFEBF6] dark:border-[#2D2342] flex gap-2">
            <input
              type="text"
              value={guideQuery}
              onChange={(e) => setGuideQuery(e.target.value)}
              placeholder="Frage zu Freigabe, Export, Fallback..."
              className="flex-1 px-2.5 py-1.5 rounded-md border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E] text-xs"
            />
            <button
              type="submit"
              className="px-3 py-1.5 rounded-md bg-[#231738] text-white dark:bg-[#D4A843] dark:text-[#191224] text-xs font-semibold"
            >
              Fragen
            </button>
          </form>
        </div>
      )}

      {/* Demo Inbox Modal */}
      {inboxOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-xl rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] max-h-[82vh] flex flex-col">
            <div className="px-5 py-4 border-b border-[#EFEBF6] dark:border-[#2D2342] flex items-center justify-between">
              <div>
                <h2 className="font-display text-lg font-semibold">Lokales Demo-Postfach</h2>
                <p className="text-xs text-[#5A4E6E] dark:text-[#B9AECB]">
                  Alle simulierten E-Mails, 6-Stellen-Codes und Buchungsbestätigungen (kein echter Versand).
                </p>
              </div>
              <button type="button" onClick={() => setInboxOpen(false)} aria-label="Schließen">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 overflow-y-auto divide-y divide-[#EFEBF6] dark:divide-[#291F3D]">
              {state.demoInbox.map((mail) => (
                <div key={mail.id} className="py-3 space-y-1 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">{mail.subject}</span>
                    <span className="font-mono text-[11px] text-[#6C5D85] dark:text-[#B9AECB]">
                      {mail.timestamp}
                    </span>
                  </div>
                  <p className="text-[#6C5D85] dark:text-[#A99DC0]">An: {mail.to}</p>
                  <p className="text-[#362B47] dark:text-[#DCD3EC] leading-relaxed">{mail.body}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Feedback Modal */}
      {feedbackOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleFeedbackSubmit}
            className="w-full max-w-md rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold">Produkt-Feedback senden (Demo)</h2>
              <button type="button" onClick={() => setFeedbackOpen(false)} aria-label="Schließen">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Bewertung (1–5)</label>
              <div className="flex gap-2">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setFbRating(n)}
                    className={`w-9 h-9 rounded-lg border text-xs font-mono font-semibold ${
                      fbRating === n
                        ? 'bg-[#231738] text-white dark:bg-[#D4A843] dark:text-[#191224] border-transparent'
                        : 'border-[#D4CBE3] dark:border-[#372B50]'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Ihr Hinweis zur aktuellen Ansicht ({state.route})</label>
              <textarea
                rows={3}
                value={fbText}
                onChange={(e) => setFbText(e.target.value)}
                placeholder="Was funktioniert gut oder sollte angepasst werden?"
                className="w-full px-3 py-2 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E] text-xs"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setFeedbackOpen(false)}
                className="px-3.5 py-2 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] text-xs"
              >
                {tr.actions.cancel}
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#231738] text-white dark:bg-[#D4A843] dark:text-[#191224] text-xs font-semibold"
              >
                Speichern
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="fixed top-4 right-4 z-50 max-w-sm rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-[#1C122D] text-white px-4 py-3 shadow-xl text-xs flex items-center gap-2.5">
          <CheckCircle2
            className={`w-4 h-4 shrink-0 ${
              toast.tone === 'error'
                ? 'text-[#F87171]'
                : toast.tone === 'warning'
                  ? 'text-[#FBBF24]'
                  : 'text-[#E2B957]'
            }`}
          />
          <span>{toast.text}</span>
        </div>
      )}
    </div>
  );
}
