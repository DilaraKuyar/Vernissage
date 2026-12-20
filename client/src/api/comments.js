// API calls for comments: listing and adding are under /api/exhibitions/:id/comments,
// editing and deleting under /api/comments/:id. A comment is { _id, text, edited, author: { _id, username },
// createdAt, updatedAt }.
import http from './http.js';

// Newest first. Returns { items, total, page, limit }
export async function listComments(
  exhibitionId,
  { page = 1, limit = 10, invite } = {},
  { signal } = {}
) {
  const params = { page, limit };
  if (invite) params.invite = invite;
  const { data } = await http.get(`/exhibitions/${exhibitionId}/comments`, {
    params,
    headers: invite ? { 'X-Invite-Token': invite } : undefined,
    signal,
  });
  return data;
}

// text: 1-500 characters. Returns the new comment
export async function addComment(exhibitionId, text, { invite } = {}) {
  const { data } = await http.post(
    `/exhibitions/${exhibitionId}/comments`,
    { text },
    { headers: invite ? { 'X-Invite-Token': invite } : undefined }
  );
  return data;
}

// Only the author can edit; the server marks the comment as edited. Returns the comment
export async function updateComment(commentId, text) {
  const { data } = await http.patch(`/comments/${commentId}`, { text });
  return data;
}

// The author or an admin can delete
export async function deleteComment(commentId) {
  await http.delete(`/comments/${commentId}`);
}
