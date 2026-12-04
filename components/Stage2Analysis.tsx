'use client';

import React, { useState } from 'react';
import { Award, CheckCircle2, Sparkles, TrendingUp, Users } from 'lucide-react';
import { useApp } from '@/lib/AppContext';
import { OptimizationTopic } from '@/lib/types';

export default function Stage2Analysis() {
  const {
    state,
    activeCompany,
    permissions,
    updateState,
    runSimulatedAiAgent,
    notify,
  } = useApp();

  const [tab, setTab] = useState<'concepts' | 'competitors' | 'plan'>('concepts');
  const [regionFilter, setRegionFilter] = useState('ALL');

  const updateTopics = (topics: OptimizationTopic[]) => {
    updateState((prev) => ({
      ...prev,
      companies: prev.companies.map((c) =>
        c.id === activeCompany.id ? { ...c, optimizationTopics: topics } : c
      ),
    }));
  };

  const handleRunConceptAnalysis = async () => {
    await runSimulatedAiAgent({
      agentId: 'concept_analyst',
      sources: activeCompany.pastConcepts.map((p) => p.tenderTitle),
      onSuccess: (usedFallback) => {
        const nextPlan = activeCompany.optimizationTopics.map((t) =>
          t.index === 5 ? { ...t, status: 'abgestimmt' as const } : t
        );
        updateTopics(nextPlan);
        return usedFallback
          ? 'Regel-Fallback: Abweichungen aus historischen Punktzahlen tabellarisch verdichtet.'
          : 'Konzept-Analyst hat Stärken-/Schwächen-Vergleich aktualisiert und Thema #5 priorisiert.';
      },
    });
    notify('Analyse der Vor-Konzepte aktualisiert.', 'success');
  };

  const handleRunCompetitionAnalysis = async () => {
    await runSimulatedAiAgent({
      agentId: 'competition_analyst',
      sources: state.competitorAwards.map((a) => `${a.authority} (${a.awardDate})`),
      onSuccess: () =>
        'Wettbewerbs-Analyst hat 3 veröffentlichte Zuschlagsbekanntmachungen nach Qualitätsgewichtung ausgewertet.',
    });
    notify('Wettbewerbs- & Zuschlagsauswertung protokolliert.', 'success');
  };

  const filteredAwards =
    regionFilter === 'ALL'
      ? state.competitorAwards
      : state.competitorAwards.filter((a) => a.region === regionFilter);

  const agreedCount = activeCompany.optimizationTopics.filter(
    (t) => t.status === 'abgestimmt' || t.status === 'erledigt' || t.status === 'in_arbeit'
  ).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs text-[#5A4E6E] dark:text-[#B9AECB]">
            Stufe 2 · Vergabestrategie für {activeCompany.name}
          </p>
          <h1 className="font-display text-3xl font-semibold mt-1">Analyse & Optimierung</h1>
        </div>
        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#EFEBF6] dark:bg-[#1E1630]">
          <button
            type="button"
            onClick={() => setTab('concepts')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold ${
              tab === 'concepts'
                ? 'bg-white dark:bg-[#2E2249] text-[#191224] dark:text-white shadow-sm'
                : 'text-[#5A4E6E] dark:text-[#B9AECB]'
            }`}
          >
            Frühere Konzepte
          </button>
          <button
            type="button"
            onClick={() => setTab('competitors')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold ${
              tab === 'competitors'
                ? 'bg-white dark:bg-[#2E2249] text-[#191224] dark:text-white shadow-sm'
                : 'text-[#5A4E6E] dark:text-[#B9AECB]'
            }`}
          >
            Wettbewerb & Zuschläge
          </button>
          <button
            type="button"
            onClick={() => setTab('plan')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold ${
              tab === 'plan'
                ? 'bg-white dark:bg-[#2E2249] text-[#191224] dark:text-white shadow-sm'
                : 'text-[#5A4E6E] dark:text-[#B9AECB]'
            }`}
          >
            12-Themen-Plan & Kickoff
          </button>
        </div>
      </div>

      {/* Tab 1: Past Concept Comparison */}
      {tab === 'concepts' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-5">
            <div>
              <h2 className="font-display text-xl font-semibold">Vergleich früherer Konzepte & Auftraggeber-Punkte</h2>
              <p className="text-xs text-[#5A4E6E] dark:text-[#B9AECB] mt-0.5">
                Systematische Auswertung realer Bewertungsergebnisse zur gezielten Schließung von Qualitätslücken.
              </p>
            </div>
            <button
              type="button"
              disabled={!permissions.canEditTenders}
              onClick={() => void handleRunConceptAnalysis()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#231738] text-white dark:bg-[#D4A843] dark:text-[#191224] text-xs font-semibold disabled:opacity-50"
            >
              <Sparkles className="w-4 h-4" />
              Konzept-Analyst ausführen
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {activeCompany.pastConcepts.map((pc) => (
              <div
                key={pc.id}
                className="rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-5 space-y-4"
              >
                <div className="flex items-start justify-between gap-3 border-b border-[#EFEBF6] dark:border-[#2D2342] pb-3">
                  <div>
                    <p className="text-xs text-[#6C5D85] dark:text-[#B9AECB]">
                      {pc.authority} · {pc.year} · Rang {pc.rank}
                    </p>
                    <h3 className="font-semibold text-base mt-0.5">{pc.tenderTitle}</h3>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono text-2xl font-semibold tabular-nums text-[#231738] dark:text-[#E2B957]">
                      {pc.achievedScore}/{pc.maxScore}
                    </p>
                    <p className="text-[11px] text-[#5A4E6E] dark:text-[#B9AECB]">Punkte</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <p className="font-semibold text-[#15803D] dark:text-[#4ADE80] mb-1">Stärken</p>
                    <ul className="list-disc pl-4 space-y-1 text-[#4D4160] dark:text-[#C8BED8]">
                      {pc.strengths.map((s, i) => (
                        <li key={i}>{s}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <p className="font-semibold text-[#B45309] dark:text-[#FBBF24] mb-1">Schwächen & Punktabzug</p>
                    <ul className="list-disc pl-4 space-y-1 text-[#4D4160] dark:text-[#C8BED8]">
                      {pc.weaknesses.map((w, i) => (
                        <li key={i}>{w}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#EFEBF6] dark:border-[#2D2342] text-xs space-y-1.5">
                  <p className="font-semibold">Konkrete Empfehlungen für Stufe 3 (Bibliothek):</p>
                  <ul className="list-disc pl-4 space-y-1 text-[#4D4160] dark:text-[#C8BED8]">
                    {pc.recommendations.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 2: Competitor & Published Award Results */}
      {tab === 'competitors' && (
        <div className="rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-semibold flex items-center gap-2">
                <Award className="w-5 h-5 text-[#D4A843]" />
                Wettbewerbs- & Zuschlagsbekanntmachungen (Demo-Daten)
              </h2>
              <p className="text-xs text-[#5A4E6E] dark:text-[#B9AECB] mt-0.5">
                Ausgewertete öffentliche Vergabeergebnisse als Benchmark für Qualitätskriterien und Preis-/Leistungsgewichtung.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={regionFilter}
                onChange={(e) => setRegionFilter(e.target.value)}
                className="px-3 py-2 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E] text-xs"
              >
                <option value="ALL">Alle Regionen</option>
                <option value="Nordrhein-Westfalen">Nordrhein-Westfalen</option>
                <option value="Hamburg">Hamburg</option>
              </select>
              <button
                type="button"
                onClick={() => void handleRunCompetitionAnalysis()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#231738] text-white dark:bg-[#D4A843] dark:text-[#191224] text-xs font-semibold"
              >
                <TrendingUp className="w-3.5 h-3.5" />
                Benchmark aktualisieren
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E2DCEB] dark:border-[#2D2342] text-[#5A4E6E] dark:text-[#B9AECB]">
                  <th className="py-2.5 pr-4 font-semibold">Auftraggeber & Titel</th>
                  <th className="py-2.5 pr-4 font-semibold">Region / Branche</th>
                  <th className="py-2.5 pr-4 font-semibold">Zuschlagsempfänger</th>
                  <th className="py-2.5 pr-4 font-semibold text-right">Auftragswert</th>
                  <th className="py-2.5 font-semibold">Erfolgsfaktoren</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEBF6] dark:divide-[#291F3D]">
                {filteredAwards.map((aw) => (
                  <tr key={aw.id}>
                    <td className="py-3 pr-4">
                      <p className="font-semibold">{aw.title}</p>
                      <p className="text-[11px] text-[#6C5D85] dark:text-[#A99DC0]">
                        {aw.authority} · Zuschlag {aw.awardDate}
                      </p>
                    </td>
                    <td className="py-3 pr-4">
                      {aw.region} · {aw.industry}
                    </td>
                    <td className="py-3 pr-4 font-medium">{aw.winner}</td>
                    <td className="py-3 pr-4 text-right font-mono tabular-nums font-semibold">
                      {aw.contractValueEur.toLocaleString('de-DE')} €
                    </td>
                    <td className="py-3 text-[#4D4160] dark:text-[#C8BED8]">
                      {aw.winningFactors.join(' · ')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 3: WINMENT Editable Optimization Plan & Kickoff (12 Topics) */}
      {tab === 'plan' && (
        <div className="space-y-5">
          <div className="rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-5 space-y-2">
              <p className="text-xs font-semibold text-[#6C5D85] dark:text-[#C5B8DA] flex items-center gap-1.5">
                <Users className="w-4 h-4 text-[#D4A843]" />
                Kickoff & Abstimmung mit {activeCompany.assignedWinmentOwner}
              </p>
              <h2 className="font-display text-xl font-semibold">Optimierungsplan (12 Themenfelder)</h2>
              <p className="text-xs text-[#5A4E6E] dark:text-[#B9AECB]">
                Abgestimmt: <span className="font-mono font-semibold">{agreedCount} / 12</span> Themen · Kickoff-Datum:{' '}
                <span className="font-mono">{activeCompany.kickoffDate}</span>
              </p>
            </div>
            <div className="lg:col-span-7">
              <label className="block text-xs font-semibold mb-1">Kickoff-Protokoll & Vereinbarungen</label>
              <textarea
                rows={3}
                disabled={!permissions.canEditCompany}
                value={activeCompany.kickoffNotes}
                onChange={(e) =>
                  updateState((prev) => ({
                    ...prev,
                    companies: prev.companies.map((c) =>
                      c.id === activeCompany.id ? { ...c, kickoffNotes: e.target.value } : c
                    ),
                  }))
                }
                className="w-full px-3 py-2 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E] text-xs"
              />
            </div>
          </div>

          <div className="rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E2DCEB] dark:border-[#2D2342] text-[#5A4E6E] dark:text-[#B9AECB]">
                  <th className="p-3.5 font-semibold">#</th>
                  <th className="p-3.5 font-semibold">Themenfeld</th>
                  <th className="p-3.5 font-semibold">Priorität</th>
                  <th className="p-3.5 font-semibold">Abstimmungsstatus</th>
                  <th className="p-3.5 font-semibold">Notizen / Maßnahmen</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEBF6] dark:divide-[#291F3D]">
                {activeCompany.optimizationTopics.map((topic) => (
                  <tr key={topic.id}>
                    <td className="p-3.5 font-mono tabular-nums text-[#6C5D85]">{String(topic.index).padStart(2, '0')}</td>
                    <td className="p-3.5 font-semibold min-w-[200px]">{topic.title}</td>
                    <td className="p-3.5">
                      <select
                        disabled={!permissions.canEditCompany}
                        value={topic.priority}
                        onChange={(e) =>
                          updateTopics(
                            activeCompany.optimizationTopics.map((t) =>
                              t.id === topic.id
                                ? { ...t, priority: e.target.value as OptimizationTopic['priority'] }
                                : t
                            )
                          )
                        }
                        className="px-2 py-1 rounded border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E] text-xs"
                      >
                        <option value="Hoch">Hoch</option>
                        <option value="Mittel">Mittel</option>
                        <option value="Standard">Standard</option>
                      </select>
                    </td>
                    <td className="p-3.5">
                      <select
                        disabled={!permissions.canEditCompany && !permissions.canEditTenders}
                        value={topic.status}
                        onChange={(e) => {
                          updateTopics(
                            activeCompany.optimizationTopics.map((t) =>
                              t.id === topic.id
                                ? { ...t, status: e.target.value as OptimizationTopic['status'] }
                                : t
                            )
                          );
                          notify(`Thema "${topic.title}" auf "${e.target.value}" gesetzt.`, 'success');
                        }}
                        className="px-2 py-1 rounded border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E] text-xs"
                      >
                        <option value="vorgeschlagen">Vorgeschlagen</option>
                        <option value="abgestimmt">Abgestimmt</option>
                        <option value="in_arbeit">In Arbeit</option>
                        <option value="erledigt">Erledigt</option>
                      </select>
                    </td>
                    <td className="p-3.5 min-w-[260px]">
                      <input
                        type="text"
                        disabled={!permissions.canEditCompany}
                        value={topic.notes}
                        onChange={(e) =>
                          updateTopics(
                            activeCompany.optimizationTopics.map((t) =>
                              t.id === topic.id ? { ...t, notes: e.target.value } : t
                            )
                          )
                        }
                        className="w-full px-2.5 py-1.5 rounded border border-[#E2DCEB] dark:border-[#372B50] bg-white dark:bg-[#120C1E]"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex items-center gap-2 text-xs text-[#15803D] dark:text-[#4ADE80]">
            <CheckCircle2 className="w-4 h-4" />
            <span>Alle 12 Themen lassen sich gemeinsam zwischen Unternehmen und WINMENT-Moderation abstimmen.</span>
          </div>
        </div>
      )}
    </div>
  );
}
