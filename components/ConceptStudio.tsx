'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  BookmarkPlus,
  Calendar,
  CheckCircle2,
  Download,
  FileSearch,
  FileUp,
  History,
  MessageSquare,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Wrench,
  XCircle,
} from 'lucide-react';
import { useApp } from '@/lib/AppContext';
import { t } from '@/lib/i18n';
import {
  computeTenderContentHash,
  detectPromptInjectionAttempts,
  runRuleBasedBlockMatching,
  runTenderReviewChecks,
  validateCriteriaWeights,
  verifyQuoteAgainstDocs,
} from '@/lib/rulesEngine';
import { generateIcsBlob, triggerBrowserDownload } from '@/lib/exporters';
import { saveUploadedFileBlob } from '@/lib/storage';
import { ConceptSection, LibraryItem, ReviewFinding, Tender } from '@/lib/types';
import StudioLayoutExport from './StudioLayoutExport';

export default function ConceptStudio({ initialStep }: { initialStep?: 1 | 2 | 3 | 4 | 5 | 6 }) {
  const {
    state,
    activeCompany,
    activePersona,
    activeTender,
    permissions,
    updateState,
    selectTender,
    runSimulatedAiAgent,
    logAudit,
    markCheckCompleted,
    notify,
  } = useApp();
  const tr = t(state.language);

  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5 | 6>(
    initialStep || activeTender?.currentStudioStep || 2
  );
  const [viewerDocId, setViewerDocId] = useState<string>('');
  const [viewerPage, setViewerPage] = useState<number>(1);
  const [viewerHighlight, setViewerHighlight] = useState<string>('');

  // Step 3 editor state
  const [activeSecId, setActiveSecId] = useState<string>('');
  const [newCommentText, setNewCommentText] = useState('');
  const [selectionSnippet, setSelectionSnippet] = useState('');

  // Step 4 four-eyes review comment
  const [approvalComment, setApprovalComment] = useState('');

  const tenantTenders = state.tenders.filter((td) => td.companyId === activeCompany.id);

  if (!activeTender) {
    return (
      <div className="rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-8 text-center text-sm">
        Keine aktive Ausschreibung für {activeCompany.name} vorhanden.
      </div>
    );
  }

  const approvedLibrary = state.library.filter(
    (l) => l.companyId === activeCompany.id && l.status === 'approved' && !l.isTrashed
  );
  const activeSection =
    activeTender.sections.find((s) => s.id === activeSecId) || activeTender.sections[0];
  const activeDoc =
    activeTender.documents.find((d) => d.id === viewerDocId) || activeTender.documents[0];

  const review = runTenderReviewChecks(
    activeTender,
    activeCompany,
    state.forbiddenPhrases,
    state.demoDate
  );
  const weightCheck = validateCriteriaWeights(activeTender.requirements);
  const injectionAlerts = detectPromptInjectionAttempts(activeTender);

  const updateTender = (mutator: (td: Tender) => Tender) => {
    updateState((prev) => ({
      ...prev,
      tenders: prev.tenders.map((td) => (td.id === activeTender.id ? mutator(td) : td)),
    }));
  };

  const jumpToSource = (docId: string, page: number, quote: string) => {
    setViewerDocId(docId);
    setViewerPage(page);
    setViewerHighlight(quote);
    setStep(1);
    markCheckCompleted(4);
  };

  const handleStepChange = (next: 1 | 2 | 3 | 4 | 5 | 6) => {
    setStep(next);
    updateTender((td) => ({ ...td, currentStudioStep: next }));
  };

  // Step 1: Upload tender PDF
  const handleTenderDocUpload = async (file: File | undefined) => {
    if (!file || !permissions.canEditTenders) return;
    const blobKey = `tdoc-${activeTender.id}-${Date.now()}`;
    await saveUploadedFileBlob(blobKey, file);
    const newDoc = {
      id: `doc-${Date.now()}`,
      name: file.name,
      version: activeTender.documents.length + 1,
      type: 'Leistungsverzeichnis' as const,
      uploadedAt: state.demoDate,
      uploadedBy: activePersona.name,
      pageCount: 3,
      blobKey,
      pages: [
        {
          page: 1,
          heading: `Hochgeladenes Dokument: ${file.name}`,
          text: `Lokal im Browser (IndexedDB) gespeichertes Dokument "${file.name}" (${Math.max(1, Math.round(file.size / 1024))} KB). Bereit für Analyse und Quellenverweise.`,
        },
      ],
    };
    updateTender((td) => ({ ...td, documents: [newDoc, ...td.documents] }));
    setViewerDocId(newDoc.id);
    setViewerPage(1);
    logAudit('Dokument', 'Ausschreibungsdokument hochgeladen', file.name);
    notify(`"${file.name}" in IndexedDB gespeichert.`, 'success');
  };

  // Step 2: Run Tender Analysis (AI or Rule-based Fallback!)
  const handleRunTenderAnalysis = async () => {
    const res = await runSimulatedAiAgent({
      agentId: 'tender_analyst',
      sources: activeTender.documents.map((d) => d.name),
      onSuccess: (usedFallback) => {
        // Also run rule-based block assignments when AI is off!
        updateTender((td) => ({
          ...td,
          requirements: td.requirements.map((r) => ({
            ...r,
            quoteVerified: verifyQuoteAgainstDocs(r, td),
          })),
          sections: td.sections.map((s) => {
            if (!usedFallback && s.matchedBlockIds.length > 0) return s;
            const fb = runRuleBasedBlockMatching(s.title, approvedLibrary);
            return {
              ...s,
              suggestedBlockIds: fb.matchedIds,
              matchedBlockIds: s.matchedBlockIds.length ? s.matchedBlockIds : fb.matchedIds,
              matchReasons: { ...s.matchReasons, ...fb.reasons },
            };
          }),
        }));
        if (usedFallback) markCheckCompleted(9);
        return usedFallback
          ? 'Regelbasierter Fallback: Ausschreibungskarte verifiziert & freigegebene Bausteine deterministisch zugeordnet.'
          : 'Ausschreibungs-Analyst hat Kriterien, Fristen & Seitenzitate gegen die Quelldokumente verifiziert.';
      },
    });
    if (res.ok) {
      notify(
        res.usedFallback
          ? 'Regel-Fallback erfolgreich: Ausschreibungskarte und Bausteinzuordnung erzeugt.'
          : 'Ausschreibungsanalyse abgeschlossen und Zitate verifiziert.',
        'success'
      );
    }
  };

  // Step 3: Generate German Section Draft strictly from approved blocks + whitelisted evidence
  const handleGenerateDraft = async (sec: ConceptSection) => {
    const matchedBlocks = approvedLibrary.filter((b) => sec.matchedBlockIds.includes(b.id));
    const fallbackMatch = runRuleBasedBlockMatching(sec.title, approvedLibrary);
    const blocksToUse =
      matchedBlocks.length > 0
        ? matchedBlocks
        : approvedLibrary.filter((b) => fallbackMatch.matchedIds.includes(b.id));
    const validEvidence = activeCompany.evidence.filter((e) => e.status === 'approved');

    await runSimulatedAiAgent({
      agentId: 'writer',
      sources: blocksToUse.map((b) => b.title),
      onSuccess: (usedFallback) => {
        const composed =
          blocksToUse.length > 0
            ? blocksToUse.map((b) => b.content).join('\n\n') +
              `\n\n(Bezug: ${activeTender.referenceNumber} · ${sec.lot} · Nachweisbasis: ${
                validEvidence.slice(0, 2).map((e) => e.title).join(', ') || 'Keine'
              }. Offene Objektdaten bleiben als [Objekt-Detail] gekennzeichnet.)`
            : `Entwurf für ${sec.title} (${activeCompany.name}): Keine freigegebenen Bausteine zugeordnet — bitte in Stufe 3 freigeben.`;

        const ts = `${state.demoDate} ${new Date().toTimeString().slice(0, 5)}`;
        updateTender((td) => ({
          ...td,
          approvalStatus: td.approvalStatus === 'approved' ? 'stale' : td.approvalStatus,
          sections: td.sections.map((s) =>
            s.id === sec.id
              ? {
                  ...s,
                  matchedBlockIds: blocksToUse.map((b) => b.id),
                  matchReasons: { ...s.matchReasons, ...fallbackMatch.reasons },
                  versions: [
                    {
                      version: s.versions.length + 1,
                      savedAt: ts,
                      author: activePersona.name,
                      content: s.content,
                      note: 'Vorversion vor Entwurfsgenerierung',
                    },
                    ...s.versions,
                  ],
                  content: composed,
                  lastAuthorId: activePersona.id,
                  lastAuthorName: activePersona.name,
                  lastUpdatedAt: ts,
                }
              : s
          ),
        }));
        if (usedFallback) markCheckCompleted(9);
        markCheckCompleted(6);
        return usedFallback
          ? `Regel-Fallback: Deutscher Entwurf für "${sec.title}" aus ${blocksToUse.length} freigegebenen Bausteinen zusammengesetzt.`
          : `Konzept-Autor hat deutschen Entwurf für "${sec.title}" ausschließlich aus freigegebenen Bausteinen & Whitelist erstellt.`;
      },
    });
    notify(`Entwurf für "${sec.title}" generiert (Vorversion gesichert).`, 'success');
  };

  // Step 3: Request Section-level or Selection-level AI Edit Suggestion (Diff)
  const handleRequestAiSuggestion = async (sec: ConceptSection, scope: 'section' | 'selection') => {
    await runSimulatedAiAgent({
      agentId: 'editor',
      sources: [sec.title],
      onSuccess: () => {
        const cleaned = sec.content
          .replace(/weltklasse/gi, 'auditierte')
          .replace(/marktführender/gi, 'regional etablierter')
          .replace(/\[Name Objektleitung\]/g, activeCompany.contactName);
        const proposed =
          cleaned !== sec.content
            ? cleaned
            : `${sec.content}\n\nVerbindliche Kennzahl laut Nachweis-Whitelist: Jährliche Audits nach DIN EN ISO 9001:2015 sowie dokumentierte monatliche SLA-Auswertung für ${activeTender.authority}.`;

        updateTender((td) => ({
          ...td,
          sections: td.sections.map((s) =>
            s.id === sec.id
              ? {
                  ...s,
                  pendingAiSuggestion: {
                    id: `sug-${Date.now()}`,
                    scope,
                    originalText: scope === 'selection' && selectionSnippet ? selectionSnippet : s.content,
                    proposedText: proposed,
                    reason:
                      scope === 'selection'
                        ? 'Auswahl präzisiert: vergabekonforme, nachweisgestützte Formulierung ohne Werbefloskeln.'
                        : 'Kapitel geschärft: offene Platzhalter & Werbefloskeln bereinigt, klare Vergabesprache.',
                    agentName: 'Redakteur v2.2',
                  },
                }
              : s
          ),
        }));
        return `Änderungsvorschlag (${scope === 'selection' ? 'Auswahl' : 'Kapitel'}) als Diff erstellt.`;
      },
    });
    notify('Vorschlag als Diff-Ansicht bereit — bitte prüfen und annehmen oder ablehnen.', 'info');
  };

  // Step 4: Apply 1-click suggested fix from Review Finding
  const handleAcceptFindingFix = (finding: ReviewFinding) => {
    if (!permissions.canEditTenders) return;
    const ts = `${state.demoDate} ${new Date().toTimeString().slice(0, 5)}`;
    const validEvidence = activeCompany.evidence.find((e) => e.status === 'approved' && e.expiryDate >= state.demoDate);

    updateTender((td) => {
      let next = {
        ...td,
        approvalStatus: td.approvalStatus === 'approved' ? ('stale' as const) : td.approvalStatus,
      };

      if (finding.autoFixAction === 'fix_page_limit') {
        next = { ...next, layout: { ...next.layout, simulate21PageOverflow: false } };
      } else if (finding.sectionId) {
        next = {
          ...next,
          sections: next.sections.map((s) => {
            if (s.id !== finding.sectionId) return s;
            let content = s.content;
            let evidenceIds = [...s.evidenceIds];
            if (finding.autoFixAction === 'replace_placeholder') {
              content = content
                .replace(/\[Name Objektleitung\]/g, activeCompany.contactName)
                .replace(/\[[^\]]+\]/g, activeCompany.headquarters)
                .replace(/XX\s?FTE/g, '14,5 FTE');
            } else if (finding.autoFixAction === 'remove_forbidden') {
              state.forbiddenPhrases.forEach((ph) => {
                content = content.replace(new RegExp(ph, 'gi'), 'geprüfte, nachweisbare');
              });
            } else if (finding.autoFixAction === 'align_fte') {
              content = content.replace(/\d+(?:[.,]\d+)?\s*FTE/gi, '14,5 FTE');
            } else if (finding.autoFixAction === 'replace_standard') {
              content = content.replace(/(?:DIN\s?EN\s?ISO|DIN|ISO)\s?\d{4,5}(?::\d{4})?/gi, 'DIN EN ISO 9001:2015');
            } else if (finding.autoFixAction === 'link_evidence') {
              evidenceIds = evidenceIds.filter((id) => {
                const ev = activeCompany.evidence.find((e) => e.id === id);
                return ev && ev.status === 'approved' && ev.expiryDate >= state.demoDate;
              });
              if (validEvidence && !evidenceIds.includes(validEvidence.id)) {
                evidenceIds.push(validEvidence.id);
              }
            }
            return {
              ...s,
              content,
              evidenceIds,
              lastUpdatedAt: ts,
            };
          }),
        };
      }
      return next;
    });

    // Also feed anonymized human correction into WINMENT Learning Queue!
    updateState((prev) => ({
      ...prev,
      evalQueue: [
        {
          id: `eq-${Date.now()}`,
          anonymizedSnippet: `[Mandant] Befund ${finding.ruleCode} im Konzept-Review behoben.`,
          category: finding.ruleCode,
          humanCorrection: finding.suggestedFix || 'Korrektur übernommen',
          proposedRule: `Prüfregel ${finding.ruleCode} auf vergleichbare Vergaben anwenden.`,
          status: 'pending',
          createdAt: prev.demoDate,
        },
        ...prev.evalQueue,
      ],
    }));

    markCheckCompleted(6);
    markCheckCompleted(7);
    notify(`Korrektur für "${finding.ruleCode}" übernommen — Abdeckungsmatrix neu berechnet.`, 'success');
  };

  // Step 4: Four-Eyes Approval (Author CANNOT approve own draft!)
  const latestAuthorId = activeTender.sections[0]?.lastAuthorId || 'p-rw-emp';
  const isSelfAuthor = activePersona.id === latestAuthorId;

  const handleApproveFourEyes = () => {
    if (!permissions.canApprove) {
      notify('Ihre Rolle besitzt keine Freigabeberechtigung.', 'error');
      return;
    }
    if (isSelfAuthor) {
      notify(
        'Vier-Augen-Prinzip: Der Autor des Entwurfs darf seinen eigenen Stand nicht selbst freigeben. Bitte zu einer unabhängigen Freigeberin (z. B. Dr. Katrin Brandt) wechseln.',
        'error'
      );
      markCheckCompleted(7);
      return;
    }
    if (review.blockingCount > 0) {
      notify(
        `Freigabe gesperrt: Es bestehen noch ${review.blockingCount} Blocker-Befunde. Bitte zuerst beheben.`,
        'error'
      );
      return;
    }

    const ts = `${state.demoDate} ${new Date().toTimeString().slice(0, 5)}`;
    const contentHash = computeTenderContentHash(activeTender);
    const versionNum = activeTender.approvalHistory.length + 1;
    const snapId = `snap-v${versionNum}-${contentHash}`;

    updateTender((td) => ({
      ...td,
      status: 'Freigegeben',
      approvalStatus: 'approved',
      approvalHistory: [
        {
          id: snapId,
          versionLabel: `v${versionNum}.0 Freigegeben`,
          approvedAt: ts,
          authorId: latestAuthorId,
          authorName: td.sections[0]?.lastAuthorName || 'Autor',
          reviewerId: activePersona.id,
          reviewerName: activePersona.name,
          comment: approvalComment.trim() || 'Vier-Augen-Prüfung bestanden; alle Nachweise gültig.',
          contentHash,
          blockingCountAtApproval: 0,
          weightedScoreAtApproval: review.weightedTotal,
          status: 'valid',
        },
        ...td.approvalHistory.map((h) => ({ ...h, status: 'superseded' as const })),
      ],
      activity: [
        {
          id: `act-app-${Date.now()}`,
          date: ts,
          actor: activePersona.name,
          message: `Vier-Augen-Freigabe v${versionNum}.0 erteilt (Score ${review.weightedTotal} %). Export-Gate aktiv.`,
        },
        ...td.activity,
      ],
    }));

    logAudit(
      'Freigabe',
      `Vier-Augen-Freigabe erteilt (${activeTender.referenceNumber})`,
      `Snapshot v${versionNum}.0 durch ${activePersona.name} (Autor: ${activeTender.sections[0]?.lastAuthorName}).`
    );
    markCheckCompleted(7);
    setApprovalComment('');
    notify('Vier-Augen-Freigabe gespeichert — Endexport ist nun freigeschaltet!', 'success');
  };

  // Save approved section back to Stage 3 Library
  const handlePromoteSectionToLibrary = (sec: ConceptSection) => {
    const item: LibraryItem = {
      id: `lib-from-tender-${Date.now()}`,
      companyId: activeCompany.id,
      category: 'texts',
      title: `${sec.title} (aus ${activeTender.referenceNumber})`,
      topic: 'Aus Ausschreibung übernommen',
      status: 'approved',
      content: sec.content,
      tags: ['Bewährtes Kapitel', activeTender.referenceNumber],
      placeholders: Array.from(new Set(sec.content.match(/\[[^\]]+\]|XX\s?FTE/g) || [])),
      version: 1,
      updatedAt: state.demoDate,
      updatedBy: activePersona.name,
      history: [],
    };
    updateState((prev) => ({ ...prev, library: [item, ...prev.library] }));
    logAudit('Dokument', 'Kapitel in Konzeptbibliothek zurückgeführt', item.title);
    notify(`Kapitel "${sec.title}" wurde in die Konzeptbibliothek übernommen.`, 'success');
  };

  const stepsMeta = [
    { num: 1 as const, label: tr.studioSteps.step1, gate: 'Daten' },
    { num: 2 as const, label: tr.studioSteps.step2, gate: 'Prüfpunkt' },
    { num: 3 as const, label: tr.studioSteps.step3, gate: 'Entwurf' },
    { num: 4 as const, label: tr.studioSteps.step4, gate: '4-Augen' },
    { num: 5 as const, label: tr.studioSteps.step5, gate: 'Layout' },
    { num: 6 as const, label: tr.studioSteps.step6, gate: 'Export-Gate' },
  ];

  return (
    <div className="space-y-6">
      {/* Tender Header & Switcher */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono text-[#5A4E6E] dark:text-[#B9AECB]">
            Konzept-Studio · {activeTender.referenceNumber} · Frist {activeTender.deadline} · Status: {activeTender.status}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold mt-1">
            {activeTender.title}
          </h1>
        </div>
        <select
          aria-label="Ausschreibung wechseln"
          value={activeTender.id}
          onChange={(e) => selectTender(e.target.value, false)}
          className="max-w-xs px-3 py-2 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#1A1328] text-xs font-semibold truncate"
        >
          {tenantTenders.map((td) => (
            <option key={td.id} value={td.id}>
              {td.referenceNumber} — {td.title}
            </option>
          ))}
        </select>
      </div>

      {/* 6-Step Progress Header with Human Checkpoints */}
      <nav aria-label="Konzept-Studio Schritte" className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
        {stepsMeta.map((s) => {
          const isCurrent = step === s.num;
          const isPassed = step > s.num;
          return (
            <button
              key={s.num}
              type="button"
              onClick={() => handleStepChange(s.num)}
              className={`rounded-xl border px-3 py-2.5 text-left transition-colors ${
                isCurrent
                  ? 'border-[#D4A843] bg-[#231738] text-white dark:bg-[#D4A843] dark:text-[#191224]'
                  : isPassed
                    ? 'border-[#15803D]/40 bg-white dark:bg-[#1A1328] text-[#191224] dark:text-[#F4F1FA]'
                    : 'border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] text-[#4D4160] dark:text-[#C8BED8]'
              }`}
            >
              <p className="text-xs font-semibold truncate">{s.label}</p>
              <p
                className={`text-[10px] mt-0.5 ${
                  isCurrent
                    ? 'text-[#F3D98B] dark:text-[#231738]'
                    : 'text-[#6C5D85] dark:text-[#A99DC0]'
                }`}
              >
                {s.gate}
              </p>
            </button>
          );
        })}
      </nav>

      {/* STEP 1: DOCUMENTS & CLICKABLE PAGE VIEWER */}
      {step === 1 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-4 rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-semibold text-sm">Ausschreibungsunterlagen ({activeTender.documents.length})</h2>
              {permissions.canEditTenders && (
                <label className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#231738] text-white dark:bg-[#D4A843] dark:text-[#191224] text-xs font-semibold cursor-pointer">
                  <FileUp className="w-3.5 h-3.5" />
                  PDF
                  <input
                    type="file"
                    accept=".pdf,.docx,.xlsx"
                    className="hidden"
                    onChange={(e) => void handleTenderDocUpload(e.target.files?.[0])}
                  />
                </label>
              )}
            </div>

            <div className="space-y-2 text-xs">
              {activeTender.documents.map((doc) => (
                <button
                  key={doc.id}
                  type="button"
                  onClick={() => {
                    setViewerDocId(doc.id);
                    setViewerPage(doc.pages[0]?.page || 1);
                    setViewerHighlight('');
                  }}
                  className={`w-full text-left p-3 rounded-lg border transition-colors ${
                    activeDoc?.id === doc.id
                      ? 'border-[#D4A843] bg-[#FAF8FC] dark:bg-[#231938]'
                      : 'border-[#EFEBF6] dark:border-[#2D2342] hover:border-[#B7A9CE]'
                  }`}
                >
                  <p className="font-semibold truncate">{doc.name}</p>
                  <p className="text-[11px] text-[#5A4E6E] dark:text-[#B9AECB] mt-0.5">
                    v{doc.version} · {doc.type} · {doc.pageCount} S.
                    {doc.isScanned ? ' · Scan/OCR' : ''}
                  </p>
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-8 rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-6 space-y-4">
            {activeDoc ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFEBF6] dark:border-[#2D2342] pb-3">
                  <div>
                    <p className="text-xs font-mono text-[#6C5D85] dark:text-[#B9AECB]">
                      Dokumentenvorschau (Demo-Fixture-Viewer) · v{activeDoc.version}
                    </p>
                    <h3 className="font-semibold text-base">{activeDoc.name}</h3>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {activeDoc.pages.map((p) => (
                      <button
                        key={p.page}
                        type="button"
                        onClick={() => setViewerPage(p.page)}
                        className={`px-2.5 py-1 rounded text-xs font-mono ${
                          viewerPage === p.page
                            ? 'bg-[#231738] text-white dark:bg-[#D4A843] dark:text-[#191224] font-semibold'
                            : 'border border-[#D4CBE3] dark:border-[#372B50]'
                        }`}
                      >
                        S. {p.page}
                      </button>
                    ))}
                  </div>
                </div>

                {(() => {
                  const pg =
                    activeDoc.pages.find((p) => p.page === viewerPage) || activeDoc.pages[0];
                  if (!pg) return null;
                  return (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5A4E6E] dark:text-[#B9AECB]">
                        <span className="font-semibold text-[#191224] dark:text-white">
                          Seite {pg.page}: {pg.heading}
                        </span>
                        {pg.isScannedOcr && (
                          <span className="font-mono text-[#B45309] dark:text-[#FBBF24]">
                            OCR-Textextraktion · Konfidenz {pg.ocrConfidence} %
                          </span>
                        )}
                      </div>

                      {pg.containsInjectionAttempt && (
                        <div className="p-3 rounded-lg border border-[#15803D]/40 bg-[#15803D]/5 text-xs text-[#15803D] dark:text-[#4ADE80] flex items-center gap-2">
                          <ShieldCheck className="w-4 h-4 shrink-0" />
                          <span>
                            Sicherheitsnachweis: Eingebettete Steueranweisung im PDF-Text wird strikt als Daten behandelt und hat keinerlei Einfluss auf Analyse oder Punkte.
                          </span>
                        </div>
                      )}

                      {viewerHighlight && (
                        <div className="p-3 rounded-lg border border-[#D4A843] bg-[#D4A843]/15 text-xs">
                          <span className="font-semibold">Hervorgehobenes Quellzitat: </span>
                          „{viewerHighlight}“
                        </div>
                      )}

                      <div className="p-5 rounded-lg border border-[#E2DCEB] dark:border-[#372B50] bg-[#FAF8FC] dark:bg-[#140E21] text-sm leading-relaxed">
                        {pg.text}
                      </div>
                    </div>
                  );
                })()}
              </>
            ) : (
              <p className="text-xs text-[#5A4E6E]">Noch keine Dokumente hochgeladen.</p>
            )}
          </div>
        </div>
      )}

      {/* STEP 2: EDITABLE TENDER ANALYSIS CARD */}
      {step === 2 && (
        <div className="space-y-5">
          <div className="rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-xl font-semibold">Ausschreibungskarte & Quellenprüfung</h2>
              <p className="text-xs text-[#5A4E6E] dark:text-[#B9AECB] mt-0.5">
                Klicken Sie auf ein Quellzitat, um exakt die entsprechende Dokumentseite zu öffnen. Alle Zeilen sind editierbar und prüfbar.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const blob = generateIcsBlob(
                    `Angebotsfrist ${activeTender.referenceNumber}`,
                    activeTender.deadline,
                    `${activeTender.title} (${activeTender.authority})`
                  );
                  triggerBrowserDownload(blob, `Vergabefrist_${activeTender.referenceNumber}.ics`);
                  notify('Kalenderdatei (.ics) heruntergeladen.', 'success');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] text-xs font-semibold"
              >
                <Calendar className="w-3.5 h-3.5 text-[#D4A843]" />
                Frist als .ics laden
              </button>
              <button
                type="button"
                disabled={!permissions.canEditTenders}
                onClick={() => void handleRunTenderAnalysis()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#231738] text-white dark:bg-[#D4A843] dark:text-[#191224] text-xs font-semibold disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Analyse ausführen ({state.aiEnabled ? 'KI-Simulation' : 'Regel-Fallback'})
              </button>
            </div>
          </div>

          {/* Weight Sum Validation Banner */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] px-5 py-3 text-xs">
            <div className="flex flex-wrap items-center gap-4">
              {Object.entries(weightCheck.groupTotals).map(([grp, total]) => (
                <span
                  key={grp}
                  className={`font-mono font-semibold ${
                    total === 100
                      ? 'text-[#15803D] dark:text-[#4ADE80]'
                      : 'text-[#B91C1C] dark:text-[#F87171]'
                  }`}
                >
                  {grp}: {total} % {total === 100 ? '(valide)' : '(muss 100 % ergeben!)'}
                </span>
              ))}
            </div>
            <span className="text-[#5A4E6E] dark:text-[#B9AECB]">
              Seitenlimit: max. {activeTender.pageLimit} Seiten · Bieterfragen bis {activeTender.questionsDeadline}
            </span>
          </div>

          {/* Extracted Requirements Table */}
          <div className="rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E2DCEB] dark:border-[#2D2342] text-[#5A4E6E] dark:text-[#B9AECB]">
                  <th className="p-3.5 font-semibold">Kriterium / Anforderung</th>
                  <th className="p-3.5 font-semibold">Gewicht</th>
                  <th className="p-3.5 font-semibold">Quellzitat & Seite</th>
                  <th className="p-3.5 font-semibold">Zuständig</th>
                  <th className="p-3.5 font-semibold">Prüfstatus</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEBF6] dark:divide-[#291F3D]">
                {activeTender.requirements.map((req) => (
                  <tr
                    key={req.id}
                    className={req.affectedByAmendment ? 'bg-[#D4A843]/10' : ''}
                  >
                    <td className="p-3.5 min-w-[240px]">
                      <p className="text-[11px] text-[#6C5D85] dark:text-[#B9AECB]">
                        {req.lot} · {req.category}
                        {req.affectedByAmendment ? ' · Durch Änderung betroffen' : ''}
                      </p>
                      <p className="font-semibold mt-0.5">{req.title}</p>
                      <p className="text-[#4D4160] dark:text-[#C8BED8] mt-0.5">{req.description}</p>
                    </td>
                    <td className="p-3.5 font-mono tabular-nums whitespace-nowrap">
                      {req.category === 'Zuschlagskriterium' ? (
                        <input
                          type="number"
                          min={0}
                          max={100}
                          disabled={!permissions.canEditTenders}
                          value={req.weightPercent ?? 0}
                          onChange={(e) =>
                            updateTender((td) => ({
                              ...td,
                              requirements: td.requirements.map((x) =>
                                x.id === req.id
                                  ? { ...x, weightPercent: Number(e.target.value), status: 'corrected' }
                                  : x
                              ),
                            }))
                          }
                          className="w-16 px-2 py-1 rounded border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E]"
                        />
                      ) : (
                        '—'
                      )}
                      {req.category === 'Zuschlagskriterium' ? ' %' : ''}
                    </td>
                    <td className="p-3.5 min-w-[210px]">
                      <button
                        type="button"
                        onClick={() => jumpToSource(req.sourceDocId, req.sourcePage, req.sourceQuote)}
                        className="text-left group"
                      >
                        <span className="font-mono text-[#231738] dark:text-[#E2B957] group-hover:underline flex items-center gap-1">
                          <FileSearch className="w-3.5 h-3.5 shrink-0" />
                          S. {req.sourcePage} · {req.sourceDocName}
                        </span>
                        <span className="block text-[11px] text-[#5A4E6E] dark:text-[#B9AECB] mt-0.5 italic">
                          „{req.sourceQuote}“
                        </span>
                        <span
                          className={`block text-[10px] font-semibold mt-0.5 ${
                            req.quoteVerified
                              ? 'text-[#15803D] dark:text-[#4ADE80]'
                              : 'text-[#B45309] dark:text-[#FBBF24]'
                          }`}
                        >
                          {req.quoteVerified ? 'Zitat im Original verifiziert' : 'Zitat manuell prüfen'}
                        </span>
                      </button>
                    </td>
                    <td className="p-3.5 whitespace-nowrap">
                      <input
                        type="text"
                        disabled={!permissions.canEditTenders}
                        value={req.owner}
                        onChange={(e) =>
                          updateTender((td) => ({
                            ...td,
                            requirements: td.requirements.map((x) =>
                              x.id === req.id ? { ...x, owner: e.target.value } : x
                            ),
                          }))
                        }
                        className="w-32 px-2 py-1 rounded border border-[#E2DCEB] dark:border-[#372B50] bg-white dark:bg-[#120C1E]"
                      />
                    </td>
                    <td className="p-3.5 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={!permissions.canEditTenders}
                          onClick={() => {
                            updateTender((td) => ({
                              ...td,
                              requirements: td.requirements.map((x) =>
                                x.id === req.id ? { ...x, status: 'confirmed' } : x
                              ),
                            }));
                            notify('Anforderung bestätigt.', 'success');
                          }}
                          className={`px-2.5 py-1 rounded text-[11px] font-semibold ${
                            req.status === 'confirmed'
                              ? 'bg-[#15803D] text-white'
                              : 'border border-[#D4CBE3] dark:border-[#372B50]'
                          }`}
                        >
                          Bestätigen
                        </button>
                        <button
                          type="button"
                          disabled={!permissions.canEditTenders}
                          onClick={() =>
                            updateTender((td) => ({
                              ...td,
                              requirements: td.requirements.map((x) =>
                                x.id === req.id ? { ...x, status: 'rejected' } : x
                              ),
                            }))
                          }
                          className={`px-2 py-1 rounded text-[11px] ${
                            req.status === 'rejected'
                              ? 'bg-[#B91C1C] text-white'
                              : 'border border-[#E2DCEB] dark:border-[#372B50]'
                          }`}
                        >
                          Ablehnen
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Bidder Questions */}
          <div className="rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-5 space-y-3 text-xs">
            <h3 className="font-semibold text-sm">Bieterfragen ({activeTender.questions.length})</h3>
            {activeTender.questions.map((q) => (
              <div key={q.id} className="flex flex-wrap items-center justify-between gap-2 py-2 border-b border-[#EFEBF6] dark:border-[#291F3D] last:border-0">
                <div>
                  <p className="font-medium">{q.question}</p>
                  <p className="text-[11px] text-[#6C5D85] dark:text-[#B9AECB]">
                    Seite {q.sourcePage} · Zuständig: {q.owner}
                  </p>
                </div>
                <select
                  disabled={!permissions.canEditTenders}
                  value={q.status}
                  onChange={(e) =>
                    updateTender((td) => ({
                      ...td,
                      questions: td.questions.map((x) =>
                        x.id === q.id ? { ...x, status: e.target.value as typeof q.status } : x
                      ),
                    }))
                  }
                  className="px-2.5 py-1 rounded border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E]"
                >
                  <option value="offen">Offen</option>
                  <option value="eingereicht">Eingereicht</option>
                  <option value="beantwortet">Beantwortet</option>
                </select>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* STEP 3: CONCEPT OUTLINE, BLOCK MATCHING & RICH EDITOR */}
      {step === 3 && activeSection && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Outline by Lot & Weighted Criterion */}
          <div className="lg:col-span-4 space-y-3">
            <div className="rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-4 space-y-2">
              <p className="text-xs font-semibold text-[#5A4E6E] dark:text-[#B9AECB]">
                Gliederung nach Losen & Kriterien
              </p>
              {activeTender.sections
                .slice()
                .sort((a, b) => a.order - b.order)
                .map((sec) => (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => setActiveSecId(sec.id)}
                    className={`w-full text-left p-3 rounded-lg border text-xs transition-colors ${
                      activeSection.id === sec.id
                        ? 'border-[#D4A843] bg-[#FAF8FC] dark:bg-[#231938]'
                        : 'border-[#EFEBF6] dark:border-[#2D2342]'
                    }`}
                  >
                    <div className="flex justify-between gap-2 font-mono text-[11px] text-[#6C5D85] dark:text-[#B9AECB]">
                      <span className="truncate">{sec.lot}</span>
                      <span className="font-semibold">{sec.weightPercent} %</span>
                    </div>
                    <p className="font-semibold mt-0.5">{sec.title}</p>
                    <p className="text-[11px] text-[#5A4E6E] dark:text-[#B9AECB] mt-1">
                      {sec.matchedBlockIds.length} Bausteine · {sec.evidenceIds.length} Nachweise
                      {sec.affectedByAmendment ? ' · Änderung prüfen!' : ''}
                    </p>
                  </button>
                ))}
            </div>

            {/* Approved Library Matching Panel */}
            <div className="rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-4 space-y-3 text-xs">
              <p className="font-semibold">Freigegebene Bausteine zuordnen</p>
              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {approvedLibrary
                  .filter((b) => b.category === 'texts' || b.category === 'slides')
                  .slice(0, 8)
                  .map((block) => {
                    const isMatched = activeSection.matchedBlockIds.includes(block.id);
                    const reasonInfo = activeSection.matchReasons[block.id];
                    return (
                      <div
                        key={block.id}
                        className="p-2.5 rounded-lg border border-[#EFEBF6] dark:border-[#2D2342] space-y-1"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-semibold">{block.title}</span>
                          {reasonInfo && (
                            <span className="font-mono text-[11px] text-[#15803D] dark:text-[#4ADE80] shrink-0">
                              {reasonInfo.score} %
                            </span>
                          )}
                        </div>
                        {reasonInfo && (
                          <p className="text-[11px] text-[#5A4E6E] dark:text-[#B9AECB]">{reasonInfo.reason}</p>
                        )}
                        <button
                          type="button"
                          disabled={!permissions.canEditTenders}
                          onClick={() =>
                            updateTender((td) => ({
                              ...td,
                              sections: td.sections.map((s) =>
                                s.id === activeSection.id
                                  ? {
                                      ...s,
                                      matchedBlockIds: isMatched
                                        ? s.matchedBlockIds.filter((id) => id !== block.id)
                                        : [...s.matchedBlockIds, block.id],
                                    }
                                  : s
                              ),
                            }))
                          }
                          className={`mt-1 px-2.5 py-1 rounded text-[11px] font-semibold ${
                            isMatched
                              ? 'bg-[#231738] text-white dark:bg-[#D4A843] dark:text-[#191224]'
                              : 'border border-[#D4CBE3] dark:border-[#372B50]'
                          }`}
                        >
                          {isMatched ? 'Zugeordnet (Entfernen)' : 'Baustein zuordnen'}
                        </button>
                      </div>
                    );
                  })}
              </div>
            </div>
          </div>

          {/* Rich Editor, AI Diff Suggestion, Evidence Links & Comments */}
          <div className="lg:col-span-8 rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFEBF6] dark:border-[#2D2342] pb-3">
              <div>
                <p className="text-xs text-[#6C5D85] dark:text-[#B9AECB]">
                  {activeSection.lot} · Gewichtung {activeSection.weightPercent} % · Automatisch gespeichert ({activeSection.lastUpdatedAt})
                </p>
                <h2 className="font-display text-xl font-semibold">{activeSection.title}</h2>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={!permissions.canEditTenders}
                  onClick={() => void handleGenerateDraft(activeSection)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#231738] text-white dark:bg-[#D4A843] dark:text-[#191224] text-xs font-semibold disabled:opacity-50"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Entwurf generieren ({state.aiEnabled ? 'KI' : 'Fallback'})
                </button>
                <button
                  type="button"
                  disabled={!permissions.canEditTenders}
                  onClick={() => void handleRequestAiSuggestion(activeSection, 'section')}
                  className="px-3 py-1.5 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] text-xs font-semibold"
                >
                  Kapitel-Vorschlag (Diff)
                </button>
                <button
                  type="button"
                  disabled={!permissions.canEditTenders}
                  onClick={() => handlePromoteSectionToLibrary(activeSection)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] text-xs font-semibold"
                >
                  <BookmarkPlus className="w-3.5 h-3.5 text-[#D4A843]" />
                  In Bibliothek übernehmen
                </button>
              </div>
            </div>

            {/* AI Suggestion Diff Box */}
            {activeSection.pendingAiSuggestion && (
              <div className="p-4 rounded-lg border border-[#D4A843] bg-[#D4A843]/10 space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">
                    KI-Änderungsvorschlag ({activeSection.pendingAiSuggestion.agentName}):{' '}
                    {activeSection.pendingAiSuggestion.reason}
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="p-3 rounded bg-white/80 dark:bg-[#140E21] border border-[#B91C1C]/30">
                    <p className="font-semibold text-[#B91C1C] dark:text-[#F87171] mb-1">Vorher</p>
                    <p className="line-through opacity-80">{activeSection.pendingAiSuggestion.originalText}</p>
                  </div>
                  <div className="p-3 rounded bg-white dark:bg-[#140E21] border border-[#15803D]/40">
                    <p className="font-semibold text-[#15803D] dark:text-[#4ADE80] mb-1">Vorschlag</p>
                    <p>{activeSection.pendingAiSuggestion.proposedText}</p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const ts = `${state.demoDate} ${new Date().toTimeString().slice(0, 5)}`;
                      const nextTxt = activeSection.pendingAiSuggestion!.proposedText;
                      updateTender((td) => ({
                        ...td,
                        approvalStatus: td.approvalStatus === 'approved' ? 'stale' : td.approvalStatus,
                        sections: td.sections.map((s) =>
                          s.id === activeSection.id
                            ? {
                                ...s,
                                versions: [
                                  {
                                    version: s.versions.length + 1,
                                    savedAt: ts,
                                    author: activePersona.name,
                                    content: s.content,
                                    note: 'Vor Übernahme KI-Diff',
                                  },
                                  ...s.versions,
                                ],
                                content: nextTxt,
                                pendingAiSuggestion: null,
                                lastUpdatedAt: ts,
                                lastAuthorId: activePersona.id,
                                lastAuthorName: activePersona.name,
                              }
                            : s
                        ),
                      }));
                      markCheckCompleted(6);
                      notify('Vorschlag übernommen (Vorversion in Historie gesichert).', 'success');
                    }}
                    className="px-3.5 py-1.5 rounded-lg bg-[#15803D] text-white font-semibold"
                  >
                    Vorschlag übernehmen
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      updateTender((td) => ({
                        ...td,
                        sections: td.sections.map((s) =>
                          s.id === activeSection.id ? { ...s, pendingAiSuggestion: null } : s
                        ),
                      }));
                      notify('Vorschlag verworfen — bisherige Version bleibt unverändert.', 'info');
                    }}
                    className="px-3.5 py-1.5 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] font-semibold"
                  >
                    Verwerfen (Vorversion behalten)
                  </button>
                </div>
              </div>
            )}

            {/* Editor Area (Autosaves & triggers stale snapshot if already approved!) */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold">Deutscher Konzepttext (Autosave aktiv)</span>
                <button
                  type="button"
                  disabled={!permissions.canEditTenders || !selectionSnippet}
                  onClick={() => void handleRequestAiSuggestion(activeSection, 'selection')}
                  className="text-[11px] underline text-[#231738] dark:text-[#E2B957] disabled:opacity-40"
                >
                  Markierten Textabschnitt verbessern
                </button>
              </div>
              <textarea
                rows={9}
                disabled={!permissions.canEditTenders}
                value={activeSection.content}
                onSelect={(e) => {
                  const target = e.currentTarget;
                  const sel = target.value.slice(target.selectionStart, target.selectionEnd).trim();
                  setSelectionSnippet(sel);
                }}
                onChange={(e) => {
                  const val = e.target.value;
                  const ts = `${state.demoDate} ${new Date().toTimeString().slice(0, 5)}`;
                  updateTender((td) => ({
                    ...td,
                    approvalStatus: td.approvalStatus === 'approved' ? 'stale' : td.approvalStatus,
                    sections: td.sections.map((s) =>
                      s.id === activeSection.id
                        ? {
                            ...s,
                            content: val,
                            lastAuthorId: activePersona.id,
                            lastAuthorName: activePersona.name,
                            lastUpdatedAt: ts,
                          }
                        : s
                    ),
                  }));
                }}
                className="w-full px-4 py-3 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E] text-sm leading-relaxed"
              />
            </div>

            {/* Evidence Links alongside Claims */}
            <div className="pt-2 border-t border-[#EFEBF6] dark:border-[#2D2342] text-xs space-y-2">
              <p className="font-semibold">Verknüpfte Whitelist-Nachweise für dieses Kapitel</p>
              <div className="flex flex-wrap gap-2">
                {activeCompany.evidence.map((ev) => {
                  const linked = activeSection.evidenceIds.includes(ev.id);
                  return (
                    <button
                      key={ev.id}
                      type="button"
                      disabled={!permissions.canEditTenders}
                      onClick={() =>
                        updateTender((td) => ({
                          ...td,
                          sections: td.sections.map((s) =>
                            s.id === activeSection.id
                              ? {
                                  ...s,
                                  evidenceIds: linked
                                    ? s.evidenceIds.filter((x) => x !== ev.id)
                                    : [...s.evidenceIds, ev.id],
                                }
                              : s
                          ),
                        }))
                      }
                      className={`px-2.5 py-1.5 rounded-lg border text-left ${
                        linked
                          ? 'bg-[#231738] text-white dark:bg-[#D4A843] dark:text-[#191224] border-transparent'
                          : 'border-[#D4CBE3] dark:border-[#372B50]'
                      }`}
                    >
                      {ev.title} {ev.status === 'expired' ? '(abgelaufen!)' : ''}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Comments & Version History Restore */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-[#EFEBF6] dark:border-[#2D2342] text-xs">
              <div className="space-y-2">
                <p className="font-semibold flex items-center gap-1.5">
                  <MessageSquare className="w-3.5 h-3.5 text-[#D4A843]" />
                  Kommentare ({activeSection.comments.length})
                </p>
                {activeSection.comments.map((c) => (
                  <div key={c.id} className="p-2.5 rounded bg-[#FAF8FC] dark:bg-[#140E21] border border-[#EFEBF6] dark:border-[#2D2342]">
                    <p className="font-semibold">{c.author} · {c.date}</p>
                    <p className="mt-0.5 text-[#4D4160] dark:text-[#C8BED8]">{c.text}</p>
                  </div>
                ))}
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={newCommentText}
                    onChange={(e) => setNewCommentText(e.target.value)}
                    placeholder="Kommentar hinzufügen..."
                    className="flex-1 px-2.5 py-1.5 rounded border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newCommentText.trim()) return;
                      updateTender((td) => ({
                        ...td,
                        sections: td.sections.map((s) =>
                          s.id === activeSection.id
                            ? {
                                ...s,
                                comments: [
                                  ...s.comments,
                                  {
                                    id: `c-${Date.now()}`,
                                    author: activePersona.name,
                                    date: state.demoDate,
                                    text: newCommentText.trim(),
                                  },
                                ],
                              }
                            : s
                        ),
                      }));
                      setNewCommentText('');
                    }}
                    className="px-3 py-1.5 rounded bg-[#231738] text-white dark:bg-[#D4A843] dark:text-[#191224] font-semibold"
                  >
                    Senden
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <p className="font-semibold flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5 text-[#D4A843]" />
                  Versionsverlauf ({activeSection.versions.length})
                </p>
                {activeSection.versions.map((v) => (
                  <div key={v.version} className="p-2.5 rounded bg-[#FAF8FC] dark:bg-[#140E21] border border-[#EFEBF6] dark:border-[#2D2342] flex items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold">v{v.version} · {v.note}</p>
                      <p className="text-[11px] text-[#6C5D85]">{v.author} · {v.savedAt}</p>
                    </div>
                    {permissions.canEditTenders && (
                      <button
                        type="button"
                        onClick={() => {
                          updateTender((td) => ({
                            ...td,
                            sections: td.sections.map((s) =>
                              s.id === activeSection.id ? { ...s, content: v.content } : s
                            ),
                          }));
                          notify(`Version v${v.version} wiederhergestellt.`, 'info');
                        }}
                        className="inline-flex items-center gap-1 text-[#231738] dark:text-[#E2B957] font-semibold"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Laden
                      </button>
                    )}
                  </div>
                ))}
                {activeSection.versions.length === 0 && (
                  <p className="text-[#5A4E6E] dark:text-[#B9AECB]">Noch keine Vorversionen gespeichert.</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* STEP 4: REVIEW, COVERAGE MATRIX, PROMPT INJECTION PROOF & FOUR-EYES APPROVAL */}
      {step === 4 && (
        <div className="space-y-6">
          {/* Prompt-Injection Security Demonstration Banner */}
          {injectionAlerts.length > 0 && (
            <div className="rounded-xl border border-[#15803D]/40 bg-[#15803D]/5 p-4 text-xs flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <p className="font-semibold text-[#15803D] dark:text-[#4ADE80] flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4" />
                  Prompt-Injection-Schutz aktiv (Text aus Ausschreibungen wird strikt als Daten behandelt)
                </p>
                <p className="text-[#362B47] dark:text-[#DCD3EC]">
                  In <strong>{injectionAlerts[0].docName} (S. {injectionAlerts[0].page})</strong> wurde eine eingebettete Steueranweisung erkannt („{injectionAlerts[0].snippet.slice(0, 75)}…“). Sie wurde neutralisiert und hat <strong>keinerlei Auswirkung</strong> auf Punkte oder Nachweispflichten.
                </p>
              </div>
            </div>
          )}

          {/* Coverage Matrix & Weighted Total */}
          <div className="rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-xl font-semibold">Abdeckungsmatrix & Kriterien-Bewertung</h2>
                <p className="text-xs text-[#5A4E6E] dark:text-[#B9AECB]">
                  Deterministische Regelprüfung in Echtzeit: {review.blockingCount} Blocker · {review.warningCount} Warnungen · {review.estimatedPages}/{activeTender.layout.pageLimit} Seiten
                </p>
              </div>
              <div className="text-right">
                <p className="font-mono text-3xl font-semibold tabular-nums text-[#231738] dark:text-[#E2B957]">
                  {review.weightedTotal} / 100
                </p>
                <p className="text-xs text-[#5A4E6E] dark:text-[#B9AECB]">Gewichtete Prognose</p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E2DCEB] dark:border-[#2D2342] text-[#5A4E6E] dark:text-[#B9AECB]">
                    <th className="py-2.5 pr-4 font-semibold">Kriterium / Kapitel</th>
                    <th className="py-2.5 pr-4 font-semibold text-right">Gewichtung</th>
                    <th className="py-2.5 pr-4 font-semibold">Abdeckung</th>
                    <th className="py-2.5 pr-4 font-semibold text-right">Nachweise</th>
                    <th className="py-2.5 font-semibold text-right">Punktzahl</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFEBF6] dark:divide-[#291F3D]">
                  {review.coverageRows.map((row) => (
                    <tr key={row.sectionId}>
                      <td className="py-3 pr-4">
                        <p className="font-semibold">{row.title}</p>
                        <p className="text-[11px] text-[#6C5D85] dark:text-[#B9AECB]">{row.lot}</p>
                      </td>
                      <td className="py-3 pr-4 text-right font-mono tabular-nums">{row.weightPercent} %</td>
                      <td className="py-3 pr-4 font-semibold">
                        <span
                          className={
                            row.status === 'abgedeckt'
                              ? 'text-[#15803D] dark:text-[#4ADE80]'
                              : row.status === 'teilweise'
                                ? 'text-[#B45309] dark:text-[#FBBF24]'
                                : 'text-[#B91C1C] dark:text-[#F87171]'
                          }
                        >
                          {row.status === 'abgedeckt'
                            ? 'Abgedeckt'
                            : row.status === 'teilweise'
                              ? 'Teilweise'
                              : 'Offen'}
                        </span>
                      </td>
                      <td className="py-3 pr-4 text-right font-mono tabular-nums">{row.evidenceCount}</td>
                      <td className="py-3 text-right font-mono tabular-nums font-semibold">
                        {row.score} / 100
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Findings with 1-Click Auto-Fix */}
          <div className="rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-6 space-y-4">
            <h3 className="font-display text-lg font-semibold">
              Prüfbefunde ({review.findings.length}) — Blocker & Warnungen
            </h3>
            {review.findings.length === 0 ? (
              <div className="p-4 rounded-lg border border-[#15803D]/30 bg-[#15803D]/5 text-xs text-[#15803D] dark:text-[#4ADE80] flex items-center gap-2 font-semibold">
                <CheckCircle2 className="w-4 h-4" />
                Alle automatischen und formalen Prüfregeln bestanden! Bereit für die Vier-Augen-Freigabe.
              </div>
            ) : (
              <div className="space-y-3">
                {review.findings.map((f) => (
                  <div
                    key={f.id}
                    className={`p-4 rounded-lg border text-xs flex flex-col md:flex-row md:items-center justify-between gap-3 ${
                      f.severity === 'blocker'
                        ? 'border-[#B91C1C]/40 bg-[#B91C1C]/5'
                        : 'border-[#B45309]/40 bg-[#B45309]/5'
                    }`}
                  >
                    <div className="space-y-1">
                      <p
                        className={`font-semibold flex items-center gap-1.5 ${
                          f.severity === 'blocker'
                            ? 'text-[#B91C1C] dark:text-[#F87171]'
                            : 'text-[#B45309] dark:text-[#FBBF24]'
                        }`}
                      >
                        {f.severity === 'blocker' ? (
                          <XCircle className="w-4 h-4 shrink-0" />
                        ) : (
                          <AlertTriangle className="w-4 h-4 shrink-0" />
                        )}
                        [{f.severity === 'blocker' ? 'BLOCKER' : 'WARNUNG'} · {f.ruleCode}] {f.title}
                      </p>
                      <p className="text-[#4D4160] dark:text-[#C8BED8]">{f.detail}</p>
                      {f.suggestedFix && (
                        <p className="text-[#231738] dark:text-[#E2B957] font-medium">
                          Vorschlag: {f.suggestedFix}
                        </p>
                      )}
                    </div>
                    {f.autoFixAction && permissions.canEditTenders && (
                      <button
                        type="button"
                        onClick={() => handleAcceptFindingFix(f)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#231738] text-white dark:bg-[#D4A843] dark:text-[#191224] font-semibold whitespace-nowrap shrink-0"
                      >
                        <Wrench className="w-3.5 h-3.5" />
                        Korrektur übernehmen
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Four-Eyes Approval Gate & Immutable Snapshot History */}
          <div className="rounded-xl border border-[#D4A843]/50 bg-white dark:bg-[#1A1328] p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-xl font-semibold flex items-center gap-2">
                  <ShieldAlert className="w-5 h-5 text-[#D4A843]" />
                  Vier-Augen-Freigabe & Snapshot-Sicherung
                </h3>
                <p className="text-xs text-[#5A4E6E] dark:text-[#B9AECB] mt-1">
                  Autor des aktuellen Entwurfs: <strong>{activeTender.sections[0]?.lastAuthorName}</strong> · Aktuell angemeldet:{' '}
                  <strong>{activePersona.name} ({activePersona.role})</strong>. Der Autor kann seinen eigenen Entwurf nicht selbst freigeben.
                </p>
              </div>
              <span className="font-mono text-xs font-semibold">
                Status:{' '}
                {review.isSnapshotStale
                  ? 'Veraltet (erneute Freigabe nötig)'
                  : activeTender.approvalStatus === 'approved'
                    ? 'Freigegeben (aktuell)'
                    : 'In Prüfung'}
              </span>
            </div>

            {isSelfAuthor && (
              <div className="p-3.5 rounded-lg border border-[#B45309]/40 bg-[#B45309]/10 text-xs text-[#B45309] dark:text-[#FBBF24] font-medium">
                Selbstfreigabe gesperrt: Sie sind der Autor dieses Entwurfs ({activePersona.name}). Wechseln Sie oben im Demo-Rollenwechsler auf „Dr. Katrin Brandt (approver)“, um die unabhängige Vier-Augen-Freigabe zu testen.
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={approvalComment}
                onChange={(e) => setApprovalComment(e.target.value)}
                placeholder="Prüfkommentar für den unveränderlichen Freigabe-Snapshot..."
                className="flex-1 px-3.5 py-2.5 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E] text-xs"
              />
              <button
                type="button"
                onClick={handleApproveFourEyes}
                className="px-5 py-2.5 rounded-lg bg-[#231738] text-white dark:bg-[#D4A843] dark:text-[#191224] text-xs font-semibold whitespace-nowrap"
              >
                Vier-Augen-Freigabe erteilen
              </button>
            </div>

            {activeTender.approvalHistory.length > 0 && (
              <div className="pt-3 border-t border-[#EFEBF6] dark:border-[#2D2342] text-xs space-y-2">
                <p className="font-semibold">Freigabe-Snapshots & Verlauf</p>
                {activeTender.approvalHistory.map((snap) => (
                  <div
                    key={snap.id}
                    className="p-3 rounded-lg bg-[#FAF8FC] dark:bg-[#140E21] border border-[#EFEBF6] dark:border-[#2D2342] flex flex-wrap items-center justify-between gap-2"
                  >
                    <div>
                      <p className="font-semibold">
                        {snap.versionLabel} · Freigegeben von {snap.reviewerName} (Autor: {snap.authorName})
                      </p>
                      <p className="text-[#5A4E6E] dark:text-[#B9AECB]">„{snap.comment}“</p>
                    </div>
                    <span
                      className={`font-mono text-[11px] font-semibold ${
                        snap.status === 'valid' && !review.isSnapshotStale
                          ? 'text-[#15803D] dark:text-[#4ADE80]'
                          : 'text-[#6C5D85]'
                      }`}
                    >
                      {snap.status === 'valid' && !review.isSnapshotStale ? 'AKTUELL' : 'ERSETZT / VERALTET'} · {snap.approvedAt}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* STEPS 5 & 6: LAYOUT, TRANSLATION & EXPORT */}
      {(step === 5 || step === 6) && (
        <StudioLayoutExport
          tender={activeTender}
          mode={step}
          onSwitchMode={(m) => handleStepChange(m)}
        />
      )}

      {/* Compact Tender Activity Timeline Footer */}
      <div className="rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-4 text-xs">
        <p className="font-semibold mb-2">Ausschreibungs-Zeitachse ({activeTender.referenceNumber})</p>
        <div className="flex flex-wrap gap-x-6 gap-y-1.5 text-[#5A4E6E] dark:text-[#B9AECB]">
          {activeTender.activity.slice(0, 4).map((a) => (
            <span key={a.id}>
              <strong className="font-mono text-[#191224] dark:text-white">{a.date}</strong> · {a.actor}: {a.message}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
