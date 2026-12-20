// Notification helpers: safely create notifications, fan out new-exhibition alerts to followers,
// and format populated notifications into a consistent client payload.
import { Follow } from '../models/Follow.js';
import { Notification } from '../models/Notification.js';
import { User, avatarUrlOf, normalizeSettings } from '../models/User.js';

const PREF_KEY_BY_TYPE = {
  follow: 'follow',
  comment: 'comment',
  exhibition_like: 'exhibitionLike',
  collection_like: 'collectionLike',
  new_exhibition: 'newExhibition',
  private_invite: 'privateInvite',
};

export function isNotificationEnabled(rawSettings, type) {
  const key = PREF_KEY_BY_TYPE[type];
  if (!key) return true;
  const prefs = normalizeSettings(rawSettings).notifications;
  return prefs[key] !== false;
}

function idStr(value) {
  return (value?._id ?? value)?.toString?.() ?? '';
}

// Pure formatter exported for unit testing.
export function formatNotification(doc) {
  const actorObj = doc.actor && typeof doc.actor === 'object' ? doc.actor : null;
  const actorName = actorObj?.username ?? 'Someone';
  const exhibitionTitle = doc.exhibition?.title ?? 'an exhibition';
  const exhibitionId = idStr(doc.exhibition);
  const collectionObj = doc.userCollection ?? doc.collection;
  const collectionName = collectionObj?.name ?? 'a collection';
  const collectionId = idStr(collectionObj);

  let text = `${actorName} interacted with you`;
  let link = '/';

  switch (doc.type) {
    case 'follow':
      text = `${actorName} started following you`;
      link = actorObj?.username ? `/curators/${encodeURIComponent(actorObj.username)}` : '/';
      break;
    case 'comment':
      text = `${actorName} commented on “${exhibitionTitle}”`;
      link = exhibitionId ? `/exhibitions/${exhibitionId}` : '/';
      break;
    case 'exhibition_like':
      text = `${actorName} liked your exhibition “${exhibitionTitle}”`;
      link = exhibitionId ? `/exhibitions/${exhibitionId}` : '/';
      break;
    case 'collection_like':
      text = `${actorName} liked your collection “${collectionName}”`;
      link = collectionId ? `/collections/${collectionId}` : '/';
      break;
    case 'new_exhibition':
      text = `${actorName} published a new exhibition: “${exhibitionTitle}”`;
      link = exhibitionId ? `/exhibitions/${exhibitionId}` : '/';
      break;
    case 'private_invite':
      text = `${actorName} invited you to the private exhibition “${exhibitionTitle}”`;
      link = exhibitionId ? `/exhibitions/${exhibitionId}` : '/';
      break;
    default:
      break;
  }

  return {
    _id: doc._id,
    type: doc.type,
    read: Boolean(doc.read),
    createdAt: doc.createdAt,
    text,
    excerpt: doc.message || '',
    link,
    actor: actorObj
      ? {
          _id: actorObj._id,
          username: actorObj.username,
          avatarUrl: avatarUrlOf(actorObj),
        }
      : null,
  };
}

// Creates a single notification unless recipient === actor. Never throws into the caller's request.
export async function createNotification({
  recipient,
  actor,
  type,
  exhibition = null,
  collection = null,
  message = '',
}) {
  const recipientId = idStr(recipient);
  const actorId = idStr(actor);
  if (!recipientId || !actorId || recipientId === actorId) return null;

  try {
    const recipientDoc = await User.findById(recipientId).select('isActive settings').lean();
    if (!recipientDoc || recipientDoc.isActive === false) return null;
    if (!isNotificationEnabled(recipientDoc.settings, type)) return null;

    return await Notification.create({
      recipient: recipientId,
      actor: actorId,
      type,
      exhibition: exhibition ? idStr(exhibition) : null,
      userCollection: collection ? idStr(collection) : null,
      message: typeof message === 'string' ? message.trim().slice(0, 240) : '',
    });
  } catch (err) {
    console.error('Notification creation failed:', err.message);
    return null;
  }
}

// Notifies all followers when a curator publishes a PUBLIC exhibition (respecting each follower's preferences).
export async function notifyFollowersOfNewExhibition({ actor, exhibition }) {
  if (!exhibition || exhibition.status !== 'published') return;
  if (exhibition.visibility && exhibition.visibility !== 'public') return;

  const actorId = idStr(actor);
  const exhibitionId = idStr(exhibition);
  if (!actorId || !exhibitionId) return;

  try {
    const followers = await Follow.find({ following: actorId }).select('follower').lean();
    const followerIds = followers
      .map((f) => idStr(f.follower))
      .filter((fid) => fid && fid !== actorId);
    if (followerIds.length === 0) return;

    const recipients = await User.find({
      _id: { $in: followerIds },
      isActive: { $ne: false },
    })
      .select('_id settings')
      .lean();

    const docs = recipients
      .filter((u) => isNotificationEnabled(u.settings, 'new_exhibition'))
      .map((u) => ({
        recipient: u._id,
        actor: actorId,
        type: 'new_exhibition',
        exhibition: exhibitionId,
      }));
    if (docs.length > 0) {
      await Notification.insertMany(docs, { ordered: false });
    }
  } catch (err) {
    console.error('Follower exhibition notification failed:', err.message);
  }
}
