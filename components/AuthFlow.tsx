'use client';

import React, { useState } from 'react';
import { ArrowLeft, CheckCircle2, KeyRound, Mail, ShieldAlert } from 'lucide-react';
import { useApp } from '@/lib/AppContext';

export default function AuthFlow() {
  const {
    state,
    updateState,
    setRoute,
    addDemoEmail,
    logAudit,
    markCheckCompleted,
    notify,
  } = useApp();

  const [selectedPersonaId, setSelectedPersonaId] = useState(state.activePersonaId);
  const [step, setStep] = useState<'email' | 'code' | 'staff2fa' | 'consent'>('email');
  const [generatedCode, setGeneratedCode] = useState('482916');
  const [enteredCode, setEnteredCode] = useState('');
  const [staffPin, setStaffPin] = useState('');
  const [error, setError] = useState('');

  // First-login consent checkboxes & one-time referral source
  const [consentTerms, setConsentTerms] = useState(true);
  const [consentDpa, setConsentDpa] = useState(true);
  const [consentAi, setConsentAi] = useState(true);
  const [referralSource, setReferralSource] = useState('Empfehlung Branchenverband');

  const chosenPersona =
    state.personas.find((p) => p.id === selectedPersonaId) || state.personas[0];
  const isStaff =
    chosenPersona.role === 'winment_moderator' || chosenPersona.role === 'winment_owner';

  const handleRequestCode = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const newCode = String(Math.floor(100000 + Math.random() * 899999));
    setGeneratedCode(newCode);
    setEnteredCode('');
    addDemoEmail({
      to: chosenPersona.email,
      subject: `Ihr 6-stelliger Einmalcode: ${newCode}`,
      body: `Passwortloser Demo-Login für ${chosenPersona.name} (${chosenPersona.title}). Code: ${newCode}. Es wurde keine echte E-Mail versendet.`,
      code: newCode,
    });
    notify(`Demo-Code ${newCode} im lokalen Demo-Postfach zugestellt.`, 'info');
    setStep('code');
  };

  const handleVerifyCode = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (enteredCode.trim() !== generatedCode) {
      setError(`Ungültiger Code. Erwarteter Demo-Code aus dem Postfach: ${generatedCode}`);
      return;
    }
    if (isStaff) {
      setStep('staff2fa');
    } else {
      setStep('consent');
    }
  };

  const handleVerifyStaff2fa = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (staffPin.trim() !== '7742') {
      setError('Bitte den simulierten WINMENT-Hardware-Token-Code 7742 eingeben.');
      return;
    }
    setStep('consent');
  };

  const handleCompleteLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!consentTerms || !consentDpa || !consentAi) {
      setError('Alle drei Pflicht-Einwilligungen müssen bestätigt werden.');
      return;
    }
    const isoNow = `${state.demoDate}T${new Date().toTimeString().slice(0, 8)}Z`;
    const nextCompanyId = chosenPersona.companyId ?? state.activeCompanyId;
    const nextTender = state.tenders.find((t) => t.companyId === nextCompanyId);

    updateState((prev) => ({
      ...prev,
      isAuthenticated: true,
      activePersonaId: chosenPersona.id,
      activeCompanyId: nextCompanyId,
      activeTenderId: nextTender?.id || prev.activeTenderId,
      route: isStaff ? 'winment_admin' : 'dashboard',
      personas: prev.personas.map((p) =>
        p.id === chosenPersona.id
          ? {
              ...p,
              consentsAccepted: true,
              twoFactorVerified: isStaff ? true : p.twoFactorVerified,
              consentTimestamps: {
                terms: isoNow,
                dpa: isoNow,
                aiNotice: isoNow,
              },
              referralSource: p.referralSource || referralSource,
            }
          : p
      ),
    }));

    logAudit(
      'Einwilligung',
      'Passwortloser Login & Einwilligungen erfasst',
      `${chosenPersona.name} (${chosenPersona.role}) angemeldet. Zeitstempel AGB/AVV/KI-Hinweis: ${isoNow}.`,
      nextCompanyId
    );
    markCheckCompleted(2);
    notify(`Angemeldet als ${chosenPersona.name}.`, 'success');
  };

  return (
    <div className="min-h-screen bg-[#F7F5FA] dark:bg-[#100B19] flex flex-col justify-center items-center px-4 py-10">
      <div className="w-full max-w-lg rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-6 sm:p-8">
        <div className="flex items-center justify-between mb-6">
          <button
            type="button"
            onClick={() => setRoute('landing')}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5A4E6E] dark:text-[#B9AECB] hover:text-[#191224] dark:hover:text-white"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Zurück zur Startseite
          </button>
          <span className="font-display text-base font-semibold">KonzeptWerk</span>
        </div>

        <h1 className="font-display text-2xl font-semibold">Passwortlose Anmeldung</h1>
        <p className="text-xs text-[#5A4E6E] dark:text-[#B9AECB] mt-1">
          Anmeldung per 6-stelligem Einmalcode (lokaler Demo-Modus ohne externen Mailversand).
        </p>

        {/* Step Indicator */}
        <div className="mt-5 flex items-center gap-2 text-xs text-[#5A4E6E] dark:text-[#B9AECB] border-b border-[#EFEBF6] dark:border-[#2D2342] pb-3">
          <span className={step === 'email' ? 'font-semibold text-[#231738] dark:text-[#E2B957]' : ''}>
            1. Konto wählen
          </span>
          <span aria-hidden="true">·</span>
          <span className={step === 'code' ? 'font-semibold text-[#231738] dark:text-[#E2B957]' : ''}>
            2. 6-Stellen-Code
          </span>
          {isStaff && (
            <>
              <span aria-hidden="true">·</span>
              <span className={step === 'staff2fa' ? 'font-semibold text-[#231738] dark:text-[#E2B957]' : ''}>
                2b. WINMENT 2FA
              </span>
            </>
          )}
          <span aria-hidden="true">·</span>
          <span className={step === 'consent' ? 'font-semibold text-[#231738] dark:text-[#E2B957]' : ''}>
            3. Einwilligung
          </span>
        </div>

        {step === 'email' && (
          <form onSubmit={handleRequestCode} className="mt-5 space-y-4">
            <div>
              <label htmlFor="persona-select" className="block text-xs font-semibold mb-1.5">
                Demo-Konto / Persona auswählen
              </label>
              <select
                id="persona-select"
                value={selectedPersonaId}
                onChange={(e) => setSelectedPersonaId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E] text-sm"
              >
                {state.personas.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — {p.title} ({p.email})
                  </option>
                ))}
              </select>
            </div>
            <div className="p-3.5 rounded-lg bg-[#FAF8FC] dark:bg-[#140E21] border border-[#EFEBF6] dark:border-[#2D2342] text-xs text-[#4D4160] dark:text-[#C8BED8]">
              <p className="font-semibold text-[#191224] dark:text-white">{chosenPersona.email}</p>
              <p className="mt-0.5">
                Rolle: <span className="font-mono">{chosenPersona.role}</span> · Mandant:{' '}
                {chosenPersona.companyId
                  ? state.companies.find((c) => c.id === chosenPersona.companyId)?.name
                  : 'WINMENT Intern (Zugriff nur nach Kundenfreigabe)'}
              </p>
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-lg bg-[#231738] text-white dark:bg-[#D4A843] dark:text-[#191224] text-sm font-semibold flex items-center justify-center gap-2"
            >
              <Mail className="w-4 h-4" />
              6-stelligen Demo-Code anfordern
            </button>
          </form>
        )}

        {step === 'code' && (
          <form onSubmit={handleVerifyCode} className="mt-5 space-y-4">
            <div className="p-3.5 rounded-lg border border-[#D4A843]/50 bg-[#D4A843]/10 text-xs">
              <p className="font-semibold text-[#191224] dark:text-[#F4F1FA]">
                Demo-Postfach Helfer (kein echter E-Mail-Versand)
              </p>
              <p className="mt-1 text-[#4D4160] dark:text-[#D5CBE4]">
                Zugestellter Einmalcode für <span className="font-mono">{chosenPersona.email}</span>:{' '}
                <strong className="font-mono text-sm tracking-widest text-[#231738] dark:text-[#E2B957]">
                  {generatedCode}
                </strong>
              </p>
              <button
                type="button"
                onClick={() => setEnteredCode(generatedCode)}
                className="mt-2 underline text-[#231738] dark:text-[#E2B957] font-semibold"
              >
                Code automatisch einfügen
              </button>
            </div>

            <div>
              <label htmlFor="otp-code" className="block text-xs font-semibold mb-1.5">
                6-stelliger Anmeldecode
              </label>
              <input
                id="otp-code"
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={enteredCode}
                onChange={(e) => setEnteredCode(e.target.value)}
                placeholder="000000"
                className="w-full px-4 py-2.5 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E] font-mono text-lg tracking-[0.35em] text-center"
              />
            </div>

            {error && <p className="text-xs text-[#B91C1C] dark:text-[#F87171]">{error}</p>}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setStep('email')}
                className="px-4 py-2.5 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] text-sm"
              >
                Zurück
              </button>
              <button
                type="submit"
                className="flex-1 py-2.5 rounded-lg bg-[#231738] text-white dark:bg-[#D4A843] dark:text-[#191224] text-sm font-semibold"
              >
                Code prüfen
              </button>
            </div>
          </form>
        )}

        {step === 'staff2fa' && (
          <form onSubmit={handleVerifyStaff2fa} className="mt-5 space-y-4">
            <div className="p-3.5 rounded-lg border border-[#231738]/30 dark:border-[#D4A843]/40 bg-[#FAF8FC] dark:bg-[#140E21] text-xs space-y-1">
              <p className="font-semibold flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4 text-[#D4A843]" />
                Zusätzliche Verifizierung für WINMENT-Mitarbeitende
              </p>
              <p className="text-[#5A4E6E] dark:text-[#B9AECB]">
                Simulierter Sicherheits-Token: <strong className="font-mono">7742</strong>{' '}
                <button
                  type="button"
                  onClick={() => setStaffPin('7742')}
                  className="ml-2 underline text-[#231738] dark:text-[#E2B957]"
                >
                  Übernehmen
                </button>
              </p>
            </div>
            <div>
              <label htmlFor="staff-pin" className="block text-xs font-semibold mb-1.5">
                WINMENT-Verifizierungscode (4-stellig)
              </label>
              <input
                id="staff-pin"
                type="text"
                maxLength={4}
                value={staffPin}
                onChange={(e) => setStaffPin(e.target.value)}
                placeholder="7742"
                className="w-full px-4 py-2.5 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E] font-mono text-lg tracking-[0.35em] text-center"
              />
            </div>
            {error && <p className="text-xs text-[#B91C1C] dark:text-[#F87171]">{error}</p>}
            <button
              type="submit"
              className="w-full py-2.5 rounded-lg bg-[#231738] text-white dark:bg-[#D4A843] dark:text-[#191224] text-sm font-semibold flex items-center justify-center gap-2"
            >
              <KeyRound className="w-4 h-4" />
              Mitarbeiter-Verifizierung bestätigen
            </button>
          </form>
        )}

        {step === 'consent' && (
          <form onSubmit={handleCompleteLogin} className="mt-5 space-y-4">
            <p className="text-xs text-[#5A4E6E] dark:text-[#B9AECB]">
              Bitte bestätigen Sie die Einwilligungen. Alle Zeitstempel werden im Kontobereich und Audit-Protokoll gespeichert.
            </p>
            <div className="space-y-2.5 text-xs">
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={consentTerms}
                  onChange={(e) => setConsentTerms(e.target.checked)}
                  className="mt-0.5 accent-[#231738]"
                />
                <span>Ich akzeptiere die Allgemeinen Geschäftsbedingungen (AGB) für die Nutzung der Plattform.</span>
              </label>
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={consentDpa}
                  onChange={(e) => setConsentDpa(e.target.checked)}
                  className="mt-0.5 accent-[#231738]"
                />
                <span>Ich bestätige die Hinweise zur Auftragsverarbeitung (AVV / DSGVO) und Mandantentrennung.</span>
              </label>
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={consentAi}
                  onChange={(e) => setConsentAi(e.target.checked)}
                  className="mt-0.5 accent-[#231738]"
                />
                <span>Mir ist bekannt, dass KI-Vorschläge im Prototyp simuliert sind und stets einer menschlichen Prüfung bedürfen.</span>
              </label>
            </div>

            {!chosenPersona.referralSource && !isStaff && (
              <div>
                <label htmlFor="ref-src" className="block text-xs font-semibold mb-1">
                  Wie haben Sie von uns erfahren? (wird einmalig gespeichert)
                </label>
                <select
                  id="ref-src"
                  value={referralSource}
                  onChange={(e) => setReferralSource(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E] text-xs"
                >
                  <option value="Empfehlung Branchenverband">Empfehlung Branchenverband</option>
                  <option value="LinkedIn Fachbeitrag">LinkedIn Fachbeitrag</option>
                  <option value="Vergabekongress / Messe">Vergabekongress / Messe</option>
                  <option value="Partner-Empfehlung">Partner-Empfehlung</option>
                  <option value="Direktsuche">Direktsuche</option>
                </select>
              </div>
            )}

            {error && <p className="text-xs text-[#B91C1C] dark:text-[#F87171]">{error}</p>}

            <button
              type="submit"
              className="w-full py-2.5 rounded-lg bg-[#231738] text-white dark:bg-[#D4A843] dark:text-[#191224] text-sm font-semibold flex items-center justify-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              Einwilligungen speichern & Arbeitsbereich starten
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
