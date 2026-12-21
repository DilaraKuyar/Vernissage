// Centralized anti-abuse and storage quotas to prevent unbounded / infinite data growth.
// Every user-creatable collection has an explicit per-user or per-resource cap alongside rate limits.

export const DATA_LIMITS = {
  // Exhibitions & private invites
  maxExhibitionsPerUser: 50,
  maxInvitedUsersPerExhibition: 50,

  // Comments
  maxCommentsPerExhibition: 500,
  maxCommentsPerUserPerExhibition: 20,

  // Social graph
  maxFollowingPerUser: 500,

  // Notifications (TTL + dedup + rolling cap)
  maxNotificationsPerUser: 200,
  notificationTtlSeconds: 90 * 24 * 60 * 60, // 90 days auto-expiry via MongoDB TTL index
  notificationDedupWindowMs: 10 * 60 * 1000, // 10 minutes dedup for follow/like toggle spam
};
