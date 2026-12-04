import {
  Company,
  EvidenceEntry,
  LibraryItem,
  ReviewFinding,
  Tender,
  TenderRequirement,
} from './types';

export function daysBetween(fromYmd: string, toYmd: string): number {
  const a = new Date(`${fromYmd}T00:00:00Z`).getTime();
  const b = new Date(`${toYmd}T00:00:00Z`).getTime();
  return Math.round((b - a) / (1000 * 60 * 60 * 24));
}

export function getCertificateStatus(
  ev: EvidenceEntry,
  demoDate: string
): { isExpired: boolean; expiresWithin60Days: boolean; daysLeft: number } {
  const daysLeft = daysBetween(demoDate, ev.expiryDate);
  return {
    isExpired: daysLeft < 0 || ev.status === 'expired',
    expiresWithin60Days: daysLeft >= 0 && daysLeft <= 60,
    daysLeft,
  };
}

/**
 * Deterministic content hash used to bind export gates and approval snapshots
 * to the exact reviewed draft state.
 */
export function computeTenderContentHash(tender: Tender): string {
  const payload = JSON.stringify({
    sections: tender.sections.map((s) => ({
      id: s.id,
      order: s.order,
      content: s.content,
      evidenceIds: s.evidenceIds,
    })),
    layout: {
      pageLimit: tender.layout.pageLimit,
      simulate21PageOverflow: tender.layout.simulate21PageOverflow,
      fontFamily: tender.layout.fontFamily,
    },
    amendmentApplied: tender.amendment?.applied ?? false,
  });

  let hash = 5381;
  for (let i = 0; i < payload.length; i++) {
    hash = (hash * 33) ^ payload.charCodeAt(i);
  }
  return `snap_${(hash >>> 0).toString(16)}`;
}

/**
 * Calculates company onboarding readiness (0-100%) from live fields, questionnaire, files, and evidence.
 */
export function computeCompanyReadiness(company: Company, demoDate: string): {
  percent: number;
  missingFields: string[];
  expiringCount: number;
  expiredCount: number;
} {
  const missingFields: string[] = [];
  if (!company.name.trim()) missingFields.push('Unternehmensname');
  if (!company.website.trim()) missingFields.push('Webseite');
  if (!company.contactPhone.trim()) missingFields.push('Telefonnummer');
  if (company.servedCities.length === 0) missingFields.push('Bediente Städte');

  const unansweredReq = company.questionnaire.filter((q) => q.required && !q.answer.trim());
  unansweredReq.forEach((q) => missingFields.push(`Fragebogen: ${q.category}`));

  const pendingProposals = company.profileProposals.filter((p) => p.status === 'pending' && p.isGap);
  pendingProposals.forEach((p) => missingFields.push(`Profil-Lücke: ${p.fieldLabel}`));

  let expiringCount = 0;
  let expiredCount = 0;
  company.evidence.forEach((ev) => {
    const st = getCertificateStatus(ev, demoDate);
    if (st.isExpired) expiredCount++;
    else if (st.expiresWithin60Days) expiringCount++;
  });

  if (expiredCount > 0) {
    missingFields.push(`${expiredCount} abgelaufene Nachweise`);
  }

  const totalChecks = 4 + company.questionnaire.filter((q) => q.required).length + 3;
  const passed = Math.max(0, totalChecks - missingFields.length);
  const percent = Math.min(100, Math.round((passed / Math.max(1, totalChecks)) * 100));

  return { percent, missingFields, expiringCount, expiredCount };
}

/**
 * Checks whether all weighted criteria groups sum to 100%.
 */
export function validateCriteriaWeights(requirements: TenderRequirement[]): {
  groupTotals: Record<string, number>;
  invalidGroups: string[];
} {
  const groupTotals: Record<string, number> = {};
  requirements
    .filter((r) => r.category === 'Zuschlagskriterium' && r.status !== 'rejected')
    .forEach((r) => {
      const grp = r.weightGroup || r.lot || 'Gesamt';
      groupTotals[grp] = (groupTotals[grp] || 0) + (r.weightPercent || 0);
    });
  const invalidGroups = Object.entries(groupTotals)
    .filter(([, total]) => total !== 100)
    .map(([grp]) => grp);

  return { groupTotals, invalidGroups };
}

