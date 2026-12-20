import { describe, expect, it } from 'vitest';
import { canView, extractInviteToken, tokensMatch } from '../controllers/exhibitions.js';
import {
  createExhibitionSchema,
  inviteUserSchema,
  updateExhibitionSchema,
} from '../validators/exhibitions.js';

const owner = { _id: '507f1f77bcf86cd799439011', role: 'user' };
const admin = { _id: '507f1f77bcf86cd799439099', role: 'admin' };
const invited = { _id: '507f1f77bcf86cd799439022', role: 'user' };
const stranger = { _id: '507f1f77bcf86cd799439033', role: 'user' };

describe('exhibition visibility access control (canView)', () => {
  it('allows anyone to view published public exhibitions and legacy docs without visibility', () => {
    const pub = { owner: owner._id, status: 'published', visibility: 'public' };
    const legacy = { owner: owner._id, status: 'published' };
    expect(canView(null, pub)).toBe(true);
    expect(canView(stranger, pub)).toBe(true);
    expect(canView(null, legacy)).toBe(true);
  });

  it('blocks non-owners from drafts regardless of visibility or invite token', () => {
    const draft = {
      owner: owner._id,
      status: 'draft',
      visibility: 'unlisted',
      inviteToken: 'secret-token',
      invitedUsers: [invited._id],
    };
    expect(canView(null, draft, 'secret-token')).toBe(false);
    expect(canView(invited, draft, 'secret-token')).toBe(false);
    expect(canView(owner, draft)).toBe(true);
    expect(canView(admin, draft)).toBe(true);
  });

  it('restricts private exhibitions to owner, admin, and invited users only', () => {
    const priv = {
      owner: owner._id,
      status: 'published',
      visibility: 'private',
      invitedUsers: [invited._id],
    };
    expect(canView(null, priv)).toBe(false);
    expect(canView(stranger, priv)).toBe(false);
    expect(canView(invited, priv)).toBe(true);
    expect(canView(owner, priv)).toBe(true);
    expect(canView(admin, priv)).toBe(true);
  });

  it('restricts unlisted exhibitions to valid invite tokens (plus owner/admin)', () => {
    const unlisted = {
      owner: owner._id,
      status: 'published',
      visibility: 'unlisted',
      inviteToken: 'valid-secret-token-123',
    };
    expect(canView(null, unlisted)).toBe(false);
    expect(canView(stranger, unlisted, 'wrong-token')).toBe(false);
    expect(canView(null, unlisted, 'valid-secret-token-123')).toBe(true);
    expect(canView(stranger, unlisted, 'valid-secret-token-123')).toBe(true);
    expect(canView(owner, unlisted)).toBe(true);
    expect(canView(admin, unlisted)).toBe(true);

    // Revoked token (null) denies guests immediately
    const revoked = { ...unlisted, inviteToken: null };
    expect(canView(null, revoked, 'valid-secret-token-123')).toBe(false);
    expect(canView(owner, revoked)).toBe(true);
  });
});

describe('invite token helpers and validators', () => {
  it('matches tokens safely and extracts from query or header', () => {
    expect(tokensMatch('abc123', 'abc123')).toBe(true);
    expect(tokensMatch('abc123', 'abc124')).toBe(false);
    expect(tokensMatch('abc123', 'abc')).toBe(false);
    expect(tokensMatch(null, 'abc')).toBe(false);

    expect(extractInviteToken({ query: { invite: '  tok-1 ' }, headers: {} })).toBe('tok-1');
    expect(extractInviteToken({ query: {}, headers: { 'x-invite-token': 'tok-2' } })).toBe('tok-2');
    expect(extractInviteToken({ query: {}, headers: {} })).toBe(null);
  });

  it('validates visibility and invite user payloads', () => {
    expect(createExhibitionSchema.parse({ title: 'Secret Salon' }).visibility).toBe('public');
    expect(
      createExhibitionSchema.parse({ title: 'Secret Salon', visibility: 'private' }).visibility
    ).toBe('private');
    expect(
      updateExhibitionSchema.safeParse({ visibility: 'secret' }).success
    ).toBe(false);
    expect(inviteUserSchema.safeParse({ identifier: 'curator1' }).success).toBe(true);
    expect(inviteUserSchema.safeParse({ identifier: ' ' }).success).toBe(false);
  });
});
