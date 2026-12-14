import { z } from 'zod';
import { ProductError, now, type Identity, type Action } from './domain';
import type { ExtendedNetwork, PreparedProfile } from './types';
import { financialInput } from './financials';
const text = z.string().trim().min(1).max(2000),
  short = z.string().trim().min(1).max(160),
  url = z
    .string()
    .url()
    .refine((s) => s.startsWith('https://'), 'Use an HTTPS source.');
export const profileInput = z.object({
  id: z.string().uuid(),
  name: short,
  category: short,
  address: short,
  city: short,
  website: url,
  phone: short,
  contactEmail: z.string().email(),
  summary: text,
  offers: z.array(short).max(20),
  hours: text,
  contacts: z.array(short).max(12),
  channels: z.array(text).max(12),
  constraints: z.array(text).max(20),
  unknowns: z.array(text).min(1).max(25),
  sources: z
    .array(
      z.object({
        id: short,
        title: short,
        url,
        checkedAt: z.string().datetime(),
        note: z.string().max(2000),
      }),
    )
    .min(1)
    .max(20),
  prices: z
    .array(
      z.object({
        label: short,
        amountCents: z.number().int().min(0).max(100000000),
        unit: short,
        sourceId: short,
        note: text,
      }),
    )
    .max(25),
  opportunities: z
    .array(
      z.object({
        id: z.string().uuid(),
        title: short,
        description: text,
        partnerId: z.string().uuid(),
        nextStep: text,
      }),
    )
    .max(6),
});
export function manageProfile(n: ExtendedNetwork, u: Identity, a: Action, operator: boolean) {
  if (!operator) throw new ProductError('Only the founder can prepare business profiles.', 403);
  if (a.type === 'prepare-profile') {
    const data = profileInput.parse(a.data);
    if (data.contactEmail.toLowerCase() !== u.email.toLowerCase())
      throw new ProductError(
        'Use your own email while preparing a profile. Invite the owner separately.',
      );
    if (data.prices.some((p) => !data.sources.some((s) => s.id === p.sourceId)))
      throw new ProductError('Every published price needs a source.');
    n.profiles ||= [];
    const existing = n.profiles.find((p) => p.id === data.id);
    if (existing) {
      if (existing.status === 'claimed')
        throw new ProductError('The owner now manages this business.', 409);
      if (a.expectedRevision !== existing.revision)
        throw new ProductError('This profile changed. Refresh first.', 409);
      Object.assign(existing, data, { revision: existing.revision + 1 });
    } else {
      if (
        n.profiles.some(
          (p) =>
            p.name.toLowerCase() === data.name.toLowerCase() &&
            p.address.toLowerCase() === data.address.toLowerCase(),
        )
      )
        throw new ProductError('This profile already exists.', 409);
      n.profiles.push({
        ...data,
        status: 'prepared',
        preparedBy: u.userId,
        preparedAt: now(),
        revision: 1,
      });
    }
    return;
  }
  const input = z
    .object({
      profileId: z.string().uuid(),
      opportunityId: z.string().uuid(),
      financials: financialInput,
    })
    .parse(a.data);
  const profile = n.profiles?.find((p) => p.id === input.profileId);
  if (!profile || profile.status === 'claimed')
    throw new ProductError('Prepared profile unavailable.', 404);
  if (a.expectedRevision !== profile.revision)
    throw new ProductError('This profile changed. Refresh first.', 409);
  const opportunity = profile.opportunities.find((o) => o.id === input.opportunityId);
  if (!opportunity) throw new ProductError('Opportunity unavailable.', 404);
  opportunity.financials = { ...input.financials, updatedAt: now(), updatedBy: u.userId };
  profile.revision++;
}
export function claimProfile(n: ExtendedNetwork, u: Identity, profileId: string): PreparedProfile {
  const profile = n.profiles?.find((p) => p.id === profileId);
  if (!profile || profile.status === 'claimed' || n.businesses.some((b) => b.id === profileId))
    throw new ProductError('This business profile was already claimed or is unavailable.', 409);
  profile.status = 'claimed';
  profile.claimedBy = u.userId;
  profile.claimedAt = now();
  profile.revision++;
  return profile;
}
