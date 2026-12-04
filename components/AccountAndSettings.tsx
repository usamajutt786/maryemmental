'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Compass,
  Download,
  KeyRound,
  MailPlus,
  Shield,
  ShieldOff,
  Trash2,
  UserMinus,
} from 'lucide-react';
import { useApp } from '@/lib/AppContext';
import { generateCompanyZipBlob, triggerBrowserDownload } from '@/lib/exporters';
import { ServiceMode, UserRole } from '@/lib/types';

export default function AccountAndSettings({ showRoadmapOnly = false }: { showRoadmapOnly?: boolean }) {
  const {
    state,
    activeCompany,
    activePersona,
    permissions,
    updateState,
    addDemoEmail,
    logAudit,
    markCheckCompleted,
    notify,
  } = useApp();

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<UserRole>('employee');
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [scoutFilter, setScoutFilter] = useState('ALL');
  const [ssoProvider, setSsoProvider] = useState<'Azure Entra ID' | 'Okta' | 'Keycloak'>('Azure Entra ID');

  const updateCompany = (mutator: (c: typeof activeCompany) => typeof activeCompany) => {
    updateState((prev) => ({
      ...prev,
      companies: prev.companies.map((c) => (c.id === activeCompany.id ? mutator(c) : c)),
    }));
  };

  const handleToggleWinmentAccess = () => {
    if (!permissions.isCompanyAdmin && !permissions.isWinmentOwner) {
      notify('Nur ein Unternehmens-Admin darf den WINMENT-Datenzugriff steuern.', 'warning');
      return;
    }
    const nextGrant = !activeCompany.winmentAccessGranted;
    const ts = `${state.demoDate} ${new Date().toTimeString().slice(0, 5)}`;
    updateCompany((c) => ({
      ...c,
      winmentAccessGranted: nextGrant,
      winmentAccessGrantedBy: nextGrant ? activePersona.name : undefined,
      winmentAccessGrantedAt: nextGrant ? ts : undefined,
    }));
    logAudit(
      'Datenzugriff',
      nextGrant ? 'WINMENT-Zugriff erteilt' : 'WINMENT-Zugriff sofort widerrufen',
      nextGrant
        ? `${activePersona.name} hat WINMENT-Supportzugriff für ${activeCompany.name} aktiviert.`
        : `${activePersona.name} hat den WINMENT-Datenzugriff für ${activeCompany.name} entzogen.`
    );
    markCheckCompleted(10);
    notify(
      nextGrant
        ? 'WINMENT-Supportzugriff erteilt — WINMENT-Rollen sehen nun diesen Mandanten.'
        : 'WINMENT-Zugriff sofort widerrufen — WINMENT-Rollen sind ab sofort ausgesperrt.',
      nextGrant ? 'success' : 'warning'
    );
  };

  const handleCreateInvite = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.includes('@')) return;
    const inv = {
      id: `inv-${Date.now()}`,
      email: inviteEmail.trim(),
      role: inviteRole,
      invitedBy: activePersona.name,
      invitedAt: state.demoDate,
      status: 'pending' as const,
    };
    updateCompany((c) => ({ ...c, invitations: [inv, ...c.invitations] }));
    addDemoEmail({
      to: inv.email,
      subject: `Einladung zu KonzeptWerk (${activeCompany.name})`,
      body: `${activePersona.name} hat Sie als "${inviteRole}" zum Mandanten ${activeCompany.name} eingeladen. (Demo-Postfach)`,
    });
    logAudit('System', 'Team-Einladung erstellt', `${inv.email} (${inv.role})`);
    setInviteEmail('');
    notify(`Einladung für ${inv.email} erstellt und im Demo-Postfach abgelegt.`, 'success');
  };

  const handleZipExport = async () => {
    const companyLibrary = state.library.filter((l) => l.companyId === activeCompany.id);
    const companyTenders = state.tenders.filter((t) => t.companyId === activeCompany.id);
    const blob = await generateCompanyZipBlob(activeCompany, companyLibrary, companyTenders);
    triggerBrowserDownload(
      blob,
      `DSGVO_Datenexport_${activeCompany.logoText}_${state.demoDate}.zip`
    );
    logAudit('Export', 'DSGVO Mandanten-ZIP-Export heruntergeladen', activeCompany.name);
    notify('Mandanten-Datenexport (.zip) heruntergeladen.', 'success');
  };

  if (showRoadmapOnly) {
    const matches =
      scoutFilter === 'ALL'
        ? state.tenderScoutMatches
        : state.tenderScoutMatches.filter((m) => m.industry === scoutFilter);

    return (
      <div className="space-y-6">
        <div>
          <p className="text-xs text-[#5A4E6E] dark:text-[#B9AECB]">
            Ausblick & Roadmap-Vorschauen (keine Live-Dienste im Prototyp)
          </p>
          <h1 className="font-display text-3xl font-semibold mt-1">Zukünftige Module: Tender Scout, Office Add-ins & SSO</h1>
        </div>

        {/* Tender Scout Preview */}
        <div className="rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-[#B45309] dark:text-[#E2B957] flex items-center gap-1.5">
                <Compass className="w-4 h-4" />
                Roadmap-Vorschau · Kein Live-Portal-Abruf
              </p>
              <h2 className="font-display text-xl font-semibold mt-0.5">Tender Scout (Ausschreibungs-Radar)</h2>
              <p className="text-xs text-[#5A4E6E] dark:text-[#B9AECB]">
                Beispielhafte Treffer nach Branche & Region speisen die Dashboard-Kennzahl „Passende Ausschreibungen“.
              </p>
            </div>
            <select
              value={scoutFilter}
              onChange={(e) => setScoutFilter(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E] text-xs"
            >
              <option value="ALL">Alle Branchen</option>
              <option value="Sicherheitsdienste">Sicherheitsdienste</option>
              <option value="Gebäudereinigung">Gebäudereinigung</option>
            </select>
          </div>

          <div className="divide-y divide-[#EFEBF6] dark:divide-[#291F3D] text-xs">
            {matches.map((m) => (
              <div key={m.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-semibold text-sm">{m.title}</p>
                  <p className="text-[#5A4E6E] dark:text-[#B9AECB]">
                    {m.authority} · {m.city} · {m.industry} · Quelle: {m.portal}
                  </p>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <p className="font-semibold text-[#15803D] dark:text-[#4ADE80]">Passung {m.matchScore} %</p>
                  <p className="text-[11px] text-[#5A4E6E] dark:text-[#B9AECB]">
                    Frist {m.deadline} · {m.estimatedValueEur.toLocaleString('de-DE')} €
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Office Add-ins & SSO Configuration Previews */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-6 space-y-3 text-xs">
            <p className="font-semibold text-[#B45309] dark:text-[#E2B957]">Roadmap-Konfigurationsvorschau</p>
            <h3 className="font-display text-xl font-semibold">Microsoft Word & PowerPoint Add-ins</h3>
            <p className="text-[#5A4E6E] dark:text-[#B9AECB]">
              Geplante Seitenleiste in Microsoft 365 zum direkten Einfügen freigegebener Konzeptbausteine und Prüfen offener Platzhalter im Office-Desktop.
            </p>
            <div className="p-3.5 rounded-lg bg-[#FAF8FC] dark:bg-[#140E21] border border-[#EFEBF6] dark:border-[#2D2342] space-y-1.5 font-mono text-[11px]">
              <p>Manifest-Status: Vorschau (nicht aktiv)</p>
              <p>Unterstützte Hosts: Word Desktop/Web · PowerPoint Desktop/Web</p>
              <p>Funktionen: Baustein-Suche · Whitelist-Nachweis-Einfügung · Live-Prüfregeln</p>
            </div>
          </div>

          <div className="rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-6 space-y-3 text-xs">
            <p className="font-semibold text-[#B45309] dark:text-[#E2B957]">Roadmap-Konfigurationsvorschau</p>
            <h3 className="font-display text-xl font-semibold flex items-center gap-2">
              <KeyRound className="w-5 h-5 text-[#D4A843]" />
              Enterprise Single Sign-On (SAML 2.0 / OIDC)
            </h3>
            <p className="text-[#5A4E6E] dark:text-[#B9AECB]">
              Vorschau der zukünftigen Unternehmens-SSO-Anbindung. Im Prototyp erfolgt der Login ausschließlich über den lokalen 6-Stellen-Code.
            </p>
            <div className="flex flex-wrap gap-2">
              {(['Azure Entra ID', 'Okta', 'Keycloak'] as const).map((prov) => (
                <button
                  key={prov}
                  type="button"
                  onClick={() => setSsoProvider(prov)}
                  className={`px-3 py-1.5 rounded-lg border font-semibold ${
                    ssoProvider === prov
                      ? 'bg-[#231738] text-white dark:bg-[#D4A843] dark:text-[#191224] border-transparent'
                      : 'border-[#D4CBE3] dark:border-[#372B50]'
                  }`}
                >
                  {prov}
                </button>
              ))}
            </div>
            <div className="p-3 rounded-lg bg-[#FAF8FC] dark:bg-[#140E21] border border-[#EFEBF6] dark:border-[#2D2342] font-mono text-[11px]">
              Ausgewählter IdP (Vorschau): {ssoProvider} · ACS-URL: https://demo.konzeptwerk.local/sso/callback (inaktiv)
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs text-[#5A4E6E] dark:text-[#B9AECB]">
          Mandant: {activeCompany.name} · Angemeldet: {activePersona.name} ({activePersona.role})
        </p>
        <h1 className="font-display text-3xl font-semibold mt-1">Konto, Team & Datenschutz</h1>
      </div>

      {/* Service Model Feature Flags & WINMENT Access Grant */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-6 space-y-4 text-xs">
          <h2 className="font-display text-xl font-semibold">Leistungsmodell & KI-Kontingent</h2>
          <p className="text-[#5A4E6E] dark:text-[#B9AECB]">
            Wechseln Sie das aktive Mandantenmodell (Feature-Flag). Im Modus „Konzeptbibliothek ohne KI“ sind alle Kernaufgaben manuell und regelbasiert nutzbar.
          </p>
          <div className="space-y-2">
            {(
              [
                ['ai_self_service', 'KI-Self-Service', 'Eigenständige Ausschreibungsanalyse & Entwürfe mit simulierter KI.'],
                ['library_only', 'Konzeptbibliothek ohne KI', 'Manuelle Bearbeitung und deterministische Prüfregeln ohne KI-Läufe.'],
                ['managed_service', 'WINMENT Managed Service', 'Persönliche Begleitung durch WINMENT mit expliziter Zugriffsfreigabe.'],
              ] as [ServiceMode, string, string][]
            ).map(([mode, title, desc]) => (
              <label
                key={mode}
                className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer ${
                  activeCompany.serviceMode === mode
                    ? 'border-[#D4A843] bg-[#FAF8FC] dark:bg-[#231938]'
                    : 'border-[#EFEBF6] dark:border-[#2D2342]'
                }`}
              >
                <input
                  type="radio"
                  name="serviceMode"
                  disabled={!permissions.canEditCompany}
                  checked={activeCompany.serviceMode === mode}
                  onChange={() => {
                    updateCompany((c) => ({ ...c, serviceMode: mode }));
                    notify(`Mandantenmodell auf "${title}" umgestellt.`, 'success');
                  }}
                  className="mt-0.5 accent-[#231738]"
                />
                <div>
                  <p className="font-semibold">{title}</p>
                  <p className="text-[#5A4E6E] dark:text-[#B9AECB]">{desc}</p>
                </div>
              </label>
            ))}
          </div>

          <div className="pt-3 border-t border-[#EFEBF6] dark:border-[#2D2342] flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-semibold">
                Monatliches KI-Limit:{' '}
                <span className="font-mono tabular-nums">
                  {activeCompany.aiRunsUsed} / {activeCompany.aiRunsLimit} Läufe
                </span>
              </p>
              <p className="text-[#5A4E6E] dark:text-[#B9AECB]">
                Bei Erreichen greift die Schutzsperre; der Regel-Fallback bleibt nutzbar.
              </p>
            </div>
            {permissions.canEditCompany && (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    updateCompany((c) => ({ ...c, aiRunsUsed: c.aiRunsLimit }));
                    notify('Limit-Erreicht-Szenario für diesen Mandanten aktiviert.', 'warning');
                  }}
                  className="px-2.5 py-1.5 rounded-lg border border-[#B45309]/40 text-[#B45309] dark:text-[#FBBF24] font-semibold"
                >
                  Limit testen
                </button>
                <button
                  type="button"
                  onClick={() => {
                    updateCompany((c) => ({ ...c, aiRunsLimit: c.aiRunsLimit + 30 }));
                    notify('KI-Limit um +30 Läufe erhöht.', 'success');
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-[#231738] text-white dark:bg-[#D4A843] dark:text-[#191224] font-semibold"
                >
                  +30 Läufe
                </button>
              </div>
            )}
          </div>
        </div>

        {/* WINMENT Support Data Access Grant / Revoke */}
        <div className="rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-6 space-y-4 text-xs">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-semibold">WINMENT Support-Datenzugriff</h2>
              <p className="text-[#5A4E6E] dark:text-[#B9AECB] mt-0.5">
                Zugeordnete Begleitung: <strong>{activeCompany.assignedWinmentOwner}</strong>
              </p>
            </div>
            <span
              className={`font-semibold ${
                activeCompany.winmentAccessGranted
                  ? 'text-[#15803D] dark:text-[#4ADE80]'
                  : 'text-[#B91C1C] dark:text-[#F87171]'
              }`}
            >
              {activeCompany.winmentAccessGranted ? 'Freigegeben' : 'Gesperrt'}
            </span>
          </div>

          <p className="text-[#4D4160] dark:text-[#C8BED8] leading-relaxed">
            WINMENT-Mitarbeitende können Ihre Bibliothek und Ausschreibungen im Demo-System erst einsehen, wenn ein Unternehmens-Admin den Zugriff aktiv freigibt. Ein Widerruf sperrt den Zugriff in der gesamten Oberfläche sofort.
          </p>

          {activeCompany.winmentAccessGranted && (
            <p className="font-mono text-[11px] text-[#5A4E6E] dark:text-[#B9AECB]">
              Erteilt durch {activeCompany.winmentAccessGrantedBy} am {activeCompany.winmentAccessGrantedAt}
            </p>
          )}

          <button
            type="button"
            disabled={!permissions.isCompanyAdmin && !permissions.isWinmentOwner}
            onClick={handleToggleWinmentAccess}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg font-semibold disabled:opacity-45 ${
              activeCompany.winmentAccessGranted
                ? 'border border-[#B91C1C]/40 text-[#B91C1C] dark:text-[#F87171] hover:bg-[#B91C1C]/5'
                : 'bg-[#231738] text-white dark:bg-[#D4A843] dark:text-[#191224]'
            }`}
          >
            {activeCompany.winmentAccessGranted ? (
              <>
                <ShieldOff className="w-4 h-4" />
                WINMENT-Zugriff sofort widerrufen
              </>
            ) : (
              <>
                <Shield className="w-4 h-4" />
                WINMENT-Zugriff jetzt freigeben
              </>
            )}
          </button>
        </div>
      </div>

      {/* Team & Invitations */}
      <div className="rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-6 space-y-4 text-xs">
        <h2 className="font-display text-xl font-semibold">Team & Einladungen</h2>
        {permissions.isCompanyAdmin && (
          <form onSubmit={handleCreateInvite} className="flex flex-wrap gap-2">
            <input
              type="email"
              required
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="kollege@unternehmen-demo.de"
              className="flex-1 min-w-[200px] px-3 py-2 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E]"
            />
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as UserRole)}
              className="px-3 py-2 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E]"
            >
              <option value="employee">Mitarbeitende (Bearbeitung)</option>
              <option value="approver">Unabhängige Freigabe (4-Augen)</option>
              <option value="read_only">Nur Lesen (Controlling)</option>
              <option value="company_admin">Unternehmens-Admin</option>
            </select>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#231738] text-white dark:bg-[#D4A843] dark:text-[#191224] font-semibold"
            >
              <MailPlus className="w-4 h-4" />
              Einladung senden
            </button>
          </form>
        )}

        <div className="divide-y divide-[#EFEBF6] dark:divide-[#291F3D]">
          {activeCompany.invitations.map((inv) => (
            <div key={inv.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-semibold">{inv.email}</span>
                <span className="text-[#5A4E6E] dark:text-[#B9AECB]">
                  {' '}
                  · Rolle: {inv.role} · Eingeladen {inv.invitedAt} · Status: {inv.status}
                </span>
              </div>
              {permissions.isCompanyAdmin && inv.status === 'pending' && (
                <button
                  type="button"
                  onClick={() => {
                    updateCompany((c) => ({
                      ...c,
                      invitations: c.invitations.map((x) =>
                        x.id === inv.id ? { ...x, status: 'revoked' } : x
                      ),
                    }));
                    logAudit('System', 'Einladung widerrufen', inv.email);
                    notify(`Einladung für ${inv.email} widerrufen.`, 'info');
                  }}
                  className="inline-flex items-center gap-1 text-[#B91C1C] dark:text-[#F87171] font-semibold"
                >
                  <UserMinus className="w-3.5 h-3.5" />
                  Widerrufen
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Consent History, GDPR ZIP Export & Deletion Workflow */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
        <div className="rounded-xl border border-[#E2DCEB] dark:border-[#2D2342] bg-white dark:bg-[#1A1328] p-6 space-y-3">
          <h2 className="font-display text-xl font-semibold">Einwilligungshistorie & DSGVO-Export</h2>
          <div className="space-y-1.5 font-mono text-[11px] text-[#4D4160] dark:text-[#C8BED8]">
            <p>AGB akzeptiert: {activePersona.consentTimestamps.terms || 'Ausstehend'}</p>
            <p>AVV / Datenschutz: {activePersona.consentTimestamps.dpa || 'Ausstehend'}</p>
            <p>KI-Prüfhinweis: {activePersona.consentTimestamps.aiNotice || 'Ausstehend'}</p>
            <p>Herkunftsquelle (einmalig): {activePersona.referralSource || activeCompany.pricing.referralSource}</p>
          </div>
          <button
            type="button"
            onClick={() => void handleZipExport()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#231738] text-white dark:bg-[#D4A843] dark:text-[#191224] font-semibold"
          >
            <Download className="w-4 h-4" />
            Vollständigen Mandanten-Datenexport (.zip) laden
          </button>
        </div>

        <div className="rounded-xl border border-[#B91C1C]/30 bg-white dark:bg-[#1A1328] p-6 space-y-3">
          <h2 className="font-display text-xl font-semibold text-[#B91C1C] dark:text-[#F87171] flex items-center gap-2">
            <AlertTriangle className="w-5 h-5" />
            Bestätigter Löschantrag (Mandantendaten)
          </h2>
          {activeCompany.deletionRequestStatus === 'confirmed' ? (
            <p className="text-[#15803D] dark:text-[#4ADE80] font-semibold flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" />
              Löschantrag protokolliert am {activeCompany.deletionRequestedAt}. Demo-Daten bleiben bis zum Zurücksetzen einsehbar.
            </p>
          ) : (
            <>
              <p className="text-[#5A4E6E] dark:text-[#B9AECB]">
                Zur Bestätigung des simulierten Löschantrags tippen Sie bitte <strong>LÖSCHEN</strong> ein.
              </p>
              <div className="flex gap-2">
                <input
                  type="text"
                  disabled={!permissions.isCompanyAdmin}
                  value={deleteConfirmText}
                  onChange={(e) => setDeleteConfirmText(e.target.value)}
                  placeholder="LÖSCHEN"
                  className="flex-1 px-3 py-2 rounded-lg border border-[#D4CBE3] dark:border-[#372B50] bg-white dark:bg-[#120C1E]"
                />
                <button
                  type="button"
                  disabled={!permissions.isCompanyAdmin || deleteConfirmText !== 'LÖSCHEN'}
                  onClick={() => {
                    updateCompany((c) => ({
                      ...c,
                      deletionRequestStatus: 'confirmed',
                      deletionRequestedAt: state.demoDate,
                    }));
                    logAudit('Datenzugriff', 'Bestätigter Löschantrag erfasst', activeCompany.name);
                    notify('Löschantrag im Audit-Protokoll dokumentiert (Demo-Modus).', 'warning');
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#B91C1C] text-white font-semibold disabled:opacity-40"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Löschung beantragen
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
