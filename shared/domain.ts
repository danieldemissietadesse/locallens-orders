import { z } from 'zod';

export type Identity = { userId: string; email: string; displayName: string };
export type Account = { userId: string; email: string; name: string; joinedAt: string };
export type PublicBusiness = {
  id: string;
  name: string;
  category: string;
  address: string;
  city: string;
  website: string;
  offers: string[];
  needs: string[];
  listed: boolean;
  createdAt: string;
};
export type Business = PublicBusiness & {
  ownerId: string;
  revision: number;
  priority: string;
  notes: { id: string; text: string; at: string }[];
  settings: {
    paused: boolean;
    maxOrderCents: number | null;
    capacity: number | null;
    capacityUnit: string;
    noticeDays: number;
    deliveryWindow: string;
  };
};
export type Invite = {
  id: string;
  email: string;
  businessName: string;
  tokenHash: string;
  createdAt: string;
  expiresAt: string;
  acceptedBy?: string;
  revokedAt?: string;
  profileId?: string;
};
export type Line = {
  id: string;
  sellerId: string;
  buyerId: string;
  description: string;
  quantity: number;
  unit: string;
  unitPriceCents: number;
};
export type Economics = {
  extraCostCents: number;
  baselineCents: number;
  evidence: string;
  at: string;
};
export type Agreement = {
  id: string;
  createdBy: string;
  title: string;
  description: string;
  lines: Line[];
  dueDate: string;
  window: string;
  location: string;
  status: 'draft' | 'active' | 'completed' | 'cancelled';
  revision: number;
  termsVersion: number;
  approvals: Record<string, { version: number; by: string; at: string }>;
  estimates: Record<string, Economics>;
  outcomes: Record<string, Economics>;
  issues: { id: string; by: string; text: string; at: string; resolvedAt?: string }[];
  cancelApprovals: string[];
  changes: { by: string; text: string; at: string }[];
  createdAt: string;
  completedAt?: string;
};
export type AgreementView = Omit<Agreement, 'estimates' | 'outcomes' | 'approvals'> & {
  estimate: Economics | null;
  outcome: Economics | null;
  approvals: Record<string, { version: number; at: string }>;
  completedBy: string[];
};
export type Usage = {
  businessId: string;
  day: string;
  requests: number;
  inputTokens: number;
  outputTokens: number;
  leaseUntil: string | null;
  leaseId: string | null;
};
export type AccessRequest = {
  userId: string;
  email: string;
  businessName: string;
  city: string;
  note: string;
  at: string;
};
export type Network = {
  requests: AccessRequest[];
  version: 1;
  accounts: Account[];
  businesses: Business[];
  agreements: Agreement[];
  invites: Invite[];
  usage: Usage[];
};
export type Source = {
  id: string;
  businessId: string;
  name: string;
  mime: string;
  size: number;
  text: string | null;
  extraction: 'ready' | 'pending' | 'failed';
  createdAt: string;
};
export type Message = {
  id: string;
  businessId: string;
  role: 'user' | 'assistant';
  text: string;
  model: string | null;
  createdAt: string;
  suggestions?: Suggestion[];
};
export type Suggestion = { title: string; reason: string; businessIds: string[]; nextStep: string };
export type InviteView = Omit<Invite, 'tokenHash' | 'acceptedBy'> & { status: string };
export type Snapshot = {
  user: Identity;
  account: Account | null;
  business: Business | null;
  directory: PublicBusiness[];
  agreements: AgreementView[];
  messages: Message[];
  sources: Source[];
  ai: { configured: boolean; model: string };
  operator: boolean;
  accessRequest: AccessRequest | null;
  invitation: { businessName: string; expiresAt: string } | null;
  invitationError: string | null;
  admin: {
    accessRequests: AccessRequest[];
    invites: InviteView[];
    businesses: PublicBusiness[];
    accounts: number;
    agreements: number;
    completed: number;
    inputTokens: number;
    outputTokens: number;
    aiRequests: number;
  } | null;
};
export class ProductError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}
export const uid = () => crypto.randomUUID();
export const now = () => new Date().toISOString();
export const localDate = () =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/New_York',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
export const money = (c: number) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: c % 100 ? 2 : 0,
  }).format(c / 100);
