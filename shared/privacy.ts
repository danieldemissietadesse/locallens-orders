import { z } from 'zod';
import { ProductError, type Identity } from './domain';
import type { ExtraBusiness } from './types';
export const PRIVACY_VERSION = '2026-09-20';
export type PrivacySettings = {
  revision: number;
  serviceAnalysis: boolean;
  policyVersion: string;
  updatedAt: string | null;
  updatedBy: string | null;
};
export type ConsentEvent = {
  id: string;
  businessId: string;
  actorId: string;
  purpose: 'service-analysis';
  allowed: boolean;
  policyVersion: string;
  revision: number;
  at: string;
};
export type ConnectionRequest = {
  id: string;
  businessId: string;
  provider: 'shopify' | 'square' | 'quickbooks' | 'other';
  status: 'requested' | 'withdrawn';
  scope: 'business-summary-readonly';
  at: string;
  updatedAt: string;
};
export const privacyOf = (b: ExtraBusiness): PrivacySettings =>
  b.privacy || {
    revision: 0,
    serviceAnalysis: false,
    policyVersion: PRIVACY_VERSION,
    updatedAt: null,
    updatedBy: null,
  };
export const analysisAllowed = (b: ExtraBusiness) =>
  privacyOf(b).serviceAnalysis && !b.settings.paused;
export const analysisOutputAllowed = (b: ExtraBusiness, consentRevision: number) =>
  analysisAllowed(b) && privacyOf(b).revision === consentRevision;
export function consentChange(
  b: ExtraBusiness,
  u: Identity,
  input: unknown,
  revision: number | undefined,
  at: string,
) {
  if (b.ownerId !== u.userId)
    throw new ProductError('Only this business owner can change data permissions.', 403);
  const d = z
      .object({ serviceAnalysis: z.boolean(), policyVersion: z.literal(PRIVACY_VERSION) })
      .strict()
      .parse(input),
    previous = privacyOf(b);
  if (previous.revision !== revision)
    throw new ProductError('Data permissions changed. Refresh and try again.', 409);
  b.privacy = {
    revision: previous.revision + 1,
    serviceAnalysis: d.serviceAnalysis,
    policyVersion: d.policyVersion,
    updatedAt: at,
    updatedBy: u.userId,
  };
  return b.privacy;
}
// No training pipeline is enabled. Consent to service analysis or a connector never grants training rights.
export const trainingPolicy = {
  enabled: false,
  consentRequired: true,
  scope: 'dataset-specific',
  status: 'not-available',
} as const;
