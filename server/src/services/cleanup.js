// Deleting things that other data points to. Used when an exhibition, a photo or a whole account is deleted,
// so every path follows the same rules.
import { Comment } from '../models/Comment.js';
import { Exhibition, MIN_ITEMS_TO_PUBLISH } from '../models/Exhibition.js';
import { Like } from '../models/Like.js';
import { Reaction } from '../models/Reaction.js';

// Deletes exhibitions together with their likes, comments and reactions
export async function deleteExhibitionsWithActivity(exhibitionIds) {
  if (exhibitionIds.length === 0) return;
  const filter = { exhibition: { $in: exhibitionIds } };
  await Promise.all([
    Like.deleteMany(filter),
    Comment.deleteMany(filter),
    Reaction.deleteMany(filter),
  ]);
  await Exhibition.deleteMany({ _id: { $in: exhibitionIds } });
}

// Takes user artworks off every exhibition's walls and deletes their reactions. A published exhibition
// left with fewer than MIN_ITEMS_TO_PUBLISH artworks goes back to draft (the publish rule).
// The artworks themselves are deleted by the caller.
export async function removeUserArtworksFromExhibitions(artworkIds) {
  if (artworkIds.length === 0) return;
  const usedIn = await Exhibition.find({ 'items.userArtworkId': { $in: artworkIds } }).distinct(
    '_id'
  );

  await Exhibition.updateMany(
    { _id: { $in: usedIn } },
    { $pull: { items: { userArtworkId: { $in: artworkIds } } } }
  );
  await Reaction.deleteMany({ itemKey: { $in: artworkIds.map((id) => `user:${id}`) } });

  await Exhibition.updateMany(
    {
      _id: { $in: usedIn },
      status: 'published',
      $expr: { $lt: [{ $size: '$items' }, MIN_ITEMS_TO_PUBLISH] },
    },
    { $set: { status: 'draft' } }
  );
}

// Removes one user's likes, comments and reactions on any exhibition, and lowers the like counters
// of the exhibitions they had liked (a user can like an exhibition only once).
export async function deleteActivityOfUser(userId) {
  const likedIds = await Like.find({ user: userId }).distinct('exhibition');
  if (likedIds.length > 0) {
    await Exhibition.updateMany({ _id: { $in: likedIds } }, { $inc: { likesCount: -1 } });
    // A counter that was already out of step must not go below zero
    await Exhibition.updateMany(
      { _id: { $in: likedIds }, likesCount: { $lt: 0 } },
      { $set: { likesCount: 0 } }
    );
  }
  await Promise.all([
    Like.deleteMany({ user: userId }),
    Comment.deleteMany({ author: userId }),
    Reaction.deleteMany({ voterKey: `u:${userId}` }),
  ]);
}