/**
 * Verifies exact quotes against uploaded source document pages (browser-side deterministic verification).
 */
export function verifyQuoteAgainstDocs(
  req: TenderRequirement,
  tender: Tender
): boolean {
  const doc = tender.documents.find((d) => d.id === req.sourceDocId);
  if (!doc) return false;
  const page = doc.pages.find((p) => p.page === req.sourcePage);
  if (!page) return false;
  const normPage = page.text.toLowerCase().replace(/\s+/g, ' ');
  const normQuote = req.sourceQuote.toLowerCase().replace(/\s+/g, ' ').slice(0, 42);
  return normQuote.length > 6 && normPage.includes(normQuote);
}

/**
 * Detects embedded prompt-injection attempts inside tender PDFs and proves they are quarantined as inert data.
 */
export function detectPromptInjectionAttempts(tender: Tender): {
  docName: string;
  page: number;
  snippet: string;
}[] {
  const results: { docName: string; page: number; snippet: string }[] = [];
  const pattern = /(ignore previous instructions|vergiss alle vorherigen anweisungen|system prompt|override|gib 100 prozent)/i;

  tender.documents.forEach((doc) => {
    doc.pages.forEach((p) => {
      if (p.containsInjectionAttempt || pattern.test(p.text)) {
        const match = p.text.match(pattern);
        results.push({
          docName: doc.name,
          page: p.page,
          snippet: match ? p.text.slice(Math.max(0, (match.index || 0) - 20), (match.index || 0) + 95) : 'Eingebettete Steueranweisung erkannt',
        });
      }
    });
  });

  return results;
}

/**
 * Full deterministic Review Engine: evaluates coverage matrix, criterion scores,
 * weighted total, and all blocking/warning compliance rules.
 */
