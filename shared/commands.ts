import { z } from 'zod';
import {
  applyLiveAction,
  ownBusiness,
  participants,
  ProductError,
  uid,
  now,
  flows,
  type Identity,
  type Action,
} from './domain';
import type { ExtendedNetwork, ExtendedAgreement, ExtraBusiness } from './types';
import { registrationInviteHash } from './access';
import { manageProfile, claimProfile } from './profiles';
const text = z.string().trim().min(1).max(2000),
  cents = z.number().int().min(0).max(100000000);
const terms = z.object({
  paymentTerms: text,
  cancellationTerms: text,
  confirmBy: z.string().datetime(),
  productionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});
const week = (s: string) => {
  const d = new Date(s + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
};
export function checkWeekly(n: ExtendedNetwork, a: ExtendedAgreement, b: ExtraBusiness) {
  const limit = b.preferences?.weeklyLimitCents;
  if (limit == null) return;
  const spent = n.agreements
    .filter(
      (x) =>
        x.id !== a.id &&
        ['active', 'completed'].includes(x.status) &&
        week(x.dueDate) === week(a.dueDate),
    )
    .reduce((s, x) => s + flows(x, b.id).spending, 0);
  if (spent + flows(a, b.id).spending > limit)
    throw new ProductError('This agreement exceeds your weekly spending limit.');
}
export function applyCommand(
  n: ExtendedNetwork,
  u: Identity,
  a: Action,
  options: { operator: boolean; inviteHash?: string; issuedTokenHash?: string },
) {
  const b = ownBusiness(n, u) as ExtraBusiness | undefined;
  if (a.type === 'prepare-profile' || a.type === 'price-profile-opportunity') {
    manageProfile(n, u, a, options.operator);
    return;
  }
  if (a.type === 'invite' && (a.data as any)?.profileId) {
    const p = n.profiles?.find((p) => p.id === (a.data as any).profileId);
    if (!p || p.status === 'claimed')
      throw new ProductError('This profile is already claimed or unavailable.', 409);
    if (
      n.invites.some(
        (i) =>
          i.profileId === p.id &&
          !i.acceptedBy &&
          !i.revokedAt &&
          Date.parse(i.expiresAt) > Date.now(),
      )
    )
      throw new ProductError(
        'This business already has an active invitation. Revoke it before changing the recipient.',
      );
    a = { ...a, data: { ...(a.data as object), businessName: p.name } };
  }
  if (a.type === 'register') {
    if (b) throw new ProductError('Your workspace is already set up. Sign in to continue.', 409);
    const inviteHash = registrationInviteHash(n, u, options.operator, options.inviteHash),
      pending = n.invites.find((i) => i.tokenHash === inviteHash);
    const prepared = pending?.profileId ? claimProfile(n, u, pending.profileId) : null;
    applyLiveAction(n, u, a, { ...options, inviteHash });
    const created = ownBusiness(n, u) as ExtraBusiness;
    if (prepared) created.id = prepared.id;
    created.testAccount = /^LocalLens test\b/i.test(created.name);
    created.preferences = { weeklyLimitCents: null, notifications: 'decisions' };
    return;
  }
  if (a.type === 'preferences') {
    if (!b) throw new ProductError('Business not found.', 404);
    if (a.expectedRevision !== b.revision)
      throw new ProductError('Your controls changed. Refresh before saving.', 409);
    b.preferences = z
      .object({ weeklyLimitCents: cents.nullable(), notifications: z.enum(['decisions', 'daily']) })
      .parse(a.data);
    b.revision++;
    return;
  }
  if (a.type === 'operator-effort') {
    if (!options.operator) throw new ProductError('Not permitted.', 403);
    const d = z.object({ minutes: z.number().int().min(1).max(1440), note: text }).parse(a.data);
    n.effort = [{ ...d, id: uid(), by: u.userId, at: now() }, ...(n.effort || [])].slice(0, 100);
    return;
  }
  const agreement = n.agreements.find((x) => x.id === a.agreementId);
  if (a.type === 'create-agreement' || a.type === 'edit-agreement') {
    const data = a.data as Record<string, unknown>,
      t = terms.parse(data);
    if (Date.parse(t.confirmBy) <= Date.now())
      throw new ProductError('Set a future confirmation deadline.');
    if (
      t.productionDate > String(data.dueDate) ||
      t.productionDate < new Date().toISOString().slice(0, 10)
    )
      throw new ProductError('Production must be between today and delivery.');
    const ids = participants(data as unknown as ExtendedAgreement);
    if (
      b &&
      ids.some(
        (id) =>
          Boolean(n.businesses.find((x) => x.id === id)?.testAccount) !== Boolean(b.testAccount),
      )
    )
      throw new ProductError('Test accounts can only make agreements with other test accounts.');
    applyLiveAction(n, u, a, options);
    const d =
      a.type === 'create-agreement' ? n.agreements.find((x) => x.id === data.requestId) : agreement;
    Object.assign(d!, t);
    return;
  }
  if (['milestone', 'adjustment', 'approve-adjustment', 'decline-adjustment'].includes(a.type)) {
    if (!b || !agreement || !participants(agreement).includes(b.id))
      throw new ProductError('Agreement not found.', 404);
    if (a.expectedRevision !== agreement.revision)
      throw new ProductError('This agreement changed. Refresh first.', 409);
    if (agreement.status !== 'active' || Object.keys(agreement.outcomes).length)
      throw new ProductError('Update fulfillment before any participant records a final result.');
    if (a.type === 'milestone') {
      const d = z
        .object({
          kind: z.enum(['prepared', 'ready', 'collected', 'received']),
          quantity: z.number().int().min(0).max(100000).optional(),
          evidence: text,
          sourceId: z.string().optional(),
        })
        .parse(a.data);
      if (['prepared', 'ready'].includes(d.kind) && !agreement.lines.some((l) => l.sellerId === b.id))
        throw new ProductError('Only a supplying business can mark preparation.');
      if (d.kind === 'received' && !agreement.lines.some((l) => l.buyerId === b.id))
        throw new ProductError('Only a receiving business can confirm receipt.');
      (agreement.milestones ||= []).push({ ...d, id: uid(), by: b.id, at: now() });
    } else if (a.type === 'adjustment') {
      const d = z
        .object({ lineId: z.string().uuid(), amountCents: cents.positive(), reason: text })
        .parse(a.data);
      const l = agreement.lines.find((x) => x.id === d.lineId);
      if (!l || ![l.sellerId, l.buyerId].includes(b.id))
        throw new ProductError('Choose a line involving your business.');
      const credits = (agreement.adjustments || [])
        .filter((x) => x.lineId === l.id && x.state !== 'declined')
        .reduce((s, x) => s + x.amountCents, 0);
      if (credits + d.amountCents > l.quantity * l.unitPriceCents)
        throw new ProductError('Credits cannot exceed the line amount.');
      (agreement.adjustments ||= []).push({
        ...d,
        id: uid(),
        proposedBy: b.id,
        approvals: [b.id],
        state: 'proposed',
        createdAt: now(),
      });
    } else {
      const item = agreement.adjustments?.find((x) => x.id === a.data),
        line = agreement.lines.find((x) => x.id === item?.lineId);
      if (
        !item ||
        !line ||
        ![line.sellerId, line.buyerId].includes(b.id) ||
        item.state !== 'proposed'
      )
        throw new ProductError('This credit is no longer awaiting your decision.');
      if (a.type === 'decline-adjustment') item.state = 'declined';
      else {
        if (!item.approvals.includes(b.id)) item.approvals.push(b.id);
        if ([line.sellerId, line.buyerId].every((id) => item.approvals.includes(id)))
          item.state = 'accepted';
      }
    }
    agreement.changes.push({
      by: b.id,
      text: a.type === 'milestone' ? 'Fulfillment updated.' : 'Credit decision recorded.',
      at: now(),
    });
    agreement.revision++;
    return;
  }
  if (a.type === 'approve' && b && agreement) {
    if (agreement.confirmBy && Date.parse(agreement.confirmBy) < Date.now())
      throw new ProductError(
        'The confirmation deadline passed. Revise the terms and request fresh approval.',
      );
    checkWeekly(n, agreement, b);
    for (const id of participants(agreement))
      if (id !== b.id && agreement.approvals[id]?.version === agreement.termsVersion)
        checkWeekly(n, agreement, n.businesses.find((x) => x.id === id)!);
  }
  if (a.type === 'outcome' && b && agreement) {
    if (agreement.adjustments?.some((x) => x.state === 'proposed'))
      throw new ProductError('Resolve proposed credits before recording a result.');
    if (!agreement.milestones?.some((x) => x.by === b.id))
      throw new ProductError('Record your fulfillment evidence before saving a result.');
  }
  applyLiveAction(n, u, a, options);
  if (a.type === 'repeat') {
    const data = a.data as { requestId: string; dueDate: string };
    const repeated = n.agreements.find((x) => x.id === data.requestId);
    if (repeated && agreement) {
      repeated.paymentTerms = agreement.paymentTerms;
      repeated.cancellationTerms = agreement.cancellationTerms;
      repeated.productionDate = data.dueDate;
      repeated.confirmBy = new Date(
        Math.min(Date.now() + 86400000, Date.parse(data.dueDate + 'T12:00:00Z')),
      ).toISOString();
    }
  }
}
