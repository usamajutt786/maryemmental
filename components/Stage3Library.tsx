'use client';

import React, { useMemo, useState } from 'react';
import Image from 'next/image';
import {
  AlertTriangle,
  CheckCircle2,
  FileUp,
  History,
  Layers,
  MessageSquare,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import securityImg from '@/src/assets/images/slide_cover_security_1796410095974.jpg';
import facilityImg from '@/src/assets/images/slide_facility_ops_1796410096663.jpg';
import { useApp } from '@/lib/AppContext';
import { parseUploadedOfficeFile } from '@/lib/exporters';
import { LibraryCategory, LibraryItem } from '@/lib/types';

const CATEGORIES: { id: LibraryCategory; label: string }[] = [
  { id: 'slides', label: 'Folien (40er-Deck)' },
  { id: 'texts', label: 'Texte' },
  { id: 'images', label: 'Bilder' },
  { id: 'elements', label: 'Elemente' },
  { id: 'templates', label: 'Vorlagen' },
  { id: 'screenshots', label: 'Screenshots' },
];

export default function Stage3Library() {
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

  const [category, setCategory] = useState<LibraryCategory | 'trash'>('texts');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | LibraryItem['status']>('all');
  const [topicFilter, setTopicFilter] = useState('ALL');
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState('');
  const [changeRequestNote, setChangeRequestNote] = useState('');
  const [showNewBlock, setShowNewBlock] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newTopic, setNewTopic] = useState('Personalplanung');
  const [newContent, setNewContent] = useState('');

  const tenantItems = useMemo(
    () => state.library.filter((i) => i.companyId === activeCompany.id),
    [state.library, activeCompany.id]
  );

  const topics = useMemo(
    () => Array.from(new Set(tenantItems.map((i) => i.topic))).sort(),
    [tenantItems]
  );

  const filteredItems = useMemo(() => {
    return tenantItems.filter((item) => {
      if (category === 'trash') return Boolean(item.isTrashed);
      if (item.isTrashed) return false;
      if (item.category !== category) return false;
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (topicFilter !== 'ALL' && item.topic !== topicFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          item.title.toLowerCase().includes(q) ||
          item.content.toLowerCase().includes(q) ||
          item.tags.some((t) => t.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [tenantItems, category, statusFilter, topicFilter, search]);

  const selectedItem =
    tenantItems.find((i) => i.id === selectedItemId) || filteredItems[0] || null;

  const approvedCount = tenantItems.filter((i) => !i.isTrashed && i.status === 'approved').length;
  const inReviewCount = tenantItems.filter((i) => !i.isTrashed && i.status === 'in_review').length;
  const trashCount = tenantItems.filter((i) => i.isTrashed).length;

  const updateItem = (id: string, mutator: (item: LibraryItem) => LibraryItem) => {
    updateState((prev) => ({
      ...prev,
      library: prev.library.map((item) => (item.id === id ? mutator(item) : item)),
    }));
  };

  const handleImportOffice = async (file: File | undefined) => {
    if (!file) return;
    if (!permissions.canEditTenders) {
      notify('Nur-Lese-Rolle kann keine Dateien importieren.', 'warning');
      return;
    }
    const parsed = await parseUploadedOfficeFile(file);
    const created: LibraryItem[] = parsed.extractedItems.map((ex, idx) => ({
      id: `lib-imp-${Date.now()}-${idx}`,
      companyId: activeCompany.id,
      category: parsed.kind === 'pptx' ? 'slides' : 'texts',
      title: ex.title,
      topic: parsed.kind === 'pptx' ? 'Präsentation' : 'Importiert (DOCX)',
      status: 'in_review',
      content: ex.content,
      speakerNotes:
        parsed.kind === 'pptx'
          ? `Importierte Folie #${ex.slideIndex ?? idx + 1} aus ${file.name}.`
          : undefined,
      tags: [parsed.kind.toUpperCase() + '-Import', 'Neu'],
      placeholders: ex.placeholders,
      sourceDeck: file.name,
      slideIndex: ex.slideIndex,
      version: 1,
      updatedAt: state.demoDate,
      updatedBy: activePersona.name,
      history: [],
    }));

    await runSimulatedAiAgent({
      agentId: 'library_assistant',
      sources: [file.name],
      onSuccess: () => {
        updateState((prev) => ({
          ...prev,
          library: [...created, ...prev.library],
        }));
        return `${created.length} Bausteine aus "${file.name}" extrahiert, verschlagwortet und auf Platzhalter geprüft.`;
      },
    });
    setCategory(parsed.kind === 'pptx' ? 'slides' : 'texts');
    if (created[0]) setSelectedItemId(created[0].id);
    notify(`${created.length} Einträge aus ${file.name} importiert.`, 'success');
  };

  const handlePushStarterFromMaster = async () => {
    if (!permissions.isWinmentStaff) return;
    const starterBlocks = state.masterLibrary.slice(0, 2).map((m, idx) => ({
      ...m,
      id: `lib-starter-${Date.now()}-${idx}`,
      companyId: activeCompany.id,
      status: 'in_review' as const,
      starterBatchId: `starter-${state.demoDate}`,
      reviewComment: `Von ${activePersona.name} (WINMENT) aus der Master-Bibliothek zur Freigabe gesendet.`,
      updatedAt: state.demoDate,
      updatedBy: activePersona.name,
    }));

    await runSimulatedAiAgent({
      agentId: 'curator',
      sources: starterBlocks.map((b) => b.title),
      onSuccess: () => {
        updateState((prev) => ({ ...prev, library: [...starterBlocks, ...prev.library] }));
        return `${starterBlocks.length} Starter-Bausteine an ${activeCompany.name} zur Kundenfreigabe gesendet.`;
      },
    });
    setCategory('texts');
    notify('Starter-Bibliothek an Mandanten zur Prüfung übermittelt.', 'success');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs text-[#5A4E6E] dark:text-[#B9AECB]">
            Stufe 3 · Mandanten-Konzeptbibliothek · {approvedCount} freigegeben · {inReviewCount} in Prüfung · {trashCount} im Papierkorb
          </p>
          <h1 className="font-display text-3xl font-semibold mt-1">Konzeptbibliothek</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {permissions.isWinmentStaff && (
            <button
              type="button"
              onClick={() => void handlePushStarterFromMaster()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#D4A843] text-xs font-semibold hover:bg-[#D4A843]/10 whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#D4A843]" />
              Starter-Paket aus Master senden
            </button>
          )}
          <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#1A1328] text-xs font-semibold cursor-pointer hover:border-[#D4A843] whitespace-nowrap">
            <FileUp className="w-3.5 h-3.5" />
            PPTX / DOCX importieren
            <input
              type="file"
              accept=".pptx,.docx"
              disabled={!permissions.canEditTenders}
              className="hidden"
              onChange={(e) => void handleImportOffice(e.target.files?.[0])}
            />
          </label>
          {permissions.canEditTenders && (
            <button
              type="button"
              onClick={() => setShowNewBlock((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#231738] text-white dark:bg-[#D4A843] dark:text-[#191224] text-xs font-semibold whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Neuer Baustein
            </button>
          )}
        </div>
      </div>

      {/* Create New Block Form */}
      {showNewBlock && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!newTitle.trim() || !newContent.trim()) return;
            const placeholders = Array.from(
              new Set(newContent.match(/\[[^\]]+\]|XX\s?FTE|\{\{[^}]+\}\}/g) || [])
            );
            const item: LibraryItem = {
              id: `lib-new-${Date.now()}`,
              companyId: activeCompany.id,
              category: category === 'trash' ? 'texts' : category,
              title: newTitle.trim(),
              topic: newTopic,
              status: 'in_review',
              content: newContent.trim(),
              tags: [newTopic, 'Eigenbaustein'],
              placeholders,
              version: 1,
              updatedAt: state.demoDate,
              updatedBy: activePersona.name,
              history: [],
            };
            updateState((prev) => ({ ...prev, library: [item, ...prev.library] }));
            setSelectedItemId(item.id);
            setNewTitle('');
            setNewContent('');
            setShowNewBlock(false);
            notify('Neuer Baustein zur Freigabe angelegt.', 'success');
          }}
          className="rounded-xl border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#1A1328] p-5 space-y-3 text-xs"
        >
          <p className="font-semibold text-sm">Neuen wiederverwendbaren Baustein erstellen</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Titel des Bausteins"
              className="px-3 py-2 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E]"
            />
            <input
              type="text"
              value={newTopic}
              onChange={(e) => setNewTopic(e.target.value)}
              placeholder="Thema (z. B. Personalplanung)"
              className="px-3 py-2 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E]"
            />
          </div>
          <textarea
            rows={3}
            required
            value={newContent}
            onChange={(e) => setNewContent(e.target.value)}
            placeholder="Geprüfter Inhalt (Platzhalter wie [Name] oder XX FTE werden automatisch erkannt)..."
            className="w-full px-3 py-2 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E]"
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowNewBlock(false)} className="px-3 py-1.5 rounded border">
              Abbrechen
            </button>
            <button type="submit" className="px-4 py-1.5 rounded bg-[#231738] text-white dark:bg-[#D4A843] dark:text-[#191224] font-semibold">
              Anlegen
            </button>
          </div>
        </form>
      )}

      {/* Category Tabs & Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#EFEBF6] dark:bg-[#1E1630]">
          {CATEGORIES.map((c) => {
            const count = tenantItems.filter((i) => !i.isTrashed && i.category === c.id).length;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategory(c.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap ${
                  category === c.id
                    ? 'bg-white dark:bg-[#2E2249] text-[#191224] dark:text-white shadow-sm'
                    : 'text-[#5A4E6E] dark:text-[#B9AECB]'
                }`}
              >
                {c.label} ({count})
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setCategory('trash')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap ${
              category === 'trash'
                ? 'bg-white dark:bg-[#2E2249] text-[#B91C1C] dark:text-[#F87171] shadow-sm'
                : 'text-[#5A4E6E] dark:text-[#B9AECB]'
            }`}
          >
            Papierkorb ({trashCount})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[#6C5D85]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Suchen..."
              className="pl-8 pr-3 py-1.5 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E] w-44"
            />
          </div>
          <select
            aria-label="Thema filtern"
            value={topicFilter}
            onChange={(e) => setTopicFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E]"
          >
            <option value="ALL">Alle Themen</option>
            {topics.map((tp) => (
              <option key={tp} value={tp}>
                {tp}
              </option>
            ))}
          </select>
          <select
            aria-label="Status filtern"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
            className="px-2.5 py-1.5 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E]"
          >
            <option value="all">Alle Status</option>
            <option value="approved">Freigegeben</option>
            <option value="in_review">In Prüfung</option>
            <option value="draft">Entwurf</option>
            <option value="changes_requested">Änderung angefragt</option>
          </select>
        </div>
      </div>

      {/* Main Split: List/Grid on Left, Branded Preview & Approval Inspector on Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-2.5 max-h-[680px] overflow-y-auto pr-1">
          {filteredItems.map((item) => {
            const active = selectedItem?.id === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSelectedItemId(item.id);
                  setEditContent(item.content);
                }}
                className={`w-full text-left rounded-xl border p-4 transition-colors ${
                  active
                    ? 'border-[#D4A843] bg-white dark:bg-[#1E1630]'
                    : 'border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] hover:border-[#B7A9CE]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs text-[#6C5D85] dark:text-[#B9AECB]">
                      {item.slideIndex ? `Folie #${item.slideIndex} · ` : ''}
                      {item.topic} · v{item.version} · {item.status === 'approved' ? 'Freigegeben' : item.status === 'in_review' ? 'Wartet auf Freigabe' : item.status === 'changes_requested' ? 'Änderung angefragt' : 'Entwurf'}
                    </p>
                    <h3 className="font-semibold text-sm mt-0.5 truncate">{item.title}</h3>
                  </div>
                  <div className="shrink-0 text-right text-[11px] font-mono">
                    {item.status === 'approved' ? (
                      <span className="text-[#15803D] dark:text-[#4ADE80] font-semibold">Aktiv</span>
                    ) : (
                      <span className="text-[#B45309] dark:text-[#FBBF24] font-semibold">Prüfen</span>
                    )}
                  </div>
                </div>
                <p className="mt-1.5 text-xs text-[#4D4160] dark:text-[#C8BED8] line-clamp-2">
                  {item.content}
                </p>
                {(item.placeholders.length > 0 || item.isDuplicate || item.isOutdated) && (
                  <p className="mt-2 text-[11px] text-[#B45309] dark:text-[#FBBF24] flex flex-wrap items-center gap-2">
                    {item.placeholders.length > 0 && (
                      <span>Platzhalter: {item.placeholders.join(', ')}</span>
                    )}
                    {item.isDuplicate && <span>· Dublette erkannt</span>}
                    {item.isOutdated && <span>· Inhalt potenziell veraltet</span>}
                  </p>
                )}
              </button>
            );
          })}
          {filteredItems.length === 0 && (
            <div className="rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-8 text-center text-xs text-[#5A4E6E] dark:text-[#B9AECB]">
              Keine Einträge in dieser Ansicht. Filter anpassen oder neuen Baustein / PPTX-Datei importieren.
            </div>
          )}
        </div>

        {/* Branded Preview & Action Inspector */}
        <div className="lg:col-span-5 rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-5 space-y-4">
          {!selectedItem ? (
            <p className="text-xs text-[#5A4E6E] dark:text-[#B9AECB]">
              Wählen Sie links einen Baustein oder eine Folie zur Vorschau und Freigabe aus.
            </p>
          ) : (
            <>
              {/* Branded 16:9 / Corporate Card Preview */}
              <div
                className="rounded-lg overflow-hidden border border-[#E2DCEB] dark:border-[#372B50]"
                style={{ borderTop: `4px solid ${activeCompany.brandPrimary}` }}
              >
                {selectedItem.imageKey && selectedItem.imageKey !== 'none' && (
                  <div className="relative h-36 w-full bg-[#1C122D]">
                    <Image
                      src={selectedItem.imageKey === 'facility' ? facilityImg : securityImg}
                      alt={selectedItem.title}
                      fill
                      referrerPolicy="no-referrer"
                      className="object-cover"
                    />
                  </div>
                )}
                <div className="p-4 bg-[#FAF8FC] dark:bg-[#140E21] space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-mono text-[#6C5D85] dark:text-[#B9AECB]">
                    <span className="font-semibold" style={{ color: activeCompany.brandPrimary }}>
                      {activeCompany.name}
                    </span>
                    <span>
                      {selectedItem.slideIndex ? `Folie ${selectedItem.slideIndex}/40` : selectedItem.category}
                    </span>
                  </div>
                  <h3 className="font-display text-lg font-semibold leading-snug">{selectedItem.title}</h3>
                  <p className="text-xs text-[#362B47] dark:text-[#DCD3EC] leading-relaxed">
                    {selectedItem.content}
                  </p>
                  {selectedItem.speakerNotes && (
                    <p className="pt-2 border-t border-[#E2DCEB] dark:border-[#2D2342] text-[11px] text-[#5A4E6E] dark:text-[#B9AECB]">
                      <strong>Sprechernotizen:</strong> {selectedItem.speakerNotes}
                    </p>
                  )}
                </div>
              </div>

              {/* Metadata & Flags */}
              <div className="text-xs space-y-1 text-[#5A4E6E] dark:text-[#B9AECB]">
                <p>
                  Thema: <strong className="text-[#191224] dark:text-white">{selectedItem.topic}</strong> · Tags:{' '}
                  {selectedItem.tags.join(', ')}
                </p>
                {selectedItem.sourceDeck && <p>Quelldatei: {selectedItem.sourceDeck}</p>}
                {selectedItem.reviewComment && (
                  <p className="p-2.5 rounded-lg bg-[#D4A843]/10 text-[#191224] dark:text-[#F3D98B]">
                    Prüfhinweis: {selectedItem.reviewComment}
                  </p>
                )}
                {(selectedItem.isDuplicate || selectedItem.isOutdated) && (
                  <p className="text-[#B45309] dark:text-[#FBBF24] flex items-center gap-1.5 font-medium">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    {selectedItem.isDuplicate ? 'Mögliche Dublette erkannt. ' : ''}
                    {selectedItem.isOutdated ? 'Kennzahlen älter als 12 Monate — bitte aktualisieren.' : ''}
                  </p>
                )}
              </div>

              {/* Editable Content Box */}
              {!selectedItem.isTrashed && permissions.canEditTenders && (
                <div className="space-y-2">
                  <label className="block text-xs font-semibold">Bausteintext bearbeiten</label>
                  <textarea
                    rows={4}
                    value={editContent || selectedItem.content}
                    onChange={(e) => setEditContent(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E] text-xs"
                  />
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const updatedText = editContent || selectedItem.content;
                        const placeholders = Array.from(
                          new Set(updatedText.match(/\[[^\]]+\]|XX\s?FTE|\{\{[^}]+\}\}/g) || [])
                        );
                        updateItem(selectedItem.id, (it) => ({
                          ...it,
                          content: updatedText,
                          placeholders,
                          version: it.version + 1,
                          updatedAt: state.demoDate,
                          updatedBy: activePersona.name,
                          history: [
                            {
                              version: it.version,
                              date: it.updatedAt,
                              author: it.updatedBy,
                              summary: 'Vorversion vor Bearbeitung',
                              content: it.content,
                            },
                            ...it.history,
                          ],
                        }));
                        notify('Neue Baustein-Version gespeichert.', 'success');
                      }}
                      className="px-3 py-1.5 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] text-xs font-semibold"
                    >
                      Änderung speichern (v{selectedItem.version + 1})
                    </button>

                    {permissions.canApprove && selectedItem.status !== 'approved' && (
                      <button
                        type="button"
                        onClick={() => {
                          updateItem(selectedItem.id, (it) => ({
                            ...it,
                            status: 'approved',
                            reviewComment: `Freigegeben von ${activePersona.name} am ${state.demoDate}.`,
                            updatedAt: state.demoDate,
                          }));
                          logAudit('Freigabe', 'Bibliotheksbaustein freigegeben', selectedItem.title);
                          markCheckCompleted(3);
                          notify(`"${selectedItem.title}" für Ausschreibungszuordnung freigegeben.`, 'success');
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#15803D] text-white text-xs font-semibold"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Für Ausschreibungen freigeben
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Request changes from WINMENT / author */}
              {!selectedItem.isTrashed && selectedItem.status === 'in_review' && permissions.canEditTenders && (
                <div className="pt-3 border-t border-[#EFEBF6] dark:border-[#2D2342] flex gap-2">
                  <input
                    type="text"
                    value={changeRequestNote}
                    onChange={(e) => setChangeRequestNote(e.target.value)}
                    placeholder="Änderungswunsch notieren..."
                    className="flex-1 px-2.5 py-1.5 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E] text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!changeRequestNote.trim()) return;
                      updateItem(selectedItem.id, (it) => ({
                        ...it,
                        status: 'changes_requested',
                        reviewComment: `Änderung angefragt (${activePersona.name}): ${changeRequestNote.trim()}`,
                      }));
                      setChangeRequestNote('');
                      notify('Änderungswunsch am Baustein hinterlegt.', 'info');
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#B45309]/40 text-[#B45309] dark:text-[#FBBF24] text-xs font-semibold"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    Anfragen
                  </button>
                </div>
              )}

              {/* Trash / Restore & Version History */}
              <div className="pt-3 border-t border-[#EFEBF6] dark:border-[#2D2342] flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="flex items-center gap-1.5 text-[#5A4E6E] dark:text-[#B9AECB]">
                  <History className="w-3.5 h-3.5" />
                  Versionshistorie: {selectedItem.history.length + 1} Stände
                </span>
                {permissions.canEditTenders && (
                  selectedItem.isTrashed ? (
                    <button
                      type="button"
                      onClick={() => {
                        updateItem(selectedItem.id, (it) => ({ ...it, isTrashed: false }));
                        notify('Baustein aus Papierkorb wiederhergestellt.', 'success');
                      }}
                      className="inline-flex items-center gap-1 text-[#15803D] dark:text-[#4ADE80] font-semibold"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Wiederherstellen
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        updateItem(selectedItem.id, (it) => ({ ...it, isTrashed: true }));
                        notify('Baustein in den Papierkorb verschoben.', 'info');
                      }}
                      className="inline-flex items-center gap-1 text-[#B91C1C] dark:text-[#F87171] font-semibold"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      In Papierkorb
                    </button>
                  )
                )}
              </div>

              {selectedItem.history.length > 0 && (
                <div className="text-[11px] space-y-1 text-[#5A4E6E] dark:text-[#B9AECB]">
                  {selectedItem.history.slice(0, 3).map((h) => (
                    <div key={h.version} className="flex items-center justify-between">
                      <span>v{h.version} · {h.summary} ({h.author})</span>
                      <span className="font-mono">{h.date}</span>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Info Footer */}
      <div className="flex items-center gap-2 text-xs text-[#5A4E6E] dark:text-[#B9AECB]">
        <Layers className="w-4 h-4 text-[#D4A843]" />
        <span>
          Hinweis: Ausschließlich Bausteine im Status <strong>Freigegeben</strong> werden im Konzept-Studio (Schritt 3) für Ausschreibungsentwürfe vorgeschlagen.
        </span>
      </div>
    </div>
  );
}
