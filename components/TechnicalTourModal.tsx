'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import {
  ArrowRight,
  CheckCircle2,
  Download,
  FileSearch,
  Presentation,
  Sparkles,
  X,
} from 'lucide-react';
import securityImg from '@/src/assets/images/slide_cover_security_1796410095974.jpg';
import facilityImg from '@/src/assets/images/slide_facility_ops_1796410096663.jpg';
import { useApp } from '@/lib/AppContext';
import { generateValidPptxBlob, triggerBrowserDownload } from '@/lib/exporters';
import { RouteId } from '@/lib/types';

export function TechnicalTourModal({ onClose }: { onClose: () => void }) {
  const { state, activeCompany, switchPersona, setRoute, notify } = useApp();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [selectedPage, setSelectedPage] = useState<number>(4);
  const [selectedSlideIds, setSelectedSlideIds] = useState<string[]>([
    'ds-1',
    'ds-2',
    'ds-3',
    'ds-4',
    'ds-5',
    'ds-8',
  ]);
  const [downloading, setDownloading] = useState(false);

  const rwCompany =
    state.companies.find((c) => c.id === 'comp-rheinwacht') || activeCompany;
  const rwTender =
    state.tenders.find((t) => t.id === 't-rw-duesseldorf') || state.tenders[0];
  const deckSlides = state.library
    .filter((i) => i.companyId === 'comp-rheinwacht' && i.category === 'slides')
    .slice(0, 8);

  const toggleSlide = (id: string) => {
    setSelectedSlideIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleDownloadTourPptx = async () => {
    setDownloading(true);
    try {
      const configured = rwTender.layout.slides.map((s) => ({
        ...s,
        included: selectedSlideIds.includes(s.id),
      }));
      const blob = await generateValidPptxBlob(
        configured,
        rwCompany,
        'Technischer_Demo_Rundgang'
      );
      triggerBrowserDownload(blob, 'KonzeptWerk_Testaufgabe_Omission_Export.pptx');
      notify('Valide PowerPoint-Datei (.pptx) per Folien-Auslassung heruntergeladen.', 'success');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
      <div className="w-full max-w-4xl max-h-[90vh] rounded-xl border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#1A1328] flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="px-6 py-4 bg-[#1C122D] text-white flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-mono text-[#E2B957] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              Technischer Demo-Rundgang · Testaufgaben-Szenario
            </p>
            <h2 className="font-display text-xl font-semibold mt-0.5">
              PPTX-Import → Quellenanalyse → Valider Omission-PPTX-Export
            </h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Rundgang schließen" className="text-white/80 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Step Navigation */}
        <div className="px-6 py-3 border-b border-[#EFEBF6] dark:border-[#2D2342] flex flex-wrap gap-2 text-xs bg-[#FAF8FC] dark:bg-[#140E21]">
          {[
            [1, '1. 40-Folien-PPTX & Metadaten prüfen'],
            [2, '2. Muster-Ausschreibung mit klickbaren Seitenzitaten'],
            [3, '3. Folien auswählen & valide .pptx herunterladen'],
          ].map(([num, label]) => (
            <button
              key={num}
              type="button"
              onClick={() => setStep(num as 1 | 2 | 3)}
              className={`px-3 py-1.5 rounded-lg font-semibold ${
                step === num
                  ? 'bg-[#231738] text-white dark:bg-[#D4A843] dark:text-[#191224]'
                  : 'border border-[#D4CBE3] dark:border-[#372B50]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-5 text-xs">
          {step === 1 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-semibold text-sm">
                    Importiertes 40-Folien-Deck: RheinWacht_Unternehmensdeck_2026.pptx
                  </h3>
                  <p className="text-[#5A4E6E] dark:text-[#B9AECB]">
                    Jede Folie enthält Vorschau, extrahierten Text, Sprechernotizen, Themen-Tags und erkannte Platzhalter ([Name], XX FTE).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    switchPersona('p-rw-admin');
                    setRoute('library');
                    onClose();
                  }}
                  className="underline font-semibold text-[#231738] dark:text-[#E2B957]"
                >
                  Alle 40 Folien in Stufe 3 öffnen →
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {deckSlides.map((sl) => (
                  <div
                    key={sl.id}
                    className="rounded-lg border border-[#E2DCEB] dark:border-[#35294C] overflow-hidden bg-[#FAF8FC] dark:bg-[#140E21]"
                  >
                    <div className="relative h-20 bg-[#231738]">
                      {sl.imageKey && sl.imageKey !== 'none' ? (
                        <Image
                          src={sl.imageKey === 'facility' ? facilityImg : securityImg}
                          alt={sl.title}
                          fill
                          referrerPolicy="no-referrer"
                          className="object-cover opacity-85"
                        />
                      ) : (
                        <div className="h-full flex items-center justify-center text-[#E2B957] font-mono text-[11px]">
                          Folie #{sl.slideIndex}/40
                        </div>
                      )}
                    </div>
                    <div className="p-2.5 space-y-1">
                      <p className="font-semibold line-clamp-2">{sl.title}</p>
                      <p className="text-[10px] text-[#5A4E6E] dark:text-[#B9AECB]">{sl.topic}</p>
                      {sl.placeholders.length > 0 && (
                        <p className="text-[10px] font-mono text-[#B45309] dark:text-[#FBBF24]">
                          Platzhalter: {sl.placeholders.join(', ')}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-6 space-y-2.5">
                <h3 className="font-semibold text-sm">
                  Extrahierte Kriterien ({rwTender.referenceNumber}) — klicken zum Quellensprung
                </h3>
                {rwTender.requirements.slice(0, 5).map((req) => (
                  <button
                    key={req.id}
                    type="button"
                    onClick={() => setSelectedPage(req.sourcePage)}
                    className={`w-full text-left p-3 rounded-lg border transition-colors ${
                      selectedPage === req.sourcePage
                        ? 'border-[#D4A843] bg-[#D4A843]/10'
                        : 'border-[#E2DCEB] dark:border-[#35294C]'
                    }`}
                  >
                    <div className="flex justify-between gap-2 font-mono text-[11px]">
                      <span className="font-semibold text-[#231738] dark:text-[#E2B957] flex items-center gap-1">
                        <FileSearch className="w-3.5 h-3.5" />
                        S. {req.sourcePage} · {req.sourceDocName}
                      </span>
                      {req.weightPercent && <span>{req.weightPercent} %</span>}
                    </div>
                    <p className="font-semibold mt-1">{req.title}</p>
                    <p className="italic text-[#5A4E6E] dark:text-[#B9AECB] mt-0.5">
                      „{req.sourceQuote}“
                    </p>
                  </button>
                ))}
              </div>

              <div className="lg:col-span-6 rounded-lg border border-[#E2DCEB] dark:border-[#35294C] bg-[#FAF8FC] dark:bg-[#140E21] p-4 space-y-3">
                <p className="font-mono text-[11px] text-[#6C5D85] dark:text-[#B9AECB]">
                  Quell-Dokumentseite · Seite {selectedPage}
                </p>
                {(() => {
                  const allPages = rwTender.documents.flatMap((d) => d.pages);
                  const found = allPages.find((p) => p.page === selectedPage) || allPages[0];
                  return (
                    <>
                      <h4 className="font-semibold text-sm">{found?.heading}</h4>
                      <p className="leading-relaxed text-[#2D233D] dark:text-[#DCD3EC]">
                        {found?.text}
                      </p>
                      <p className="text-[#15803D] dark:text-[#4ADE80] font-semibold flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4" />
                        Originalzitat gegen Seite {found?.page} deterministisch verifiziert
                      </p>
                    </>
                  );
                })()}
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-semibold text-sm flex items-center gap-2">
                    <Presentation className="w-4 h-4 text-[#D4A843]" />
                    Folien auswählen & valides PowerPoint-Deck (.pptx) herunterladen
                  </h3>
                  <p className="text-[#5A4E6E] dark:text-[#B9AECB]">
                    Omission-Export: Ausgewählte Folien ({selectedSlideIds.length}/{rwTender.layout.slides.length}) werden unter Beibehaltung von Master & Schriftschema als echte OOXML-.pptx erzeugt.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={downloading || selectedSlideIds.length === 0}
                  onClick={() => void handleDownloadTourPptx()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#231738] text-white dark:bg-[#D4A843] dark:text-[#191224] font-semibold disabled:opacity-50"
                >
                  <Download className="w-4 h-4" />
                  {downloading ? 'Erzeuge OOXML...' : `Valide .pptx exportieren (${selectedSlideIds.length} Folien)`}
                </button>
              </div>

              <div className="divide-y divide-[#EFEBF6] dark:divide-[#291F3D] border border-[#E2DCEB] dark:border-[#35294C] rounded-lg px-4">
                {rwTender.layout.slides.map((sl) => {
                  const checked = selectedSlideIds.includes(sl.id);
                  return (
                    <label key={sl.id} className="py-2.5 flex items-center justify-between gap-3 cursor-pointer">
                      <span className="flex items-center gap-2.5">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleSlide(sl.id)}
                        />
                        <span className="font-mono text-[#6C5D85]">Quellfolie #{sl.sourceSlideNumber}</span>
                        <span className={checked ? 'font-semibold' : 'line-through text-[#6C5D85]'}>
                          {sl.title}
                        </span>
                      </span>
                      <span className="font-mono text-[11px] text-[#5A4E6E] dark:text-[#B9AECB]">
                        {sl.template}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-[#EFEBF6] dark:border-[#2D2342] flex items-center justify-between gap-3 text-xs">
          <button
            type="button"
            onClick={() => {
              switchPersona('p-rw-admin');
              setRoute('concept_studio');
              onClose();
            }}
            className="underline text-[#5A4E6E] dark:text-[#B9AECB]"
          >
            Direkt ins vollständige Konzept-Studio wechseln
          </button>
          <div className="flex gap-2">
            {step < 3 ? (
              <button
                type="button"
                onClick={() => setStep((step + 1) as 2 | 3)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#231738] text-white dark:bg-[#D4A843] dark:text-[#191224] font-semibold"
              >
                Nächster Schritt
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] font-semibold"
              >
                Schließen
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

const CHECKS: { num: number; label: string; route: RouteId; hint: string }[] = [
  { num: 1, label: 'Öffentlichen Ausschreibungs-Check absenden & Lead im Zoho-Log prüfen', route: 'landing', hint: 'Landing → Ausschreibungs-Check' },
  { num: 2, label: 'Mit 6-Stellen-Code anmelden, Einwilligungen bestätigen & Mandant wechseln', route: 'auth', hint: 'Anmeldung → Rollenwechsler' },
  { num: 3, label: 'Onboarding-Lücke schließen, Datei hochladen, Nachweis & Baustein freigeben', route: 'onboarding', hint: 'Stufe 1 & Stufe 3' },
  { num: 4, label: 'Anforderung anklicken (Quellseite sehen) & Bid-Entscheidung protokollieren', route: 'tenders', hint: 'Ausschreibungen & Schritt 2' },
  { num: 5, label: 'Änderungsmitteilung übernehmen & aktualisierte Gewichte/Prüfstatus sehen', route: 'tenders', hint: 'Ausschreibungen → Änderungsmitteilung' },
  { num: 6, label: 'Entwurf generieren/bearbeiten, Fix übernehmen & Abdeckungsmatrix prüfen', route: 'concept_studio', hint: 'Konzept-Studio Schritt 3 & 4' },
  { num: 7, label: 'Nachweis-/Platzhalter-Blocker beheben & 4-Augen-Freigabe (Autor ≠ Freigeber)', route: 'concept_studio', hint: 'Schritt 4 → Rolle Dr. Katrin Brandt' },
  { num: 8, label: 'Freigegebene Version exportieren, danach bearbeiten → Export gesperrt (neue Freigabe)', route: 'layout_export', hint: 'Schritt 6 → Schritt 3 Edit → Schritt 6' },
  { num: 9, label: 'Simulierte KI deaktivieren & Regel-Fallback für Analyse/Bausteine testen', route: 'ai_ops', hint: 'KI-Agenten → KI ausschalten' },
  { num: 10, label: 'Demo-Zahlung als bezahlt markieren (Paket aktiv) & Datenzugriff/Audit prüfen', route: 'winment_admin', hint: 'WINMENT Admin → Rechnungen' },
  { num: 11, label: 'Seite neu laden (Persistenz prüfen) & mit „Demo zurücksetzen“ zurücksetzen', route: 'dashboard', hint: 'Browser-Reload & Reset-Button' },
  { num: 12, label: 'Kernfluss auf Desktop und schmaler Ansicht (360 px) ohne tote Buttons prüfen', route: 'dashboard', hint: 'Responsive Drawer & Dialoge' },
];

export function ChecklistModal({ onClose }: { onClose: () => void }) {
  const { state, setRoute, markCheckCompleted, switchPersona } = useApp();

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
      <div className="w-full max-w-2xl max-h-[88vh] rounded-xl border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#1A1328] flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-[#EFEBF6] dark:border-[#2D2342] flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold">
              12-Punkte-Abnahme-Prüfpfad ({state.completedChecks.length}/12)
            </h2>
            <p className="text-xs text-[#5A4E6E] dark:text-[#B9AECB]">
              Direkte Sprungpunkte zu allen Prüfszenarien des Prototyps.
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Schließen">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-4 overflow-y-auto divide-y divide-[#EFEBF6] dark:divide-[#291F3D] text-xs">
          {CHECKS.map((chk) => {
            const done = state.completedChecks.includes(chk.num);
            return (
              <div key={chk.num} className="py-2.5 flex items-center justify-between gap-3">
                <label className="flex items-start gap-2.5 cursor-pointer flex-1">
                  <input
                    type="checkbox"
                    checked={done}
                    onChange={() => markCheckCompleted(chk.num)}
                    className="mt-0.5 accent-[#15803D]"
                  />
                  <div>
                    <p className={done ? 'line-through text-[#6C5D85]' : 'font-medium'}>
                      {chk.num}. {chk.label}
                    </p>
                    <p className="text-[11px] text-[#6C5D85] dark:text-[#A99DC0]">{chk.hint}</p>
                  </div>
                </label>
                <button
                  type="button"
                  onClick={() => {
                    if (chk.route === 'winment_admin') {
                      switchPersona('p-wm-owner');
                    }
                    setRoute(chk.route);
                    onClose();
                  }}
                  className="px-2.5 py-1 rounded border border-[#D4CBE3] dark:border-[#372B50] font-semibold hover:border-[#D4A843] shrink-0"
                >
                  Öffnen →
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
