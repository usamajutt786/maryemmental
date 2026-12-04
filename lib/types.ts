export type Language = 'de' | 'en' | 'ru' | 'ua';
export type ThemeMode = 'light' | 'dark';

export type UserRole =
  | 'company_admin'
  | 'employee'
  | 'read_only'
  | 'approver'
  | 'winment_moderator'
  | 'winment_owner';

export type ServiceMode = 'ai_self_service' | 'library_only' | 'managed_service';

export type RouteId =
  | 'landing'
  | 'auth'
  | 'dashboard'
  | 'onboarding'
  | 'analysis_opt'
  | 'library'
  | 'tenders'
  | 'concept_studio'
  | 'layout_export'
  | 'ai_ops'
  | 'how_ai_works'
  | 'account'
  | 'roadmap'
  | 'winment_admin'
  | 'cross_tenant_404';

export type BidDecision = 'PENDING' | 'GO' | 'TEAM' | 'WATCH' | 'PASS';
export type ApprovalStatus = 'draft' | 'in_review' | 'approved' | 'rejected' | 'stale';

export interface Persona {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  companyId: string | null; // null for WINMENT staff (they switch into granted companies)
  title: string;
  avatarInitials: string;
  consentsAccepted: boolean;
  consentTimestamps: {
    terms?: string;
    dpa?: string;
    aiNotice?: string;
  };
  twoFactorVerified?: boolean;
  referralSource?: string;
}

export interface CompanyFile {
  id: string;
  companyId: string;
  folder:
    | 'Unternehmensprofil'
    | 'Frühere Konzepte'
    | 'Frühere Ausschreibungen'
    | 'Zertifikate & Nachweise'
    | 'Vorlagen & Präsentationen';
  name: string;
  mimeType: string;
  sizeBytes: number;
  uploadedBy: string;
  uploadedAt: string;
  hash: string;
  blobKey?: string; // IndexedDB key for real uploaded files
  notes?: string;
  buyerScore?: number; // For past concepts (e.g., 82 / 100)
  maxScore?: number;
  extractedSummary?: string;
}

export interface EvidenceEntry {
  id: string;
  companyId: string;
  title: string;
  category: 'Zertifikat' | 'Referenz' | 'Versicherung' | 'Tariftreue' | 'DIN/ISO';
  standardCode?: string;
  status: 'approved' | 'pending' | 'rejected' | 'expired';
  sourceDocumentName: string;
  owner: string;
  effectiveDate: string; // YYYY-MM-DD
  expiryDate: string; // YYYY-MM-DD
  reviewHistory: {
    date: string;
    actor: string;
    action: string;
    comment: string;
  }[];
  claimSummary: string;
}

export interface ProfileProposal {
  id: string;
  fieldKey: string;
  fieldLabel: string;
  proposedValue: string;
  sourceDoc: string;
  sourcePage: number;
  status: 'pending' | 'accepted' | 'edited' | 'rejected';
  isGap?: boolean;
}

export interface QuestionnaireItem {
  id: string;
  category: string;
  question: string;
  answer: string;
  required: boolean;
}

export interface PastConceptComparison {
  id: string;
  tenderTitle: string;
  authority: string;
  year: number;
  achievedScore: number;
  maxScore: number;
  rank: number;
  strengths: string[];
  weaknesses: string[];
  missingInfo: string[];
  recommendations: string[];
}

export interface CompetitorAwardRecord {
  id: string;
  authority: string;
  title: string;
  region: string;
  industry: string;
  winner: string;
  contractValueEur: number;
  awardDate: string;
  winningFactors: string[];
}

export interface OptimizationTopic {
  id: string;
  index: number;
  title: string;
  owner: string;
  priority: 'Hoch' | 'Mittel' | 'Standard';
  status: 'vorgeschlagen' | 'abgestimmt' | 'in_arbeit' | 'erledigt';
  notes: string;
}

export interface TeamInvitation {
  id: string;
  email: string;
  role: UserRole;
  invitedBy: string;
  invitedAt: string;
  status: 'pending' | 'accepted' | 'revoked';
}

export interface CompanyPricing {
  onboardingFee: number;
  conceptBuilderMonthly: number;
  perConceptReview: number;
  managedServiceMonthly: number;
  successFeePercent: number;
  aiRunUnitPrice: number;
  monthlyAiBudgetEur: number;
  referralSource: string;
  partnerSharePercent: number;
}