export const emptyNetwork = (): Network => ({
  version: 1,
  requests: [],
  accounts: [],
  businesses: [],
  agreements: [],
  invites: [],
  usage: [],
});
export const participants = (a: Pick<Agreement, 'lines'>) => [
  ...new Set(a.lines.flatMap((l) => [l.sellerId, l.buyerId])),
];
export const ownBusiness = (n: Network, u: Identity) =>
  n.businesses.find((b) => b.ownerId === u.userId);
export function publicBusiness(b: Business): PublicBusiness {
  return {
    id: b.id,
    name: b.name,
    category: b.category,
    address: b.address,
    city: b.city,
    website: b.website,
    offers: b.offers,
    needs: b.needs,
    listed: b.listed,
    createdAt: b.createdAt,
  };
}
export function flows(
  a: Pick<Agreement, 'lines'> & {
    adjustments?: { lineId: string; amountCents: number; state: string }[];
  },
  id: string,
) {
  const total = (l: Line) =>
    l.quantity * l.unitPriceCents -
    (a.adjustments || [])
      .filter((x) => x.lineId === l.id && x.state === 'accepted')
      .reduce((s, x) => s + x.amountCents, 0);
  return {
    revenue: a.lines.filter((l) => l.sellerId === id).reduce((v, l) => v + total(l), 0),
    spending: a.lines.filter((l) => l.buyerId === id).reduce((v, l) => v + total(l), 0),
  };
}
export function benefit(a: Pick<Agreement, 'lines'>, id: string, e: Economics | null | undefined) {
  if (!e) return null;
  const f = flows(a, id);
  return f.revenue - f.spending - e.extraCostCents + e.baselineCents;
}
export function agreementView(a: Agreement, id: string): AgreementView {
  const { estimates, outcomes, approvals, ...shared } = a;
  return {
    ...shared,
    estimate: estimates[id] || null,
    outcome: outcomes[id] || null,
    completedBy: Object.keys(outcomes),
    approvals: Object.fromEntries(
      Object.entries(approvals).map(([k, v]) => [k, { version: v.version, at: v.at }]),
    ),
  };
}
export function visibleNetwork(n: Network, u: Identity, operator = false) {
  const b = ownBusiness(n, u),
    agreements = b ? n.agreements.filter((a) => participants(a).includes(b.id)) : [],
    known = new Set(agreements.flatMap(participants));
  return {
    accessRequest: n.requests.find((x) => x.userId === u.userId) || null,
    account: n.accounts.find((a) => a.userId === u.userId) || null,
    business: b || null,
    directory: b
      ? n.businesses.filter((x) => x.listed || x.id === b.id || known.has(x.id)).map(publicBusiness)
      : [],
    agreements: b ? agreements.map((a) => agreementView(a, b.id)) : [],
    admin: operator
      ? {
          accessRequests: n.requests.filter((x) => !n.accounts.some((a) => a.userId === x.userId)),
          invites: n.invites.map((i) => ({
            id: i.id,
            email: i.email,
            businessName: i.businessName,
            createdAt: i.createdAt,
            expiresAt: i.expiresAt,
            revokedAt: i.revokedAt,
            status: i.acceptedBy
              ? 'accepted'
              : i.revokedAt
                ? 'revoked'
                : Date.parse(i.expiresAt) < Date.now()
                  ? 'expired'
                  : 'pending',
          })),
          businesses: n.businesses.map(publicBusiness),
          accounts: n.accounts.length,
          agreements: n.agreements.length,
          completed: n.agreements.filter((a) => a.status === 'completed').length,
          inputTokens: n.usage.reduce((v, x) => v + x.inputTokens, 0),
          outputTokens: n.usage.reduce((v, x) => v + x.outputTokens, 0),
          aiRequests: n.usage.reduce((v, x) => v + x.requests, 0),
        }
      : null,
  };
}
export async function hashToken(token: string) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return [...new Uint8Array(bytes)].map((x) => x.toString(16).padStart(2, '0')).join('');
}
export function usableInvite(n: Network, u: Identity, tokenHash: string) {
  const i = n.invites.find((x) => x.tokenHash === tokenHash);
  if (!i || i.revokedAt || Date.parse(i.expiresAt) <= Date.now())
    throw new ProductError(
      'This invitation has expired or is no longer available. Ask for a new invitation.',
      403,
    );
  if (i.email.toLowerCase() !== u.email.toLowerCase())
    throw new ProductError('Sign in with the email address that received this invitation.', 403);
  if (i.acceptedBy && i.acceptedBy !== u.userId)
    throw new ProductError('This invitation has already been used.', 403);
  return i;
}
const cents = z.number().int().min(0).max(100_000_000),
  short = z.string().trim().min(1).max(160);
