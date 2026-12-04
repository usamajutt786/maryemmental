'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Play,
  RotateCcw,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { useApp } from '@/lib/AppContext';
import { AI_AGENTS_META } from '@/lib/seedData';

const FAQ_ITEMS = [
  {
    q: 'Werden im Demo-Modus echte KI-APIs (Claude/Gemini) oder E-Mails ausgelöst?',
    a: 'Nein. Alle KI-Agenten, E-Mails (Demo-Postfach) und Zoho-Synchronisationen laufen rein lokal im Browser über kuratierte Musterdaten und deterministische Prüfregeln. Datei-Uploads (IndexedDB) sowie DOCX-, PPTX-, PDF-, ZIP- und ICS-Downloads sind hingegen echte Browser-Dateien.',
  },
  {
    q: 'Was passiert, wenn die simulierte KI deaktiviert oder das Kontingent erreicht ist?',
    a: 'Der regelbasierte Fallback übernimmt sofort: Ausschreibungskarten werden gegen die Quelldokumente geprüft und freigegebene Bibliotheksbausteine werden über deterministische Stichwort- und Themenregeln zugeordnet.',
  },
  {
    q: 'Wie schützt die Plattform vor erfundenen Normen oder Prompt Injections in PDFs?',
    a: 'Texte aus hochgeladenen Ausschreibungen werden strikt als Daten behandelt. Im Prüfschritt (Schritt 4) prüft die Regel-Engine jede genannte DIN/ISO-Norm gegen die freigegebene Nachweis-Whitelist des Mandanten.',
  },
  {
    q: 'Warum kann der Autor seinen Entwurf nicht selbst freigeben?',
    a: 'Das Vier-Augen-Prinzip verhindert Selbstfreigaben. Erst nach Freigabe durch eine unabhängige Rolle (z. B. Dr. Katrin Brandt) entsteht ein unveränderlicher Snapshot, der den Endexport freischaltet.',
  },
  {
    q: 'Wann dürfen WINMENT-Mitarbeitende unsere Unterlagen einsehen?',
    a: 'Ausschließlich nach expliziter Freigabe durch einen Unternehmens-Admin unter „Konto, Team & Datenschutz“. Ein Widerruf wirkt in der Oberfläche sofort.',
  },
];

