import { describe, expect, it } from 'vitest';
import { DATA_LIMITS } from '../config/limits.js';
import {
  apiWriteLimiter,
  authLimiter,
  commentLimiter,
  publicActionLimiter,
  socialActionLimiter,
  uploadLimiter,
} from '../middleware/rateLimiters.js';

describe('anti-abuse data limits & rate limiters', () => {
  it('defines finite positive storage caps for every user-creatable entity', () => {
    expect(DATA_LIMITS.maxExhibitionsPerUser).toBeGreaterThan(0);
    expect(DATA_LIMITS.maxInvitedUsersPerExhibition).toBeGreaterThan(0);
    expect(DATA_LIMITS.maxCommentsPerExhibition).toBeGreaterThan(0);
    expect(DATA_LIMITS.maxCommentsPerUserPerExhibition).toBeGreaterThan(0);
    expect(DATA_LIMITS.maxFollowingPerUser).toBeGreaterThan(0);
    expect(DATA_LIMITS.maxNotificationsPerUser).toBeGreaterThan(0);
    expect(DATA_LIMITS.notificationTtlSeconds).toBe(90 * 24 * 60 * 60);
    expect(DATA_LIMITS.notificationDedupWindowMs).toBeGreaterThan(0);
  });

  it('exports Express middleware functions for all rate limit tiers', () => {
    for (const mw of [
      authLimiter,
      publicActionLimiter,
      apiWriteLimiter,
      commentLimiter,
      uploadLimiter,
      socialActionLimiter,
    ]) {
      expect(typeof mw).toBe('function');
    }
  });
});
