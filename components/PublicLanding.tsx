'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  FileUp,
  MapPin,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Sun,
  Moon,
} from 'lucide-react';
import heroWorkspaceImg from '@/src/assets/images/hero_tender_workspace_1796410095290.jpg';
import { useApp } from '@/lib/AppContext';
import { t } from '@/lib/i18n';
import { Language } from '@/lib/types';

export default function PublicLanding({ onOpenTour }: { onOpenTour: () => void }) {
  const {
    state,
    setRoute,
    setLanguage,
    setTheme,
    switchPersona,
    addZohoLog,
    addDemoEmail,
    logAudit,
    markCheckCompleted,
    notify,
    resetDemo,
  } = useApp();
  const tr = t(state.language);

  // Entry point 1: Free tender check
  const [checkFile, setCheckFile] = useState<string>('LV_Stadt_Muenchen_Objektschutz_Muster.pdf');
  const [checkEmail, setCheckEmail] = useState('');
  const [checkConsent, setCheckConsent] = useState(false);
  const [checkError, setCheckError] = useState('');
  const [checkLoading, setCheckLoading] = useState(false);
  const [checkResult, setCheckResult] = useState<null | {
    fileName: string;
    criteria: { name: string; weight: string; page: number }[];
    risks: string[];
    zohoRef: string;
  }>(null);

  // Entry point 2: Region exclusivity check
  const industries = Array.from(new Set(state.regionExclusivity.map((r) => r.industry)));
  const cities = Array.from(new Set(state.regionExclusivity.map((r) => r.city)));
  const [selIndustry, setSelIndustry] = useState(industries[0] || 'Sicherheitsdienste');
  const [selCity, setSelCity] = useState(cities[0] || 'Köln');
  const [regionResult, setRegionResult] = useState<null | {
    status: 'verfügbar' | 'reserviert' | 'vergeben';
    holder?: string;
    industry: string;
    city: string;
  }>(null);

  // Entry point 3: Book 15-minute call
  const [bookingName, setBookingName] = useState('');
  const [bookingCompany, setBookingCompany] = useState('');
  const [bookingEmail, setBookingEmail] = useState('');
  const [bookingDate, setBookingDate] = useState('2026-12-10');
  const [bookingSlot, setBookingSlot] = useState('10:30 CET');
  const [bookingError, setBookingError] = useState('');
  const [bookingConfirmed, setBookingConfirmed] = useState<null | {
    ref: string;
    date: string;
    slot: string;
    email: string;
  }>(null);

  const handleFreeTenderCheck = (e: React.FormEvent) => {
    e.preventDefault();
    setCheckError('');
    if (!checkEmail.includes('@') || !checkEmail.includes('.')) {
      setCheckError('Bitte geben Sie eine gültige geschäftliche E-Mail-Adresse ein.');
      return;
    }
    if (!checkConsent) {
      setCheckError('Bitte bestätigen Sie die Einwilligung zur lokalen Demo-Auswertung.');
      return;
    }
    setCheckLoading(true);
    setTimeout(() => {
      const ref = `CRM-LEAD-${Math.floor(1000 + Math.random() * 9000)}`;
      setCheckResult({
        fileName: checkFile || 'Hochgeladene_Ausschreibung.pdf',
        criteria: [
          { name: 'Einsatz- und Personalplanung (§34a / Schichtmodell)', weight: '35 %', page: 4 },
          { name: 'Qualitätsmanagement & Kontrollen (ISO 9001:2015)', weight: '25 %', page: 8 },
          { name: '30-Tage-Mobilisierung & Ausfallkonzept (< 60 Min.)', weight: '25 %', page: 6 },
          { name: 'Schulung & Deeskalation im Publikumsverkehr', weight: '15 %', page: 9 },
        ],
        risks: [
          'Seitenbegrenzung auf 20 DIN-A4-Seiten inklusive Deckblatt (S. 10) — Überschreitung führt zu Punktabzug.',
          'Tariftreue- und Betriebshaftpflichtnachweis (mind. 5 Mio. €) müssen vor Ablaufdatum gültig sein (S. 8).',
          'Kurze Bieterfragenfrist: offene Fragen zur Personalunion in Los 2 rechtzeitig klären.',
        ],
        zohoRef: ref,
      });
      addZohoLog({
        system: 'Zoho CRM',
        action: 'Lead aus Kostenlosem Ausschreibungs-Check erfasst',
        status: 'synced',
        payloadPreview: {
          leadId: ref,
          email: checkEmail,
          source: 'Öffentlicher Ausschreibungs-Check',
          fileNameOnly: checkFile,
          status: 'Neu (Demo-Lead)',
          containsTenderContent: false,
        },
      });
      addDemoEmail({
        to: checkEmail,
        subject: 'Ihre Kurzanalyse — Kostenloser Ausschreibungs-Check (Demo)',
        body: `Vielen Dank für Ihren Test mit "${checkFile}". Es wurden 4 gewichtete Zuschlagskriterien und 3 formale Risiken erkannt. (Simulierte Demo-E-Mail im lokalen Postfach.)`,
      });
      logAudit(
        'Einwilligung',
        'Öffentlicher Ausschreibungs-Check durchgeführt',
        `Lead ${ref} (${checkEmail}) mit Einwilligung im simulierten Zoho-CRM-Protokoll gespeichert.`,
        'platform'
      );
      markCheckCompleted(1);
      setCheckLoading(false);
      notify('Kurzanalyse erstellt und Lead im simulierten Zoho-Protokoll gespeichert.', 'success');
    }, 550);
  };

  const handleRegionCheck = (e: React.FormEvent) => {
    e.preventDefault();
    const match = state.regionExclusivity.find(
      (r) => r.industry === selIndustry && r.city === selCity
    );
    if (match) {
      setRegionResult({
        status: match.status,
        holder: match.holderCompany,
        industry: selIndustry,
        city: selCity,
      });
    } else {
      setRegionResult({
        status: 'verfügbar',
        industry: selIndustry,
        city: selCity,
      });
    }
  };

  const handleBooking = (e: React.FormEvent) => {
    e.preventDefault();
    setBookingError('');
    if (!bookingName.trim() || !bookingEmail.includes('@')) {
      setBookingError('Bitte Namen und gültige E-Mail-Adresse angeben.');
      return;
    }
    const ref = `ZB-${Math.floor(1000 + Math.random() * 9000)}`;
    setBookingConfirmed({ ref, date: bookingDate, slot: bookingSlot, email: bookingEmail });
    addZohoLog({
      system: 'Zoho Bookings',
      action: '15-Minuten-Erstgespräch gebucht (Demo)',
      status: 'synced',
      payloadPreview: {
        bookingRef: ref,
        contact: bookingName,
        company: bookingCompany || 'Interessent',
        email: bookingEmail,
        date: bookingDate,
        slot: bookingSlot,
        status: 'Bestätigt',
      },
    });
    addDemoEmail({
      to: bookingEmail,
      subject: `Terminbestätigung 15-Minuten-Gespräch (${bookingDate}, ${bookingSlot})`,
      body: `Ihr unverbindliches 15-Minuten-Gespräch (${ref}) ist für den ${bookingDate} um ${bookingSlot} vorgemerkt. (Simulierter Zoho-Bookings-Eintrag.)`,
    });
    logAudit(
      'System',
      '15-Minuten-Termin im Demo-Modus gebucht',
      `Buchung ${ref} für ${bookingName} (${bookingDate}, ${bookingSlot}).`,
      'platform'
    );
    notify(`Demo-Buchung ${ref} im Zoho-Bookings-Protokoll hinterlegt.`, 'success');
  };

  return (
    <div className="min-h-screen bg-[#F7F5FA] text-[#191224] dark:bg-[#100B19] dark:text-[#F4F1FA]">
      {/* Top Bar Contract: 3 clean zones separated by gap-8 */}
      <header className="sticky top-0 z-30 border-b border-[#E2DCEB] dark:border-[#2D2342] bg-white/95 dark:bg-[#150E22]/95 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="font-display text-xl font-semibold tracking-tight text-[#1C122D] dark:text-[#F4F1FA] whitespace-nowrap shrink-0"
          >
            KonzeptWerk
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#4D4160] dark:text-[#C8BED8]">
            <a href="#leistungen" className="hover:text-[#1C122D] dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Leistungen
            </a>
            <a href="#ausschreibungs-check" className="hover:text-[#1C122D] dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Ausschreibungs-Check
            </a>
            <a href="#regionen" className="hover:text-[#1C122D] dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Regions-Check
            </a>
            <a href="#termin" className="hover:text-[#1C122D] dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              15-Min.-Termin
            </a>
          </nav>

          <button
            type="button"
            onClick={() => setRoute('auth')}
            className="px-4 py-2 text-sm font-semibold rounded-lg bg-[#231738] text-white hover:bg-[#332252] dark:bg-[#D4A843] dark:text-[#191224] dark:hover:bg-[#E2B957] transition-colors whitespace-nowrap shrink-0"
          >
            {tr.actions.signIn}
          </button>
        </div>
      </header>

      {/* Discreet Demo Bar directly below header for reviewer instant access */}
      <div className="border-b border-[#E2DCEB] dark:border-[#2D2342] bg-[#EFEBF6] dark:bg-[#1A1328]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-3 text-[#4D4160] dark:text-[#C8BED8]">
            <span className="font-semibold text-[#1C122D] dark:text-[#E2B957]">{tr.demoMode}</span>
            <span aria-hidden="true">·</span>
            <span>Lokaler Browser-Prototyp ohne Live-Backend</span>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={onOpenTour}
              className="font-semibold underline underline-offset-2 text-[#231738] dark:text-[#E2B957] hover:opacity-80 whitespace-nowrap"
            >
              {tr.actions.tour} starten
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center rounded-md border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E] p-0.5">
              {(['de', 'en', 'ru', 'ua'] as Language[]).map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => setLanguage(lang)}
                  className={`px-2 py-1 text-xs font-medium rounded transition-colors ${
                    state.language === lang
                      ? 'bg-[#231738] text-white dark:bg-[#D4A843] dark:text-[#191224]'
                      : 'text-[#5A4E6E] dark:text-[#B9AECB] hover:text-[#191224]'
                  }`}
                >
                  {lang.toUpperCase()}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setTheme(state.theme === 'dark' ? 'light' : 'dark')}
              aria-label="Designmodus wechseln"
              className="p-1.5 rounded-md border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E] text-[#231738] dark:text-[#E2B957]"
            >
              {state.theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => void resetDemo()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E] text-[#4D4160] dark:text-[#D7CFE5] hover:bg-[#F7F5FA] dark:hover:bg-[#231738] whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {tr.resetDemo}
            </button>
          </div>
        </div>
      </div>

      {/* Hero Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-between">
            <div>
              <p className="text-xs font-medium text-[#6C5D85] dark:text-[#C5B8DA] mb-3">
                Für den deutschen Mittelstand · VgV & UVgO · Nachweisgestützt
              </p>
              <h1 className="font-display text-4xl sm:text-5xl font-semibold tracking-tight text-[#191224] dark:text-white leading-[1.12] max-w-2xl">
                Öffentliche Ausschreibungen strukturiert prüfen und mit geprüften Konzepten gewinnen.
              </h1>
              <p className="mt-5 text-base sm:text-lg text-[#4D4160] dark:text-[#C8BED8] leading-relaxed max-w-xl">
                Unternehmensprofil und freigegebene Text- und Folienbausteine einmal aufbauen — und für jede neue Ausschreibung in sechs nachvollziehbaren Schritten von der Analyse bis zur Vier-Augen-Freigabe und Abgabe nutzen.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => switchPersona('p-rw-admin')}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[#231738] text-white font-semibold text-sm hover:bg-[#322150] dark:bg-[#D4A843] dark:text-[#191224] dark:hover:bg-[#E2B957] transition-colors whitespace-nowrap"
                >
                  Arbeitsbereich direkt öffnen (RheinWacht)
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onOpenTour}
                  className="inline-flex items-center gap-2 px-4 py-3 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#1A1328] text-sm font-semibold text-[#231738] dark:text-[#F4F1FA] hover:bg-[#EFEBF6] dark:hover:bg-[#241A38] transition-colors whitespace-nowrap"
                >
                  <Sparkles className="w-4 h-4 text-[#D4A843]" />
                  {tr.actions.tour}
                </button>
              </div>
            </div>

            {/* Quick Demo Persona Entry Strip */}
            <div className="mt-10 pt-6 border-t border-[#E2DCEB] dark:border-[#2D2342]">
              <p className="text-xs font-semibold text-[#5A4E6E] dark:text-[#B9AECB] mb-2.5">
                Schnellzugang nach Demo-Rolle (2 Mandanten + WINMENT Betrieb):
              </p>
              <div className="flex flex-wrap gap-2">
                {state.personas.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => switchPersona(p.id)}
                    className="px-3 py-1.5 text-xs font-medium rounded-md border border-[#DCD4E8] dark:border-[#35294C] bg-white dark:bg-[#1A1328] text-[#231738] dark:text-[#E7E0F2] hover:border-[#D4A843] transition-colors whitespace-nowrap"
                  >
                    {p.name} ({p.role.replace('_', ' ')})
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 relative min-h-[300px] lg:min-h-[460px] rounded-xl overflow-hidden border border-[#E2DCEB] dark:border-[#2D2342] bg-[#231738]">
            <Image
              src={heroWorkspaceImg}
              alt="Deutsches Vergabeteam bei der Strukturierung eines Angebotskonzepts"
              fill
              priority
              referrerPolicy="no-referrer"
              className="object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#191224]/85 via-[#191224]/25 to-transparent" />
            <div className="absolute bottom-5 left-5 right-5 text-white">
              <p className="text-xs font-mono tabular-nums text-[#E2B957]">
                Muster-Ausschreibung DUS-2026-0418 · 4 gewichtete Kriterien · 40-Folien-Deck
              </p>
              <p className="mt-1 text-sm font-medium text-white/95">
                Jede extrahierte Anforderung verweist direkt auf Seite und Originalzitat. Keine ungeprüften Aussagen im Export.
              </p>
            </div>
          </div>
        </div>

        {/* Full-width 4-column proof strip below hero split */}
        <div id="leistungen" className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 border-t border-[#E2DCEB] dark:border-[#2D2342] pt-8">
          <div>
            <p className="font-mono text-2xl font-semibold tabular-nums text-[#231738] dark:text-[#E2B957]">5 Stufen</p>
            <p className="mt-1 text-sm font-semibold">Von Onboarding bis Abgabe</p>
            <p className="mt-1 text-xs text-[#5A4E6E] dark:text-[#B9AECB]">
              Einmaliges Unternehmensprofil & Bibliothek, danach wiederholbarer 6-Schritte-Prozess pro Vergabe.
            </p>
          </div>
          <div>
            <p className="font-mono text-2xl font-semibold tabular-nums text-[#231738] dark:text-[#E2B957]">100 %</p>
            <p className="mt-1 text-sm font-semibold">Quellen- & Nachweispflicht</p>
            <p className="mt-1 text-xs text-[#5A4E6E] dark:text-[#B9AECB]">
              Whitelist für DIN/ISO-Zertifikate mit 60-Tage-Fristwarnung und direktem Seitenzitat pro Kriterium.
            </p>
          </div>
          <div>
            <p className="font-mono text-2xl font-semibold tabular-nums text-[#231738] dark:text-[#E2B957]">4 Augen</p>
            <p className="mt-1 text-sm font-semibold">Menschliche Freigabe</p>
            <p className="mt-1 text-xs text-[#5A4E6E] dark:text-[#B9AECB]">
              Autor kann eigene Entwürfe nicht selbst freigeben; Änderungen nach Freigabe sperren den Endexport.
            </p>
          </div>
          <div>
            <p className="font-mono text-2xl font-semibold tabular-nums text-[#231738] dark:text-[#E2B957]">DOCX / PPTX</p>
            <p className="mt-1 text-sm font-semibold">Echte Office- & PDF-Exports</p>
            <p className="mt-1 text-xs text-[#5A4E6E] dark:text-[#B9AECB]">
              Valide Office-Dateien, Original-Deck-Export per Folienauswahl und zweisprachige Ansicht (DE/EN/RU/UA).
            </p>
          </div>
        </div>
      </section>

      {/* Three Working Interactive Entry Points */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16 space-y-10">
        {/* 1. Free Tender Check */}
        <div
          id="ausschreibungs-check"
          className="rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-6 lg:p-8"
        >
          <div className="flex flex-wrap items-start justify-between gap-4 pb-6 border-b border-[#EFEBF6] dark:border-[#2D2342]">
            <div>
              <p className="text-xs font-medium text-[#6C5D85] dark:text-[#C5B8DA]">01. Sofort-Prüfung (Demo)</p>
              <h2 className="font-display text-2xl font-semibold mt-1">Kostenloser Ausschreibungs-Check</h2>
              <p className="text-sm text-[#5A4E6E] dark:text-[#B9AECB] mt-1 max-w-2xl">
                Laden Sie ein Leistungsverzeichnis (PDF) hoch. Sie erhalten eine Beispiel-Kurzanalyse mit erkannten Bewertungskriterien und formalen Risiken. Der Demo-Lead wird im simulierten Zoho-CRM-Protokoll verzeichnet.
              </p>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-8">
            <form onSubmit={handleFreeTenderCheck} className="lg:col-span-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold mb-1.5">Ausschreibungs-PDF auswählen</label>
                <label className="flex items-center gap-3 px-4 py-3 rounded-lg border border-dashed border-[#B7A9CE] dark:border-[#493A68] bg-[#F7F5FA] dark:bg-[#120C1E] cursor-pointer hover:border-[#D4A843]">
                  <FileUp className="w-4 h-4 text-[#231738] dark:text-[#E2B957] shrink-0" />
                  <span className="text-sm truncate">{checkFile}</span>
                  <input
                    type="file"
                    accept=".pdf"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) setCheckFile(f.name);
                    }}
                  />
                </label>
              </div>
              <div>
                <label htmlFor="check-email" className="block text-xs font-semibold mb-1.5">
                  Geschäftliche E-Mail-Adresse
                </label>
                <input
                  id="check-email"
                  type="email"
                  value={checkEmail}
                  onChange={(e) => setCheckEmail(e.target.value)}
                  placeholder="name@unternehmen-demo.de"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E] text-sm"
                />
              </div>
              <label className="flex items-start gap-2.5 text-xs text-[#5A4E6E] dark:text-[#B9AECB] cursor-pointer">
                <input
                  type="checkbox"
                  checked={checkConsent}
                  onChange={(e) => setCheckConsent(e.target.checked)}
                  className="mt-0.5 accent-[#231738]"
                />
                <span>
                  Ich willige ein, dass meine Angaben lokal im Browser-Prototyp verarbeitet und als simulierter Lead protokolliert werden (keine echte Übertragung).
                </span>
              </label>

              {checkError && (
                <p className="text-xs font-medium text-[#B91C1C] dark:text-[#F87171]">{checkError}</p>
              )}

              <button
                type="submit"
                disabled={checkLoading}
                className="w-full sm:w-auto px-5 py-2.5 rounded-lg bg-[#231738] text-white dark:bg-[#D4A843] dark:text-[#191224] text-sm font-semibold hover:opacity-90 disabled:opacity-60 transition-opacity"
              >
                {checkLoading ? 'Analysiere Dokument...' : 'Kurzanalyse starten'}
              </button>
            </form>

            <div className="lg:col-span-7">
              {!checkResult ? (
                <div className="h-full rounded-lg border border-[#EFEBF6] dark:border-[#2D2342] bg-[#FAF8FC] dark:bg-[#140E21] p-6 flex flex-col justify-center">
                  <p className="text-sm font-semibold">Vorschau des Analyse-Ergebnisses</p>
                  <p className="text-xs text-[#5A4E6E] dark:text-[#B9AECB] mt-2 leading-relaxed">
                    Nach dem Absenden zeigt der Check exemplarische Zuschlagskriterien mit Seitenzahlen, drei typische Ausschlussrisiken und protokolliert den Lead im simulierten Zoho-CRM-Log (einsehbar im WINMENT-Adminbereich).
                  </p>
                </div>
              ) : (
                <div className="rounded-lg border border-[#D4CBE3] dark:border-[#3A2E52] bg-[#FAF8FC] dark:bg-[#140E21] p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2DCEB] dark:border-[#2D2342] pb-3">
                    <div className="flex items-center gap-2 text-sm font-semibold text-[#15803D] dark:text-[#4ADE80]">
                      <CheckCircle2 className="w-4 h-4" />
                      Demo-Analyse abgeschlossen: {checkResult.fileName}
                    </div>
                    <span className="font-mono text-xs text-[#5A4E6E] dark:text-[#B9AECB]">
                      Zoho-Lead: {checkResult.zohoRef}
                    </span>
                  </div>

                  <div>
                    <p className="text-xs font-semibold mb-2">Erkannte Beispiel-Kriterien</p>
                    <div className="divide-y divide-[#EAE4F3] dark:divide-[#291F3D] text-xs">
                      {checkResult.criteria.map((c, idx) => (
                        <div key={idx} className="py-1.5 flex items-center justify-between gap-4">
                          <span>{c.name}</span>
                          <span className="font-mono tabular-nums text-[#5A4E6E] dark:text-[#C5B8DA] shrink-0">
                            {c.weight} · S. {c.page}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="text-xs font-semibold mb-1.5 text-[#B45309] dark:text-[#FBBF24]">
                      Erkannte Risiken & Frist-Hinweise
                    </p>
                    <ul className="space-y-1 text-xs text-[#4D4160] dark:text-[#C8BED8] list-disc pl-4">
                      {checkResult.risks.map((r, i) => (
                        <li key={i}>{r}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 2. Region Exclusivity Check + 3. Book 15-Minute Call */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Region Exclusivity */}
          <div
            id="regionen"
            className="rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-6"
          >
            <p className="text-xs font-medium text-[#6C5D85] dark:text-[#C5B8DA]">02. Gebietsschutz</p>
            <h2 className="font-display text-2xl font-semibold mt-1">Regions-Exklusivitätsprüfung</h2>
            <p className="text-sm text-[#5A4E6E] dark:text-[#B9AECB] mt-1">
              Prüfen Sie anhand der hinterlegten Bestandsdaten, ob Ihre Branche in Ihrer Zielstadt noch exklusiv verfügbar ist.
            </p>

            <form onSubmit={handleRegionCheck} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="reg-ind" className="block text-xs font-semibold mb-1">Branche</label>
                  <select
                    id="reg-ind"
                    value={selIndustry}
                    onChange={(e) => setSelIndustry(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E] text-sm"
                  >
                    {industries.map((ind) => (
                      <option key={ind} value={ind}>{ind}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="reg-city" className="block text-xs font-semibold mb-1">Stadt / Region</label>
                  <select
                    id="reg-city"
                    value={selCity}
                    onChange={(e) => setSelCity(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E] text-sm"
                  >
                    {cities.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#231738] text-white dark:bg-[#D4A843] dark:text-[#191224] text-sm font-semibold"
              >
                <MapPin className="w-4 h-4" />
                Verfügbarkeit prüfen
              </button>
            </form>

            {regionResult && (
              <div className="mt-5 p-4 rounded-lg border border-[#E2DCEB] dark:border-[#35294C] bg-[#FAF8FC] dark:bg-[#140E21] text-sm">
                <p className="font-semibold">
                  {regionResult.industry} · {regionResult.city}:{' '}
                  <span
                    className={
                      regionResult.status === 'verfügbar'
                        ? 'text-[#15803D] dark:text-[#4ADE80]'
                        : regionResult.status === 'reserviert'
                          ? 'text-[#B45309] dark:text-[#FBBF24]'
                          : 'text-[#B91C1C] dark:text-[#F87171]'
                    }
                  >
                    {regionResult.status === 'verfügbar'
                      ? 'Verfügbar'
                      : regionResult.status === 'reserviert'
                        ? 'Reserviert (Testphase)'
                        : 'Bereits vergeben'}
                  </span>
                </p>
                <p className="text-xs text-[#5A4E6E] dark:text-[#B9AECB] mt-1">
                  {regionResult.status === 'verfügbar'
                    ? 'Für diese Kombination ist aktuell kein Exklusivmandat vergeben. Reservierung im Erstgespräch möglich.'
                    : `Status laut Demo-Verzeichnis: ${regionResult.status}. Zur Wahrung des Interessenskonfliktschutzes wird pro Stadt & Branche nur ein Managed-Service-Kunde betreut.`}
                </p>
              </div>
            )}
          </div>

          {/* 15-Minute Call Booking */}
          <div
            id="termin"
            className="rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-6"
          >
            <p className="text-xs font-medium text-[#6C5D85] dark:text-[#C5B8DA]">03. Persönliche Vorstellung</p>
            <h2 className="font-display text-2xl font-semibold mt-1">15-Minuten-Termin buchen</h2>
            <p className="text-sm text-[#5A4E6E] dark:text-[#B9AECB] mt-1">
              Wählen Sie einen Demo-Termin. Die Bestätigung erzeugt einen simulierten Zoho-Bookings-Eintrag und eine Nachricht im Demo-Postfach.
            </p>

            <form onSubmit={handleBooking} className="mt-5 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={bookingName}
                  onChange={(e) => setBookingName(e.target.value)}
                  placeholder="Ihr Name *"
                  className="px-3 py-2 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E] text-sm"
                />
                <input
                  type="text"
                  value={bookingCompany}
                  onChange={(e) => setBookingCompany(e.target.value)}
                  placeholder="Unternehmen"
                  className="px-3 py-2 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E] text-sm"
                />
              </div>
              <input
                type="email"
                value={bookingEmail}
                onChange={(e) => setBookingEmail(e.target.value)}
                placeholder="Geschäftliche E-Mail *"
                className="w-full px-3 py-2 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E] text-sm"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="date"
                  value={bookingDate}
                  onChange={(e) => setBookingDate(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E] text-sm font-mono"
                />
                <select
                  value={bookingSlot}
                  onChange={(e) => setBookingSlot(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E] text-sm"
                >
                  <option value="09:00 CET">09:00 CET (15 Min.)</option>
                  <option value="10:30 CET">10:30 CET (15 Min.)</option>
                  <option value="14:00 CET">14:00 CET (15 Min.)</option>
                  <option value="16:15 CET">16:15 CET (15 Min.)</option>
                </select>
              </div>
              {bookingError && <p className="text-xs text-[#B91C1C] dark:text-[#F87171]">{bookingError}</p>}
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#231738] text-white dark:bg-[#D4A843] dark:text-[#191224] text-sm font-semibold"
              >
                <Calendar className="w-4 h-4" />
                Termin verbindlich vormerken (Demo)
              </button>
            </form>

            {bookingConfirmed && (
              <div className="mt-4 p-4 rounded-lg border border-[#15803D]/30 bg-[#15803D]/5 text-xs space-y-1">
                <p className="font-semibold text-[#15803D] dark:text-[#4ADE80] flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4" />
                  Simulierter Zoho-Bookings-Eintrag bestätigt ({bookingConfirmed.ref})
                </p>
                <p className="text-[#4D4160] dark:text-[#C8BED8]">
                  Termin: <span className="font-mono">{bookingConfirmed.date} · {bookingConfirmed.slot}</span> — Bestätigung liegt im Demo-Postfach für {bookingConfirmed.email}.
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#150E22]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-wrap items-center justify-between gap-4 text-xs text-[#5A4E6E] dark:text-[#B9AECB]">
          <span>KonzeptWerk · Interaktiver Frontend-Prototyp (Demo-Modus, rein fiktive Musterdaten)</span>
          <div className="flex items-center gap-4">
            <button type="button" onClick={() => setRoute('auth')} className="hover:underline">
              Passwortlose Anmeldung
            </button>
            <button type="button" onClick={onOpenTour} className="hover:underline">
              Technischer Demo-Rundgang
            </button>
            <button type="button" onClick={() => void resetDemo()} className="hover:underline">
              Demo zurücksetzen
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