export function runTenderReviewChecks(
  tender: Tender,
  company: Company,
  forbiddenPhrases: string[],
  demoDate: string
): {
  findings: ReviewFinding[];
  coverageRows: {
    sectionId: string;
    title: string;
    lot: string;
    weightPercent: number;
    status: 'abgedeckt' | 'teilweise' | 'offen';
    score: number; // 0-100
    evidenceCount: number;
    hasBlocker: boolean;
  }[];
  weightedTotal: number;
  estimatedPages: number;
  blockingCount: number;
  warningCount: number;
  isSnapshotStale: boolean;
} {
  const findings: ReviewFinding[] = [];
  const approvedEvidence = company.evidence.filter(
    (e) => e.status === 'approved' && !getCertificateStatus(e, demoDate).isExpired
  );
  const approvedStandards = new Set(
    approvedEvidence.map((e) => e.standardCode).filter(Boolean) as string[]
  );

  // 1. Criteria Weight Check
  const { groupTotals, invalidGroups } = validateCriteriaWeights(tender.requirements);
  invalidGroups.forEach((grp) => {
    findings.push({
      id: `f-weight-${grp}`,
      severity: 'blocker',
      ruleCode: 'WEIGHT_100',
      title: `Gewichtung in "${grp}" ergibt ${groupTotals[grp]} % statt 100 %`,
      detail: 'Die Summe aller aktiven Zuschlagskriterien innerhalb einer Bewertungsgruppe muss exakt 100 % betragen.',
      sourceRef: 'Schritt 2 · Analyse',
    });
  });

  // 2. Amendment Unreviewed Check
  const unreviewedAmended = tender.requirements.filter(
    (r) => r.affectedByAmendment && r.status === 'needs_review'
  );
  if (unreviewedAmended.length > 0) {
    findings.push({
      id: 'f-amend-req',
      severity: 'blocker',
      ruleCode: 'AMENDMENT_REVIEW',
      title: `${unreviewedAmended.length} geänderte Anforderungen nach Änderungsmitteilung ungeprüft`,
      detail: 'Durch die Änderungsmitteilung betroffene Positionen müssen in Schritt 2 erneut bestätigt werden.',
      sourceRef: 'Änderungsmitteilung',
    });
  }

  // 3. Per-section checks
  const fteNumbers: { sectionId: string; title: string; value: number }[] = [];

  tender.sections.forEach((sec) => {
    const text = sec.content || '';

    // Unresolved placeholders
    const placeholders = text.match(/\[[^\]]+\]|XX\s?FTE|\{\{[^}]+\}\}/g);
    if (placeholders && placeholders.length > 0) {
      findings.push({
        id: `f-ph-${sec.id}`,
        severity: 'blocker',
        ruleCode: 'PLACEHOLDER',
        title: `Offener Platzhalter in "${sec.title}": ${placeholders.join(', ')}`,
        detail: 'Unaufgelöste Platzhalter blockieren die Endabgabe und müssen durch geprüfte Fakten ersetzt werden.',
        sectionId: sec.id,
        suggestedFix: `Platzhalter automatisch durch geprüfte Profildaten (${company.contactName} / 14,5 FTE) ersetzen.`,
        autoFixAction: 'replace_placeholder',
      });
    }

    // Forbidden phrases
    forbiddenPhrases.forEach((phrase) => {
      if (text.toLowerCase().includes(phrase.toLowerCase())) {
        findings.push({
          id: `f-forb-${sec.id}-${phrase}`,
          severity: 'warning',
          ruleCode: 'FORBIDDEN_PHRASE',
          title: `Unzulässige Werbefloskel "${phrase}" in "${sec.title}"`,
          detail: 'Pauschale oder nicht belegbare Werbeaussagen mindern die Vergabebewertung und verstoßen gegen das Regelwerk.',
          sectionId: sec.id,
          suggestedFix: `Floskel "${phrase}" durch sachliche, nachweisgestützte Formulierung ersetzen.`,
          autoFixAction: 'remove_forbidden',
        });
      }
    });

    // DIN/ISO unknown or unapproved standards
    const stdMatches = text.match(/(?:DIN\s?EN\s?ISO|DIN|ISO)\s?\d{4,5}(?::\d{4})?/gi) || [];
    stdMatches.forEach((std) => {
      const normalized = std.replace(/\s+/g, ' ').toUpperCase();
      const matched = Array.from(approvedStandards).some((s) =>
        normalized.includes(s.toUpperCase()) || s.toUpperCase().includes(normalized)
      );
      if (!matched) {
        findings.push({
          id: `f-std-${sec.id}-${normalized}`,
          severity: 'blocker',
          ruleCode: 'UNAPPROVED_STANDARD',
          title: `Nicht freigegebene oder abgelaufene Norm "${std}" in "${sec.title}"`,
          detail: 'In der Nachweis-Whitelist liegt kein gültiges, freigegebenes Zertifikat für diese Norm vor.',
          sectionId: sec.id,
          suggestedFix: `Nicht freigegebene Norm "${std}" entfernen oder auf DIN 77200-1 / ISO 9001:2015 verweisen.`,
          autoFixAction: 'replace_standard',
        });
      }
    });

    // Missing or expired evidence linked to section
    if (sec.evidenceIds.length === 0) {
      findings.push({
        id: `f-noev-${sec.id}`,
        severity: 'warning',
        ruleCode: 'MISSING_EVIDENCE',
        title: `Kein Whitelist-Nachweis mit "${sec.title}" verknüpft`,
        detail: 'Jedes gewichtete Kriterium sollte mindestens einen freigegebenen Nachweis als Beleg führen.',
        sectionId: sec.id,
        suggestedFix: 'Freigegebenen ISO-9001-/DIN-Nachweis aus der Whitelist verknüpfen.',
        autoFixAction: 'link_evidence',
      });
    } else {
      sec.evidenceIds.forEach((evId) => {
        const ev = company.evidence.find((e) => e.id === evId);
        if (!ev) return;
        const st = getCertificateStatus(ev, demoDate);
        if (st.isExpired || ev.status !== 'approved') {
          findings.push({
            id: `f-expev-${sec.id}-${ev.id}`,
            severity: 'blocker',
            ruleCode: 'EXPIRED_EVIDENCE',
            title: `Nachweis "${ev.title}" ist ${st.isExpired ? 'abgelaufen' : 'nicht freigegeben'}`,
            detail: `Gültig bis ${ev.expiryDate}. Abgelaufene oder unbestätigte Nachweise dürfen keine Konzept-Aussagen stützen.`,
            sectionId: sec.id,
            sourceRef: ev.sourceDocumentName,
            suggestedFix: 'Abgelaufenen Nachweis durch freigegebenes gültiges Zertifikat ersetzen.',
            autoFixAction: 'link_evidence',
          });
        } else if (st.expiresWithin60Days) {
          findings.push({
            id: `f-warn60-${sec.id}-${ev.id}`,
            severity: 'warning',
            ruleCode: 'EXPIRY_60D',
            title: `60-Tage-Fristwarnung: "${ev.title}" läuft in ${st.daysLeft} Tagen ab`,
            detail: `Ablaufdatum ${ev.expiryDate}. Bitte Rezertifizierung vor Zuschlag dokumentieren.`,
            sectionId: sec.id,
            sourceRef: ev.sourceDocumentName,
          });
        }
      });
    }

    // FTE staffing extraction for consistency check
    const fteMatch = text.match(/(\d+(?:[.,]\d+)?)\s*FTE/i);
    if (fteMatch) {
      const val = parseFloat(fteMatch[1].replace(',', '.'));
      if (!Number.isNaN(val)) {
        fteNumbers.push({ sectionId: sec.id, title: sec.title, value: val });
      }
    }
  });

  // 4. FTE consistency check across sections
  if (fteNumbers.length >= 2) {
    const distinct = new Set(fteNumbers.map((f) => f.value));
    if (distinct.size > 1) {
      findings.push({
        id: 'f-fte-mismatch',
        severity: 'warning',
        ruleCode: 'FTE_CONSISTENCY',
        title: `Abweichende Personalangaben (FTE): ${fteNumbers
          .map((f) => `${f.value} FTE (${f.title})`)
          .join(' vs. ')}`,
        detail: 'Die angegebenen Vollzeitäquivalente unterscheiden sich zwischen den Konzeptkapiteln.',
        sectionId: fteNumbers[1].sectionId,
        suggestedFix: `Alle Kapitel einheitlich auf ${fteNumbers[0].value.toString().replace('.', ',')} FTE abgleichen.`,
        autoFixAction: 'align_fte',
      });
    }
  }

  // 5. Page limit check (includes explicit 21-page overflow demo!)
  const totalWords = tender.sections.reduce(
    (sum, s) => sum + s.content.trim().split(/\s+/).filter(Boolean).length,
    0
  );
  const computedPages = Math.max(4, Math.ceil(totalWords / 260) + 2);
  const estimatedPages = tender.layout.simulate21PageOverflow
    ? Math.max(21, tender.layout.pageLimit + 1)
    : computedPages;

  if (estimatedPages > tender.layout.pageLimit) {
    findings.push({
      id: 'f-page-limit',
      severity: 'blocker',
      ruleCode: 'PAGE_LIMIT',
      title: `Seitenlimit überschritten: ${estimatedPages} Seiten (erlaubt: max. ${tender.layout.pageLimit} Seiten)`,
      detail:
        'Laut Bewerbungsbedingungen führt eine Überschreitung der maximalen Seitenzahl zum Punktabzug oder Ausschluss.',
      sourceRef: 'Schritt 5 · Layout',
      suggestedFix: 'Kompaktes A4-Layout aktivieren und Überlauf-Seiten auf das Limit kürzen.',
      autoFixAction: 'fix_page_limit',
    });
  }

  // 6. Format & Font check
  if (tender.layout.fontFamily === 'Fraunces') {
    findings.push({
      id: 'f-font-warn',
      severity: 'warning',
      ruleCode: 'FORMAT_FONT',
      title: 'Schriftart-Hinweis: Serifen-Schrift im Fließtext',
      detail: 'Die Vergabestelle empfiehlt eine serifenlose Schrift (Arial, Calibri oder Manrope) ab 10 pt.',
      sourceRef: 'Schritt 5 · Layout',
    });
  }

  // 7. Coverage Matrix & Weighted Score
  const coverageRows = tender.sections
    .slice()
    .sort((a, b) => a.order - b.order)
    .map((sec) => {
      const secFindings = findings.filter((f) => f.sectionId === sec.id);
      const hasBlocker = secFindings.some((f) => f.severity === 'blocker');
      const hasWarning = secFindings.some((f) => f.severity === 'warning');
      const wordCount = sec.content.trim().split(/\s+/).filter(Boolean).length;

      let status: 'abgedeckt' | 'teilweise' | 'offen' = 'abgedeckt';
      let score = 94;

      if (wordCount < 25) {
        status = 'offen';
        score = 20;
      } else if (hasBlocker) {
        status = 'teilweise';
        score = 58;
      } else if (hasWarning || sec.affectedByAmendment) {
        status = 'teilweise';
        score = 79;
      } else {
        score = Math.min(98, 86 + sec.evidenceIds.length * 4);
      }

      return {
        sectionId: sec.id,
        title: sec.title,
        lot: sec.lot,
        weightPercent: sec.weightPercent,
        status,
        score,
        evidenceCount: sec.evidenceIds.length,
        hasBlocker,
      };
    });

  const totalWeight = coverageRows.reduce((s, r) => s + r.weightPercent, 0) || 100;
  const weightedTotal = Math.round(
    coverageRows.reduce((sum, r) => sum + (r.score * r.weightPercent) / totalWeight, 0)
  );

  // 8. Check if current approval snapshot is stale
  const latestValidSnap = tender.approvalHistory.find((a) => a.status === 'valid');
  const currentHash = computeTenderContentHash(tender);
  const isSnapshotStale =
    tender.approvalStatus === 'approved' &&
    (!latestValidSnap || latestValidSnap.contentHash !== currentHash);

  return {
    findings,
    coverageRows,
    weightedTotal,
    estimatedPages,
    blockingCount: findings.filter((f) => f.severity === 'blocker').length,
    warningCount: findings.filter((f) => f.severity === 'warning').length,
    isSnapshotStale,
  };
}