export interface Company {
  id: string;
  name: string;
  legalForm: string;
  staffRange: string;
  headquarters: string;
  regions: string[];
  servedCities: string[];
  industries: string[];
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  website: string;
  brandPrimary: string;
  brandSecondary: string;
  brandFont: string;
  logoText: string;
  logoDataUrl?: string;
  serviceMode: ServiceMode;
  activePackage: string;
  winmentAccessGranted: boolean;
  winmentAccessGrantedBy?: string;
  winmentAccessGrantedAt?: string;
  assignedWinmentOwner: string;
  trialActive: boolean;
  trialStartDate?: string;
  trialEndDate?: string;
  retentionDeleteDate?: string;
  aiRunsUsed: number;
  aiRunsLimit: number;
  deletionRequestStatus: 'none' | 'requested' | 'confirmed';
  deletionRequestedAt?: string;
  questionnaire: QuestionnaireItem[];
  files: CompanyFile[];
  evidence: EvidenceEntry[];
  profileProposals: ProfileProposal[];
  pastConcepts: PastConceptComparison[];
  optimizationTopics: OptimizationTopic[];
  kickoffDate: string;
  kickoffNotes: string;
  invitations: TeamInvitation[];
  pricing: CompanyPricing;
}

export type LibraryCategory =
  | 'slides'
  | 'texts'
  | 'images'
  | 'elements'
  | 'templates'
  | 'screenshots';

export interface LibraryVersion {
  version: number;
  date: string;
  author: string;
  summary: string;
  content: string;
}

export interface LibraryItem {
  id: string;
  companyId: string; // 'master' for WINMENT Master Library
  category: LibraryCategory;
  title: string;
  topic: string;
  status: 'approved' | 'in_review' | 'draft' | 'changes_requested';
  content: string;
  speakerNotes?: string;
  tags: string[];
  placeholders: string[];
  sourceDeck?: string;
  slideIndex?: number;
  imageKey?: 'security' | 'facility' | 'hero' | 'none';
  isDuplicate?: boolean;
  isOutdated?: boolean;
  isTrashed?: boolean;
  version: number;
  updatedAt: string;
  updatedBy: string;
  history: LibraryVersion[];
  reviewComment?: string;
  starterBatchId?: string;
}

export interface TenderDocumentPage {
  page: number;
  heading: string;
  text: string;
  isScannedOcr?: boolean;
  ocrConfidence?: number;
  containsInjectionAttempt?: boolean;
}

export interface TenderDocument {
  id: string;
  name: string;
  version: number;
  type: 'Leistungsverzeichnis' | 'Bewertungsmatrix' | 'Bewerbungsbedingungen' | 'Änderungsmitteilung' | 'Scan-Anlage';
  uploadedAt: string;
  uploadedBy: string;
  pageCount: number;
  isScanned?: boolean;
  blobKey?: string;
  pages: TenderDocumentPage[];
}

export interface TenderRequirement {
  id: string;
  lot: string;
  category: 'Pflichtanforderung' | 'Zuschlagskriterium' | 'Nachweis' | 'Frist' | 'Formvorgabe';
  title: string;
  description: string;
  weightPercent?: number;
  weightGroup?: string;
  sourceDocId: string;
  sourceDocName: string;
  sourcePage: number;
  sourceQuote: string;
  quoteVerified: boolean;
  status: 'unreviewed' | 'confirmed' | 'corrected' | 'rejected' | 'needs_review';
  owner: string;
  dueDate?: string;
  affectedByAmendment?: boolean;
  mandatorySectionOrder?: number;
}

export interface TenderQuestion {
  id: string;
  question: string;
  sourcePage: number;
  status: 'offen' | 'eingereicht' | 'beantwortet';
  answer?: string;
  owner: string;
}

export interface ConceptSectionVersion {
  version: number;
  savedAt: string;
  author: string;
  content: string;
  note: string;
}

export interface ConceptSection {
  id: string;
  lot: string;
  criterionId: string;
  title: string;
  order: number;
  weightPercent: number;
  suggestedBlockIds: string[];
  matchedBlockIds: string[];
  excludedBlockIds: string[];
  matchReasons: Record<string, { score: number; reason: string }>;
  content: string;
  evidenceIds: string[];
  comments: { id: string; author: string; date: string; text: string; resolved?: boolean }[];
  versions: ConceptSectionVersion[];
  lastAuthorId: string;
  lastAuthorName: string;
  lastUpdatedAt: string;
  affectedByAmendment?: boolean;
  pendingAiSuggestion?: {
    id: string;
    scope: 'section' | 'selection';
    originalText: string;
    proposedText: string;
    reason: string;
    agentName: string;
  } | null;
  translatedEn?: string;
  translatedRu?: string;
  translatedUa?: string;
  translationReviewed?: boolean;
}

