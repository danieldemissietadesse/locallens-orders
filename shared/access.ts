import { ProductError, ownBusiness, type Network, type Identity, type Invite } from './domain';

export type InvitationPreview = {
  status: 'pending' | 'accepted' | 'expired' | 'revoked' | 'unavailable';
  businessName?: string;
  expiresAt?: string;
  emailHint?: string;
};

export function invitationPreview(
  network: Network,
  tokenHash: string,
  at = Date.now(),
): InvitationPreview {
  const invite = network.invites.find((i) => i.tokenHash === tokenHash);
  if (!invite) return { status: 'unavailable' };
  const status = invite.acceptedBy
    ? 'accepted'
    : invite.revokedAt
      ? 'revoked'
      : Date.parse(invite.expiresAt) <= at
        ? 'expired'
        : 'pending';
  return {
    status,
    businessName: invite.businessName,
    expiresAt: invite.expiresAt,
    emailHint: invite.email.slice(0, 2) + '…@' + invite.email.split('@')[1],
  };
}

// A verified identity can resume an unused invitation without retaining its URL.
// An explicit link never silently selects a different business invitation.
export function invitationForIdentity(
  network: Network,
  user: Identity,
  tokenHash?: string,
  at = Date.now(),
): Invite | null {
  if (ownBusiness(network, user)) return null;
  const invite = tokenHash
    ? network.invites.find((i) => i.tokenHash === tokenHash)
    : network.invites.find(
        (i) =>
          i.email.toLowerCase() === user.email.toLowerCase() &&
          !i.acceptedBy &&
          !i.revokedAt &&
          Date.parse(i.expiresAt) > at,
      );
  if (!invite) {
    if (tokenHash)
      throw new ProductError(
        'This invitation is unavailable. Existing members can sign in without it; for first-time access, ask the founder for a new invitation.',
        403,
      );
    return null;
  }
  if (invite.email.toLowerCase() !== user.email.toLowerCase())
    throw new ProductError(
      'This invitation is for a different email address. Switch to the account that received it.',
      403,
    );
  if (invite.acceptedBy)
    throw new ProductError(
      'This invitation was already accepted. Sign in with the account you used before. Contact the founder if your workspace is missing.',
      403,
    );
  if (invite.revokedAt || Date.parse(invite.expiresAt) <= at)
    throw new ProductError(
      'This invitation is no longer active. Existing members can sign in without it; for first-time access, ask the founder for a new invitation.',
      403,
    );
  return invite;
}

export function registrationInviteHash(
  network: Network,
  user: Identity,
  operator: boolean,
  tokenHash?: string,
): string | undefined {
  if (operator) return undefined;
  const invitation = invitationForIdentity(network, user, tokenHash);
  if (!invitation)
    throw new ProductError(
      'An invitation is needed to create a business workspace. Signing in does not grant network access.',
      403,
    );
  return invitation.tokenHash;
}
