import type { PrivacySettings, ConsentEvent, ConnectionRequest } from './privacy';
import type { Business, Network, Agreement, Snapshot, Source, Message } from './domain';
export type Fact = {
  id: string;
  businessId: string;
  label: string;
  value: string;
  unit: string;
  sourceId: string | null;
  sourceName: string;
  locator: string;
  status: 'review' | 'confirmed' | 'superseded';
  createdAt: string;
  confirmedAt?: string;
  validUntil?: string;
  revision: number;
};
export type Job = {
  id: string;
  businessId: string;
  kind: 'extract' | 'review' | 'deadline';
  state: 'queued' | 'running' | 'completed' | 'failed' | 'paused';
  title: string;
  sourceId?: string;
  agreementId?: string;
  dueAt: string;
  createdAt: string;
  updatedAt: string;
  attempts: number;
  leaseId?: string;
  leaseUntil?: string;
  error?: string;
  result?: string;
  inputTokens?: number;
  outputTokens?: number;
  model?: string;
};
export type FinancialEstimate = {
  revenueCents: number | null;
  purchaseCents: number | null;
  extraCostCents: number | null;
  avoidedCostCents: number | null;
  displacedCents: number | null;
  feeCents: number | null;
  period: string;
  evidence: string;
  updatedAt: string;
  updatedBy: string;
};
export type WorkItem = {
  id: string;
  businessId: string;
  title: string;
  description: string;
  state: 'open' | 'done' | 'dismissed';
  kind: 'decision' | 'information' | 'opportunity' | 'exception';
  createdAt: string;
  agreementId?: string;
  partnerIds?: string[];
  jobId?: string;
  financials?: FinancialEstimate;
  revision?: number;
};
export type ProfileSource = {
  id: string;
  title: string;
  url: string;
  checkedAt: string;
  note: string;
};
export type PublishedPrice = {
  label: string;
  amountCents: number;
  unit: string;
  sourceId: string;
  note: string;
};
export type PreparedProfile = {
  id: string;
  name: string;
  category: string;
  address: string;
  city: string;
  website: string;
  phone: string;
  contactEmail: string;
  summary: string;
  offers: string[];
  hours: string;
  contacts: string[];
  channels: string[];
  constraints: string[];
  unknowns: string[];
  sources: ProfileSource[];
  prices: PublishedPrice[];
  opportunities: {
    id: string;
    title: string;
    description: string;
    partnerId: string;
    nextStep: string;
    financials?: FinancialEstimate;
  }[];
  status: 'prepared' | 'claimed';
  preparedBy: string;
  preparedAt: string;
  claimedBy?: string;
  claimedAt?: string;
  revision: number;
};
export type Milestone = {
  id: string;
  kind: 'prepared' | 'ready' | 'collected' | 'received';
  by: string;
  at: string;
  quantity?: number;
  evidence: string;
  sourceId?: string;
};
export type Adjustment = {
  id: string;
  lineId: string;
  amountCents: number;
  reason: string;
  proposedBy: string;
  approvals: string[];
  state: 'proposed' | 'accepted' | 'declined';
  createdAt: string;
};
export type ExtraBusiness = Business & {
  privacy?: PrivacySettings;
  testAccount?: boolean;
  preferences?: { weeklyLimitCents: number | null; notifications: 'decisions' | 'daily' };
  lastReviewAt?: string;
  sourceCount?: number;
};
export type ExtendedAgreement = Agreement & {
  milestones?: Milestone[];
  adjustments?: Adjustment[];
  paymentTerms?: string;
  cancellationTerms?: string;
  confirmBy?: string;
  productionDate?: string;
};
export type ExtendedNetwork = Omit<Network, 'businesses' | 'agreements'> & {
  businesses: ExtraBusiness[];
  agreements: ExtendedAgreement[];
  profiles?: PreparedProfile[];
  effort?: { id: string; minutes: number; note: string; at: string; by: string }[];
};
export type Resource = {
  id: string;
  businessId: string;
  name: string;
  date: string;
  capacity: number;
  unit: string;
  revision: number;
};
export type ResourceReservation = {
  id: string;
  businessId: string;
  resourceId: string;
  agreementId: string;
  quantity: number;
  termsVersion: number;
};
export type PlatformSnapshot = Omit<Snapshot, 'sources' | 'business' | 'agreements' | 'invitation'> &
  ProfileSnapshot & {
    invitation: { businessName: string; expiresAt: string; profile?: PreparedProfile } | null;
    sources: (Source & { revision?: number })[];
    facts: Fact[];
    jobs: Job[];
    work: WorkItem[];
    resources: Resource[];
    reservations: ResourceReservation[];
    mobileSessions: {
      id: string;
      deviceName: string;
      createdAt: string;
      expiresAt: string;
      current: boolean;
    }[];
    business: ExtraBusiness | null;
    agreements: (Snapshot['agreements'][number] & {
      milestones?: Milestone[];
      adjustments?: Adjustment[];
      paymentTerms?: string;
      cancellationTerms?: string;
      confirmBy?: string;
    })[];
    operatorJobs?: Pick<
      Job,
      'id' | 'businessId' | 'kind' | 'state' | 'title' | 'dueAt' | 'updatedAt' | 'attempts'
    >[];
    effort?: ExtendedNetwork['effort'];
    notificationCount: number;
    serverTime: string;
    privacy?: PrivacySettings;
    consentHistory?: ConsentEvent[];
    connections?: ConnectionRequest[];
    billing?: BillingSnapshot;
    role?: 'founder' | 'business' | 'pending';
    founderWorkspaces?: WorkspaceSummary[];
    workspaceInspection?: WorkspaceInspection;
    workspaceAccess?: WorkspaceAccess[];
    operatorConnections?: {
      businessId: string;
      businessName: string;
      provider: string;
      updatedAt: string;
    }[];
  };
export type ApiMessage = Message;
export type ProfileSnapshot = {
  productionCompleted?: number;
  preparedProfiles?: PreparedProfile[];
  businessResearch?: PreparedProfile | null;
};

export type BillingSnapshot = {
  configured: boolean;
  enabled: boolean;
  mode: 'test' | 'live' | 'unconfigured';
  status: string;
  canManage: boolean;
  cancelAt?: string | null;
  plan: { amountCents: number; currency: string; interval: string } | null;
  accounts?: { businessId: string; name: string; status: string }[];
};

export type WorkspaceSummary = {
  id: string;
  name: string;
  category: string;
  city: string;
  kind: 'active' | 'prepared';
  testAccount: boolean;
};
export type WorkspaceInspection = { businessId: string; kind: 'active' | 'prepared'; readOnly: true };
export type WorkspaceAccess = {
  id: string;
  at: string;
  actor: string;
  kind: 'workspace' | 'source';
  sourceName?: string;
};
