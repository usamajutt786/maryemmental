'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  ArrowRight,
  Award,
  CheckCircle2,
  FileDiff,
  FilePlus2,
  Lock,
  Search,
  ThumbsUp,
} from 'lucide-react';
import { useApp } from '@/lib/AppContext';
import { computeCompanyReadiness, runTenderReviewChecks } from '@/lib/rulesEngine';
import { BidDecision, Tender } from '@/lib/types';

export default function TendersListView() {
  const {
    state,
    activeCompany,
    activePersona,
    permissions,
    updateState,
    selectTender,
    openCrossTenantLinkDemo,
    logAudit,
    markCheckCompleted,
    notify,
  } = useApp();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedId, setSelectedId] = useState<string>(state.activeTenderId);
  const [showNewModal, setShowNewModal] = useState(false);

  // New tender form
  const [newTitle, setNewTitle] = useState('');
  const [newAuthority, setNewAuthority] = useState('');
  const [newDeadline, setNewDeadline] = useState('2027-02-15');
  const [newValue, setNewValue] = useState(550000);
  const [newPdfName, setNewPdfName] = useState('Leistungsverzeichnis_Neu.pdf');

  // Decision rationale
  const [decisionChoice, setDecisionChoice] = useState<BidDecision>('GO');
  const [decisionRationale, setDecisionRationale] = useState('');

  // Outcome win form
  const [winValue, setWinValue] = useState('490000');
  const [winDocName, setWinDocName] = useState('Zuschlagsschreiben_2026.pdf');

  const tenantTenders = useMemo(
    () => state.tenders.filter((t) => t.companyId === activeCompany.id),
    [state.tenders, activeCompany.id]
  );

  const filteredTenders = useMemo(() => {
    return tenantTenders.filter((td) => {
      if (statusFilter === 'ARCHIVED') return td.status === 'Archiviert';
      if (statusFilter !== 'ALL' && td.status !== statusFilter) return false;
      if (statusFilter === 'ALL' && td.status === 'Archiviert') return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          td.title.toLowerCase().includes(q) ||
          td.authority.toLowerCase().includes(q) ||
          td.referenceNumber.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [tenantTenders, statusFilter, search]);

  const currentTender =
    tenantTenders.find((t) => t.id === selectedId) || tenantTenders[0] || null;

  const readiness = computeCompanyReadiness(activeCompany, state.demoDate);

  const updateTender = (id: string, mutator: (t: Tender) => Tender) => {
    updateState((prev) => ({
      ...prev,
      tenders: prev.tenders.map((t) => (t.id === id ? mutator(t) : t)),
    }));
  };

  const handleCreateTender = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newAuthority.trim()) return;
    const id = `t-custom-${Date.now()}`;
    const refNum = `VG-${state.demoDate.slice(0, 4)}-${Math.floor(1000 + Math.random() * 8999)}`;
    const created: Tender = {
      id,
      companyId: activeCompany.id,
      referenceNumber: refNum,
      title: newTitle.trim(),
      authority: newAuthority.trim(),
      region: activeCompany.regions[0] || 'Nordrhein-Westfalen',
      industry: activeCompany.industries[0] || 'Sicherheitsdienste',
      lots: ['Los 1: Hauptleistung'],
      deadline: newDeadline,
      questionsDeadline: state.demoDate,
      estimatedValueEur: Number(newValue) || 400000,
      pageLimit: 20,
      owner: activePersona.name,
      status: 'Qualifizierung',
      currentStudioStep: 1,
      bidDecision: 'PENDING',
      bidDecisionRationale: '',
      documents: [
        {
          id: `doc-${Date.now()}`,
          name: newPdfName,
          version: 1,
          type: 'Leistungsverzeichnis',
          uploadedAt: state.demoDate,
          uploadedBy: activePersona.name,
          pageCount: 6,
          pages: [
            {
              page: 1,
              heading: 'Verfahrensdaten & Leistungsbeschreibung',
              text: `${newTitle.trim()} für ${newAuthority.trim()}. Angebotsfrist: ${newDeadline}. Qualitätsgewichtung: 60 % Einsatzkonzept, 40 % Qualitätssicherung nach DIN EN ISO 9001:2015.`,
            },
          ],
        },
      ],
      requirements: [
        {
          id: `req-${Date.now()}-1`,
          lot: 'Los 1: Hauptleistung',
          category: 'Zuschlagskriterium',
          title: 'K1: Einsatz- & Personalkonzept',
          description: 'Verbindliche Personalplanung und Qualifikationsnachweise.',
          weightPercent: 60,
          weightGroup: 'Qualität',
          sourceDocId: `doc-${Date.now()}`,
          sourceDocName: newPdfName,
          sourcePage: 1,
          sourceQuote: 'Qualitätsgewichtung: 60 % Einsatzkonzept',
          quoteVerified: true,
          status: 'unreviewed',
          owner: activePersona.name,
          dueDate: newDeadline,
        },
        {
          id: `req-${Date.now()}-2`,
          lot: 'Los 1: Hauptleistung',
          category: 'Zuschlagskriterium',
          title: 'K2: Qualitätssicherung nach ISO 9001:2015',
          description: 'Interne Kontrollen, Mängelmanagement und Reporting.',
          weightPercent: 40,
          weightGroup: 'Qualität',
          sourceDocId: `doc-${Date.now()}`,
          sourceDocName: newPdfName,
          sourcePage: 1,
          sourceQuote: '40 % Qualitätssicherung nach DIN EN ISO 9001:2015',
          quoteVerified: true,
          status: 'unreviewed',
          owner: activePersona.name,
          dueDate: newDeadline,
        },
      ],
      questions: [],
      sections: [
        {
          id: `sec-${Date.now()}-1`,
          lot: 'Los 1: Hauptleistung',
          criterionId: `req-${Date.now()}-1`,
          title: '1. Einsatz- & Personalkonzept',
          order: 1,
          weightPercent: 60,
          suggestedBlockIds: [],
          matchedBlockIds: [],
          excludedBlockIds: [],
          matchReasons: {},
          content: `Erstentwurf für ${newTitle.trim()} (${activeCompany.name}).`,
          evidenceIds: activeCompany.evidence[0] ? [activeCompany.evidence[0].id] : [],
          comments: [],
          versions: [],
          lastAuthorId: activePersona.id,
          lastAuthorName: activePersona.name,
          lastUpdatedAt: state.demoDate,
        },
      ],
      approvalStatus: 'draft',
      approvalHistory: [],
      layout: {
        coverTitle: newTitle.trim(),
        coverSubtitle: `${newAuthority.trim()} · ${refNum}`,
        headerText: `${activeCompany.name} · ${refNum}`,
        footerText: 'Angebotskonzept (Entwurf)',
        showPageNumbers: true,
        showToc: true,
        primaryColor: activeCompany.brandPrimary,
        fontFamily: 'Manrope',
        pageLimit: 20,
        simulate21PageOverflow: false,
        slides: state.tenders[0]?.layout.slides.slice(0, 4) || [],
      },
      exports: [],
      submissionMode: 'customer',
      outcome: { result: 'pending' },
      activity: [
        {
          id: `act-${Date.now()}`,
          date: state.demoDate,
          actor: activePersona.name,
          message: `Ausschreibung ${refNum} mit Paket "${newPdfName}" angelegt.`,
        },
      ],
    };

    updateState((prev) => ({
      ...prev,
      tenders: [created, ...prev.tenders],
      activeTenderId: id,
    }));
    setSelectedId(id);
    setShowNewModal(false);
    setNewTitle('');
    setNewAuthority('');
    logAudit('Dokument', 'Neue Ausschreibung angelegt', `${refNum} · ${created.title}`);
    notify(`Ausschreibung ${refNum} angelegt.`, 'success');
  };

  const handleRecordDecision = (tender: Tender) => {
    if (!permissions.canEditTenders) return;
    if (!decisionRationale.trim()) {
      notify('Bitte eine kurze Begründung für die Bid-Entscheidung eintragen.', 'warning');
      return;
    }
    const ts = `${state.demoDate} ${new Date().toTimeString().slice(0, 5)}`;
    updateTender(tender.id, (t) => ({
      ...t,
      bidDecision: decisionChoice,
      bidDecisionRationale: decisionRationale.trim(),
      bidDecisionBy: activePersona.name,
      bidDecisionAt: ts,
      status: decisionChoice === 'PASS' ? 'Archiviert' : decisionChoice === 'GO' || decisionChoice === 'TEAM' ? 'In Bearbeitung' : 'Qualifizierung',
      activity: [
        {
          id: `act-${Date.now()}`,
          date: ts,
          actor: activePersona.name,
          message: `Bid-Entscheidung "${decisionChoice}" protokolliert: ${decisionRationale.trim()}`,
        },
        ...t.activity,
      ],
    }));
    logAudit(
      'Bid-Entscheidung',
      `${decisionChoice} für ${tender.referenceNumber}`,
      decisionRationale.trim()
    );
    markCheckCompleted(4);
    setDecisionRationale('');
    notify(`Bid-Entscheidung ${decisionChoice} mit Begründung gespeichert.`, 'success');
  };

  const handleApplyAmendment = (tender: Tender) => {
    if (!tender.amendment || tender.amendment.applied) return;
    const ts = `${state.demoDate} ${new Date().toTimeString().slice(0, 5)}`;
    updateTender(tender.id, (t) => ({
      ...t,
      deadline: '2026-12-29',
      approvalStatus: t.approvalStatus === 'approved' ? 'stale' : 'in_review',
      approvalHistory: t.approvalHistory.map((a) => ({ ...a, status: 'superseded' as const })),
      amendment: t.amendment
        ? { ...t.amendment, applied: true, appliedAt: ts }
        : undefined,
      requirements: t.requirements.map((r) => {
        if (r.id === 'req-3') {
          return { ...r, weightPercent: 20, status: 'needs_review' as const, affectedByAmendment: true };
        }
        if (r.id === 'req-4') {
          return {
            ...r,
            weightPercent: 20,
            title: 'K4: Schulung, Deeskalation & digitale Besucherregistrierung',
            status: 'needs_review' as const,
            affectedByAmendment: true,
          };
        }
        return r;
      }),
      sections: t.sections.map((s) => {
        if (s.id === 'sec-3') return { ...s, weightPercent: 20, affectedByAmendment: true };
        if (s.id === 'sec-4') {
          return {
            ...s,
            weightPercent: 20,
            title: '4. Schulung, Deeskalation & digitale Besucherregistrierung',
            affectedByAmendment: true,
          };
        }
        return s;
      }),
      documents: [
        {
          id: `doc-amd-${Date.now()}`,
          name: '04_Aenderungsmitteilung_Nr1_DUS_2026_0418.pdf',
          version: 2,
          type: 'Änderungsmitteilung',
          uploadedAt: state.demoDate,
          uploadedBy: activePersona.name,
          pageCount: 2,
          pages: [
            {
              page: 1,
              heading: 'Änderungsmitteilung Nr. 1 — Landeshauptstadt Düsseldorf',
              text: 'Die Angebotsfrist wird bis 29.12.2026 verlängert. K3 wird auf 20 % reduziert, K4 auf 20 % erhöht und um eine DSGVO-konforme digitale Besucherregistrierung in Los 2 erweitert.',
            },
          ],
        },
        ...t.documents,
      ],
      activity: [
        {
          id: `act-amd-${Date.now()}`,
          date: ts,
          actor: activePersona.name,
          message:
            'Änderungsmitteilung Nr. 1 übernommen: Frist 29.12.2026, Gewichtung K3/K4 (20/20 %), betroffene Kapitel auf Prüfung zurückgesetzt.',
        },
        ...t.activity,
      ],
    }));
    logAudit(
      'Dokument',
      `Änderungsmitteilung übernommen (${tender.referenceNumber})`,
      'Frist, Kriteriengewichtung und betroffene Entwürfe aktualisiert; vorherige Freigabe als veraltet markiert.'
    );
    markCheckCompleted(5);
    notify('Änderungsmitteilung übernommen. Betroffene Anforderungen & Kapitel sind erneut zu prüfen.', 'warning');
  };

  const handleRecordWin = (tender: Tender) => {
    const val = parseFloat(winValue) || tender.estimatedValueEur;
    const fee = Math.round(val * (activeCompany.pricing.successFeePercent / 100));
    const remDate = new Date(`${state.demoDate}T00:00:00Z`);
    remDate.setUTCDate(remDate.getUTCDate() + 30);
    const remStr = remDate.toISOString().slice(0, 10);

    updateTender(tender.id, (t) => ({
      ...t,
      status: 'Gewonnen',
      outcome: {
        result: 'won',
        contractValueEur: val,
        awardDocumentName: winDocName,
        awardDate: state.demoDate,
        reminder30DaysDate: remStr,
        calculatedSuccessFeeEur: fee,
      },
      activity: [
        {
          id: `act-win-${Date.now()}`,
          date: state.demoDate,
          actor: activePersona.name,
          message: `Zuschlag erfasst (${val.toLocaleString('de-DE')} €). Erfolgsprovision (${activeCompany.pricing.successFeePercent} %): ${fee.toLocaleString('de-DE')} €. 30-Tage-Erinnerung: ${remStr}.`,
        },
        ...t.activity,
      ],
    }));
    logAudit(
      'Abrechnung',
      `Zuschlag & Erfolgsprovision berechnet (${tender.referenceNumber})`,
      `Auftragswert ${val.toLocaleString('de-DE')} € · Provision ${fee.toLocaleString('de-DE')} € · Erinnerung ${remStr}`
    );
    notify(`Zuschlag gespeichert — Erfolgsprovision ${fee.toLocaleString('de-DE')} € berechnet.`, 'success');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs text-[#5A4E6E] dark:text-[#B9AECB]">
            Stufe 4 · Ausschreibungs-Arbeitsbereich für {activeCompany.name}
          </p>
          <h1 className="font-display text-3xl font-semibold mt-1">Ausschreibungen</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openCrossTenantLinkDemo}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#1A1328] text-xs font-medium hover:border-[#B91C1C]"
          >
            <Lock className="w-3.5 h-3.5" />
            Mandantenfremden Link testen (404)
          </button>
          {permissions.canEditTenders && (
            <button
              type="button"
              onClick={() => setShowNewModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#231738] text-white dark:bg-[#D4A843] dark:text-[#191224] text-xs font-semibold"
            >
              <FilePlus2 className="w-4 h-4" />
              Neue Ausschreibung anlegen
            </button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#EFEBF6] dark:bg-[#1E1630] text-xs">
          {['ALL', 'Qualifizierung', 'In Bearbeitung', 'Gewonnen', 'ARCHIVED'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-md font-semibold ${
                statusFilter === st
                  ? 'bg-white dark:bg-[#2E2249] text-[#191224] dark:text-white shadow-sm'
                  : 'text-[#5A4E6E] dark:text-[#B9AECB]'
              }`}
            >
              {st === 'ALL' ? 'Aktive' : st === 'ARCHIVED' ? 'Archiv' : st}
            </button>
          ))}
        </div>
        <div className="relative">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#6C5D85]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Suche nach Titel, Vergabenummer..."
            className="pl-8 pr-3 py-1.5 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E] text-xs w-64"
          />
        </div>
      </div>

      {/* Two-column Tender List + Qualification & Amendment Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 space-y-3">
          {filteredTenders.map((td) => {
            const active = currentTender?.id === td.id;
            const rev = runTenderReviewChecks(td, activeCompany, state.forbiddenPhrases, state.demoDate);
            return (
              <div
                key={td.id}
                onClick={() => setSelectedId(td.id)}
                className={`rounded-xl border p-4 cursor-pointer transition-colors ${
                  active
                    ? 'border-[#D4A843] bg-white dark:bg-[#1E1630]'
                    : 'border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] hover:border-[#B7A9CE]'
                }`}
              >
                <div className="flex items-start justify-between gap-2 text-xs">
                  <span className="font-mono text-[#6C5D85] dark:text-[#B9AECB]">
                    {td.referenceNumber} · {td.status}
                  </span>
                  <span className="font-mono font-semibold text-[#231738] dark:text-[#E2B957]">
                    {td.bidDecision}
                  </span>
                </div>
                <h3 className="font-semibold text-sm mt-1">{td.title}</h3>
                <p className="text-xs text-[#5A4E6E] dark:text-[#B9AECB] mt-0.5">{td.authority}</p>
                <div className="mt-3 pt-2.5 border-t border-[#EFEBF6] dark:border-[#291F3D] flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-[#5A4E6E] dark:text-[#B9AECB]">
                  <span>Frist: {td.deadline} · {td.lots.length} Los(e)</span>
                  <span>
                    {rev.blockingCount > 0 ? `${rev.blockingCount} Blocker` : `Score ${rev.weightedTotal} %`}
                  </span>
                </div>
                <div className="mt-3 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      selectTender(td.id, true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#231738] text-white dark:bg-[#D4A843] dark:text-[#191224] text-xs font-semibold"
                  >
                    Konzept-Studio öffnen (Schritt {td.currentStudioStep}/6)
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  {permissions.canEditTenders && td.status !== 'Archiviert' && (
                    <button
                      type="button"
                      title="Archivieren"
                      onClick={(e) => {
                        e.stopPropagation();
                        updateTender(td.id, (x) => ({ ...x, status: 'Archiviert' }));
                        notify(`${td.referenceNumber} archiviert.`, 'info');
                      }}
                      className="p-1.5 text-[#6C5D85] hover:text-[#191224] dark:hover:text-white"
                    >
                      <Archive className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
          {filteredTenders.length === 0 && (
            <div className="rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-8 text-center text-xs text-[#5A4E6E] dark:text-[#B9AECB]">
              Keine Ausschreibungen in dieser Filteransicht gefunden.
            </div>
          )}
        </div>

        {/* Right Detail Panel: Qualification, Amendment Diff & Outcome Tracking */}
        <div className="lg:col-span-7 space-y-5">
          {currentTender ? (
            <>
              {/* Opportunity Qualification & Human Bid Decision */}
              <div className="rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EFEBF6] dark:border-[#2D2342] pb-3">
                  <div>
                    <p className="text-xs font-mono text-[#6C5D85] dark:text-[#B9AECB]">
                      {currentTender.referenceNumber} · Schätzwert {currentTender.estimatedValueEur.toLocaleString('de-DE')} € · Zuständig: {currentTender.owner}
                    </p>
                    <h2 className="font-display text-xl font-semibold mt-0.5">{currentTender.title}</h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => selectTender(currentTender.id, true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#231738] text-white dark:bg-[#D4A843] dark:text-[#191224] text-xs font-semibold shrink-0"
                  >
                    Zum Konzept-Studio
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Readiness & Evidence Gaps */}
                <div className="p-3.5 rounded-lg bg-[#FAF8FC] dark:bg-[#140E21] border border-[#EFEBF6] dark:border-[#2D2342] text-xs space-y-1.5">
                  <p className="font-semibold">Qualifizierung & Nachweisbereitschaft ({readiness.percent} %)</p>
                  <p className="text-[#4D4160] dark:text-[#C8BED8]">
                    Lose: {currentTender.lots.join(' · ')} · Seitenlimit: max. {currentTender.pageLimit} Seiten
                  </p>
                  {readiness.expiredCount > 0 && (
                    <p className="text-[#B91C1C] dark:text-[#F87171] font-medium flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      Nachweislücke: {readiness.expiredCount} abgelaufene Police/Zertifizierung im Mandantenprofil.
                    </p>
                  )}
                </div>

                {/* Bid Decision Controls */}
                <div className="space-y-2.5 text-xs">
                  <p className="font-semibold">
                    Menschliche Bid-Entscheidung (aktuell:{' '}
                    <span className="font-mono text-[#231738] dark:text-[#E2B957]">{currentTender.bidDecision}</span>)
                  </p>
                  {currentTender.bidDecisionRationale && (
                    <p className="text-[#4D4160] dark:text-[#C8BED8]">
                      Protokollierte Begründung ({currentTender.bidDecisionBy}, {currentTender.bidDecisionAt}): „{currentTender.bidDecisionRationale}“
                    </p>
                  )}
                  {permissions.canEditTenders && (
                    <div className="pt-2 space-y-2.5">
                      <div className="flex flex-wrap gap-1.5">
                        {(['GO', 'TEAM', 'WATCH', 'PASS'] as BidDecision[]).map((dec) => (
                          <button
                            key={dec}
                            type="button"
                            onClick={() => setDecisionChoice(dec)}
                            className={`px-3.5 py-1.5 rounded-lg border text-xs font-mono font-semibold ${
                              decisionChoice === dec
                                ? 'bg-[#231738] text-white dark:bg-[#D4A843] dark:text-[#191224] border-transparent'
                                : 'border-[#D4CBE3] dark:border-[#372B50]'
                            }`}
                          >
                            {dec}
                          </button>
                        ))}
                      </div>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          value={decisionRationale}
                          onChange={(e) => setDecisionRationale(e.target.value)}
                          placeholder="Entscheidungsbegründung für das Audit-Protokoll..."
                          className="flex-1 px-3 py-2 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E]"
                        />
                        <button
                          type="button"
                          onClick={() => handleRecordDecision(currentTender)}
                          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#231738] text-white dark:bg-[#D4A843] dark:text-[#191224] font-semibold whitespace-nowrap"
                        >
                          <ThumbsUp className="w-3.5 h-3.5" />
                          Entscheidung protokollieren
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Amendment Comparison & Apply View */}
              {currentTender.amendment && (
                <div className="rounded-xl border border-[#D4A843]/50 bg-white dark:bg-[#1A1328] p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-[#B45309] dark:text-[#E2B957] flex items-center gap-1.5">
                        <FileDiff className="w-4 h-4" />
                        Änderungsmitteilung & Versionsvergleich
                      </p>
                      <h3 className="font-semibold text-sm mt-0.5">{currentTender.amendment.title}</h3>
                    </div>
                    <span className="font-mono text-xs text-[#5A4E6E] dark:text-[#B9AECB]">
                      {currentTender.amendment.applied
                        ? `Übernommen am ${currentTender.amendment.appliedAt}`
                        : `Ausgestellt ${currentTender.amendment.issuedAt}`}
                    </span>
                  </div>

                  <p className="text-xs text-[#4D4160] dark:text-[#C8BED8]">
                    {currentTender.amendment.summary}
                  </p>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#E2DCEB] dark:border-[#2D2342] text-[#5A4E6E] dark:text-[#B9AECB]">
                          <th className="py-2 pr-3">Betroffenes Element</th>
                          <th className="py-2 pr-3">Original (v1)</th>
                          <th className="py-2">Änderung (v2)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EFEBF6] dark:divide-[#291F3D]">
                        {currentTender.amendment.changes.map((ch, i) => (
                          <tr key={i}>
                            <td className="py-2 pr-3 font-medium">{ch.label}</td>
                            <td className="py-2 pr-3 text-[#6C5D85] line-through">{ch.before}</td>
                            <td className="py-2 font-semibold text-[#15803D] dark:text-[#4ADE80]">{ch.after}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {!currentTender.amendment.applied ? (
                    <button
                      type="button"
                      disabled={!permissions.canEditTenders}
                      onClick={() => handleApplyAmendment(currentTender)}
                      className="px-4 py-2 rounded-lg bg-[#231738] text-white dark:bg-[#D4A843] dark:text-[#191224] text-xs font-semibold disabled:opacity-50"
                    >
                      Änderungsmitteilung übernehmen (betroffene Kapitel in Prüfung zurücksetzen)
                    </button>
                  ) : (
                    <p className="text-xs text-[#15803D] dark:text-[#4ADE80] flex items-center gap-1.5 font-medium">
                      <CheckCircle2 className="w-4 h-4" />
                      Änderung aktiv: Vorherige Freigabe wurde archiviert; erneute Vier-Augen-Freigabe ist vor Endexport erforderlich.
                    </p>
                  )}
                </div>
              )}

              {/* Outcome & Success Fee Tracking */}
              <div className="rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-5 space-y-3 text-xs">
                <h3 className="font-semibold text-sm flex items-center gap-2">
                  <Award className="w-4 h-4 text-[#D4A843]" />
                  Vergabeergebnis & Erfolgsprovision ({activeCompany.pricing.successFeePercent} %)
                </h3>
                {currentTender.outcome?.result === 'won' ? (
                  <div className="p-3.5 rounded-lg border border-[#15803D]/30 bg-[#15803D]/5 space-y-1">
                    <p className="font-semibold text-[#15803D] dark:text-[#4ADE80]">
                      Zuschlag erhalten · Auftragswert:{' '}
                      <span className="font-mono tabular-nums">
                        {currentTender.outcome.contractValueEur?.toLocaleString('de-DE')} €
                      </span>
                    </p>
                    <p>
                      Zuschlagsschreiben: {currentTender.outcome.awardDocumentName} · 30-Tage-Erinnerung:{' '}
                      <span className="font-mono">{currentTender.outcome.reminder30DaysDate}</span>
                    </p>
                    <p className="font-semibold">
                      Berechnete Erfolgsprovision:{' '}
                      <span className="font-mono tabular-nums">
                        {currentTender.outcome.calculatedSuccessFeeEur?.toLocaleString('de-DE')} €
                      </span>
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
                    <div>
                      <label className="block font-semibold mb-1">Auftragswert (€)</label>
                      <input
                        type="number"
                        value={winValue}
                        onChange={(e) => setWinValue(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E] font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Zuschlagsschreiben (Datei)</label>
                      <input
                        type="text"
                        value={winDocName}
                        onChange={(e) => setWinDocName(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E]"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={!permissions.canEditTenders}
                      onClick={() => handleRecordWin(currentTender)}
                      className="px-3.5 py-2 rounded-lg bg-[#231738] text-white dark:bg-[#D4A843] dark:text-[#191224] font-semibold disabled:opacity-50"
                    >
                      Zuschlag erfassen
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : null}
        </div>
      </div>

      {/* Create New Tender Modal */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateTender}
            className="w-full max-w-lg rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-6 space-y-4 text-xs"
          >
            <h2 className="font-display text-xl font-semibold">Neue Ausschreibung anlegen</h2>
            <div>
              <label className="block font-semibold mb-1">Titel der Ausschreibung *</label>
              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="z. B. Objektschutz Stadtbibliothek Köln"
                className="w-full px-3 py-2 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E]"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Auftraggeber / Vergabestelle *</label>
              <input
                type="text"
                required
                value={newAuthority}
                onChange={(e) => setNewAuthority(e.target.value)}
                placeholder="z. B. Stadt Köln — Zentrales Vergabeamt"
                className="w-full px-3 py-2 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E]"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">Angebotsfrist</label>
                <input
                  type="date"
                  value={newDeadline}
                  onChange={(e) => setNewDeadline(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E] font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Schätzwert (€)</label>
                <input
                  type="number"
                  value={newValue}
                  onChange={(e) => setNewValue(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E] font-mono"
                />
              </div>
            </div>
            <div>
              <label className="block font-semibold mb-1">Ausschreibungspaket (PDF hochladen oder Muster)</label>
              <input
                type="file"
                accept=".pdf,.zip"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) setNewPdfName(f.name);
                }}
                className="w-full text-xs"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="px-4 py-2 rounded-lg border border-[#D4CBE3] dark:border-[#372B50]"
              >
                Abbrechen
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#231738] text-white dark:bg-[#D4A843] dark:text-[#191224] font-semibold"
              >
                Ausschreibung erstellen
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
