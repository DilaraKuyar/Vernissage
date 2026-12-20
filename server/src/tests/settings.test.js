import { describe, expect, it } from 'vitest';
import { DEFAULT_USER_SETTINGS, normalizeSettings } from '../models/User.js';
import { isNotificationEnabled } from '../services/notifications.js';
import { updateSettingsSchema } from '../validators/users.js';

describe('user settings normalization & validation', () => {
  it('fills sensible defaults for legacy users without settings', () => {
    expect(normalizeSettings(undefined)).toEqual(DEFAULT_USER_SETTINGS);
    expect(normalizeSettings({ profileVisibility: 'invalid', allowFollows: false })).toEqual({
      ...DEFAULT_USER_SETTINGS,
      allowFollows: false,
    });
  });

  it('respects per-type notification preferences', () => {
    const prefs = {
      notifications: {
        follow: false,
        comment: true,
        exhibitionLike: false,
        collectionLike: true,
        newExhibition: false,
        privateInvite: true,
      },
    };
    expect(isNotificationEnabled(prefs, 'follow')).toBe(false);
    expect(isNotificationEnabled(prefs, 'comment')).toBe(true);
    expect(isNotificationEnabled(prefs, 'exhibition_like')).toBe(false);
    expect(isNotificationEnabled(prefs, 'collection_like')).toBe(true);
    expect(isNotificationEnabled(prefs, 'new_exhibition')).toBe(false);
    expect(isNotificationEnabled(prefs, 'private_invite')).toBe(true);
  });

  it('validates updateSettingsSchema payloads', () => {
    expect(
      updateSettingsSchema.safeParse({
        profileVisibility: 'followers',
        defaultExhibitionVisibility: 'unlisted',
        allowComments: 'followers',
        notifications: { follow: false },
      }).success
    ).toBe(true);
    expect(updateSettingsSchema.safeParse({}).success).toBe(false);
    expect(updateSettingsSchema.safeParse({ profileVisibility: 'secret' }).success).toBe(false);
  });
});
