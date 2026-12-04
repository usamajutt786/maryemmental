'use client';

import React from 'react';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Download,
  Sparkles,
  AlertTriangle,
} from 'lucide-react';
import { useApp } from '@/lib/AppContext';
import { t } from '@/lib/i18n';
import { computeCompanyReadiness, runTenderReviewChecks } from '@/lib/rulesEngine';
import { generateIcsBlob, triggerBrowserDownload } from '@/lib/exporters';
import { RouteId } from '@/lib/types';

export default function DashboardView({
  onOpenTour,
  onOpenChecklist,
}: {
  onOpenTour: () => void;
  onOpenChecklist: () => void;
}) {
  const {
    state,
    activeCompany,
    activePersona,
    permissions,
    setRoute,
    selectTender,
    notify,
  } = useApp();
  const tr = t(state.language);

  const companyTenders = state.tenders.filter((td) => td.companyId === activeCompany.id);
  const companyLibrary = state.library.filter(
    (l) => l.companyId === activeCompany.id && !l.isTrashed
  );
  const approvedLibraryCount = companyLibrary.filter((l) => l.status === 'approved').length;
  const inReviewLibraryCount = companyLibrary.filter((l) => l.status === 'in_review').length;

  const activeTendersCount = companyTenders.filter(
    (td) => !['Gewonnen', 'Verloren', 'Archiviert'].includes(td.status)
  ).length;
  const awaitingApprovalCount =
    companyTenders.filter((td) => td.approvalStatus === 'in_review' || td.approvalStatus === 'stale').length +
    inReviewLibraryCount;
  const openQuestionsCount = companyTenders.reduce(
    (sum, td) => sum + td.questions.filter((q) => q.status === 'offen').length,
    0
  );
  const matchingScoutCount = state.tenderScoutMatches.filter((m) =>
    activeCompany.industries.some((ind) => ind.toLowerCase().includes(m.industry.toLowerCase().slice(0, 6)))
  ).length;

  const readiness = computeCompanyReadiness(activeCompany, state.demoDate);
  const agreedTopics = activeCompany.optimizationTopics.filter(
    (x) => x.status === 'abgestimmt' || x.status === 'erledigt' || x.status === 'in_arbeit'
  ).length;

  const mainTender = companyTenders[0];
  const mainReview = mainTender
    ? runTenderReviewChecks(mainTender, activeCompany, state.forbiddenPhrases, state.demoDate)
    : null;

  const stages: {
    num: number;
    title: string;
    owner: string;
    progress: number;
    status: string;
    nextAction: string;
    route: RouteId;
  }[] = [
    {
      num: 1,
      title: tr.stages.s1,
      owner: activeCompany.contactName,
      progress: readiness.percent,
      status: readiness.percent >= 90 ? 'Abgeschlossen' : 'In Arbeit',
      nextAction:
        readiness.missingFields.length > 0
          ? `${readiness.missingFields.length} offene Punkte klären`
          : 'Daten vollständig',
      route: 'onboarding',
    },
    {
      num: 2,
      title: tr.stages.s2,
      owner: activeCompany.assignedWinmentOwner,
      progress: Math.round((agreedTopics / Math.max(1, activeCompany.optimizationTopics.length)) * 100),
      status: agreedTopics >= 10 ? 'Abgestimmt' : 'In Abstimmung',
      nextAction: `${agreedTopics}/12 Themen abgestimmt`,
      route: 'analysis_opt',
    },
    {
      num: 3,
      title: tr.stages.s3,
      owner: activeCompany.contactName,
      progress: companyLibrary.length
        ? Math.round((approvedLibraryCount / companyLibrary.length) * 100)
        : 0,
      status: inReviewLibraryCount > 0 ? `${inReviewLibraryCount} zur Freigabe` : 'Freigegeben',
      nextAction: `${approvedLibraryCount} freigegebene Bausteine`,
      route: 'library',
    },
    {
      num: 4,
      title: tr.stages.s4,
      owner: mainTender?.owner || activeCompany.contactName,
      progress: mainTender ? Math.round((mainTender.currentStudioStep / 6) * 100) : 0,
      status: mainTender ? mainTender.status : 'Bereit',
      nextAction: mainTender ? `Weiter in Schritt ${mainTender.currentStudioStep}/6` : 'Ausschreibung anlegen',
      route: 'concept_studio',
    },
    {
      num: 5,
      title: tr.stages.s5,
      owner: 'Dr. Katrin Brandt (4-Augen)',
      progress: mainTender?.approvalStatus === 'approved' && !mainReview?.isSnapshotStale ? 100 : 45,
      status:
        mainTender?.approvalStatus === 'approved' && !mainReview?.isSnapshotStale
          ? 'Exportbereit'
          : mainReview && mainReview.blockingCount > 0
            ? `${mainReview.blockingCount} Blocker offen`
            : 'Prüfung ausstehend',
      nextAction: 'Prüfen, freigeben & exportieren',
      route: 'layout_export',
    },
  ];

  const recentAudit = state.auditLog
    .filter((a) => a.companyId === activeCompany.id || a.companyId === 'platform')
    .slice(0, 6);

  return (
    <div className="space-y-8">
      {/* Page Title & Primary Quick Actions */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs text-[#5A4E6E] dark:text-[#B9AECB]">
            {activeCompany.name} · Paket: {activeCompany.activePackage} · Modus:{' '}
            {activeCompany.serviceMode === 'managed_service'
              ? 'WINMENT Managed Service'
              : activeCompany.serviceMode === 'library_only'
                ? 'Konzeptbibliothek ohne KI'
                : 'KI-Self-Service'}
          </p>
          <h1 className="font-display text-3xl font-semibold mt-1">
            Willkommen, {activePersona.name.split(' ')[0]}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenChecklist}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#1A1328] text-xs font-semibold hover:border-[#D4A843] whitespace-nowrap"
          >
            <ClipboardCheck className="w-4 h-4 text-[#D4A843]" />
            {tr.actions.checklist} ({state.completedChecks.length}/12)
          </button>
          <button
            type="button"
            onClick={onOpenTour}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#231738] text-white dark:bg-[#D4A843] dark:text-[#191224] text-xs font-semibold hover:opacity-95 whitespace-nowrap"
          >
            <Sparkles className="w-4 h-4" />
            {tr.actions.tour}
          </button>
        </div>
      </div>

      {/* 4 KPI Cards (exact screenshot hierarchy) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => setRoute('tenders')}
          className="text-left rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-5 hover:border-[#D4A843] transition-colors"
        >
          <p className="text-xs font-medium text-[#5A4E6E] dark:text-[#B9AECB]">{tr.kpi.activeTenders}</p>
          <p className="mt-2 font-mono text-3xl font-semibold tabular-nums">{activeTendersCount}</p>
          <p className="mt-2 text-xs text-[#6C5D85] dark:text-[#A99DC0]">
            {companyTenders.length} gesamt im Mandanten · Öffnen →
          </p>
        </button>

        <button
          type="button"
          onClick={() => setRoute('concept_studio')}
          className="text-left rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-5 hover:border-[#D4A843] transition-colors"
        >
          <p className="text-xs font-medium text-[#5A4E6E] dark:text-[#B9AECB]">{tr.kpi.awaitingApproval}</p>
          <p className="mt-2 font-mono text-3xl font-semibold tabular-nums text-[#B45309] dark:text-[#E2B957]">
            {awaitingApprovalCount}
          </p>
          <p className="mt-2 text-xs text-[#6C5D85] dark:text-[#A99DC0]">
            Vier-Augen-Freigabe & Bibliothek · Prüfen →
          </p>
        </button>

        <button
          type="button"
          onClick={() => setRoute('concept_studio')}
          className="text-left rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-5 hover:border-[#D4A843] transition-colors"
        >
          <p className="text-xs font-medium text-[#5A4E6E] dark:text-[#B9AECB]">{tr.kpi.openQuestions}</p>
          <p className="mt-2 font-mono text-3xl font-semibold tabular-nums">{openQuestionsCount}</p>
          <p className="mt-2 text-xs text-[#6C5D85] dark:text-[#A99DC0]">
            Bieterfragen vor Fristende klären →
          </p>
        </button>

        <button
          type="button"
          onClick={() => setRoute('roadmap')}
          className="text-left rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-5 hover:border-[#D4A843] transition-colors"
        >
          <p className="text-xs font-medium text-[#5A4E6E] dark:text-[#B9AECB]">{tr.kpi.matchingTenders}</p>
          <p className="mt-2 font-mono text-3xl font-semibold tabular-nums text-[#15803D] dark:text-[#4ADE80]">
            {matchingScoutCount}
          </p>
          <p className="mt-2 text-xs text-[#6C5D85] dark:text-[#A99DC0]">
            Tender Scout Vorschau (Roadmap) →
          </p>
        </button>
      </div>

      {/* 5-Stage Journey */}
      <section className="rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#EFEBF6] dark:border-[#2D2342]">
          <div>
            <h2 className="font-display text-xl font-semibold">Ihr 5-Stufen-Weg zum geprüften Vergabekonzept</h2>
            <p className="text-xs text-[#5A4E6E] dark:text-[#B9AECB] mt-0.5">
              Stufen 1–3 einmalig je Unternehmen · Stufen 4–5 wiederholbar für jede Ausschreibung
            </p>
          </div>
          <span className="font-mono text-xs tabular-nums text-[#5A4E6E] dark:text-[#C5B8DA]">
            Onboarding-Bereitschaft: {readiness.percent} %
          </span>
        </div>

        <div className="mt-5 divide-y divide-[#EFEBF6] dark:divide-[#291F3D]">
          {stages.map((st) => (
            <div
              key={st.num}
              className="py-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                  <span>{st.title}</span>
                  <span className="text-xs font-normal text-[#6C5D85] dark:text-[#B9AECB]">
                    · Zuständig: {st.owner} · Status: {st.status}
                  </span>
                </div>
                <div className="mt-2 flex items-center gap-3">
                  <div className="h-2 w-48 max-w-full rounded-full bg-[#EFEBF6] dark:bg-[#2A203E] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#D4A843] transition-all"
                      style={{ width: `${st.progress}%` }}
                    />
                  </div>
                  <span className="font-mono text-xs tabular-nums text-[#5A4E6E] dark:text-[#C5B8DA]">
                    {st.progress} %
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRoute(st.route)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] text-xs font-semibold hover:border-[#D4A843] hover:bg-[#FAF8FC] dark:hover:bg-[#231738] whitespace-nowrap shrink-0 self-start md:self-center"
              >
                {st.nextAction}
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Deadlines, Assigned Actions, Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Deadlines */}
        <div className="rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-5">
          <div className="flex items-center justify-between pb-3 border-b border-[#EFEBF6] dark:border-[#2D2342]">
            <h3 className="font-semibold text-sm flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#D4A843]" />
              Nächste Fristen
            </h3>
            <span className="font-mono text-xs text-[#6C5D85] dark:text-[#B9AECB]">{state.demoDate}</span>
          </div>
          <div className="mt-3 divide-y divide-[#EFEBF6] dark:divide-[#291F3D]">
            {companyTenders.map((td) => (
              <div key={td.id} className="py-3 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <button
                    type="button"
                    onClick={() => selectTender(td.id, true)}
                    className="text-xs font-semibold text-left hover:underline truncate block max-w-full"
                  >
                    {td.referenceNumber} · {td.title}
                  </button>
                  <p className="text-xs text-[#5A4E6E] dark:text-[#B9AECB] font-mono tabular-nums mt-0.5">
                    Abgabe: {td.deadline} · Fragen: {td.questionsDeadline}
                  </p>
                </div>
                <button
                  type="button"
                  title="Kalendererinnerung (.ics) herunterladen"
                  onClick={() => {
                    const blob = generateIcsBlob(
                      `Angebotsfrist ${td.referenceNumber}`,
                      td.deadline,
                      `${td.title} (${td.authority})`
                    );
                    triggerBrowserDownload(blob, `Frist_${td.referenceNumber}.ics`);
                    notify(`Kalenderdatei Frist_${td.referenceNumber}.ics heruntergeladen.`, 'success');
                  }}
                  className="p-1.5 rounded border border-[#E2DCEB] dark:border-[#372B50] hover:border-[#D4A843] shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
            {companyTenders.length === 0 && (
              <p className="py-4 text-xs text-[#5A4E6E] dark:text-[#B9AECB]">Keine Fristen vorhanden.</p>
            )}
          </div>
        </div>

        {/* Assigned Actions & Warnings */}
        <div className="rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-5">
          <div className="flex items-center justify-between pb-3 border-b border-[#EFEBF6] dark:border-[#2D2342]">
            <h3 className="font-semibold text-sm flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-[#B45309] dark:text-[#FBBF24]" />
              Offene Aufgaben & Hinweise
            </h3>
          </div>
          <div className="mt-3 space-y-2.5 text-xs">
            {readiness.expiredCount > 0 && (
              <button
                type="button"
                onClick={() => setRoute('onboarding')}
                className="w-full text-left p-3 rounded-lg border border-[#B91C1C]/30 bg-[#B91C1C]/5 hover:bg-[#B91C1C]/10"
              >
                <p className="font-semibold text-[#B91C1C] dark:text-[#F87171]">
                  {readiness.expiredCount} abgelaufene Nachweise in der Whitelist
                </p>
                <p className="text-[#5A4E6E] dark:text-[#C8BED8] mt-0.5">
                  In Stufe 1 prüfen und aktualisieren, um Export-Blocker aufzuheben.
                </p>
              </button>
            )}
            {readiness.expiringCount > 0 && (
              <button
                type="button"
                onClick={() => setRoute('onboarding')}
                className="w-full text-left p-3 rounded-lg border border-[#B45309]/30 bg-[#B45309]/5 hover:bg-[#B45309]/10"
              >
                <p className="font-semibold text-[#B45309] dark:text-[#FBBF24]">
                  60-Tage-Fristwarnung: {readiness.expiringCount} Zertifikat läuft bald ab
                </p>
                <p className="text-[#5A4E6E] dark:text-[#C8BED8] mt-0.5">
                  Rezertifizierung rechtzeitig planen und hinterlegen.
                </p>
              </button>
            )}
            {mainTender?.amendment && !mainTender.amendment.applied && (
              <button
                type="button"
                onClick={() => setRoute('tenders')}
                className="w-full text-left p-3 rounded-lg border border-[#D4A843]/40 bg-[#D4A843]/10 hover:bg-[#D4A843]/15"
              >
                <p className="font-semibold text-[#191224] dark:text-[#E2B957]">
                  Neue Änderungsmitteilung für {mainTender.referenceNumber}
                </p>
                <p className="text-[#5A4E6E] dark:text-[#C8BED8] mt-0.5">
                  Auswirkungen auf Fristen, Gewichtung und Entwürfe vergleichen und übernehmen.
                </p>
              </button>
            )}
            {inReviewLibraryCount > 0 && (
              <button
                type="button"
                onClick={() => setRoute('library')}
                className="w-full text-left p-3 rounded-lg border border-[#E2DCEB] dark:border-[#372B50] hover:border-[#D4A843]"
              >
                <p className="font-semibold">
                  {inReviewLibraryCount} Bibliotheksbausteine warten auf Freigabe
                </p>
                <p className="text-[#5A4E6E] dark:text-[#B9AECB] mt-0.5">
                  Erst nach Freigabe stehen sie für die Ausschreibungszuordnung bereit.
                </p>
              </button>
            )}
            {activeCompany.aiRunsUsed >= activeCompany.aiRunsLimit && (
              <button
                type="button"
                onClick={() => setRoute('account')}
                className="w-full text-left p-3 rounded-lg border border-[#B91C1C]/30 bg-[#B91C1C]/5"
              >
                <p className="font-semibold text-[#B91C1C] dark:text-[#F87171]">
                  KI-Kontingent erreicht ({activeCompany.aiRunsUsed}/{activeCompany.aiRunsLimit})
                </p>
                <p className="text-[#5A4E6E] dark:text-[#C8BED8] mt-0.5">
                  Regelbasierter Fallback aktivierbar oder Limit in Konto/Admin erhöhen.
                </p>
              </button>
            )}
            {readiness.expiredCount === 0 &&
              readiness.expiringCount === 0 &&
              inReviewLibraryCount === 0 && (
                <div className="p-3 rounded-lg border border-[#15803D]/30 bg-[#15803D]/5 text-[#15803D] dark:text-[#4ADE80] flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Keine dringenden Blocker im aktuellen Mandanten.</span>
                </div>
              )}
          </div>
        </div>

        {/* Recent Activity */}
        <div className="rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-5">
          <div className="flex items-center justify-between pb-3 border-b border-[#EFEBF6] dark:border-[#2D2342]">
            <h3 className="font-semibold text-sm flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#D4A843]" />
              Letzte Aktivitäten
            </h3>
            {permissions.isWinmentStaff && (
              <button
                type="button"
                onClick={() => setRoute('winment_admin')}
                className="text-xs underline text-[#5A4E6E] dark:text-[#C5B8DA]"
              >
                Gesamt-Audit
              </button>
            )}
          </div>
          <div className="mt-3 divide-y divide-[#EFEBF6] dark:divide-[#291F3D]">
            {recentAudit.map((item) => (
              <div key={item.id} className="py-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold">{item.action}</span>
                  <span className="font-mono text-[11px] text-[#6C5D85] dark:text-[#A99DC0] shrink-0">
                    {item.timestamp}
                  </span>
                </div>
                <p className="text-[#5A4E6E] dark:text-[#B9AECB] mt-0.5">
                  {item.actorName} · {item.detail}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
