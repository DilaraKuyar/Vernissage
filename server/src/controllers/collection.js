// Collection and image proxy. All Met calls go through services/metService.js.
// The image proxy only takes a metObjectId (never a URL) and only downloads from images.metmuseum.org.
import * as metService from '../services/metService.js';

// GET /api/collection/departments
export async function listDepartments(req, res) {
  const departments = await metService.getDepartments();
  res.set('Cache-Control', 'public, max-age=3600');
  res.json({ items: departments });
}

// GET /api/collection/search?q=...&departmentId=...&isHighlight=true&page=...&limit=...
export async function searchCollection(req, res) {
  const { q, departmentId, isHighlight, page, limit } = req.validated.query;
  const result = await metService.search({ q, departmentId, isHighlight, page, limit });
  res.json(result);
}

// GET /api/collection/objects/:metObjectId
export async function getObject(req, res) {
  const { metObjectId } = req.validated.params;
  const artwork = await metService.getObject(metObjectId);
  res.json(artwork);
}

// GET /api/collection/image/:metObjectId?size=small|large
export async function getImage(req, res) {
  const { metObjectId } = req.validated.params;
  const { size } = req.validated.query;
  const { buffer, contentType } = await metService.getImage(metObjectId, size);

  res.set('Content-Type', contentType);
  res.set('Cache-Control', 'public, max-age=86400');
  res.send(buffer);
}
