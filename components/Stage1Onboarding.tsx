'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Edit3,
  FileUp,
  Folder,
  FolderInput,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '@/lib/AppContext';
import { computeCompanyReadiness, getCertificateStatus } from '@/lib/rulesEngine';
import { parseUploadedOfficeFile } from '@/lib/exporters';
import { saveUploadedFileBlob } from '@/lib/storage';
import { CompanyFile, EvidenceEntry } from '@/lib/types';

const FOLDERS: CompanyFile['folder'][] = [
  'Unternehmensprofil',
  'Frühere Konzepte',
  'Frühere Ausschreibungen',
  'Zertifikate & Nachweise',
  'Vorlagen & Präsentationen',
];

const SME_INDUSTRIES = [
  'Sicherheitsdienste',
  'Objekt- & Werkschutz',
  'Facility Management',
  'Gebäudereinigung',
  'Catering & Gemeinschaftsverpflegung',
  'IT-Dienstleistungen',
  'Logistik & Entsorgung',
];

export default function Stage1Onboarding() {
  const {
    state,
    activeCompany,
    activePersona,
    permissions,
    updateState,
    runSimulatedAiAgent,
    logAudit,
    markCheckCompleted,
    notify,
  } = useApp();

  const [activeCard, setActiveCard] = useState<1 | 2 | 3 | 4 | 5 | 6>(1);
  const [selectedFolder, setSelectedFolder] = useState<CompanyFile['folder'] | 'ALL'>('ALL');
  const [dragOver, setDragOver] = useState(false);
  const [uploadStatus, setUploadStatus] = useState('');
  const [previewFile, setPreviewFile] = useState<CompanyFile | null>(null);
  const [renamingFileId, setRenamingFileId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');

  // New Evidence form
  const [showAddEvidence, setShowAddEvidence] = useState(false);
  const [evTitle, setEvTitle] = useState('');
  const [evCategory, setEvCategory] = useState<EvidenceEntry['category']>('Zertifikat');
  const [evStandard, setEvStandard] = useState('');
  const [evExpiry, setEvExpiry] = useState('2028-12-31');
  const [evClaim, setEvClaim] = useState('');

  // Profile proposal edit state
  const [editingPropId, setEditingPropId] = useState<string | null>(null);
  const [editingPropVal, setEditingPropVal] = useState('');

  const readiness = computeCompanyReadiness(activeCompany, state.demoDate);
  const pastConceptFiles = activeCompany.files.filter((f) => f.folder === 'Frühere Konzepte');
  const pastTenderFiles = activeCompany.files.filter((f) => f.folder === 'Frühere Ausschreibungen');
  const infoFiles = activeCompany.files.filter(
    (f) => f.folder === 'Unternehmensprofil' || f.folder === 'Vorlagen & Präsentationen'
  );
  const pendingProps = activeCompany.profileProposals.filter((p) => p.status === 'pending');

  const updateCompany = (mutator: (c: typeof activeCompany) => typeof activeCompany) => {
    if (!permissions.canEditCompany) {
      notify('Keine Bearbeitungsberechtigung für Unternehmensdaten.', 'warning');
      return;
    }
    updateState((prev) => ({
      ...prev,
      companies: prev.companies.map((c) => (c.id === activeCompany.id ? mutator(c) : c)),
    }));
  };

  const handleFilesUpload = async (fileList: FileList | null, targetFolder?: CompanyFile['folder']) => {
    if (!fileList || fileList.length === 0) return;
    if (!permissions.canEditCompany) {
      notify('Nur-Lese-Rolle kann keine Dateien hochladen.', 'warning');
      return;
    }
    const folder = targetFolder || (selectedFolder === 'ALL' ? 'Unternehmensprofil' : selectedFolder);
    const added: CompanyFile[] = [];
    let duplicateCount = 0;

    for (let i = 0; i < fileList.length; i++) {
      const f = fileList[i];
      const hash = `${f.name.toLowerCase()}-${f.size}`;
      const isDup = activeCompany.files.some(
        (existing) => existing.hash === hash || existing.name.toLowerCase() === f.name.toLowerCase()
      );
      if (isDup) {
        duplicateCount++;
        continue;
      }

      const blobKey = `blob-${activeCompany.id}-${Date.now()}-${i}`;
      await saveUploadedFileBlob(blobKey, f);

      const parsed = await parseUploadedOfficeFile(f);
      if (parsed.kind === 'zip' && parsed.fileNames && parsed.fileNames.length > 0) {
        parsed.fileNames.slice(0, 6).forEach((entryName, zIdx) => {
          added.push({
            id: `cf-${Date.now()}-${i}-${zIdx}`,
            companyId: activeCompany.id,
            folder,
            name: entryName,
            mimeType: 'application/octet-stream',
            sizeBytes: Math.round(f.size / Math.max(1, parsed.fileNames!.length)),
            uploadedBy: activePersona.name,
            uploadedAt: state.demoDate,
            hash: `${entryName.toLowerCase()}-${f.size}`,
            blobKey,
            extractedSummary: `Entpackt aus ZIP-Archiv "${f.name}" (lokal im Browser gespeichert).`,
          });
        });
      } else {
        added.push({
          id: `cf-${Date.now()}-${i}`,
          companyId: activeCompany.id,
          folder,
          name: f.name,
          mimeType: f.type || 'application/octet-stream',
          sizeBytes: f.size,
          uploadedBy: activePersona.name,
          uploadedAt: state.demoDate,
          hash,
          blobKey,
          extractedSummary:
            parsed.extractedItems[0]?.content ||
            `Lokal in IndexedDB gespeichert (${Math.max(1, Math.round(f.size / 1024))} KB).`,
        });
      }
    }

    if (added.length > 0) {
      updateCompany((c) => ({ ...c, files: [...added, ...c.files] }));
      logAudit('Dokument', `${added.length} Datei(en) hochgeladen`, `Ordner: ${folder} (${added.map((a) => a.name).join(', ')})`);
      markCheckCompleted(3);
    }

    if (duplicateCount > 0 && added.length === 0) {
      setUploadStatus(`Duplikat erkannt: ${duplicateCount} Datei(en) bereits vorhanden.`);
      notify('Duplikat erkannt — Datei existiert bereits im Mandanten.', 'warning');
    } else {
      setUploadStatus(
        `${added.length} Datei(en) lokal in IndexedDB gespeichert${
          duplicateCount > 0 ? ` (${duplicateCount} Duplikat übersprungen)` : ''
        }.`
      );
      notify(`${added.length} Datei(en) erfolgreich gespeichert.`, 'success');
    }
  };

  const handleRunProfileAnalysis = async () => {
    await runSimulatedAiAgent({
      agentId: 'profile_analyst',
      sources: activeCompany.files.map((f) => f.name),
      onSuccess: (usedFallback) => {
        const newProposal = {
          id: `prop-${Date.now()}`,
          fieldKey: 'notfall_sla',
          fieldLabel: 'Garantierte Alarm-Reaktionszeit (NSL)',
          proposedValue: usedFallback
            ? 'Regel-Extrakt: 24/7-Notruf- und Serviceleitstelle laut Unternehmensprofil vorhanden.'
            : 'VdS-anerkannte 24/7-NSL mit vertraglicher Eskalation innerhalb von 15 Minuten (S. 6).',
          sourceDoc: activeCompany.files[0]?.name || 'Unternehmensprofil.pdf',
          sourcePage: 6,
          status: 'pending' as const,
          isGap: false,
        };
        updateCompany((c) => ({
          ...c,
          profileProposals: [newProposal, ...c.profileProposals],
        }));
        return usedFallback
          ? 'Regel-Fallback: Profillücken & Faktenvorschlag aus vorhandenen Dokumenten ergänzt.'
          : 'Profil-Analyst hat 1 neuen quellenbelegten Faktenvorschlag zur Prüfung erstellt.';
      },
    });
    notify('Profilanalyse abgeschlossen — Vorschläge unten prüfen.', 'success');
  };

  const cards = [
    {
      num: 1 as const,
      title: '1. Unternehmensdaten & Fragebogen',
      owner: activeCompany.contactName,
      progress: Math.round(
        (activeCompany.questionnaire.filter((q) => q.answer.trim()).length /
          activeCompany.questionnaire.length) *
          100
      ),
      missing: activeCompany.questionnaire.filter((q) => q.required && !q.answer.trim()).length,
      status:
        activeCompany.questionnaire.filter((q) => q.required && !q.answer.trim()).length === 0
          ? 'Vollständig'
          : 'Pflichtfelder offen',
    },
    {
      num: 2 as const,
      title: '2. Frühere Konzepte & Bewertungen',
      owner: 'Lukas Weber',
      progress: Math.min(100, Math.round((pastConceptFiles.length / 3) * 100)),
      missing: Math.max(0, 3 - pastConceptFiles.length),
      status: `${pastConceptFiles.length}/3 Konzepte`,
    },
    {
      num: 3 as const,
      title: '3. Frühere Ausschreibungsunterlagen',
      owner: activeCompany.contactName,
      progress: pastTenderFiles.length > 0 ? 100 : 25,
      missing: pastTenderFiles.length > 0 ? 0 : 1,
      status: `${pastTenderFiles.length} Pakete`,
    },
    {
      num: 4 as const,
      title: '4. Unternehmensinfos & Dateien',
      owner: activeCompany.contactName,
      progress: infoFiles.length >= 2 ? 100 : 60,
      missing: Math.max(0, 2 - infoFiles.length),
      status: `${activeCompany.files.length} Dateien gesamt`,
    },
    {
      num: 5 as const,
      title: '5. Zertifikate & Nachweis-Whitelist',
      owner: 'Dr. Katrin Brandt',
      progress: Math.round(
        (activeCompany.evidence.filter((e) => e.status === 'approved' && !getCertificateStatus(e, state.demoDate).isExpired).length /
          Math.max(1, activeCompany.evidence.length)) *
          100
      ),
      missing: readiness.expiredCount,
      status: readiness.expiredCount > 0 ? `${readiness.expiredCount} abgelaufen` : 'Geprüft',
    },
    {
      num: 6 as const,
      title: '6. KI-Profilanalyse & Lücken',
      owner: activeCompany.assignedWinmentOwner,
      progress: pendingProps.length === 0 ? 100 : 65,
      missing: pendingProps.length,
      status: pendingProps.length > 0 ? `${pendingProps.length} offen` : 'Abgeglichen',
    },
  ];

  const visibleFiles =
    selectedFolder === 'ALL'
      ? activeCompany.files
      : activeCompany.files.filter((f) => f.folder === selectedFolder);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs text-[#5A4E6E] dark:text-[#B9AECB]">
            Stufe 1 · Einmalige Einrichtung für {activeCompany.name}
          </p>
          <h1 className="font-display text-3xl font-semibold mt-1">Onboarding & Datensammlung</h1>
        </div>
        <div className="text-right">
          <p className="font-mono text-2xl font-semibold tabular-nums text-[#231738] dark:text-[#E2B957]">
            {readiness.percent} %
          </p>
          <p className="text-xs text-[#5A4E6E] dark:text-[#B9AECB]">
            Bereitschaft · {readiness.missingFields.length} offene Punkte
          </p>
        </div>
      </div>

      {/* Six Ordered Onboarding Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5">
        {cards.map((card) => {
          const isSelected = activeCard === card.num;
          return (
            <button
              key={card.num}
              type="button"
              onClick={() => setActiveCard(card.num)}
              className={`text-left rounded-xl border p-4 transition-colors ${
                isSelected
                  ? 'border-[#D4A843] bg-white dark:bg-[#1E1630]'
                  : 'border-[#E2DCEB] dark:border-[#2D2342] bg-white/80 dark:bg-[#1A1328] hover:border-[#B7A9CE]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-semibold">{card.title}</p>
                <span className="font-mono text-xs tabular-nums text-[#5A4E6E] dark:text-[#C5B8DA]">
                  {card.progress} %
                </span>
              </div>
              <p className="mt-1 text-xs text-[#5A4E6E] dark:text-[#B9AECB]">
                Zuständig: {card.owner} · {card.status}
              </p>
              <div className="mt-3 h-1.5 w-full rounded-full bg-[#EFEBF6] dark:bg-[#2A203E] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#D4A843]"
                  style={{ width: `${card.progress}%` }}
                />
              </div>
              {card.missing > 0 && (
                <p className="mt-2 text-[11px] font-medium text-[#B45309] dark:text-[#FBBF24]">
                  {card.missing} offene/fehlende Einträge
                </p>
              )}
            </button>
          );
        })}
      </div>

      {/* Card 1: Company Form & 20-Question Questionnaire */}
      {activeCard === 1 && (
        <div className="rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFEBF6] dark:border-[#2D2342] pb-4">
            <h2 className="font-display text-xl font-semibold">Unternehmensdaten & Corporate Design</h2>
            <span className="text-xs text-[#5A4E6E] dark:text-[#B9AECB]">Änderungen werden sofort in IndexedDB gespeichert</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
            <div>
              <label className="block font-semibold mb-1">Unternehmensname</label>
              <input
                type="text"
                disabled={!permissions.canEditCompany}
                value={activeCompany.name}
                onChange={(e) => updateCompany((c) => ({ ...c, name: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E]"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Mitarbeiterzahl</label>
              <select
                disabled={!permissions.canEditCompany}
                value={activeCompany.staffRange}
                onChange={(e) => updateCompany((c) => ({ ...c, staffRange: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E]"
              >
                <option value="10–49 Mitarbeitende">10–49 Mitarbeitende</option>
                <option value="50–99 Mitarbeitende">50–99 Mitarbeitende</option>
                <option value="100–200 Mitarbeitende">100–200 Mitarbeitende</option>
                <option value="150–250 Mitarbeitende">150–250 Mitarbeitende</option>
                <option value="250–500 Mitarbeitende">250–500 Mitarbeitende</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">Hauptsitz</label>
              <input
                type="text"
                disabled={!permissions.canEditCompany}
                value={activeCompany.headquarters}
                onChange={(e) => updateCompany((c) => ({ ...c, headquarters: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E]"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Ansprechpartner</label>
              <input
                type="text"
                disabled={!permissions.canEditCompany}
                value={activeCompany.contactName}
                onChange={(e) => updateCompany((c) => ({ ...c, contactName: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E]"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Webseite</label>
              <input
                type="url"
                disabled={!permissions.canEditCompany}
                value={activeCompany.website}
                onChange={(e) => updateCompany((c) => ({ ...c, website: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E]"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Bediente Städte (kommagetrennt)</label>
              <input
                type="text"
                disabled={!permissions.canEditCompany}
                value={activeCompany.servedCities.join(', ')}
                onChange={(e) =>
                  updateCompany((c) => ({
                    ...c,
                    servedCities: e.target.value
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean),
                  }))
                }
                className="w-full px-3 py-2 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E]"
              />
            </div>
          </div>

          {/* Industries & Brand Identity */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2 border-t border-[#EFEBF6] dark:border-[#2D2342]">
            <div>
              <p className="text-xs font-semibold mb-2">Branchen (Deutscher Mittelstand)</p>
              <div className="flex flex-wrap gap-2">
                {SME_INDUSTRIES.map((ind) => {
                  const selected = activeCompany.industries.includes(ind);
                  return (
                    <button
                      key={ind}
                      type="button"
                      disabled={!permissions.canEditCompany}
                      onClick={() =>
                        updateCompany((c) => ({
                          ...c,
                          industries: selected
                            ? c.industries.filter((x) => x !== ind)
                            : [...c.industries, ind],
                        }))
                      }
                      className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                        selected
                          ? 'bg-[#231738] text-white dark:bg-[#D4A843] dark:text-[#191224] border-transparent'
                          : 'border-[#D4CBE3] dark:border-[#372B50] text-[#4D4160] dark:text-[#C8BED8]'
                      }`}
                    >
                      {ind}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Primärfarbe</label>
                <input
                  type="color"
                  disabled={!permissions.canEditCompany}
                  value={activeCompany.brandPrimary}
                  onChange={(e) => updateCompany((c) => ({ ...c, brandPrimary: e.target.value }))}
                  className="h-9 w-16 rounded border border-[#D4CBE3] cursor-pointer"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Akzentfarbe</label>
                <input
                  type="color"
                  disabled={!permissions.canEditCompany}
                  value={activeCompany.brandSecondary}
                  onChange={(e) => updateCompany((c) => ({ ...c, brandSecondary: e.target.value }))}
                  className="h-9 w-16 rounded border border-[#D4CBE3] cursor-pointer"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Firmenlogo (Vorschau & Exporte)</label>
                <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] text-xs cursor-pointer">
                  <span
                    className="w-6 h-6 rounded flex items-center justify-center text-[10px] font-bold text-white"
                    style={{ backgroundColor: activeCompany.brandPrimary }}
                  >
                    {activeCompany.logoText}
                  </span>
                  <span>Logo hochladen</span>
                  <input
                    type="file"
                    accept="image/*"
                    disabled={!permissions.canEditCompany}
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      const reader = new FileReader();
                      reader.onload = () => {
                        updateCompany((c) => ({ ...c, logoDataUrl: String(reader.result) }));
                        notify('Firmenlogo für Dokumentenvorschauen und Exporte hinterlegt.', 'success');
                      };
                      reader.readAsDataURL(f);
                    }}
                  />
                </label>
              </div>
            </div>
          </div>

          {/* 20-Question Questionnaire */}
          <div className="pt-4 border-t border-[#EFEBF6] dark:border-[#2D2342]">
            <h3 className="font-semibold text-sm mb-3">
              Strukturierter Onboarding-Fragebogen ({activeCompany.questionnaire.length} Fragen)
            </h3>
            <div className="space-y-3">
              {activeCompany.questionnaire.map((q, idx) => {
                const isMissing = q.required && !q.answer.trim();
                return (
                  <div
                    key={q.id}
                    className={`p-3.5 rounded-lg border text-xs ${
                      isMissing
                        ? 'border-[#B45309]/50 bg-[#B45309]/5'
                        : 'border-[#EFEBF6] dark:border-[#2D2342] bg-[#FAF8FC] dark:bg-[#140E21]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                      <label htmlFor={q.id} className="font-semibold">
                        {idx + 1}. {q.category}: {q.question}
                      </label>
                      {isMissing && (
                        <span className="font-semibold text-[#B45309] dark:text-[#FBBF24]">
                          Pflichtangabe fehlt
                        </span>
                      )}
                    </div>
                    <textarea
                      id={q.id}
                      rows={2}
                      disabled={!permissions.canEditCompany}
                      value={q.answer}
                      onChange={(e) => {
                        const val = e.target.value;
                        updateCompany((c) => ({
                          ...c,
                          questionnaire: c.questionnaire.map((item) =>
                            item.id === q.id ? { ...item, answer: val } : item
                          ),
                        }));
                        if (val.trim().length > 10) markCheckCompleted(3);
                      }}
                      placeholder="Antwort mit belegbaren Zahlen oder Prozessen eintragen..."
                      className="w-full px-3 py-2 rounded-md border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E] text-xs"
                    />
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Cards 2, 3, 4: Shared File Explorer with Folders, Drag & Drop, Multi-Upload, ZIP Import, Buyer Scores */}
      {(activeCard === 2 || activeCard === 3 || activeCard === 4) && (
        <div className="rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-semibold">
                {activeCard === 2
                  ? 'Frühere Konzepte & Auftraggeber-Bewertungen (max. 3)'
                  : activeCard === 3
                    ? 'Frühere Ausschreibungsunterlagen'
                    : 'Mandanten-Dateiexplorer (IndexedDB)'}
              </h2>
              <p className="text-xs text-[#5A4E6E] dark:text-[#B9AECB] mt-0.5">
                Echter Browser-Upload inkl. Mehrfachauswahl, ZIP-Entpackung, Duplikaterkennung, Umbenennen, Verschieben und Vorschau.
              </p>
            </div>
            <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#231738] text-white dark:bg-[#D4A843] dark:text-[#191224] text-xs font-semibold cursor-pointer">
              <FileUp className="w-4 h-4" />
              Dateien / ZIP hochladen
              <input
                type="file"
                multiple
                disabled={!permissions.canEditCompany}
                className="hidden"
                onChange={(e) =>
                  void handleFilesUpload(
                    e.target.files,
                    activeCard === 2
                      ? 'Frühere Konzepte'
                      : activeCard === 3
                        ? 'Frühere Ausschreibungen'
                        : undefined
                  )
                }
              />
            </label>
          </div>

          {/* Drag & Drop Zone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              void handleFilesUpload(e.dataTransfer.files);
            }}
            className={`rounded-lg border border-dashed p-5 text-center text-xs transition-colors ${
              dragOver
                ? 'border-[#D4A843] bg-[#D4A843]/10'
                : 'border-[#C6BBD8] dark:border-[#3E3159] bg-[#FAF8FC] dark:bg-[#140E21]'
            }`}
          >
            <p className="font-semibold">PDF, DOCX, PPTX oder ZIP-Archiv hier ablegen</p>
            <p className="text-[#5A4E6E] dark:text-[#B9AECB] mt-1">
              Dateien werden real im lokalen Browser-Speicher (IndexedDB) gesichert.
            </p>
            {uploadStatus && (
              <p className="mt-2 font-semibold text-[#15803D] dark:text-[#4ADE80]">{uploadStatus}</p>
            )}
          </div>

          {/* Folder Filter Tabs */}
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedFolder('ALL')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium ${
                selectedFolder === 'ALL'
                  ? 'bg-[#231738] text-white dark:bg-[#D4A843] dark:text-[#191224]'
                  : 'bg-[#EFEBF6] dark:bg-[#231A36] text-[#4D4160] dark:text-[#C8BED8]'
              }`}
            >
              Alle Ordner ({activeCompany.files.length})
            </button>
            {FOLDERS.map((fld) => (
              <button
                key={fld}
                type="button"
                onClick={() => setSelectedFolder(fld)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 ${
                  selectedFolder === fld
                    ? 'bg-[#231738] text-white dark:bg-[#D4A843] dark:text-[#191224]'
                    : 'bg-[#EFEBF6] dark:bg-[#231A36] text-[#4D4160] dark:text-[#C8BED8]'
                }`}
              >
                <Folder className="w-3.5 h-3.5" />
                {fld}
              </button>
            ))}
          </div>

          {/* File Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E2DCEB] dark:border-[#2D2342] text-[#5A4E6E] dark:text-[#B9AECB]">
                  <th className="py-2.5 pr-4 font-semibold">Dateiname</th>
                  <th className="py-2.5 pr-4 font-semibold">Ordner</th>
                  <th className="py-2.5 pr-4 font-semibold">Bewertung / Hinweis</th>
                  <th className="py-2.5 pr-4 font-semibold text-right">Größe</th>
                  <th className="py-2.5 font-semibold text-right">Aktionen</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEBF6] dark:divide-[#291F3D]">
                {visibleFiles.map((file) => (
                  <tr key={file.id} className="hover:bg-[#FAF8FC] dark:hover:bg-[#201733]">
                    <td className="py-3 pr-4">
                      {renamingFileId === file.id ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={renameText}
                            onChange={(e) => setRenameText(e.target.value)}
                            className="px-2 py-1 rounded border border-[#D4A843] bg-white dark:bg-[#120C1E] text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              if (renameText.trim()) {
                                updateCompany((c) => ({
                                  ...c,
                                  files: c.files.map((x) =>
                                    x.id === file.id ? { ...x, name: renameText.trim() } : x
                                  ),
                                }));
                              }
                              setRenamingFileId(null);
                            }}
                            className="p-1 text-[#15803D]"
                            aria-label="Speichern"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setPreviewFile(file)}
                          className="font-semibold hover:underline text-left"
                        >
                          {file.name}
                        </button>
                      )}
                      <p className="text-[11px] text-[#6C5D85] dark:text-[#A99DC0]">
                        {file.uploadedBy} · {file.uploadedAt}
                      </p>
                    </td>
                    <td className="py-3 pr-4">
                      <select
                        disabled={!permissions.canEditCompany}
                        aria-label="Ordner verschieben"
                        value={file.folder}
                        onChange={(e) =>
                          updateCompany((c) => ({
                            ...c,
                            files: c.files.map((x) =>
                              x.id === file.id
                                ? { ...x, folder: e.target.value as CompanyFile['folder'] }
                                : x
                            ),
                          }))
                        }
                        className="px-2 py-1 rounded border border-[#E2DCEB] dark:border-[#372B50] bg-white dark:bg-[#120C1E] text-[11px]"
                      >
                        {FOLDERS.map((fld) => (
                          <option key={fld} value={fld}>
                            {fld}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 pr-4">
                      {file.folder === 'Frühere Konzepte' ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            min={0}
                            max={100}
                            disabled={!permissions.canEditCompany}
                            value={file.buyerScore ?? ''}
                            placeholder="Pkt."
                            onChange={(e) =>
                              updateCompany((c) => ({
                                ...c,
                                files: c.files.map((x) =>
                                  x.id === file.id
                                    ? { ...x, buyerScore: Number(e.target.value), maxScore: 100 }
                                    : x
                                ),
                              }))
                            }
                            className="w-16 px-2 py-1 rounded border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E] font-mono tabular-nums"
                          />
                          <span className="font-mono text-[#5A4E6E] dark:text-[#B9AECB]">/ 100 Pkt.</span>
                        </div>
                      ) : (
                        <span className="text-[#5A4E6E] dark:text-[#B9AECB]">
                          {file.extractedSummary || 'Bereit für Analyse'}
                        </span>
                      )}
                    </td>
                    <td className="py-3 pr-4 text-right font-mono tabular-nums whitespace-nowrap">
                      {Math.max(1, Math.round(file.sizeBytes / 1024))} KB
                    </td>
                    <td className="py-3 text-right whitespace-nowrap space-x-2">
                      <button
                        type="button"
                        onClick={() => setPreviewFile(file)}
                        className="underline text-[#231738] dark:text-[#E2B957]"
                      >
                        Vorschau
                      </button>
                      {permissions.canEditCompany && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setRenamingFileId(file.id);
                              setRenameText(file.name);
                            }}
                            title="Umbenennen"
                            className="inline-flex align-middle text-[#5A4E6E] hover:text-[#191224] dark:hover:text-white"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              updateCompany((c) => ({
                                ...c,
                                files: c.files.filter((x) => x.id !== file.id),
                              }));
                              logAudit('Dokument', 'Datei entfernt', file.name);
                            }}
                            title="Entfernen"
                            className="inline-flex align-middle text-[#B91C1C] dark:text-[#F87171]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {previewFile && (
            <div className="p-4 rounded-lg border border-[#D4A843]/40 bg-[#FAF8FC] dark:bg-[#140E21] text-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold flex items-center gap-2">
                  <FolderInput className="w-4 h-4 text-[#D4A843]" />
                  Dateivorschau: {previewFile.name}
                </span>
                <button type="button" onClick={() => setPreviewFile(null)}>
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-[#4D4160] dark:text-[#C8BED8]">
                Ordner: {previewFile.folder} · Hochgeladen am {previewFile.uploadedAt} durch {previewFile.uploadedBy} · Größe: {Math.max(1, Math.round(previewFile.sizeBytes / 1024))} KB
              </p>
              <p>{previewFile.extractedSummary || 'Lokal im Browser-Mandantenspeicher abgelegt.'}</p>
            </div>
          )}
        </div>
      )}

      {/* Card 5: Evidence Whitelist & Certificate Expiry Warnings */}
      {activeCard === 5 && (
        <div className="rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-semibold">Nachweis-Whitelist (Zertifikate & Referenzen)</h2>
              <p className="text-xs text-[#5A4E6E] dark:text-[#B9AECB] mt-0.5">
                Nur freigegebene und gültige Einträge dürfen Aussagen in Konzeptentwürfen belegen. 60-Tage-Ablaufwarnungen reagieren auf das Demo-Datum ({state.demoDate}).
              </p>
            </div>
            {permissions.canEditCompany && (
              <button
                type="button"
                onClick={() => setShowAddEvidence((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#231738] text-white dark:bg-[#D4A843] dark:text-[#191224] text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5" />
                Nachweis hinzufügen
              </button>
            )}
          </div>

          {showAddEvidence && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!evTitle.trim()) return;
                const entry: EvidenceEntry = {
                  id: `ev-${Date.now()}`,
                  companyId: activeCompany.id,
                  title: evTitle.trim(),
                  category: evCategory,
                  standardCode: evStandard.trim() || undefined,
                  status: 'approved',
                  sourceDocumentName: `${evTitle.trim().replace(/\s+/g, '_')}.pdf`,
                  owner: activePersona.name,
                  effectiveDate: state.demoDate,
                  expiryDate: evExpiry,
                  claimSummary: evClaim.trim() || 'Vom Mandanten eingereicht und freigegeben.',
                  reviewHistory: [
                    {
                      date: state.demoDate,
                      actor: activePersona.name,
                      action: 'Angelegt & freigegeben',
                      comment: 'In Whitelist aufgenommen.',
                    },
                  ],
                };
                updateCompany((c) => ({ ...c, evidence: [entry, ...c.evidence] }));
                logAudit('Dokument', 'Nachweis in Whitelist aufgenommen', entry.title);
                markCheckCompleted(3);
                setEvTitle('');
                setEvStandard('');
                setEvClaim('');
                setShowAddEvidence(false);
                notify('Nachweis erfolgreich in der Whitelist gespeichert.', 'success');
              }}
              className="p-4 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-[#FAF8FC] dark:bg-[#140E21] grid grid-cols-1 md:grid-cols-2 gap-3 text-xs"
            >
              <input
                type="text"
                required
                value={evTitle}
                onChange={(e) => setEvTitle(e.target.value)}
                placeholder="Bezeichnung (z. B. Betriebshaftpflicht 2027)"
                className="px-3 py-2 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E]"
              />
              <select
                value={evCategory}
                onChange={(e) => setEvCategory(e.target.value as EvidenceEntry['category'])}
                className="px-3 py-2 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E]"
              >
                <option value="Zertifikat">Zertifikat</option>
                <option value="DIN/ISO">DIN/ISO</option>
                <option value="Versicherung">Versicherung</option>
                <option value="Referenz">Referenz</option>
                <option value="Tariftreue">Tariftreue</option>
              </select>
              <input
                type="text"
                value={evStandard}
                onChange={(e) => setEvStandard(e.target.value)}
                placeholder="Norm-Code (optional, z. B. ISO 27001)"
                className="px-3 py-2 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E]"
              />
              <input
                type="date"
                value={evExpiry}
                onChange={(e) => setEvExpiry(e.target.value)}
                className="px-3 py-2 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E] font-mono"
              />
              <input
                type="text"
                value={evClaim}
                onChange={(e) => setEvClaim(e.target.value)}
                placeholder="Belegbare Aussage für Konzepte"
                className="md:col-span-2 px-3 py-2 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E]"
              />
              <div className="md:col-span-2 flex justify-end gap-2">
                <button type="button" onClick={() => setShowAddEvidence(false)} className="px-3 py-1.5 rounded border">
                  Abbrechen
                </button>
                <button type="submit" className="px-4 py-1.5 rounded bg-[#231738] text-white dark:bg-[#D4A843] dark:text-[#191224] font-semibold">
                  Speichern
                </button>
              </div>
            </form>
          )}

          <div className="divide-y divide-[#EFEBF6] dark:divide-[#291F3D]">
            {activeCompany.evidence.map((ev) => {
              const cert = getCertificateStatus(ev, state.demoDate);
              return (
                <div key={ev.id} className="py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-sm">{ev.title}</span>
                      <span className="text-[#5A4E6E] dark:text-[#B9AECB]">
                        · {ev.category}
                        {ev.standardCode ? ` (${ev.standardCode})` : ''}
                      </span>
                    </div>
                    <p className="text-[#4D4160] dark:text-[#C8BED8]">{ev.claimSummary}</p>
                    <p className="font-mono text-[11px] text-[#6C5D85] dark:text-[#A99DC0] tabular-nums">
                      Quelle: {ev.sourceDocumentName} · Zuständig: {ev.owner} · Gültig: {ev.effectiveDate} bis {ev.expiryDate}
                    </p>
                    {cert.isExpired && (
                      <p className="font-semibold text-[#B91C1C] dark:text-[#F87171] flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        Abgelaufen ({Math.abs(cert.daysLeft)} Tage überfällig) — blockiert abhängige Entwürfe
                      </p>
                    )}
                    {!cert.isExpired && cert.expiresWithin60Days && (
                      <p className="font-semibold text-[#B45309] dark:text-[#FBBF24] flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        60-Tage-Warnung: läuft in {cert.daysLeft} Tagen ab
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <span
                      className={`font-semibold ${
                        cert.isExpired
                          ? 'text-[#B91C1C] dark:text-[#F87171]'
                          : ev.status === 'approved'
                            ? 'text-[#15803D] dark:text-[#4ADE80]'
                            : 'text-[#B45309] dark:text-[#FBBF24]'
                      }`}
                    >
                      {cert.isExpired
                        ? 'Abgelaufen'
                        : ev.status === 'approved'
                          ? 'Freigegeben'
                          : 'Prüfung offen'}
                    </span>

                    {permissions.canApprove && (ev.status !== 'approved' || cert.isExpired) && (
                      <button
                        type="button"
                        onClick={() => {
                          const newExpiry = '2028-11-30';
                          updateCompany((c) => ({
                            ...c,
                            evidence: c.evidence.map((item) =>
                              item.id === ev.id
                                ? {
                                    ...item,
                                    status: 'approved',
                                    expiryDate: cert.isExpired ? newExpiry : item.expiryDate,
                                    reviewHistory: [
                                      {
                                        date: state.demoDate,
                                        actor: activePersona.name,
                                        action: cert.isExpired
                                          ? `Verlängert bis ${newExpiry} & freigegeben`
                                          : 'Freigegeben',
                                        comment: 'Nachweis im Rahmen der Onboarding-Prüfung bestätigt.',
                                      },
                                      ...item.reviewHistory,
                                    ],
                                  }
                                : item
                            ),
                          }));
                          logAudit('Freigabe', 'Whitelist-Nachweis aktualisiert', `${ev.title} freigegeben.`);
                          markCheckCompleted(3);
                          notify(`Nachweis "${ev.title}" freigegeben.`, 'success');
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#231738] text-white dark:bg-[#D4A843] dark:text-[#191224] font-semibold"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        {cert.isExpired ? 'Folgenachweis bestätigen (bis 2028)' : 'Freigeben'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Card 6: Simulated AI Profile Analysis & Gaps */}
      {activeCard === 6 && (
        <div className="rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-semibold">KI-Profilanalyse & Datenlücken</h2>
              <p className="text-xs text-[#5A4E6E] dark:text-[#B9AECB] mt-0.5">
                Vorgeschlagene Profilwerte mit Dokumentquelle und Seitenzahl. Jeden Vorschlag einzeln übernehmen, bearbeiten oder ablehnen.
              </p>
            </div>
            <button
              type="button"
              disabled={!permissions.canEditCompany}
              onClick={() => void handleRunProfileAnalysis()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#231738] text-white dark:bg-[#D4A843] dark:text-[#191224] text-xs font-semibold disabled:opacity-50"
            >
              <Sparkles className="w-4 h-4" />
              Profilanalyse starten ({state.aiEnabled ? 'KI-Simulation' : 'Regel-Fallback'})
            </button>
          </div>

          <div className="divide-y divide-[#EFEBF6] dark:divide-[#291F3D]">
            {activeCompany.profileProposals.map((prop) => (
              <div key={prop.id} className="py-4 space-y-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-semibold text-sm flex items-center gap-2">
                    <span>{prop.fieldLabel}</span>
                    {prop.isGap && (
                      <span className="text-xs font-medium text-[#B45309] dark:text-[#FBBF24]">
                        · Schließt Pflichtlücke
                      </span>
                    )}
                  </div>
                  <span className="font-mono text-[11px] text-[#5A4E6E] dark:text-[#B9AECB]">
                    Quelle: {prop.sourceDoc} · S. {prop.sourcePage} · Status: {prop.status}
                  </span>
                </div>

                {editingPropId === prop.id ? (
                  <div className="space-y-2">
                    <textarea
                      rows={2}
                      value={editingPropVal}
                      onChange={(e) => setEditingPropVal(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-[#D4A843] bg-white dark:bg-[#120C1E]"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          updateCompany((c) => ({
                            ...c,
                            profileProposals: c.profileProposals.map((p) =>
                              p.id === prop.id
                                ? { ...p, proposedValue: editingPropVal, status: 'edited' }
                                : p
                            ),
                            questionnaire:
                              prop.fieldKey === 'deeskalation'
                                ? c.questionnaire.map((q) =>
                                    q.category.includes('Deeskalation')
                                      ? { ...q, answer: editingPropVal }
                                      : q
                                  )
                                : c.questionnaire,
                          }));
                          setEditingPropId(null);
                          markCheckCompleted(3);
                          notify('Vorschlag bearbeitet und im Profil gespeichert.', 'success');
                        }}
                        className="px-3 py-1.5 rounded bg-[#231738] text-white dark:bg-[#D4A843] dark:text-[#191224] font-semibold"
                      >
                        Bearbeitet übernehmen
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingPropId(null)}
                        className="px-3 py-1.5 rounded border"
                      >
                        Abbrechen
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="p-3 rounded-lg bg-[#FAF8FC] dark:bg-[#140E21] border border-[#EFEBF6] dark:border-[#2D2342]">
                    {prop.proposedValue}
                  </p>
                )}

                {prop.status === 'pending' && permissions.canEditCompany && editingPropId !== prop.id && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        updateCompany((c) => ({
                          ...c,
                          profileProposals: c.profileProposals.map((p) =>
                            p.id === prop.id ? { ...p, status: 'accepted' } : p
                          ),
                          questionnaire:
                            prop.fieldKey === 'deeskalation'
                              ? c.questionnaire.map((q) =>
                                  q.category.includes('Deeskalation')
                                    ? { ...q, answer: prop.proposedValue }
                                    : q
                                )
                              : c.questionnaire,
                        }));
                        markCheckCompleted(3);
                        notify('Vorschlag in das Unternehmensprofil übernommen.', 'success');
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#15803D] text-white font-semibold"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Übernehmen
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingPropId(prop.id);
                        setEditingPropVal(prop.proposedValue);
                      }}
                      className="px-3 py-1.5 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] font-semibold"
                    >
                      Bearbeiten
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        updateCompany((c) => ({
                          ...c,
                          profileProposals: c.profileProposals.map((p) =>
                            p.id === prop.id ? { ...p, status: 'rejected' } : p
                          ),
                        }));
                        notify('Vorschlag abgelehnt.', 'info');
                      }}
                      className="px-3 py-1.5 rounded-lg border border-[#B91C1C]/40 text-[#B91C1C] dark:text-[#F87171] font-semibold"
                    >
                      Ablehnen
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
