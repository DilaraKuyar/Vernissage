// Admin: stats, user list, changing roles and featuring exhibitions.
import { Comment } from '../models/Comment.js';
import { Exhibition } from '../models/Exhibition.js';
import { Like } from '../models/Like.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { paginated } from '../utils/pagination.js';

// GET /api/admin/stats
export async function getStats(req, res) {
  const [users, exhibitions, published, comments, likes] = await Promise.all([
    User.countDocuments(),
    Exhibition.countDocuments(),
    Exhibition.countDocuments({ status: 'published' }),
    Comment.countDocuments(),
    Like.countDocuments(),
  ]);
  res.json({ users, exhibitions, published, comments, likes });
}

// GET /api/admin/users
export async function listUsers(req, res) {
  const { q, page, limit } = req.validated.query;
  const filter = {};
  if (q) {
    const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [
      { username: { $regex: escaped, $options: 'i' } },
      { email: { $regex: escaped, $options: 'i' } },
    ];
  }

  const [total, users] = await Promise.all([
    User.countDocuments(filter),
    User.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
  ]);
  res.json(paginated(users, { page, limit, total }));
}

// PATCH /api/admin/users/:id/role
export async function updateUserRole(req, res) {
  if (req.params.id === req.user._id.toString()) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'You cannot change your own role');
  }
  const user = await User.findByIdAndUpdate(
    req.params.id,
    { role: req.body.role },
    { returnDocument: 'after', runValidators: true }
  );
  if (!user) throw new ApiError(404, 'NOT_FOUND', 'User not found');
  res.json(user);
}

// PATCH /api/admin/exhibitions/:id/featured
export async function setFeatured(req, res) {
  const exhibition = await Exhibition.findById(req.params.id);
  if (!exhibition) throw new ApiError(404, 'NOT_FOUND', 'Exhibition not found');
  if (req.body.featured && exhibition.status !== 'published') {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Only published exhibitions can be featured');
  }
  exhibition.featured = req.body.featured;
  await exhibition.save();
  res.json({ _id: exhibition._id, featured: exhibition.featured });
}
