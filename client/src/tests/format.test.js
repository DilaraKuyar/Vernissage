// Unit tests for date/number formatting, curator paths, and anonymous guest visitorId handling.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  formatCompactNumber,
  formatDate,
  formatDateTime,
  formatNumber,
  formatRelativeTime,
  pluralize,
} from '../utils/format.js';
import { curatorPath } from '../utils/paths.js';
import { VISITOR_ID_KEY, getVisitorId } from '../utils/visitorId.js';

describe('format utilities', () => {
  it('formats valid dates and returns empty string for invalid inputs', () => {
    expect(formatDate('2026-12-19T14:05:00Z')).toContain('2026');
    expect(formatDate('not-a-date')).toBe('');
    expect(formatDate(undefined)).toBe('');
    expect(formatDateTime('2026-12-19T14:05:00Z')).toContain('2026');
    expect(formatDateTime('bad')).toBe('');
  });

  it('formats relative time across ranges', () => {
    const now = Date.UTC(2026, 11, 19, 12, 0, 0);
    expect(formatRelativeTime(now - 20_000, now)).toBe('just now');
    expect(formatRelativeTime(now - 5 * 60_000, now)).toBe('5 minutes ago');
    expect(formatRelativeTime(now - 24 * 3600_000, now)).toBe('yesterday');
    expect(formatRelativeTime(now - 3 * 7 * 24 * 3600_000, now)).toBe('3 weeks ago');
    expect(formatRelativeTime(now - 400 * 24 * 3600_000, now)).toBe(
      formatDate(now - 400 * 24 * 3600_000)
    );
    expect(formatRelativeTime('invalid', now)).toBe('');
  });

  it('formats numbers, compact counts, and plurals', () => {
    expect(formatNumber(1204)).toBe('1,204');
    expect(formatNumber(null)).toBe('0');
    expect(formatCompactNumber(1200)).toBe('1.2K');
    expect(pluralize(1, 'like')).toBe('1 like');
    expect(pluralize(0, 'like')).toBe('0 likes');
    expect(pluralize(2, 'gallery', 'galleries')).toBe('2 galleries');
  });
});

describe('curatorPath', () => {
  it('encodes special characters safely in curator URLs', () => {
    expect(curatorPath('dilara')).toBe('/curators/dilara');
    expect(curatorPath('van gogh')).toBe('/curators/van%20gogh');
    expect(curatorPath('a/b?c')).toBe('/curators/a%2Fb%3Fc');
  });
});

describe('getVisitorId', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('creates, persists, and reuses a valid guest id', () => {
    const first = getVisitorId();
    expect(first).toMatch(/^[A-Za-z0-9_-]{8,64}$/);
    expect(localStorage.getItem(VISITOR_ID_KEY)).toBe(first);
    expect(getVisitorId()).toBe(first);
  });

  it('replaces an invalid stored id with a valid one', () => {
    localStorage.setItem(VISITOR_ID_KEY, 'bad!');
    const next = getVisitorId();
    expect(next).not.toBe('bad!');
    expect(next).toMatch(/^[A-Za-z0-9_-]{8,64}$/);
  });

  it('falls back to a stable in-memory id when localStorage throws', () => {
    vi.spyOn(localStorage, 'getItem').mockImplementation(() => {
      throw new Error('storage blocked');
    });
    const a = getVisitorId();
    const b = getVisitorId();
    expect(a).toMatch(/^[A-Za-z0-9_-]{8,64}$/);
    expect(b).toBe(a);
  });
});
