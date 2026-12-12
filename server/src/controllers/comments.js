// Edit and delete comments. Only the author can edit; the author or an admin can delete.
// Listing and adding comments are in controllers/exhibitions.js because they belong to an exhibition.
import { Comment } from '../models/Comment.js';
import { ApiError } from '../utils/ApiError.js';

async function loadComment(id) {
  const comment = await Comment.findById(id);
  if (!comment) throw new ApiError(404, 'NOT_FOUND', 'Comment not found');
  return comment;
}

function isAuthor(user, comment) {
  return comment.author.toString() === user._id.toString();
}

// PATCH /api/comments/:id
export async function updateComment(req, res) {
  const comment = await loadComment(req.params.id);
  if (!isAuthor(req.user, comment)) {
    throw new ApiError(403, 'FORBIDDEN', 'You can only edit your own comments');
  }

  comment.text = req.body.text;
  comment.edited = true;
  await comment.save();
  await comment.populate('author', 'username');

  res.json(comment);
}

// DELETE /api/comments/:id
export async function deleteComment(req, res) {
  const comment = await loadComment(req.params.id);
  if (!isAuthor(req.user, comment) && req.user.role !== 'admin') {
    throw new ApiError(403, 'FORBIDDEN', 'You can only delete your own comments');
  }

  await comment.deleteOne();
  res.status(204).end();
}
