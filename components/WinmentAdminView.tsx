'use client';

import React, { useState } from 'react';
import {
  Activity,
  BarChart3,
  Building2,
  CheckCircle2,
  Clock,
  CreditCard,
  FileCode2,
  Link2,
  RefreshCw,
  Shield,
  Sliders,
} from 'lucide-react';
import { useApp } from '@/lib/AppContext';
import { daysBetween } from '@/lib/rulesEngine';

export default function WinmentAdminView() {
  const {
    state,
    permissions,
    updateState,
    switchCompanyContext,
    setRoute,
    advanceDemoClock,
    logAudit,
    addZohoLog,
    markCheckCompleted,
    notify,
  } = useApp();

  const [tab, setTab] = useState<
    'pipeline' | 'billing' | 'rules' | 'zoho' | 'quality' | 'audit'
  >('pipeline');
  const [newForbidden, setNewForbidden] = useState('');
  const [auditFilter, setAuditFilter] = useState('ALL');

  if (!permissions.isWinmentStaff) {
    return (
      <div className="max-w-lg mx-auto my-12 rounded-xl border border-[#B91C1C]/30 bg-white dark:bg-[#1A1328] p-8 text-center space-y-3">
        <Shield className="w-8 h-8 mx-auto text-[#B91C1C]" />
        <h2 className="font-display text-2xl font-semibold">WINMENT Interner Bereich</h2>
        <p className="text-xs text-[#5A4E6E] dark:text-[#B9AECB]">
          Wechseln Sie oben im Demo-Rollenwechsler auf „Miriam Kästner (winment_moderator)“ oder „Stefan Albrecht (winment_owner)“, um die WINMENT-Betriebs- und Finanzkonsole zu öffnen.
        </p>
      </div>
    );
  }

  const activeTrialsCount = state.companies.filter((c) => c.trialActive).length;
  const totalRevenuePaid = state.invoices
    .filter((i) => i.status === 'bezahlt')
    .reduce((sum, i) => sum + i.amountEur - i.discountEur - i.refundEur, 0);
  const totalPartnerShares = state.invoices.reduce((sum, i) => sum + i.partnerShareEur, 0);
  const totalAiCosts = state.invoices.reduce((sum, i) => sum + i.aiCostEur, 0);

  const handleMarkInvoicePaid = (invoiceId: string) => {
    const inv = state.invoices.find((i) => i.id === invoiceId);
    if (!inv || inv.status === 'bezahlt') return;

    updateState((prev) => ({
      ...prev,
      invoices: prev.invoices.map((i) =>
        i.id === invoiceId ? { ...i, status: 'bezahlt', paidAt: prev.demoDate } : i
      ),
      companies: prev.companies.map((c) =>
        c.id === inv.companyId
          ? {
              ...c,
              trialActive: false,
              activePackage: inv.packageName,
              aiRunsLimit: Math.max(c.aiRunsLimit, 60),
              serviceMode: inv.packageName.toLowerCase().includes('managed')
                ? 'managed_service'
                : 'ai_self_service',
            }
          : c
      ),
    }));

    addZohoLog({
      system: 'Zoho CRM',
      action: `Zahlungseingang & Paketaktivierung (${inv.orderNumber})`,
      status: 'synced',
      payloadPreview: {
        orderNumber: inv.orderNumber,
        company: inv.companyName,
        package: inv.packageName,
        netPriceEur: inv.amountEur - inv.discountEur,
        status: 'bezahlt / aktiv',
      },
    });
    logAudit(
      'Abrechnung',
      `Zahlung bestätigt & Paket aktiviert (${inv.orderNumber})`,
      `${inv.companyName}: "${inv.packageName}" aktiviert, KI-Limit auf mind. 60 erhöht.`,
      inv.companyId
    );
    markCheckCompleted(10);
    notify(`Zahlung für ${inv.orderNumber} verbucht — Paket für ${inv.companyName} aktiviert!`, 'success');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs text-[#5A4E6E] dark:text-[#B9AECB]">
            WINMENT Betriebskonsole · Demo-Datum: <span className="font-mono">{state.demoDate}</span> · Aktive Testphasen: {activeTrialsCount}/2
          </p>
          <h1 className="font-display text-3xl font-semibold mt-1">WINMENT Admin, Finanzen & Integrationen</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => advanceDemoClock(15)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#1A1328]"
          >
            <Clock className="w-3.5 h-3.5 text-[#D4A843]" />
            +15 Tage
          </button>
          <button
            type="button"
            onClick={() => advanceDemoClock(60)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#1A1328]"
          >
            <Clock className="w-3.5 h-3.5 text-[#D4A843]" />
            +60 Tage (Fristen testen)
          </button>
        </div>
      </div>

      {/* Navigation Sub-tabs */}
      <div className="flex flex-wrap gap-1 p-1 rounded-lg bg-[#EFEBF6] dark:bg-[#1E1630] text-xs">
        {(
          [
            ['pipeline', 'Mandanten & Testphasen'],
            ['billing', 'Rechnungen, Preise & Umsatz'],
            ['rules', 'Master-Bibliothek, Prompts & Regeln'],
            ['zoho', 'Zoho CRM & Bookings (Sim.)'],
            ['quality', 'KI-Qualität & KPIs'],
            ['audit', 'Gesamt-Audit-Protokoll'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`px-3 py-1.5 rounded-md font-semibold ${
              tab === id
                ? 'bg-white dark:bg-[#2E2249] text-[#191224] dark:text-white shadow-sm'
                : 'text-[#5A4E6E] dark:text-[#B9AECB]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* TAB 1: Company Pipeline, Access Logs & Trial Governance */}
      {tab === 'pipeline' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 text-xs">
            <div className="rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-4">
              <p className="text-[#5A4E6E] dark:text-[#B9AECB]">Aktive Unternehmen</p>
              <p className="font-mono text-2xl font-semibold mt-1">{state.companies.length}</p>
            </div>
            <div className="rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-4">
              <p className="text-[#5A4E6E] dark:text-[#B9AECB]">Onboarding-Kapazität</p>
              <p className="font-mono text-2xl font-semibold mt-1">2 / 4 Plätze</p>
            </div>
            <div className="rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-4">
              <p className="text-[#5A4E6E] dark:text-[#B9AECB]">Aktive Testphasen (max. 2)</p>
              <p className="font-mono text-2xl font-semibold mt-1 text-[#B45309] dark:text-[#E2B957]">
                {activeTrialsCount} / 2
              </p>
            </div>
            <div className="rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-4">
              <p className="text-[#5A4E6E] dark:text-[#B9AECB]">Freigegebene Support-Zugriffe</p>
              <p className="font-mono text-2xl font-semibold mt-1 text-[#15803D] dark:text-[#4ADE80]">
                {state.companies.filter((c) => c.winmentAccessGranted).length} / {state.companies.length}
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E2DCEB] dark:border-[#2D2342] text-[#5A4E6E] dark:text-[#B9AECB]">
                  <th className="p-3.5 font-semibold">Unternehmen & Paket</th>
                  <th className="p-3.5 font-semibold">Betreuung</th>
                  <th className="p-3.5 font-semibold">Testphase & 6-Mon.-Aufbewahrung</th>
                  <th className="p-3.5 font-semibold">Datenzugriff</th>
                  <th className="p-3.5 font-semibold text-right">Aktion</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEBF6] dark:divide-[#291F3D]">
                {state.companies.map((c) => {
                  const daysLeft = c.trialEndDate ? daysBetween(state.demoDate, c.trialEndDate) : null;
                  return (
                    <tr key={c.id}>
                      <td className="p-3.5">
                        <p className="font-semibold flex items-center gap-1.5">
                          <Building2 className="w-3.5 h-3.5 text-[#D4A843]" />
                          {c.name}
                        </p>
                        <p className="text-[11px] text-[#5A4E6E] dark:text-[#B9AECB]">
                          {c.activePackage} · KI: {c.aiRunsUsed}/{c.aiRunsLimit}
                        </p>
                      </td>
                      <td className="p-3.5">{c.assignedWinmentOwner}</td>
                      <td className="p-3.5 font-mono text-[11px]">
                        {c.trialActive ? (
                          <div>
                            <p className={daysLeft !== null && daysLeft <= 0 ? 'text-[#B91C1C] font-semibold' : 'text-[#B45309]'}>
                              Test bis {c.trialEndDate} ({daysLeft !== null && daysLeft >= 0 ? `noch ${daysLeft} T.` : 'Abgelaufen'})
                            </p>
                            <p className="text-[#6C5D85]">6-Mon.-Löschfrist Bibliothek: {c.retentionDeleteDate}</p>
                          </div>
                        ) : (
                          <span className="text-[#15803D] dark:text-[#4ADE80]">Vollvertrag aktiv</span>
                        )}
                      </td>
                      <td className="p-3.5">
                        <span
                          className={`font-semibold ${
                            c.winmentAccessGranted
                              ? 'text-[#15803D] dark:text-[#4ADE80]'
                              : 'text-[#B91C1C] dark:text-[#F87171]'
                          }`}
                        >
                          {c.winmentAccessGranted ? 'Freigegeben' : 'Nicht erteilt'}
                        </span>
                      </td>
                      <td className="p-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            switchCompanyContext(c.id);
                            setRoute('dashboard');
                          }}
                          className="px-3 py-1.5 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] font-semibold hover:border-[#D4A843]"
                        >
                          Mandanten öffnen
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: Invoices, Package Activation, Configurable Pricing & Revenue Report */}
      {tab === 'billing' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div className="rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-5">
              <p className="text-[#5A4E6E] dark:text-[#B9AECB]">Bezahlter Netto-Umsatz (Sim. Buchhaltung)</p>
              <p className="font-mono text-2xl font-semibold tabular-nums mt-1 text-[#15803D] dark:text-[#4ADE80]">
                {totalRevenuePaid.toLocaleString('de-DE')} €
              </p>
            </div>
            <div className="rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-5">
              <p className="text-[#5A4E6E] dark:text-[#B9AECB]">Partneranteile nach Empfehlungsquelle</p>
              <p className="font-mono text-2xl font-semibold tabular-nums mt-1">
                {totalPartnerShares.toLocaleString('de-DE')} €
              </p>
            </div>
            <div className="rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-5">
              <p className="text-[#5A4E6E] dark:text-[#B9AECB]">KI-API-Kosten (getrennt ausgewiesen, Sim.)</p>
              <p className="font-mono text-2xl font-semibold tabular-nums mt-1 text-[#B45309] dark:text-[#E2B957]">
                {totalAiCosts.toFixed(2)} €
              </p>
            </div>
          </div>

          {/* Invoice Records Table */}
          <div className="rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-5 space-y-4">
            <div>
              <h2 className="font-display text-xl font-semibold flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-[#D4A843]" />
                Rechnungsbuch & Paketaktivierung (Lokal simuliert)
              </h2>
              <p className="text-xs text-[#5A4E6E] dark:text-[#B9AECB]">
                Zahlungsabwicklung liegt außerhalb des Prototyps. Das manuelle Verbuchen eines Zahlungseingangs aktiviert das entsprechende Paket beim Mandanten.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E2DCEB] dark:border-[#2D2342] text-[#5A4E6E] dark:text-[#B9AECB]">
                    <th className="py-2.5 pr-4 font-semibold">Auftrag & Beleg</th>
                    <th className="py-2.5 pr-4 font-semibold">Unternehmen & Paket</th>
                    <th className="py-2.5 pr-4 font-semibold text-right">Betrag / Rabatt</th>
                    <th className="py-2.5 pr-4 font-semibold">Status</th>
                    <th className="py-2.5 font-semibold text-right">Buchung</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFEBF6] dark:divide-[#291F3D]">
                  {state.invoices.map((inv) => (
                    <tr key={inv.id}>
                      <td className="py-3 pr-4 font-mono">
                        <p className="font-semibold">{inv.orderNumber}</p>
                        <p className="text-[11px] text-[#6C5D85]">{inv.documentName}</p>
                      </td>
                      <td className="py-3 pr-4">
                        <p className="font-semibold">{inv.companyName}</p>
                        <p className="text-[11px] text-[#5A4E6E] dark:text-[#B9AECB]">
                          {inv.packageName} · {inv.notes}
                        </p>
                      </td>
                      <td className="py-3 pr-4 text-right font-mono tabular-nums whitespace-nowrap">
                        <p className="font-semibold">{inv.amountEur.toLocaleString('de-DE')} €</p>
                        {inv.discountEur > 0 && (
                          <p className="text-[11px] text-[#15803D]">-{inv.discountEur} € Rabatt</p>
                        )}
                        {inv.refundEur > 0 && (
                          <p className="text-[11px] text-[#B91C1C]">-{inv.refundEur} € Erstattung</p>
                        )}
                      </td>
                      <td className="py-3 pr-4 font-semibold whitespace-nowrap">
                        <span
                          className={
                            inv.status === 'bezahlt'
                              ? 'text-[#15803D] dark:text-[#4ADE80]'
                              : inv.status === 'mahnung'
                                ? 'text-[#B91C1C] dark:text-[#F87171]'
                                : 'text-[#B45309] dark:text-[#FBBF24]'
                          }
                        >
                          {inv.status}
                          {inv.paidAt ? ` (${inv.paidAt})` : ''}
                        </span>
                      </td>
                      <td className="py-3 text-right whitespace-nowrap space-x-2">
                        {inv.status !== 'bezahlt' && (
                          <button
                            type="button"
                            onClick={() => handleMarkInvoicePaid(inv.id)}
                            className="px-3 py-1.5 rounded-lg bg-[#15803D] text-white font-semibold"
                          >
                            Als bezahlt markieren & Paket aktivieren
                          </button>
                        )}
                        {inv.status === 'offen' && (
                          <button
                            type="button"
                            onClick={() => {
                              updateState((prev) => ({
                                ...prev,
                                invoices: prev.invoices.map((x) =>
                                  x.id === inv.id
                                    ? { ...x, status: 'mahnung', notes: `${x.notes} | Zahlungserinnerung am ${prev.demoDate}` }
                                    : x
                                ),
                              }));
                              notify(`Zahlungserinnerung für ${inv.orderNumber} protokolliert.`, 'warning');
                            }}
                            className="px-2.5 py-1.5 rounded-lg border border-[#B45309]/40 text-[#B45309] dark:text-[#FBBF24]"
                          >
                            Erinnerung
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Configurable Prices per Company */}
          <div className="rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-5 space-y-3 text-xs">
            <h3 className="font-semibold text-sm">Vereinbarte Einzelpreise pro Unternehmen</h3>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {state.companies.map((c) => (
                <div key={c.id} className="p-4 rounded-lg border border-[#EFEBF6] dark:border-[#2D2342] space-y-2">
                  <p className="font-semibold text-sm">{c.name}</p>
                  <p className="text-[11px] text-[#5A4E6E] dark:text-[#B9AECB]">
                    Empfehlungsquelle: {c.pricing.referralSource} (Partneranteil {c.pricing.partnerSharePercent} %)
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 font-mono">
                    <label>
                      Onboarding (€)
                      <input
                        type="number"
                        value={c.pricing.onboardingFee}
                        onChange={(e) =>
                          updateState((prev) => ({
                            ...prev,
                            companies: prev.companies.map((x) =>
                              x.id === c.id
                                ? { ...x, pricing: { ...x.pricing, onboardingFee: Number(e.target.value) } }
                                : x
                            ),
                          }))
                        }
                        className="w-full mt-0.5 px-2 py-1 rounded border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E]"
                      />
                    </label>
                    <label>
                      Monatsabo (€)
                      <input
                        type="number"
                        value={c.pricing.conceptBuilderMonthly}
                        onChange={(e) =>
                          updateState((prev) => ({
                            ...prev,
                            companies: prev.companies.map((x) =>
                              x.id === c.id
                                ? { ...x, pricing: { ...x.pricing, conceptBuilderMonthly: Number(e.target.value) } }
                                : x
                            ),
                          }))
                        }
                        className="w-full mt-0.5 px-2 py-1 rounded border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E]"
                      />
                    </label>
                    <label>
                      Erfolgsfee (%)
                      <input
                        type="number"
                        step="0.1"
                        value={c.pricing.successFeePercent}
                        onChange={(e) =>
                          updateState((prev) => ({
                            ...prev,
                            companies: prev.companies.map((x) =>
                              x.id === c.id
                                ? { ...x, pricing: { ...x.pricing, successFeePercent: Number(e.target.value) } }
                                : x
                            ),
                          }))
                        }
                        className="w-full mt-0.5 px-2 py-1 rounded border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E]"
                      />
                    </label>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Master Library, Forbidden Phrases, Prompts & Region Exclusivity */}
      {tab === 'rules' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
          <div className="rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-5 space-y-4">
            <h2 className="font-display text-xl font-semibold flex items-center gap-2">
              <Sliders className="w-5 h-5 text-[#D4A843]" />
              Verbotene Werbefloskeln (Globale Prüfregel)
            </h2>
            <div className="flex flex-wrap gap-2">
              {state.forbiddenPhrases.map((ph) => (
                <button
                  key={ph}
                  type="button"
                  onClick={() =>
                    updateState((prev) => ({
                      ...prev,
                      forbiddenPhrases: prev.forbiddenPhrases.filter((x) => x !== ph),
                    }))
                  }
                  className="px-2.5 py-1 rounded border border-[#D4CBE3] dark:border-[#372B50] hover:border-[#B91C1C]"
                >
                  {ph} ×
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={newForbidden}
                onChange={(e) => setNewForbidden(e.target.value)}
                placeholder="Neuen verbotenen Begriff ergänzen..."
                className="flex-1 px-3 py-2 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E]"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newForbidden.trim()) return;
                  updateState((prev) => ({
                    ...prev,
                    forbiddenPhrases: [...prev.forbiddenPhrases, newForbidden.trim()],
                  }));
                  setNewForbidden('');
                  notify('Verbotene Phrase ergänzt — wirkt sofort in Schritt 4.', 'success');
                }}
                className="px-3.5 py-2 rounded-lg bg-[#231738] text-white dark:bg-[#D4A843] dark:text-[#191224] font-semibold"
              >
                Hinzufügen
              </button>
            </div>

            <div className="pt-4 border-t border-[#EFEBF6] dark:border-[#2D2342] space-y-2">
              <h3 className="font-semibold text-sm">Master-Inhaltsbibliothek ({state.masterLibrary.length} Bausteine)</h3>
              {state.masterLibrary.map((m) => (
                <div key={m.id} className="p-2.5 rounded bg-[#FAF8FC] dark:bg-[#140E21] border border-[#EFEBF6] dark:border-[#2D2342]">
                  <p className="font-semibold">{m.title} (v{m.version})</p>
                  <p className="text-[#5A4E6E] dark:text-[#B9AECB]">{m.topic} · {m.tags.join(', ')}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-5 space-y-4">
            <h2 className="font-display text-xl font-semibold">Regions-Exklusivität & Prompt-Versionen</h2>
            <div className="divide-y divide-[#EFEBF6] dark:divide-[#291F3D] max-h-60 overflow-y-auto">
              {state.regionExclusivity.map((rx) => (
                <div key={rx.id} className="py-2 flex items-center justify-between gap-2">
                  <span>
                    <strong>{rx.city}</strong> · {rx.industry}
                  </span>
                  <select
                    value={rx.status}
                    onChange={(e) =>
                      updateState((prev) => ({
                        ...prev,
                        regionExclusivity: prev.regionExclusivity.map((item) =>
                          item.id === rx.id
                            ? { ...item, status: e.target.value as typeof rx.status }
                            : item
                        ),
                      }))
                    }
                    className="px-2 py-1 rounded border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E]"
                  >
                    <option value="verfügbar">Verfügbar</option>
                    <option value="reserviert">Reserviert</option>
                    <option value="vergeben">Vergeben</option>
                  </select>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-[#EFEBF6] dark:border-[#2D2342] space-y-1.5">
              <p className="font-semibold text-sm flex items-center gap-1.5">
                <FileCode2 className="w-4 h-4 text-[#D4A843]" />
                Aktive Prompt-Versionen ({state.promptVersions.length})
              </p>
              <div className="grid grid-cols-2 gap-1.5 font-mono text-[11px]">
                {state.promptVersions.slice(0, 8).map((pv) => (
                  <div key={pv.agentId} className="p-2 rounded bg-[#FAF8FC] dark:bg-[#140E21] flex justify-between">
                    <span className="truncate">{pv.name}</span>
                    <span className="text-[#D4A843]">{pv.version}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: Simulated Zoho CRM & Zoho Bookings Integration Log */}
      {tab === 'zoho' && (
        <div className="rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-6 space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-semibold flex items-center gap-2">
                <Link2 className="w-5 h-5 text-[#D4A843]" />
                Simulierte Zoho CRM & Zoho Bookings Schnittstelle
              </h2>
              <p className="text-[#5A4E6E] dark:text-[#B9AECB]">
                Datenschutz-Garantie: Payloads enthalten ausschließlich Lead-, Unternehmens-, Preis-, Paket- und Statusfelder — niemals Ausschreibungsunterlagen oder Konzepttexte.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() =>
                  updateState((prev) => ({
                    ...prev,
                    zohoConnected: { ...prev.zohoConnected, crm: !prev.zohoConnected.crm },
                  }))
                }
                className="px-3 py-1.5 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] font-semibold"
              >
                Zoho CRM: {state.zohoConnected.crm ? 'Verbunden (Sim.)' : 'Getrennt'}
              </button>
              <button
                type="button"
                onClick={() =>
                  updateState((prev) => ({
                    ...prev,
                    zohoConnected: { ...prev.zohoConnected, bookings: !prev.zohoConnected.bookings },
                  }))
                }
                className="px-3 py-1.5 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] font-semibold"
              >
                Zoho Bookings: {state.zohoConnected.bookings ? 'Verbunden (Sim.)' : 'Getrennt'}
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {state.zohoLogs.map((log) => (
              <div
                key={log.id}
                className="p-4 rounded-lg border border-[#EFEBF6] dark:border-[#2D2342] bg-[#FAF8FC] dark:bg-[#140E21] space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold">
                    {log.system} · {log.action}
                  </span>
                  <div className="flex items-center gap-2">
                    <span
                      className={`font-mono font-semibold ${
                        log.status === 'failed'
                          ? 'text-[#B91C1C] dark:text-[#F87171]'
                          : 'text-[#15803D] dark:text-[#4ADE80]'
                      }`}
                    >
                      {log.status} · {log.timestamp}
                    </span>
                    {log.status === 'failed' && (
                      <button
                        type="button"
                        onClick={() => {
                          updateState((prev) => ({
                            ...prev,
                            zohoLogs: prev.zohoLogs.map((x) =>
                              x.id === log.id ? { ...x, status: 'retried', errorDetail: undefined } : x
                            ),
                          }));
                          notify('Simulierter Zoho-Sync erfolgreich wiederholt.', 'success');
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#231738] text-white dark:bg-[#D4A843] dark:text-[#191224] font-semibold"
                      >
                        <RefreshCw className="w-3 h-3" />
                        Wiederholen
                      </button>
                    )}
                  </div>
                </div>
                {log.errorDetail && (
                  <p className="text-[#B91C1C] dark:text-[#F87171]">{log.errorDetail}</p>
                )}
                <pre className="p-2.5 rounded bg-white dark:bg-[#100B19] border border-[#E2DCEB] dark:border-[#2D2342] font-mono text-[11px] overflow-x-auto">
                  {JSON.stringify(log.payloadPreview, null, 2)}
                </pre>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 5: AI Quality Dashboard */}
      {tab === 'quality' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 text-xs">
            <div className="rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-4">
              <p className="text-[#5A4E6E] dark:text-[#B9AECB]">Mit minimalen Edits akzeptiert</p>
              <p className="font-mono text-2xl font-semibold tabular-nums mt-1 text-[#15803D] dark:text-[#4ADE80]">
                78 %
              </p>
            </div>
            <div className="rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-4">
              <p className="text-[#5A4E6E] dark:text-[#B9AECB]">Korrigierte Entwürfe</p>
              <p className="font-mono text-2xl font-semibold tabular-nums mt-1">19 %</p>
            </div>
            <div className="rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-4">
              <p className="text-[#5A4E6E] dark:text-[#B9AECB]">Gemeldete Fehler</p>
              <p className="font-mono text-2xl font-semibold tabular-nums mt-1 text-[#B91C1C] dark:text-[#F87171]">
                {state.aiJobs.filter((j) => j.status === 'failed').length}
              </p>
            </div>
            <div className="rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-4">
              <p className="text-[#5A4E6E] dark:text-[#B9AECB]">Zeit bis Erstentwurf</p>
              <p className="font-mono text-2xl font-semibold tabular-nums mt-1">4,2 Min.</p>
            </div>
            <div className="rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-4">
              <p className="text-[#5A4E6E] dark:text-[#B9AECB]">Ø KI-Kosten / Mandant</p>
              <p className="font-mono text-2xl font-semibold tabular-nums mt-1">
                {(totalAiCosts / Math.max(1, state.companies.length)).toFixed(2)} €
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-5 text-xs space-y-2">
            <h3 className="font-semibold text-sm flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[#D4A843]" />
              Qualitäts- & Kostenaufschlüsselung nach Mandant
            </h3>
            {state.companies.map((c) => {
              const jobs = state.aiJobs.filter((j) => j.companyId === c.id);
              const cost = jobs.reduce((s, j) => s + j.costEurSimulated, 0);
              return (
                <div key={c.id} className="py-2 border-b border-[#EFEBF6] dark:border-[#291F3D] last:border-0 flex justify-between">
                  <span className="font-semibold">{c.name}</span>
                  <span className="font-mono tabular-nums">
                    {jobs.length} Aufträge · {cost.toFixed(2)} € (Sim.) · Limit {c.aiRunsUsed}/{c.aiRunsLimit}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 6: Full Audit Timeline */}
      {tab === 'audit' && (
        <div className="rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-5 space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-xl font-semibold flex items-center gap-2">
              <Activity className="w-5 h-5 text-[#D4A843]" />
              Vollständiges Audit-Protokoll ({state.auditLog.length})
            </h2>
            <select
              value={auditFilter}
              onChange={(e) => setAuditFilter(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E]"
            >
              <option value="ALL">Alle Kategorien</option>
              <option value="Einwilligung">Einwilligung</option>
              <option value="Dokument">Dokument</option>
              <option value="Datenzugriff">Datenzugriff</option>
              <option value="KI-Auftrag">KI-Auftrag</option>
              <option value="Bid-Entscheidung">Bid-Entscheidung</option>
              <option value="Freigabe">Freigabe</option>
              <option value="Export">Export</option>
              <option value="Abrechnung">Abrechnung</option>
              <option value="System">System</option>
            </select>
          </div>
          <div className="divide-y divide-[#EFEBF6] dark:divide-[#291F3D] max-h-[520px] overflow-y-auto">
            {state.auditLog
              .filter((a) => auditFilter === 'ALL' || a.category === auditFilter)
              .map((a) => (
                <div key={a.id} className="py-2.5 flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold">
                      [{a.category}] {a.action}
                    </p>
                    <p className="text-[#5A4E6E] dark:text-[#B9AECB]">
                      {a.actorName} ({a.actorRole}) · {a.detail}
                    </p>
                  </div>
                  <span className="font-mono text-[11px] text-[#6C5D85]">{a.timestamp}</span>
                </div>
              ))}
          </div>
          <p className="text-[#15803D] dark:text-[#4ADE80] flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4" />
            Jede Aktion in Mandanten-, KI-, Freigabe- und Abrechnungsmodulen wird lückenlos lokal protokolliert.
          </p>
        </div>
      )}
    </div>
  );
}
