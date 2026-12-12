// Helper for paginated answers: { items, total, page, limit }
export function paginated(items, { page, limit, total }) {
  return { items, total, page, limit };
}
