'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Download,
  FileText,
  Globe,
  Lock,
  Move,
  Presentation,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { useApp } from '@/lib/AppContext';
import {
  generateValidDocxBlob,
  generateValidPdfBlob,
  generateValidPptxBlob,
  triggerBrowserDownload,
} from '@/lib/exporters';
import { runTenderReviewChecks } from '@/lib/rulesEngine';
import { DeckSlide, Language, Tender } from '@/lib/types';

const SLIDE_TEMPLATES: DeckSlide['template'][] = [
  'Deckblatt',
  'Agenda',
  'Zwei-Spalten',
  'Kennzahlen',
  'Zeitplan',
  'Team & Rollen',
  'Referenz',
  'Abschluss',
];

export default function StudioLayoutExport({
  tender,
  mode,
  onSwitchMode,
}: {
  tender: Tender;
  mode: 5 | 6;
  onSwitchMode: (step: 5 | 6) => void;
}) {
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

  // Step 5 subtabs
  const [layoutTab, setLayoutTab] = useState<'a4' | 'slides' | 'omission'>('a4');
  const [selectedSlideId, setSelectedSlideId] = useState<string>(
    tender.layout.slides[0]?.id || ''
  );
  const [selectedElId, setSelectedElId] = useState<string>('');

  // Step 6 states
  const [targetLang, setTargetLang] = useState<Exclude<Language, 'de'>>('en');
  const [exportingKey, setExportingKey] = useState<string | null>(null);
  const [newGlossDe, setNewGlossDe] = useState('');
  const [newGlossEn, setNewGlossEn] = useState('');

  const review = runTenderReviewChecks(
    tender,
    activeCompany,
    state.forbiddenPhrases,
    state.demoDate
  );

  const validSnapshot = tender.approvalHistory.find((a) => a.status === 'valid');
  const canFinalExport =
    tender.approvalStatus === 'approved' &&
    Boolean(validSnapshot) &&
    !review.isSnapshotStale &&
    review.blockingCount === 0;

  const updateTender = (mutator: (t: Tender) => Tender) => {
    updateState((prev) => ({
      ...prev,
      tenders: prev.tenders.map((t) => (t.id === tender.id ? mutator(t) : t)),
    }));
  };

  const activeSlide =
    tender.layout.slides.find((s) => s.id === selectedSlideId) ||
    tender.layout.slides[0];

  const moveSlide = (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= tender.layout.slides.length) return;
    const copy = [...tender.layout.slides];
    const [moved] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, moved);
    updateTender((t) => ({ ...t, layout: { ...t.layout, slides: copy } }));
  };

  const updateActiveSlide = (mutator: (s: DeckSlide) => DeckSlide) => {
    if (!activeSlide) return;
    updateTender((t) => ({
      ...t,
      layout: {
        ...t.layout,
        slides: t.layout.slides.map((s) => (s.id === activeSlide.id ? mutator(s) : s)),
      },
    }));
  };

  const handleRunTranslation = async () => {
    await runSimulatedAiAgent({
      agentId: 'translator',
      sources: tender.sections.map((s) => s.title),
      onSuccess: (usedFallback) => {
        updateTender((t) => ({
          ...t,
          sections: t.sections.map((s) => {
            const prefix =
              targetLang === 'en'
                ? '[EN] '
                : targetLang === 'ru'
                  ? '[RU] '
                  : '[UA] ';
            const translated =
              targetLang === 'en'
                ? s.translatedEn ||
                  `${prefix}${s.title}: Compliant tender delivery by ${activeCompany.name} strictly based on approved ISO 9001:2015 procedures and verified staff qualifications.`
                : targetLang === 'ru'
                  ? s.translatedRu ||
                    `${prefix}${s.title}: Концепция реализации ${activeCompany.name} в соответствии с DIN EN ISO 9001:2015 и подтвержденной квалификацией персонала.`
                  : s.translatedUa ||
                    `${prefix}${s.title}: Концепція виконання ${activeCompany.name} відповідно до DIN EN ISO 9001:2015 та підтвердженої кваліфікації персоналу.`;
            return targetLang === 'en'
              ? { ...s, translatedEn: translated }
              : targetLang === 'ru'
                ? { ...s, translatedRu: translated }
                : { ...s, translatedUa: translated };
          }),
        }));
        return usedFallback
          ? `Regel-Fallback: Glossargestützte Vorlage für ${targetLang.toUpperCase()} erzeugt.`
          : `Fachübersetzer hat ${tender.sections.length} Kapitel unter Berücksichtigung des Fachglossars (${targetLang.toUpperCase()}) übersetzt.`;
      },
    });
    notify(`Übersetzung (${targetLang.toUpperCase()}) aktualisiert — bitte menschlich prüfen.`, 'success');
  };

  const handleExportDownload = async (
    format: 'DOCX' | 'PDF' | 'PDF/A (Demo)' | 'PPTX',
    lang: Language,
    isDraftPreview = false
  ) => {
    if (!isDraftPreview && !canFinalExport) {
      notify(
        'Endexport gesperrt: Aktuelle Vier-Augen-Freigabe fehlt, ist veraltet oder es bestehen noch Blocker.',
        'error'
      );
      return;
    }

    const key = `${format}-${lang}-${isDraftPreview ? 'draft' : 'final'}`;
    setExportingKey(key);
    try {
      const safeRef = tender.referenceNumber.replace(/[^a-zA-Z0-9_-]/g, '_');
      let blob: Blob;
      let fileName: string;

      if (format === 'DOCX') {
        blob = await generateValidDocxBlob(tender, activeCompany, lang);
        fileName = `${activeCompany.logoText}_${safeRef}_${lang.toUpperCase()}${isDraftPreview ? '_ENTWURF' : ''}.docx`;
      } else if (format === 'PPTX') {
        blob = await generateValidPptxBlob(
          tender.layout.slides,
          activeCompany,
          tender.referenceNumber
        );
        fileName = `${activeCompany.logoText}_${safeRef}_Praesentation_${lang.toUpperCase()}.pptx`;
      } else {
        blob = generateValidPdfBlob(
          tender,
          activeCompany,
          lang,
          format === 'PDF/A (Demo)'
        );
        fileName = `${activeCompany.logoText}_${safeRef}_${format === 'PDF/A (Demo)' ? 'PDFA_DEMO_' : ''}${lang.toUpperCase()}.pdf`;
      }

      triggerBrowserDownload(blob, fileName);

      if (!isDraftPreview && validSnapshot) {
        const ts = `${state.demoDate} ${new Date().toTimeString().slice(0, 5)}`;
        updateTender((t) => ({
          ...t,
          exports: [
            {
              id: `exp-${Date.now()}`,
              timestamp: ts,
              actor: activePersona.name,
              format,
              language: lang,
              snapshotId: validSnapshot.id,
              fileName,
              submissionChannel: t.submissionMode,
            },
            ...t.exports,
          ],
        }));
        logAudit('Export', `${format} (${lang.toUpperCase()}) exportiert`, `${fileName} (Snapshot ${validSnapshot.versionLabel})`);
        markCheckCompleted(8);
      }
      notify(`Datei "${fileName}" erfolgreich erzeugt und heruntergeladen.`, 'success');
    } finally {
      setExportingKey(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Switcher between Step 5 and Step 6 */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#EFEBF6] dark:bg-[#1E1630] text-xs">
          <button
            type="button"
            onClick={() => onSwitchMode(5)}
            className={`px-3.5 py-1.5 rounded-md font-semibold ${
              mode === 5
                ? 'bg-white dark:bg-[#2E2249] text-[#191224] dark:text-white shadow-sm'
                : 'text-[#5A4E6E] dark:text-[#B9AECB]'
            }`}
          >
            Schritt 5 · Layout (A4 & 16:9 Folien)
          </button>
          <button
            type="button"
            onClick={() => onSwitchMode(6)}
            className={`px-3.5 py-1.5 rounded-md font-semibold ${
              mode === 6
                ? 'bg-white dark:bg-[#2E2249] text-[#191224] dark:text-white shadow-sm'
                : 'text-[#5A4E6E] dark:text-[#B9AECB]'
            }`}
          >
            Schritt 6 · Übersetzung, Export-Gate & Abgabe
          </button>
        </div>

        <div className="text-xs font-mono tabular-nums">
          Seitenstand:{' '}
          <strong
            className={
              review.estimatedPages > tender.layout.pageLimit
                ? 'text-[#B91C1C] dark:text-[#F87171]'
                : 'text-[#15803D] dark:text-[#4ADE80]'
            }
          >
            {review.estimatedPages} / {tender.layout.pageLimit} Seiten
          </strong>
        </div>
      </div>

      {/* STEP 5: LAYOUT */}
      {mode === 5 && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5 text-xs">
              <button
                type="button"
                onClick={() => setLayoutTab('a4')}
                className={`px-3 py-1.5 rounded-lg border font-semibold ${
                  layoutTab === 'a4'
                    ? 'bg-[#231738] text-white dark:bg-[#D4A843] dark:text-[#191224] border-transparent'
                    : 'border-[#D4CBE3] dark:border-[#372B50]'
                }`}
              >
                <FileText className="w-3.5 h-3.5 inline mr-1.5" />
                A4 Word-Vorschau
              </button>
              <button
                type="button"
                onClick={() => setLayoutTab('slides')}
                className={`px-3 py-1.5 rounded-lg border font-semibold ${
                  layoutTab === 'slides'
                    ? 'bg-[#231738] text-white dark:bg-[#D4A843] dark:text-[#191224] border-transparent'
                    : 'border-[#D4CBE3] dark:border-[#372B50]'
                }`}
              >
                <Presentation className="w-3.5 h-3.5 inline mr-1.5" />
                16:9 Folien-Editor (8 Vorlagen)
              </button>
              <button
                type="button"
                onClick={() => setLayoutTab('omission')}
                className={`px-3 py-1.5 rounded-lg border font-semibold ${
                  layoutTab === 'omission'
                    ? 'bg-[#231738] text-white dark:bg-[#D4A843] dark:text-[#191224] border-transparent'
                    : 'border-[#D4CBE3] dark:border-[#372B50]'
                }`}
              >
                Original-Deck-Export (Omission)
              </button>
            </div>

            {/* 21-page overflow demo toggle */}
            <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                disabled={!permissions.canEditTenders}
                checked={tender.layout.simulate21PageOverflow}
                onChange={(e) =>
                  updateTender((t) => ({
                    ...t,
                    layout: { ...t.layout, simulate21PageOverflow: e.target.checked },
                  }))
                }
                className="accent-[#B91C1C]"
              />
              <span className="font-medium">
                21-Seiten-Überlauf simulieren (Limit {tender.layout.pageLimit} S.)
              </span>
            </label>
          </div>

          {review.estimatedPages > tender.layout.pageLimit && (
            <div className="p-4 rounded-xl border border-[#B91C1C]/40 bg-[#B91C1C]/5 text-xs flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-[#B91C1C] dark:text-[#F87171] font-semibold">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>
                  Seitenlimit überschritten: Aktuelles Layout umfasst {review.estimatedPages} Seiten (maximal zulässig: {tender.layout.pageLimit} Seiten). Endexport ist blockiert!
                </span>
              </div>
              <button
                type="button"
                onClick={() =>
                  updateTender((t) => ({
                    ...t,
                    layout: { ...t.layout, simulate21PageOverflow: false },
                  }))
                }
                className="px-3 py-1.5 rounded-lg bg-[#B91C1C] text-white font-semibold"
              >
                Auf 18 Seiten kürzen
              </button>
            </div>
          )}

          {/* 5A: Editable A4 Word-Style Preview */}
          {layoutTab === 'a4' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-4 rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-5 space-y-3 text-xs">
                <h3 className="font-semibold text-sm">A4-Dokumenteneinstellungen</h3>
                <div>
                  <label className="block font-semibold mb-1">Deckblatt-Titel</label>
                  <input
                    type="text"
                    disabled={!permissions.canEditTenders}
                    value={tender.layout.coverTitle}
                    onChange={(e) =>
                      updateTender((t) => ({
                        ...t,
                        layout: { ...t.layout, coverTitle: e.target.value },
                      }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E]"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Untertitel</label>
                  <input
                    type="text"
                    disabled={!permissions.canEditTenders}
                    value={tender.layout.coverSubtitle}
                    onChange={(e) =>
                      updateTender((t) => ({
                        ...t,
                        layout: { ...t.layout, coverSubtitle: e.target.value },
                      }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E]"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Kopfzeile</label>
                  <input
                    type="text"
                    disabled={!permissions.canEditTenders}
                    value={tender.layout.headerText}
                    onChange={(e) =>
                      updateTender((t) => ({
                        ...t,
                        layout: { ...t.layout, headerText: e.target.value },
                      }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E]"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Fußzeile</label>
                  <input
                    type="text"
                    disabled={!permissions.canEditTenders}
                    value={tender.layout.footerText}
                    onChange={(e) =>
                      updateTender((t) => ({
                        ...t,
                        layout: { ...t.layout, footerText: e.target.value },
                      }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold mb-1">Akzentfarbe</label>
                    <input
                      type="color"
                      disabled={!permissions.canEditTenders}
                      value={tender.layout.primaryColor}
                      onChange={(e) =>
                        updateTender((t) => ({
                          ...t,
                          layout: { ...t.layout, primaryColor: e.target.value },
                        }))
                      }
                      className="w-full h-9 rounded border"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Schriftart</label>
                    <select
                      disabled={!permissions.canEditTenders}
                      value={tender.layout.fontFamily}
                      onChange={(e) =>
                        updateTender((t) => ({
                          ...t,
                          layout: {
                            ...t.layout,
                            fontFamily: e.target.value as Tender['layout']['fontFamily'],
                          },
                        }))
                      }
                      className="w-full px-2.5 py-2 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E]"
                    >
                      <option value="Manrope">Manrope (Serifenlos)</option>
                      <option value="Arial">Arial (Serifenlos)</option>
                      <option value="Calibri">Calibri (Serifenlos)</option>
                      <option value="Fraunces">Fraunces (Serife · löst Warnung aus)</option>
                    </select>
                  </div>
                </div>
                <div className="flex flex-col gap-2 pt-2">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={tender.layout.showToc}
                      onChange={(e) =>
                        updateTender((t) => ({
                          ...t,
                          layout: { ...t.layout, showToc: e.target.checked },
                        }))
                      }
                    />
                    Inhaltsverzeichnis anzeigen
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={tender.layout.showPageNumbers}
                      onChange={(e) =>
                        updateTender((t) => ({
                          ...t,
                          layout: { ...t.layout, showPageNumbers: e.target.checked },
                        }))
                      }
                    />
                    Seitenzahlen einblenden
                  </label>
                </div>
              </div>

              {/* Live A4 Paper Sheet */}
              <div className="lg:col-span-8 bg-[#E9E4F1] dark:bg-[#140E21] rounded-xl p-4 sm:p-6 overflow-x-auto">
                <div
                  className="mx-auto bg-white text-[#191224] shadow-lg rounded border border-[#D4CBE3] max-w-[680px] min-h-[760px] flex flex-col justify-between p-8"
                  style={{
                    fontFamily:
                      tender.layout.fontFamily === 'Fraunces'
                        ? 'var(--font-fraunces), serif'
                        : 'var(--font-manrope), sans-serif',
                  }}
                >
                  <div>
                    {/* Header */}
                    <div className="flex items-center justify-between text-[10px] text-[#6C5D85] border-b border-[#E2DCEB] pb-2 mb-6">
                      <span>{tender.layout.headerText}</span>
                      <span className="font-mono">{tender.referenceNumber}</span>
                    </div>

                    {/* Cover Banner */}
                    <div
                      className="rounded-lg p-6 text-white mb-6"
                      style={{ backgroundColor: tender.layout.primaryColor }}
                    >
                      <div className="flex items-center justify-between mb-4">
                        <span className="text-xs font-semibold tracking-wide">
                          {activeCompany.name}
                        </span>
                        <span className="w-8 h-8 rounded bg-white/15 flex items-center justify-center text-xs font-bold">
                          {activeCompany.logoText}
                        </span>
                      </div>
                      <h2 className="text-2xl font-bold leading-snug">{tender.layout.coverTitle}</h2>
                      <p className="text-xs text-[#F3D98B] mt-2">{tender.layout.coverSubtitle}</p>
                    </div>

                    {/* TOC */}
                    {tender.layout.showToc && (
                      <div className="mb-6 pb-4 border-b border-[#E2DCEB]">
                        <p className="text-xs font-bold mb-2" style={{ color: tender.layout.primaryColor }}>
                          Inhaltsverzeichnis
                        </p>
                        <div className="space-y-1 text-xs">
                          {tender.sections
                            .slice()
                            .sort((a, b) => a.order - b.order)
                            .map((s, idx) => (
                              <div key={s.id} className="flex justify-between">
                                <span>{s.title}</span>
                                <span className="font-mono text-[#6C5D85]">S. {idx + 3}</span>
                              </div>
                            ))}
                        </div>
                      </div>
                    )}

                    {/* Rendered Sections */}
                    <div className="space-y-5">
                      {tender.sections
                        .slice()
                        .sort((a, b) => a.order - b.order)
                        .map((sec) => (
                          <div key={sec.id}>
                            <h3
                              className="text-sm font-bold mb-1"
                              style={{ color: tender.layout.primaryColor }}
                            >
                              {sec.title} ({sec.weightPercent} %)
                            </h3>
                            <p className="text-xs leading-relaxed text-[#2D233D] whitespace-pre-line">
                              {sec.content}
                            </p>
                          </div>
                        ))}
                    </div>
                  </div>

                  {/* Footer */}
                  <div className="mt-8 pt-3 border-t border-[#E2DCEB] flex items-center justify-between text-[10px] text-[#6C5D85]">
                    <span>{tender.layout.footerText}</span>
                    {tender.layout.showPageNumbers && (
                      <span className="font-mono">
                        Seite 1 von {review.estimatedPages} (Limit: {tender.layout.pageLimit})
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 5B: 16:9 Slide Editor */}
          {layoutTab === 'slides' && activeSlide && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Thumbnails & Reorder */}
              <div className="lg:col-span-3 space-y-2 max-h-[540px] overflow-y-auto pr-1">
                {tender.layout.slides.map((sl, idx) => (
                  <div
                    key={sl.id}
                    onClick={() => {
                      setSelectedSlideId(sl.id);
                      setSelectedElId(sl.elements[0]?.id || '');
                    }}
                    className={`rounded-lg border p-2.5 cursor-pointer text-xs ${
                      activeSlide.id === sl.id
                        ? 'border-[#D4A843] bg-white dark:bg-[#1E1630]'
                        : 'border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328]'
                    } ${!sl.included ? 'opacity-55' : ''}`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-mono text-[10px] text-[#6C5D85]">
                        #{idx + 1} · Q{sl.sourceSlideNumber} · {sl.template}
                      </span>
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            moveSlide(idx, -1);
                          }}
                          className="p-0.5 hover:text-[#D4A843]"
                          aria-label="Nach oben"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            moveSlide(idx, 1);
                          }}
                          className="p-0.5 hover:text-[#D4A843]"
                          aria-label="Nach unten"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                    <p className="font-semibold truncate mt-1">{sl.title}</p>
                  </div>
                ))}
              </div>

              {/* 16:9 Interactive Canvas */}
              <div className="lg:col-span-6 space-y-3">
                <div
                  className="relative w-full aspect-video rounded-xl border border-[#D4CBE3] dark:border-[#372B50] bg-white text-[#191224] overflow-hidden shadow-md"
                  style={{ borderTop: `8px solid ${activeSlide.accentColor}` }}
                >
                  {activeSlide.elements.map((el) => {
                    const sel = selectedElId === el.id;
                    return (
                      <div
                        key={el.id}
                        onClick={() => setSelectedElId(el.id)}
                        style={{
                          left: `${el.x}%`,
                          top: `${el.y}%`,
                          width: `${el.w}%`,
                          height: `${el.h}%`,
                        }}
                        className={`absolute p-2 rounded cursor-pointer overflow-hidden transition-shadow ${
                          sel ? 'ring-2 ring-[#D4A843] bg-[#FAF8FC]/90' : 'hover:ring-1 hover:ring-[#B7A9CE]'
                        }`}
                      >
                        <p
                          className={
                            el.type === 'title'
                              ? 'font-display font-semibold text-sm sm:text-base leading-tight'
                              : el.type === 'metric'
                                ? 'font-mono font-semibold text-xs sm:text-sm text-[#231738]'
                                : 'text-[11px] sm:text-xs text-[#362B47] whitespace-pre-line'
                          }
                        >
                          {el.text}
                        </p>
                      </div>
                    );
                  })}
                  <div className="absolute bottom-2 left-4 right-4 flex justify-between text-[10px] font-mono text-[#6C5D85]">
                    <span>{activeCompany.name} · Vorlage: {activeSlide.template}</span>
                    <span>Master: {activeSlide.masterName}</span>
                  </div>
                </div>
                <p className="text-[11px] text-[#5A4E6E] dark:text-[#B9AECB]">
                  Klicken Sie ein Textfeld auf der 16:9-Folie an, um Text, Position (X/Y) und Größe (B/H) rechts direkt anzupassen.
                </p>
              </div>

              {/* Slide & Element Properties */}
              <div className="lg:col-span-3 rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-4 space-y-3 text-xs">
                <h3 className="font-semibold">Folien-Eigenschaften</h3>
                <div>
                  <label className="block font-semibold mb-1">Vorlage (8 Layouts)</label>
                  <select
                    value={activeSlide.template}
                    onChange={(e) =>
                      updateActiveSlide((s) => ({
                        ...s,
                        template: e.target.value as DeckSlide['template'],
                      }))
                    }
                    className="w-full px-2.5 py-1.5 rounded border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E]"
                  >
                    {SLIDE_TEMPLATES.map((tpl) => (
                      <option key={tpl} value={tpl}>
                        {tpl}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Akzentfarbe</label>
                  <input
                    type="color"
                    value={activeSlide.accentColor}
                    onChange={(e) =>
                      updateActiveSlide((s) => ({ ...s, accentColor: e.target.value }))
                    }
                    className="w-full h-8 rounded border"
                  />
                </div>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={activeSlide.included}
                    onChange={(e) =>
                      updateActiveSlide((s) => ({ ...s, included: e.target.checked }))
                    }
                  />
                  In PPTX-Export einschließen
                </label>

                {activeSlide.elements.find((e) => e.id === selectedElId) && (
                  <div className="pt-3 border-t border-[#EFEBF6] dark:border-[#2D2342] space-y-2">
                    <p className="font-semibold flex items-center gap-1">
                      <Move className="w-3.5 h-3.5 text-[#D4A843]" />
                      Ausgewähltes Element
                    </p>
                    {(() => {
                      const el = activeSlide.elements.find((e) => e.id === selectedElId)!;
                      return (
                        <>
                          <textarea
                            rows={3}
                            value={el.text}
                            onChange={(e) =>
                              updateActiveSlide((s) => ({
                                ...s,
                                elements: s.elements.map((item) =>
                                  item.id === el.id ? { ...item, text: e.target.value } : item
                                ),
                              }))
                            }
                            className="w-full px-2 py-1.5 rounded border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E]"
                          />
                          <div className="grid grid-cols-2 gap-2 font-mono text-[11px]">
                            <label>
                              X: {el.x}%
                              <input
                                type="range"
                                min={2}
                                max={60}
                                value={el.x}
                                onChange={(e) =>
                                  updateActiveSlide((s) => ({
                                    ...s,
                                    elements: s.elements.map((item) =>
                                      item.id === el.id ? { ...item, x: Number(e.target.value) } : item
                                    ),
                                  }))
                                }
                                className="w-full"
                              />
                            </label>
                            <label>
                              Y: {el.y}%
                              <input
                                type="range"
                                min={4}
                                max={75}
                                value={el.y}
                                onChange={(e) =>
                                  updateActiveSlide((s) => ({
                                    ...s,
                                    elements: s.elements.map((item) =>
                                      item.id === el.id ? { ...item, y: Number(e.target.value) } : item
                                    ),
                                  }))
                                }
                                className="w-full"
                              />
                            </label>
                            <label>
                              Breite: {el.w}%
                              <input
                                type="range"
                                min={25}
                                max={90}
                                value={el.w}
                                onChange={(e) =>
                                  updateActiveSlide((s) => ({
                                    ...s,
                                    elements: s.elements.map((item) =>
                                      item.id === el.id ? { ...item, w: Number(e.target.value) } : item
                                    ),
                                  }))
                                }
                                className="w-full"
                              />
                            </label>
                            <label>
                              Höhe: {el.h}%
                              <input
                                type="range"
                                min={10}
                                max={60}
                                value={el.h}
                                onChange={(e) =>
                                  updateActiveSlide((s) => ({
                                    ...s,
                                    elements: s.elements.map((item) =>
                                      item.id === el.id ? { ...item, h: Number(e.target.value) } : item
                                    ),
                                  }))
                                }
                                className="w-full"
                              />
                            </label>
                          </div>
                        </>
                      );
                    })()}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 5C: Original-Deck Export by Omission */}
          {layoutTab === 'omission' && (
            <div className="rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-6 space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-xl font-semibold">
                    Original-Deck-Export durch Auslassung (Omission)
                  </h3>
                  <p className="text-[#5A4E6E] dark:text-[#B9AECB] mt-0.5">
                    Wählen Sie Folien aus dem Quell-Deck ab oder ordnen Sie diese neu. Master-Folien, Layouts und Schriftarten bleiben erhalten (Office-Reparaturprüfung im Browser simuliert).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleExportDownload('PPTX', 'de', true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#231738] text-white dark:bg-[#D4A843] dark:text-[#191224] font-semibold"
                >
                  <Download className="w-4 h-4" />
                  Valide Muster-PPTX herunterladen ({tender.layout.slides.filter((s) => s.included).length} Folien)
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-lg bg-[#FAF8FC] dark:bg-[#140E21] border border-[#EFEBF6] dark:border-[#2D2342]">
                <div>
                  <p className="text-[#6C5D85]">Erhaltener Folienmaster</p>
                  <p className="font-mono font-semibold mt-0.5">RheinWacht_Master_16x9</p>
                </div>
                <div>
                  <p className="text-[#6C5D85]">Schriftschema</p>
                  <p className="font-mono font-semibold mt-0.5">{activeCompany.brandFont} (Corporate)</p>
                </div>
                <div>
                  <p className="text-[#6C5D85]">Office-Treueprüfung (Simuliert)</p>
                  <p className="font-semibold text-[#15803D] dark:text-[#4ADE80] mt-0.5">
                    XML-Struktur valide · Keine defekten Relationen
                  </p>
                </div>
              </div>

              <div className="divide-y divide-[#EFEBF6] dark:divide-[#291F3D]">
                {tender.layout.slides.map((sl, idx) => (
                  <div key={sl.id} className="py-2.5 flex items-center justify-between gap-3">
                    <label className="flex items-center gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={sl.included}
                        onChange={(e) =>
                          updateTender((t) => ({
                            ...t,
                            layout: {
                              ...t.layout,
                              slides: t.layout.slides.map((x) =>
                                x.id === sl.id ? { ...x, included: e.target.checked } : x
                              ),
                            },
                          }))
                        }
                      />
                      <span className="font-mono text-[#6C5D85]">Quellfolie #{sl.sourceSlideNumber}</span>
                      <span className={sl.included ? 'font-semibold' : 'line-through text-[#6C5D85]'}>
                        {sl.title}
                      </span>
                    </label>
                    <div className="flex items-center gap-1">
                      <button type="button" onClick={() => moveSlide(idx, -1)} className="p-1 border rounded">
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button type="button" onClick={() => moveSlide(idx, 1)} className="p-1 border rounded">
                        <ArrowDown className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* STEP 6: TRANSLATION & EXPORT */}
      {mode === 6 && (
        <div className="space-y-6">
          {/* Export Gate Status Banner */}
          <div
            className={`rounded-xl border p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 ${
              canFinalExport
                ? 'border-[#15803D]/40 bg-[#15803D]/5'
                : 'border-[#B91C1C]/40 bg-[#B91C1C]/5'
            }`}
          >
            <div className="space-y-1">
              <p
                className={`text-sm font-semibold flex items-center gap-2 ${
                  canFinalExport
                    ? 'text-[#15803D] dark:text-[#4ADE80]'
                    : 'text-[#B91C1C] dark:text-[#F87171]'
                }`}
              >
                {canFinalExport ? <ShieldCheck className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
                {canFinalExport
                  ? `Export-Gate freigeschaltet · Gebunden an Snapshot ${validSnapshot?.versionLabel} (${validSnapshot?.reviewerName})`
                  : 'Endexport gesperrt — Voraussetzungen nicht vollständig erfüllt'}
              </p>
              <p className="text-xs text-[#4D4160] dark:text-[#C8BED8]">
                {canFinalExport
                  ? 'Alle Blocker sind behoben und die aktuelle Entwurfsfassung stimmt exakt mit dem freigegebenen Vier-Augen-Snapshot überein.'
                  : `${
                      review.blockingCount > 0 ? `${review.blockingCount} Blocker offen (Prüfung/Seitenlimit). ` : ''
                    }${
                      review.isSnapshotStale
                        ? 'Entwurf wurde nach der Freigabe bearbeitet — neue Vier-Augen-Freigabe in Schritt 4 nötig. '
                        : tender.approvalStatus !== 'approved'
                          ? 'Vier-Augen-Freigabe in Schritt 4 ausstehend.'
                          : ''
                    }`}
              </p>
            </div>
            <span className="font-mono text-xs shrink-0">
              Snapshot: {validSnapshot ? validSnapshot.id.slice(0, 12) : 'kein gültiger Stand'}
            </span>
          </div>

          {/* Format-by-Language Export Matrix */}
          <div className="rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-semibold">Format- × Sprach-Exportmatrix</h2>
                <p className="text-xs text-[#5A4E6E] dark:text-[#B9AECB] mt-0.5">
                  Deutsch (DE) ist das Standard-Abgabeformat. Alle heruntergeladenen DOCX-, PPTX- und PDF-Dateien sind echte, lokal erzeugte Dateien. PDF/A ist explizit als Demo gekennzeichnet.
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E2DCEB] dark:border-[#2D2342] text-[#5A4E6E] dark:text-[#B9AECB]">
                    <th className="py-2.5 pr-4 font-semibold">Format</th>
                    <th className="py-2.5 pr-3 font-semibold">Deutsch (Standard)</th>
                    <th className="py-2.5 pr-3 font-semibold">Englisch (EN)</th>
                    <th className="py-2.5 pr-3 font-semibold">Russisch (RU)</th>
                    <th className="py-2.5 font-semibold">Ukrainisch (UA)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFEBF6] dark:divide-[#291F3D]">
                  {(['DOCX', 'PDF', 'PDF/A (Demo)', 'PPTX'] as const).map((fmt) => (
                    <tr key={fmt}>
                      <td className="py-3 pr-4 font-semibold whitespace-nowrap">
                        {fmt}
                        <p className="text-[10px] font-normal text-[#6C5D85] dark:text-[#A99DC0]">
                          {fmt === 'DOCX'
                            ? 'Valides OOXML Word'
                            : fmt === 'PPTX'
                              ? 'Valides OOXML PowerPoint'
                              : fmt === 'PDF/A (Demo)'
                                ? 'Demo-Kennzeichnung (kein ISO-19005-Validator)'
                                : 'A4 PDF-Dokument'}
                        </p>
                      </td>
                      {(['de', 'en', 'ru', 'ua'] as Language[]).map((lang) => {
                        const busy = exportingKey === `${fmt}-${lang}-final`;
                        return (
                          <td key={lang} className="py-3 pr-3">
                            <button
                              type="button"
                              disabled={!canFinalExport || busy}
                              onClick={() => void handleExportDownload(fmt, lang, false)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] hover:border-[#D4A843] disabled:opacity-45 disabled:cursor-not-allowed font-medium whitespace-nowrap"
                            >
                              <Download className="w-3.5 h-3.5" />
                              {busy ? '...' : `${fmt === 'PDF/A (Demo)' ? 'PDF/A' : fmt} ${lang.toUpperCase()}`}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Side-by-Side Translation & Industry Glossary */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-8 rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="font-semibold text-sm flex items-center gap-2">
                  <Globe className="w-4 h-4 text-[#D4A843]" />
                  Zweisprachige Ansicht (Deutsch ↔ {targetLang.toUpperCase()})
                </h3>
                <div className="flex items-center gap-2 text-xs">
                  <select
                    value={targetLang}
                    onChange={(e) => setTargetLang(e.target.value as Exclude<Language, 'de'>)}
                    className="px-2.5 py-1.5 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E]"
                  >
                    <option value="en">Englisch (EN)</option>
                    <option value="ru">Russisch (RU)</option>
                    <option value="ua">Ukrainisch (UA)</option>
                  </select>
                  <button
                    type="button"
                    disabled={!permissions.canEditTenders}
                    onClick={() => void handleRunTranslation()}
                    className="px-3 py-1.5 rounded-lg bg-[#231738] text-white dark:bg-[#D4A843] dark:text-[#191224] font-semibold"
                  >
                    Übersetzung aktualisieren
                  </button>
                </div>
              </div>

              <div className="space-y-4">
                {tender.sections.map((sec) => {
                  const val =
                    targetLang === 'en'
                      ? sec.translatedEn || ''
                      : targetLang === 'ru'
                        ? sec.translatedRu || ''
                        : sec.translatedUa || '';
                  return (
                    <div
                      key={sec.id}
                      className="grid grid-cols-1 md:grid-cols-2 gap-3 p-3.5 rounded-lg border border-[#EFEBF6] dark:border-[#2D2342] bg-[#FAF8FC] dark:bg-[#140E21] text-xs"
                    >
                      <div>
                        <p className="font-semibold mb-1">{sec.title} (DE Original)</p>
                        <p className="text-[#4D4160] dark:text-[#C8BED8] leading-relaxed">{sec.content}</p>
                      </div>
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-semibold">Übersetzung ({targetLang.toUpperCase()})</span>
                          <label className="inline-flex items-center gap-1 cursor-pointer text-[11px]">
                            <input
                              type="checkbox"
                              checked={Boolean(sec.translationReviewed)}
                              onChange={(e) =>
                                updateTender((t) => ({
                                  ...t,
                                  sections: t.sections.map((s) =>
                                    s.id === sec.id
                                      ? { ...s, translationReviewed: e.target.checked }
                                      : s
                                  ),
                                }))
                              }
                            />
                            Geprüft
                          </label>
                        </div>
                        <textarea
                          rows={4}
                          disabled={!permissions.canEditTenders}
                          value={val}
                          onChange={(e) => {
                            const txt = e.target.value;
                            updateTender((t) => ({
                              ...t,
                              sections: t.sections.map((s) =>
                                s.id === sec.id
                                  ? targetLang === 'en'
                                    ? { ...s, translatedEn: txt }
                                    : targetLang === 'ru'
                                      ? { ...s, translatedRu: txt }
                                      : { ...s, translatedUa: txt }
                                  : s
                              ),
                            }));
                          }}
                          placeholder="Übersetzung bearbeiten oder oben generieren..."
                          className="w-full px-2.5 py-2 rounded border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E]"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Industry Glossary & Manual Submission Tracking */}
            <div className="lg:col-span-4 space-y-5">
              <div className="rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-5 space-y-3 text-xs">
                <h3 className="font-semibold text-sm">Branchenglossar</h3>
                <div className="divide-y divide-[#EFEBF6] dark:divide-[#291F3D]">
                  {state.glossary.map((g) => (
                    <div key={g.id} className="py-2 flex justify-between gap-2">
                      <span className="font-semibold">{g.de}</span>
                      <span className="text-[#5A4E6E] dark:text-[#B9AECB] text-right">
                        {targetLang === 'en' ? g.en : targetLang === 'ru' ? g.ru : g.ua}
                      </span>
                    </div>
                  ))}
                </div>
                {permissions.canEditTenders && (
                  <div className="pt-2 flex gap-1.5">
                    <input
                      type="text"
                      value={newGlossDe}
                      onChange={(e) => setNewGlossDe(e.target.value)}
                      placeholder="DE Begriff"
                      className="w-1/2 px-2 py-1.5 rounded border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E]"
                    />
                    <input
                      type="text"
                      value={newGlossEn}
                      onChange={(e) => setNewGlossEn(e.target.value)}
                      placeholder="EN Begriff"
                      className="w-1/2 px-2 py-1.5 rounded border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newGlossDe.trim() || !newGlossEn.trim()) return;
                        updateState((prev) => ({
                          ...prev,
                          glossary: [
                            ...prev.glossary,
                            {
                              id: `gl-${Date.now()}`,
                              de: newGlossDe.trim(),
                              en: newGlossEn.trim(),
                              ru: newGlossEn.trim(),
                              ua: newGlossEn.trim(),
                            },
                          ],
                        }));
                        setNewGlossDe('');
                        setNewGlossEn('');
                      }}
                      className="px-2.5 py-1.5 rounded bg-[#231738] text-white dark:bg-[#D4A843] dark:text-[#191224] font-semibold"
                    >
                      +
                    </button>
                  </div>
                )}
              </div>

              {/* Manual Submission Tracking */}
              <div className="rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-5 space-y-3 text-xs">
                <h3 className="font-semibold text-sm flex items-center gap-2">
                  <Send className="w-4 h-4 text-[#D4A843]" />
                  Manuelle Abgabe-Dokumentation
                </h3>
                <p className="text-[#5A4E6E] dark:text-[#B9AECB]">
                  Es erfolgt keine automatische Übermittlung an ein Vergabeportal. Dokumentieren Sie hier lokal den Abgabeweg.
                </p>
                <div className="space-y-2">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="submode"
                      checked={tender.submissionMode === 'customer'}
                      onChange={() => updateTender((t) => ({ ...t, submissionMode: 'customer' }))}
                    />
                    Eigene Einreichung durch das Unternehmen
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="submode"
                      checked={tender.submissionMode === 'winment_managed'}
                      onChange={() =>
                        updateTender((t) => ({ ...t, submissionMode: 'winment_managed' }))
                      }
                    />
                    Begleitete Einreichung (WINMENT Managed Service)
                  </label>
                </div>

                <button
                  type="button"
                  disabled={!canFinalExport || !permissions.canEditTenders}
                  onClick={() => {
                    const ts = `${state.demoDate} ${new Date().toTimeString().slice(0, 5)}`;
                    updateTender((t) => ({
                      ...t,
                      status: 'Abgegeben',
                      submittedAt: ts,
                      activity: [
                        {
                          id: `act-sub-${Date.now()}`,
                          date: ts,
                          actor: activePersona.name,
                          message: `Manuelle Abgabe lokal dokumentiert (${t.submissionMode === 'winment_managed' ? 'WINMENT begleitet' : 'Kunde'}).`,
                        },
                        ...t.activity,
                      ],
                    }));
                    logAudit(
                      'Export',
                      'Manuelle Abgabe dokumentiert',
                      `${tender.referenceNumber} lokal als abgegeben markiert (kein Portal-Upload).`
                    );
                    notify('Abgabestatus lokal dokumentiert (kein echter Portal-Versand).', 'success');
                  }}
                  className="w-full py-2 rounded-lg bg-[#231738] text-white dark:bg-[#D4A843] dark:text-[#191224] font-semibold disabled:opacity-45"
                >
                  Abgabe lokal protokollieren
                </button>

                {tender.submittedAt && (
                  <p className="text-[#15803D] dark:text-[#4ADE80] font-semibold flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    Dokumentiert am {tender.submittedAt}
                  </p>
                )}

                {tender.exports.length > 0 && (
                  <div className="pt-3 border-t border-[#EFEBF6] dark:border-[#2D2342] space-y-1">
                    <p className="font-semibold">Export-Verlauf ({tender.exports.length})</p>
                    {tender.exports.slice(0, 5).map((ex) => (
                      <div key={ex.id} className="text-[11px] flex justify-between gap-2 text-[#5A4E6E] dark:text-[#B9AECB]">
                        <span className="truncate">{ex.fileName}</span>
                        <span className="font-mono shrink-0">{ex.timestamp}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