export interface ReviewFinding {
  id: string;
  severity: 'blocker' | 'warning' | 'info';
  ruleCode: string;
  title: string;
  detail: string;
  sectionId?: string;
  sourceRef?: string;
  suggestedFix?: string;
  autoFixAction?:
    | 'replace_placeholder'
    | 'remove_forbidden'
    | 'align_fte'
    | 'replace_standard'
    | 'fix_page_limit'
    | 'link_evidence';
}

export interface ApprovalSnapshot {
  id: string;
  versionLabel: string;
  approvedAt: string;
  authorId: string;
  authorName: string;
  reviewerId: string;
  reviewerName: string;
  comment: string;
  contentHash: string;
  blockingCountAtApproval: number;
  weightedScoreAtApproval: number;
  status: 'valid' | 'superseded';
}

export interface SlideCanvasElement {
  id: string;
  type: 'title' | 'body' | 'metric' | 'placeholder';
  text: string;
  x: number; // percentage 0-100
  y: number;
  w: number;
  h: number;
  color?: string;
}

export interface DeckSlide {
  id: string;
  sourceSlideNumber: number;
  title: string;
  template:
    | 'Deckblatt'
    | 'Agenda'
    | 'Zwei-Spalten'
    | 'Kennzahlen'
    | 'Zeitplan'
    | 'Team & Rollen'
    | 'Referenz'
    | 'Abschluss';
  included: boolean;
  accentColor: string;
  masterName: string;
  fontFamily: string;
  elements: SlideCanvasElement[];
}

export interface LayoutConfig {
  coverTitle: string;
  coverSubtitle: string;
  headerText: string;
  footerText: string;
  showPageNumbers: boolean;
  showToc: boolean;
  primaryColor: string;
  fontFamily: 'Manrope' | 'Fraunces' | 'Arial' | 'Calibri';
  pageLimit: number;
  simulate21PageOverflow: boolean;
  slides: DeckSlide[];
}

export interface ExportRecord {
  id: string;
  timestamp: string;
  actor: string;
  format: 'DOCX' | 'PDF' | 'PDF/A (Demo)' | 'PPTX';
  language: Language;
  snapshotId: string;
  fileName: string;
  submissionChannel?: 'customer' | 'winment_managed';
  submittedLocally?: boolean;
}

export interface TenderAmendment {
  id: string;
  title: string;
  issuedAt: string;
  summary: string;
  applied: boolean;
  appliedAt?: string;
  changes: {
    targetType: 'deadline' | 'weight' | 'requirement' | 'evidence' | 'section';
    targetId: string;
    label: string;
    before: string;
    after: string;
  }[];
}

export interface Tender {
  id: string;
  companyId: string;
  referenceNumber: string;
  title: string;
  authority: string;
  region: string;
  industry: string;
  lots: string[];
  deadline: string; // YYYY-MM-DD
  questionsDeadline: string;
  estimatedValueEur: number;
  pageLimit: number;
  owner: string;
  status:
    | 'Neu'
    | 'Qualifizierung'
    | 'In Bearbeitung'
    | 'In Prüfung'
    | 'Freigegeben'
    | 'Abgegeben'
    | 'Gewonnen'
    | 'Verloren'
    | 'Archiviert';
  currentStudioStep: 1 | 2 | 3 | 4 | 5 | 6;
  bidDecision: BidDecision;
  bidDecisionRationale: string;
  bidDecisionBy?: string;
  bidDecisionAt?: string;
  documents: TenderDocument[];
  requirements: TenderRequirement[];
  questions: TenderQuestion[];
  sections: ConceptSection[];
  amendment?: TenderAmendment;
  approvalStatus: ApprovalStatus;
  requestedReviewerId?: string;
  approvalHistory: ApprovalSnapshot[];
  layout: LayoutConfig;
  exports: ExportRecord[];
  submissionMode: 'customer' | 'winment_managed';
  submittedAt?: string;
  outcome?: {
    result: 'pending' | 'won' | 'lost';
    contractValueEur?: number;
    awardDocumentName?: string;
    awardDate?: string;
    reminder30DaysDate?: string;
    calculatedSuccessFeeEur?: number;
  };
  activity: { id: string; date: string; actor: string; message: string }[];
}

