// Public curator page: who the curator is and their published exhibitions. Anyone may read it, so it
// returns only public things: no email, no role, and never a draft.
import { Exhibition } from '../models/Exhibition.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { paginated } from '../utils/pagination.js';
import { summary } from './exhibitions.js';

// GET /api/curators/:username?page&limit
// -> { curator: { username, bio, memberSince }, exhibitions: { items, total, page, limit } }
export async function getCurator(req, res) {
  const { username } = req.validated.params;
  const { page, limit } = req.validated.query;

  const user = await User.findOne({ username }).select('username bio createdAt');
  if (!user) throw new ApiError(404, 'NOT_FOUND', 'Curator not found');

  const filter = { owner: user._id, status: 'published' };
  const [total, exhibitions] = await Promise.all([
    Exhibition.countDocuments(filter),
    Exhibition.find(filter)
      .sort({ publishedAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('owner', 'username'),
  ]);

  res.json({
    curator: { username: user.username, bio: user.bio ?? '', memberSince: user.createdAt },
    exhibitions: paginated(exhibitions.map(summary), { page, limit, total }),
  });
}