export default function AiOpsAndHelp({ mode }: { mode: 'ops' | 'how_ai_works' }) {
  const {
    state,
    activeCompany,
    permissions,
    updateState,
    runSimulatedAiAgent,
    markCheckCompleted,
    notify,
  } = useApp();

  const [faqSearch, setFaqSearch] = useState('');
  const [runningAgent, setRunningAgent] = useState<string | null>(null);

  if (mode === 'how_ai_works') {
    const filteredFaq = FAQ_ITEMS.filter(
      (f) =>
        !faqSearch.trim() ||
        f.q.toLowerCase().includes(faqSearch.toLowerCase()) ||
        f.a.toLowerCase().includes(faqSearch.toLowerCase())
    );

    return (
      <div className="space-y-6">
        <div>
          <p className="text-xs text-[#5A4E6E] dark:text-[#B9AECB]">
            Transparenz, Demo-Modus & Menschliche Kontrolle
          </p>
          <h1 className="font-display text-3xl font-semibold mt-1">So funktioniert die KI in KonzeptWerk</h1>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 text-xs">
          <div className="rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-5 space-y-2">
            <h2 className="font-semibold text-sm flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#D4A843]" />
              1. Nur geprüfte Quellen
            </h2>
            <p className="text-[#4D4160] dark:text-[#C8BED8] leading-relaxed">
              Entwürfe greifen ausschließlich auf freigegebene Bibliotheksbausteine, bestätigte Profildaten und gültige Nachweise der Whitelist zu. Fehlende Informationen bleiben als Platzhalter sichtbar.
            </p>
          </div>
          <div className="rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-5 space-y-2">
            <h2 className="font-semibold text-sm flex items-center gap-2">
              <Bot className="w-4 h-4 text-[#D4A843]" />
              2. Simulierte KI vs. Echte Browser-Funktionen
            </h2>
            <p className="text-[#4D4160] dark:text-[#C8BED8] leading-relaxed">
              KI-Agenten, E-Mail-Zustellung und Zoho-Logs sind in diesem Prototyp lokal simuliert. Datei-Uploads (IndexedDB), Regelprüfungen und DOCX/PPTX/PDF/ZIP/ICS-Dateien laufen real in Ihrem Browser.
            </p>
          </div>
          <div className="rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-5 space-y-2">
            <h2 className="font-semibold text-sm flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#15803D]" />
              3. Regelbasierter Fallback & 4-Augen-Prinzip
            </h2>
            <p className="text-[#4D4160] dark:text-[#C8BED8] leading-relaxed">
              Fällt ein KI-Lauf aus oder ist KI deaktiviert, liefert die deterministische Regel-Engine weiterhin Ausschreibungskarten und Bausteinzuordnungen. Kein Export ohne Vier-Augen-Freigabe.
            </p>
          </div>
        </div>

        {/* Searchable FAQ */}
        <div className="rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-xl font-semibold">Häufige Fragen (FAQ)</h2>
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#6C5D85]" />
              <input
                type="text"
                value={faqSearch}
                onChange={(e) => setFaqSearch(e.target.value)}
                placeholder="FAQ durchsuchen..."
                className="pl-8 pr-3 py-1.5 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E] text-xs w-60"
              />
            </div>
          </div>
          <div className="divide-y divide-[#EFEBF6] dark:divide-[#291F3D] text-xs">
            {filteredFaq.map((item, i) => (
              <div key={i} className="py-3.5 space-y-1">
                <p className="font-semibold text-sm">{item.q}</p>
                <p className="text-[#4D4160] dark:text-[#C8BED8] leading-relaxed">{item.a}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  const companyJobs = state.aiJobs.filter(
    (j) => permissions.isWinmentStaff || j.companyId === activeCompany.id
  );

  return (
    <div className="space-y-6">
      {/* Header & Fallback Controls */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs text-[#5A4E6E] dark:text-[#B9AECB]">
            16 spezialisierte Agenten · Schema-Validierung · Regelbasierter Fallback · Kontingent: {activeCompany.aiRunsUsed}/{activeCompany.aiRunsLimit}
          </p>
          <h1 className="font-display text-3xl font-semibold mt-1">KI-Agenten, Auftragsprotokoll & Regeln</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => {
              const nextVal = !state.aiEnabled;
              updateState((prev) => ({ ...prev, aiEnabled: nextVal }));
              if (!nextVal) markCheckCompleted(9);
              notify(
                nextVal
                  ? 'Simulierte KI wieder aktiviert.'
                  : 'Simulierte KI ausgeschaltet — Regelbasierter Fallback ist nun aktiv!',
                nextVal ? 'success' : 'warning'
              );
            }}
            className={`px-3.5 py-2 rounded-lg font-semibold border ${
              state.aiEnabled
                ? 'bg-[#231738] text-white dark:bg-[#D4A843] dark:text-[#191224] border-transparent'
                : 'border-[#B45309] text-[#B45309] dark:text-[#FBBF24] bg-[#B45309]/10'
            }`}
          >
            Simulierte KI: {state.aiEnabled ? 'AKTIV (Ausschalten für Fallback)' : 'AUS (Regel-Fallback aktiv)'}
          </button>

          <button
            type="button"
            onClick={() => {
              updateState((prev) => ({
                ...prev,
                simulateNextAiFailure: !prev.simulateNextAiFailure,
              }));
              notify('Nächster KI-Lauf simuliert einen Schema-Fehler mit Retry-Option.', 'info');
            }}
            className={`px-3 py-2 rounded-lg border font-medium ${
              state.simulateNextAiFailure
                ? 'border-[#B91C1C] text-[#B91C1C] bg-[#B91C1C]/10'
                : 'border-[#D4CBE3] dark:border-[#372B50]'
            }`}
          >
            {state.simulateNextAiFailure ? 'Fehler-Simulation scharf' : 'Nächsten Fehler simulieren'}
          </button>
        </div>
      </div>

      {/* 16 Named AI Agents Grid */}
      <div className="rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-5 space-y-4">
        <h2 className="font-display text-xl font-semibold">Agenten-Katalog (16 strukturierte Workflows)</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          {AI_AGENTS_META.map((agent) => (
            <div
              key={agent.id}
              className="rounded-lg border border-[#EFEBF6] dark:border-[#2D2342] bg-[#FAF8FC] dark:bg-[#140E21] p-3.5 flex flex-col justify-between gap-3"
            >
              <div>
                <p className="font-mono text-[11px] text-[#6C5D85] dark:text-[#B9AECB]">
                  {agent.stage} · {agent.version}
                </p>
                <p className="font-semibold text-sm mt-0.5">{agent.name}</p>
                <p className="text-[#4D4160] dark:text-[#C8BED8] mt-1 leading-relaxed">
                  {agent.description}
                </p>
              </div>
              <button
                type="button"
                disabled={runningAgent === agent.id || permissions.isReadOnly}
                onClick={async () => {
                  setRunningAgent(agent.id);
                  await runSimulatedAiAgent({
                    agentId: agent.id,
                    sources: [`Mandant: ${activeCompany.name}`],
                    onSuccess: (fb) =>
                      fb
                        ? `Regel-Fallback für ${agent.name} erfolgreich ausgeführt (0 Tokens).`
                        : `${agent.name} (${agent.version}) lieferte strukturiertes Ergebnis zur menschlichen Freigabe.`,
                  });
                  setRunningAgent(null);
                }}
                className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#1A1328] hover:border-[#D4A843] font-semibold disabled:opacity-45"
              >
                <Play className="w-3 h-3 text-[#D4A843]" />
                {runningAgent === agent.id ? 'Läuft...' : 'Demo-Lauf starten'}
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Job History Table with Retry & Reviewer Decision */}
      <div className="rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-5 space-y-4">
        <h2 className="font-display text-xl font-semibold">Auftragsprotokoll ({companyJobs.length})</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#E2DCEB] dark:border-[#2D2342] text-[#5A4E6E] dark:text-[#B9AECB]">
                <th className="py-2.5 pr-4 font-semibold">Agent & Version</th>
                <th className="py-2.5 pr-4 font-semibold">Status & Validierung</th>
                <th className="py-2.5 pr-4 font-semibold">Ergebnis / Quellen</th>
                <th className="py-2.5 pr-4 font-semibold text-right">Tokens / Kosten (Sim.)</th>
                <th className="py-2.5 font-semibold text-right">Entscheidung</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFEBF6] dark:divide-[#291F3D]">
              {companyJobs.map((job) => (
                <tr key={job.id}>
                  <td className="py-3 pr-4 whitespace-nowrap">
                    <p className="font-semibold">{job.agentName}</p>
                    <p className="font-mono text-[11px] text-[#6C5D85]">
                      {job.promptVersion} · {job.createdAt}
                    </p>
                  </td>
                  <td className="py-3 pr-4 whitespace-nowrap">
                    <span
                      className={`font-semibold ${
                        job.status === 'failed'
                          ? 'text-[#B91C1C] dark:text-[#F87171]'
                          : job.status === 'fallback_completed'
                            ? 'text-[#B45309] dark:text-[#E2B957]'
                            : 'text-[#15803D] dark:text-[#4ADE80]'
                      }`}
                    >
                      {job.status}
                    </span>
                    <p className="text-[11px] text-[#5A4E6E] dark:text-[#B9AECB]">
                      {job.schemaValid ? 'Schema OK' : 'Schema-Fehler'}
                    </p>
                  </td>
                  <td className="py-3 pr-4 min-w-[260px]">
                    <p>{job.outputSummary}</p>
                    <p className="text-[11px] text-[#6C5D85] dark:text-[#A99DC0] mt-0.5">
                      Quellen: {job.sources.join(', ')}
                    </p>
                  </td>
                  <td className="py-3 pr-4 text-right font-mono tabular-nums whitespace-nowrap">
                    {job.tokensSimulated.toLocaleString('de-DE')} Tok.
                    <p className="text-[11px] text-[#6C5D85]">{job.costEurSimulated.toFixed(2)} €</p>
                  </td>
                  <td className="py-3 text-right whitespace-nowrap">
                    {job.status === 'failed' ? (
                      <button
                        type="button"
                        onClick={async () => {
                          updateState((prev) => ({ ...prev, aiEnabled: false }));
                          await runSimulatedAiAgent({
                            agentId: job.agentId,
                            sources: job.sources,
                            onSuccess: () =>
                              `Wiederholung im Regel-Fallback für ${job.agentName} erfolgreich abgeschlossen.`,
                          });
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#231738] text-white dark:bg-[#D4A843] dark:text-[#191224] font-semibold"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Per Fallback wiederholen
                      </button>
                    ) : (
                      <select
                        disabled={permissions.isReadOnly}
                        value={job.reviewerDecision}
                        onChange={(e) =>
                          updateState((prev) => ({
                            ...prev,
                            aiJobs: prev.aiJobs.map((x) =>
                              x.id === job.id
                                ? { ...x, reviewerDecision: e.target.value as typeof job.reviewerDecision }
                                : x
                            ),
                          }))
                        }
                        className="px-2 py-1 rounded border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E]"
                      >
                        <option value="pending">Prüfung offen</option>
                        <option value="accepted">Akzeptiert</option>
                        <option value="edited">Bearbeitet</option>
                        <option value="rejected">Abgelehnt</option>
                      </select>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Anonymized Evaluation Set & WINMENT Rule Review Queue */}
      <div className="rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-5 space-y-3 text-xs">
        <h2 className="font-display text-xl font-semibold flex items-center gap-2">
          <AlertTriangle className="w-5 h-5 text-[#D4A843]" />
          Anonymisiertes Evaluations-Set & Regel-Prüfschlange ({state.evalQueue.length})
        </h2>
        <p className="text-[#5A4E6E] dark:text-[#B9AECB]">
          Menschliche Korrekturen aus dem Konzept-Studio speisen anonymisiert diese Prüfschlange, aus der WINMENT neue globale Prüfregeln freigibt.
        </p>
        <div className="divide-y divide-[#EFEBF6] dark:divide-[#291F3D]">
          {state.evalQueue.map((eq) => (
            <div key={eq.id} className="py-3 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="space-y-0.5">
                <p className="font-semibold">{eq.category} · {eq.createdAt}</p>
                <p className="text-[#4D4160] dark:text-[#C8BED8]">{eq.anonymizedSnippet}</p>
                <p className="text-[#231738] dark:text-[#E2B957]">
                  Regelvorschlag: {eq.proposedRule}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="font-mono text-[11px]">{eq.status}</span>
                {permissions.isWinmentStaff && eq.status === 'pending' && (
                  <button
                    type="button"
                    onClick={() => {
                      updateState((prev) => ({
                        ...prev,
                        evalQueue: prev.evalQueue.map((x) =>
                          x.id === eq.id ? { ...x, status: 'approved_rule' } : x
                        ),
                      }));
                      notify('Neuer Regelvorschlag für Plattform-Prüfung freigegeben.', 'success');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#15803D] text-white font-semibold"
                  >
                    Als Regel übernehmen
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