export type AiAgentId =
  | 'library_assistant'
  | 'profile_analyst'
  | 'concept_analyst'
  | 'competition_analyst'
  | 'onboarding_suggester'
  | 'curator'
  | 'tender_analyst'
  | 'architect'
  | 'adapter'
  | 'writer'
  | 'editor'
  | 'fact_checker'
  | 'auditor'
  | 'translator'
  | 'learning_agent'
  | 'help_guide';

export interface AiJob {
  id: string;
  companyId: string;
  agentId: AiAgentId;
  agentName: string;
  promptVersion: string;
  status: 'queued' | 'running' | 'validating' | 'completed' | 'failed' | 'fallback_completed';
  usedFallback: boolean;
  createdAt: string;
  durationMs: number;
  tokensSimulated: number;
  costEurSimulated: number;
  sources: string[];
  outputSummary: string;
  schemaValid: boolean;
  validationNotes: string;
  reviewerDecision: 'pending' | 'accepted' | 'edited' | 'rejected';
  errorMessage?: string;
}

export interface EvalQueueItem {
  id: string;
  anonymizedSnippet: string;
  category: string;
  humanCorrection: string;
  proposedRule: string;
  status: 'pending' | 'approved_rule' | 'dismissed';
  createdAt: string;
}

export interface InvoiceRecord {
  id: string;
  orderNumber: string;
  companyId: string;
  companyName: string;
  packageName: string;
  amountEur: number;
  discountEur: number;
  refundEur: number;
  status: 'offen' | 'bezahlt' | 'mahnung' | 'erstattet';
  issuedAt: string;
  paidAt?: string;
  documentName: string;
  notes: string;
  partnerShareEur: number;
  aiCostEur: number;
}

export interface ZohoLogEntry {
  id: string;
  system: 'Zoho CRM' | 'Zoho Bookings';
  action: string;
  timestamp: string;
  status: 'synced' | 'failed' | 'retried';
  payloadPreview: Record<string, string | number | boolean>;
  errorDetail?: string;
}

export interface DemoEmail {
  id: string;
  to: string;
  subject: string;
  body: string;
  code?: string;
  timestamp: string;
  read: boolean;
}

export interface AuditEntry {
  id: string;
  timestamp: string;
  companyId: string | 'platform';
  actorName: string;
  actorRole: UserRole | 'public';
  category:
    | 'Einwilligung'
    | 'Dokument'
    | 'Datenzugriff'
    | 'KI-Auftrag'
    | 'Bid-Entscheidung'
    | 'Freigabe'
    | 'Export'
    | 'Abrechnung'
    | 'System';
  action: string;
  detail: string;
}

export interface RegionExclusivityEntry {
  id: string;
  industry: string;
  city: string;
  status: 'verfügbar' | 'reserviert' | 'vergeben';
  holderCompany?: string;
}

export interface TenderScoutMatch {
  id: string;
  title: string;
  authority: string;
  city: string;
  industry: string;
  deadline: string;
  matchScore: number;
  estimatedValueEur: number;
  portal: string;
}

export interface AppState {
  version: number;
  demoDate: string; // YYYY-MM-DD (can be advanced via Demo Clock)
  language: Language;
  theme: ThemeMode;
  route: RouteId;
  activePersonaId: string;
  activeCompanyId: string; // tenant context
  activeTenderId: string;
  isAuthenticated: boolean;
  aiEnabled: boolean; // Toggle off to test rule-based fallback
  simulateNextAiFailure: boolean;
  companies: Company[];
  personas: Persona[];
  library: LibraryItem[];
  masterLibrary: LibraryItem[];
  tenders: Tender[];
  competitorAwards: CompetitorAwardRecord[];
  aiJobs: AiJob[];
  evalQueue: EvalQueueItem[];
  invoices: InvoiceRecord[];
  zohoLogs: ZohoLogEntry[];
  zohoConnected: { crm: boolean; bookings: boolean };
  demoInbox: DemoEmail[];
  auditLog: AuditEntry[];
  regionExclusivity: RegionExclusivityEntry[];
  tenderScoutMatches: TenderScoutMatch[];
  forbiddenPhrases: string[];
  promptVersions: { agentId: AiAgentId; name: string; version: string; updatedAt: string; active: boolean }[];
  glossary: { id: string; de: string; en: string; ru: string; ua: string }[];
  feedbackItems: { id: string; date: string; actor: string; route: string; message: string; rating: number }[];
  completedChecks: number[]; // Tracks 1-12 walkthrough checks
}