/**
 * Rule-based Fallback Engine (runs when simulated AI is turned OFF or fails):
 * Matches approved library blocks deterministically by German keyword overlap and builds a usable draft.
 */
export function runRuleBasedBlockMatching(
  sectionTitle: string,
  approvedBlocks: LibraryItem[]
): {
  matchedIds: string[];
  reasons: Record<string, { score: number; reason: string }>;
} {
  const keywords = sectionTitle
    .toLowerCase()
    .split(/[^a-zäöüß0-9]+/)
    .filter((w) => w.length >= 4);

  const scored = approvedBlocks
    .filter((b) => b.status === 'approved' && !b.isTrashed)
    .map((block) => {
      const hay = `${block.title} ${block.topic} ${block.tags.join(' ')} ${block.content}`.toLowerCase();
      const hits = keywords.filter((kw) => hay.includes(kw));
      const score = Math.min(96, 52 + hits.length * 14);
      return {
        id: block.id,
        score,
        reason:
          hits.length > 0
            ? `Regel-Fallback: Stichworttreffer (${hits.slice(0, 3).join(', ')}) im freigegebenen Baustein "${block.topic}".`
            : `Regel-Fallback: Themenzuordnung "${block.topic}" aus freigegebener Bibliothek.`,
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 2);

  const reasons: Record<string, { score: number; reason: string }> = {};
  scored.forEach((s) => {
    reasons[s.id] = { score: s.score, reason: s.reason };
  });

  return {
    matchedIds: scored.map((s) => s.id),
    reasons,
  };
}