const website = z
  .string()
  .trim()
  .max(500)
  .refine((v) => !v || /^https?:\/\//i.test(v), 'Use an http or https website address.');
const profileSchema = z.object({
  name: short,
  category: short,
  address: z.string().trim().min(3).max(300),
  city: short,
  website,
  offers: z.array(short).max(20),
  needs: z.array(short).max(20),
  listed: z.boolean(),
  priority: z.string().trim().max(3000),
});
const settingsSchema = z
  .object({
    paused: z.boolean(),
    maxOrderCents: cents.nullable(),
    capacity: z.number().int().min(0).max(100000).nullable(),
    capacityUnit: z.string().trim().max(40),
    noticeDays: z.number().int().min(0).max(365),
    deliveryWindow: z.string().trim().max(200),
  })
  .refine((s) => s.capacity === null || !!s.capacityUnit, 'Add the unit for your daily capacity.');
const lineSchema = z.object({
  id: z.string().uuid(),
  sellerId: z.string().uuid(),
  buyerId: z.string().uuid(),
  description: short,
  quantity: z.number().int().min(1).max(100000),
  unit: z.string().trim().min(1).max(40),
  unitPriceCents: cents,
});
const termsSchema = z.object({
  title: short,
  description: z.string().trim().max(3000),
  lines: z.array(lineSchema).min(1).max(12),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  window: z.string().trim().min(1).max(200),
  location: z.string().trim().min(1).max(300),
});
const economicsSchema = z.object({
  extraCostCents: cents,
  baselineCents: cents,
  evidence: z.string().trim().min(1).max(2000),
});
export function approvalIssues(n: Network, a: Agreement, b: Business) {
  const problems: string[] = [],
    f = flows(a, b.id),
    e = a.estimates[b.id];
  if (b.settings.paused) problems.push('Resume your agent before approving new terms.');
  if (!e) problems.push('Add your private costs and comparison before approving.');
  else if ((benefit(a, b.id, e) ?? 0) <= 0)
    problems.push(
      'These terms do not provide a positive benefit using your saved costs. Revise the terms or your comparison.',
    );
  if (b.settings.maxOrderCents !== null && f.spending > b.settings.maxOrderCents)
    problems.push('This agreement exceeds your spending limit.');
  const outgoing = a.lines.filter((l) => l.sellerId === b.id),
    day = new Date(localDate() + 'T00:00:00Z');
  day.setUTCDate(day.getUTCDate() + b.settings.noticeDays);
  if (outgoing.length && Date.parse(a.dueDate + 'T23:59:59Z') < day.getTime())
    problems.push('The date does not meet your minimum notice.');
  if (outgoing.length && b.settings.capacity !== null && b.settings.capacityUnit) {
    const unit = b.settings.capacityUnit.toLowerCase(),
      ordered = outgoing
        .filter((l) => l.unit.toLowerCase() === unit)
        .reduce((s, l) => s + l.quantity, 0);
    const reserved = n.agreements
      .filter(
        (x) =>
          x.id !== a.id &&
          (x.status === 'active' || x.status === 'completed') &&
          x.dueDate === a.dueDate,
      )
      .flatMap((x) => x.lines)
      .filter((l) => l.sellerId === b.id && l.unit.toLowerCase() === unit)
      .reduce((s, l) => s + l.quantity, 0);
    if (ordered + reserved > b.settings.capacity)
      problems.push('Your capacity for this date is already committed.');
  }
  return problems;
}
function checkTerms(
  n: Network,
  terms: z.infer<typeof termsSchema>,
  actor: Business,
  previous?: Agreement,
) {
  if (
    !Number.isFinite(Date.parse(terms.dueDate + 'T12:00:00Z')) ||
    new Date(terms.dueDate + 'T12:00:00Z').toISOString().slice(0, 10) !== terms.dueDate
  )
    throw new ProductError('Choose a valid date.');
  if (terms.dueDate < localDate()) throw new ProductError('Choose today or a future date.');
  const ids = participants(terms);
  if (!ids.includes(actor.id) || ids.length < 2 || ids.length > 10)
    throw new ProductError('Include your business and between one and nine partners.');
  if (
    new Set(terms.lines.map((l) => l.id)).size !== terms.lines.length ||
    terms.lines.some((l) => l.sellerId === l.buyerId || l.quantity * l.unitPriceCents > 100_000_000)
  )
    throw new ProductError('Check the participants, quantities and prices.');
  if (previous && [...ids].sort().join() !== participants(previous).sort().join())
    throw new ProductError(
      'Keep the current participants when editing. Create another proposal to change partners.',
    );
  for (const id of ids) {
    const partner = n.businesses.find((b) => b.id === id);
    if (!partner || (!previous && id !== actor.id && !partner.listed))
      throw new ProductError('Choose a participating business from the network.');
  }
}
export type Action = {
  type: string;
  agreementId?: string;
  expectedRevision?: number;
  data?: unknown;
};
export function applyLiveAction(
  n: Network,
  u: Identity,
  raw: unknown,
  options: { operator: boolean; inviteHash?: string; issuedTokenHash?: string },
) {
  const a = z
      .object({
        type: z.string(),
        agreementId: z.string().uuid().optional(),
        expectedRevision: z.number().int().optional(),
        data: z.unknown().optional(),
      })
      .parse(raw),
    b = ownBusiness(n, u);
  if (a.type === 'request-access') {
    if (b) throw new ProductError('Your business is already registered.');
    const d = z
      .object({ businessName: short, city: short, note: z.string().trim().max(2000) })
      .parse(a.data);
    n.requests = n.requests.filter((x) => x.userId !== u.userId);
    n.requests.push({ ...d, userId: u.userId, email: u.email, at: now() });
    return;
  }
  if (a.type === 'invite') {
    if (!options.operator || !options.issuedTokenHash)
      throw new ProductError('Only the LocalLens operator can invite a business.', 403);
    const d = z
        .object({
          email: z.string().email().max(254),
          businessName: short,
          profileId: z.string().uuid().optional(),
        })
        .parse(a.data),
      email = d.email.toLowerCase();
    if (n.accounts.some((x) => x.email.toLowerCase() === email))
      throw new ProductError(
        'This email already has a workspace. They can use Sign in with their existing account; no new invitation is needed.',
      );
    if (
      n.invites.some(
        (x) =>
          x.email === email && !x.revokedAt && !x.acceptedBy && Date.parse(x.expiresAt) > Date.now(),
      )
    )
      throw new ProductError(
        'An active invitation already exists. Revoke it before issuing another.',
      );
    n.invites.unshift({
      id: uid(),
      ...d,
      email,
      tokenHash: options.issuedTokenHash,
      createdAt: now(),
      expiresAt: new Date(Date.now() + 7 * 86400000).toISOString(),
    });
    return;
  }
  if (a.type === 'revoke-invite') {
    if (!options.operator) throw new ProductError('Not permitted.', 403);
    const i = n.invites.find((x) => x.id === a.data);
    if (!i || i.acceptedBy) throw new ProductError('Only unused invitations can be revoked.');
    i.revokedAt = now();
    return;
  }
  if (a.type === 'register') {
    if (b) throw new ProductError('Your business is already registered.', 409);
    const d = profileSchema.extend({ authority: z.literal(true) }).parse(a.data),
      invite = options.operator ? null : usableInvite(n, u, options.inviteHash || '');
    const identity = (s: string) =>
      s
        .normalize('NFKC')
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '');
    if (
      n.businesses.some(
        (x) => identity(x.name) === identity(d.name) && identity(x.address) === identity(d.address),
      )
    )
      throw new ProductError(
        'This business is already registered. Contact the LocalLens operator for help accessing it.',
        409,
      );
    if (
      n.accounts.some((x) => x.email.toLowerCase() === u.email.toLowerCase() && x.userId !== u.userId)
    )
      throw new ProductError('This email already belongs to another account.', 409);
    const profile = profileSchema.parse(d);
    n.businesses.push({
      ...profile,
      id: uid(),
      ownerId: u.userId,
      revision: 1,
      createdAt: now(),
      notes: [],
      settings: {
        paused: false,
        maxOrderCents: null,
        capacity: null,
        capacityUnit: '',
        noticeDays: 0,
        deliveryWindow: '',
      },
    });
    if (!n.accounts.some((x) => x.userId === u.userId))
      n.accounts.push({ userId: u.userId, email: u.email, name: u.displayName, joinedAt: now() });
    if (invite) invite.acceptedBy = u.userId;
    return;
  }
  if (!b) throw new ProductError('Register your invited business to continue.', 403);
  if (a.type === 'profile' || a.type === 'settings') {
    if (a.expectedRevision !== b.revision)
      throw new ProductError('Your business details changed. Refresh before saving.', 409);
    if (a.type === 'profile') {
      const profile = profileSchema.parse(a.data),
        normalize = (s: string) =>
          s
            .normalize('NFKC')
            .toLowerCase()
            .replace(/[^a-z0-9]/g, '');
      if (
        n.businesses.some(
          (x) =>
            x.id !== b.id &&
            normalize(x.name) === normalize(profile.name) &&
            normalize(x.address) === normalize(profile.address),
        )
      )
        throw new ProductError('This business is already registered.', 409);
      Object.assign(b, profile);
    } else b.settings = settingsSchema.parse(a.data);
    b.revision++;
    return;
  }
  if (a.type === 'note') {
    b.notes.unshift({ id: uid(), text: z.string().trim().min(1).max(3000).parse(a.data), at: now() });
    b.notes = b.notes.slice(0, 100);
    b.revision++;
    return;
  }
  if (a.type === 'create-agreement') {
    if (b.settings.paused) throw new ProductError('Resume your agent before creating a proposal.');
    const d = termsSchema.extend({ requestId: z.string().uuid() }).parse(a.data),
      prior = n.agreements.find((x) => x.id === d.requestId);
    if (prior) {
      if (prior.createdBy === b.id) return;
      throw new ProductError('Please retry with a new proposal.', 409);
    }
    checkTerms(n, d, b);
    const { requestId, ...terms } = d;
    n.agreements.unshift({
      ...terms,
      id: requestId,
      createdBy: b.id,
      status: 'draft',
      revision: 1,
      termsVersion: 1,
      approvals: {},
      estimates: {},
      outcomes: {},
      issues: [],
      cancelApprovals: [],
      changes: [{ by: b.id, at: now(), text: 'Proposal created.' }],
      createdAt: now(),
    });
    return;
  }
  const deal = n.agreements.find((x) => x.id === a.agreementId);
  if (!deal || !participants(deal).includes(b.id))
    throw new ProductError('Agreement not found.', 404);
  if (a.expectedRevision !== deal.revision)
    throw new ProductError('This agreement changed. Refresh and review its current terms.', 409);
  const audit = (text: string) => deal.changes.push({ by: b.id, text, at: now() });
  switch (a.type) {
    case 'edit-agreement': {
      if (deal.status !== 'draft') throw new ProductError('Only draft terms can change.');
      const d = termsSchema.parse(a.data);
      checkTerms(n, d, b, deal);
      Object.assign(deal, d);
      deal.termsVersion++;
      deal.approvals = {};
      deal.estimates = {};
      audit('Terms revised. Every participant must review again.');
      break;
    }
    case 'estimate': {
      if (deal.status !== 'draft')
        throw new ProductError('Estimates can only change before activation.');
      deal.estimates[b.id] = { ...economicsSchema.parse(a.data), at: now() };
      delete deal.approvals[b.id];
      audit('Private economics updated.');
      break;
    }
    case 'approve': {
      if (deal.status !== 'draft')
        throw new ProductError('This agreement is no longer awaiting approval.');
      const issues = approvalIssues(n, deal, b);
      if (issues.length) throw new ProductError(issues[0]);
      deal.approvals[b.id] = { version: deal.termsVersion, by: u.userId, at: now() };
      if (participants(deal).every((id) => deal.approvals[id]?.version === deal.termsVersion)) {
        for (const id of participants(deal)) {
          const partner = n.businesses.find((x) => x.id === id)!;
          if (approvalIssues(n, deal, partner).length)
            throw new ProductError(
              'A participant’s limits changed. All parties must review the arrangement again.',
            );
        }
        deal.status = 'active';
        audit('All participants approved the current terms.');
      } else audit('Approval recorded for the current terms.');
      break;
    }
    case 'outcome': {
      if (deal.status !== 'active')
        throw new ProductError('An active agreement is required to record completion.');
      if (deal.issues.some((x) => !x.resolvedAt) || deal.cancelApprovals.length)
        throw new ProductError(
          'Resolve open issues or cancellation requests before recording completion.',
        );
      if (deal.outcomes[b.id])
        throw new ProductError('Your completion has already been recorded.', 409);
      const d = economicsSchema.extend({ fulfilled: z.literal(true) }).parse(a.data);
      deal.outcomes[b.id] = {
        extraCostCents: d.extraCostCents,
        baselineCents: d.baselineCents,
        evidence: d.evidence,
        at: now(),
      };
      if (participants(deal).every((id) => deal.outcomes[id])) {
        deal.status = 'completed';
        deal.completedAt = now();
        audit('Every participant confirmed completion.');
      } else audit('Completion recorded. Waiting for the other participants.');
      break;
    }
    case 'issue': {
      if (!['active', 'completed'].includes(deal.status))
        throw new ProductError('Report an issue on an active or completed agreement.');
      deal.issues.push({
        id: uid(),
        by: b.id,
        text: z.string().trim().min(1).max(2000).parse(a.data),
        at: now(),
      });
      audit('A fulfillment issue was reported.');
      break;
    }
    case 'resolve-issue': {
      const issue = deal.issues.find((x) => x.id === a.data);
      if (!issue || issue.by !== b.id)
        throw new ProductError('Only the business that reported an issue can resolve it.', 403);
      issue.resolvedAt = now();
      audit('A reported issue was resolved.');
      break;
    }
    case 'cancel': {
      if (
        deal.status === 'completed' ||
        deal.status === 'cancelled' ||
        Object.keys(deal.outcomes).length
      )
        throw new ProductError(
          'This agreement cannot be cancelled. Report an issue if a completed delivery needs attention.',
        );
      if (deal.status === 'draft') deal.status = 'cancelled';
      else {
        if (!deal.cancelApprovals.includes(b.id)) deal.cancelApprovals.push(b.id);
        if (participants(deal).every((id) => deal.cancelApprovals.includes(id)))
          deal.status = 'cancelled';
      }
      audit(
        deal.status === 'cancelled'
          ? 'Agreement cancelled.'
          : 'Cancellation requested. Other participants must confirm.',
      );
      break;
    }
    case 'keep-agreement': {
      if (deal.status !== 'active') throw new ProductError('This agreement is not active.');
      deal.cancelApprovals = [];
      audit('Cancellation declined. The agreement remains active.');
      break;
    }
    case 'repeat': {
      if (b.settings.paused) throw new ProductError('Resume your agent before creating a proposal.');
      if (deal.status !== 'completed' || deal.issues.some((x) => !x.resolvedAt))
        throw new ProductError('Complete and resolve this agreement before repeating it.');
      const d = z.object({ requestId: z.string().uuid(), dueDate: z.string() }).parse(a.data);
      const prior = n.agreements.find((x) => x.id === d.requestId);
      if (prior) {
        if (prior.createdBy === b.id) return;
        throw new ProductError('Please retry with a new proposal.', 409);
      }
      const terms = termsSchema.parse({ ...deal, dueDate: d.dueDate });
      checkTerms(n, terms, b, deal);
      n.agreements.unshift({
        ...terms,
        id: d.requestId,
        createdBy: b.id,
        status: 'draft',
        revision: 1,
        termsVersion: 1,
        approvals: {},
        estimates: {},
        outcomes: {},
        issues: [],
        cancelApprovals: [],
        changes: [
          {
            by: b.id,
            at: now(),
            text: 'Repeat proposed. New approval is required from every participant.',
          },
        ],
        createdAt: now(),
      });
      break;
    }
    default:
      throw new ProductError('Unknown action.');
  }
  deal.revision++;
}
