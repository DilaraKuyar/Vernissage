// Date and number formats for the UI, for example "12 Dec 2026", "3 days ago", "1,204" and "1.2K".
const dateFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});
const dateTimeFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});
const relativeFormat = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
const numberFormat = new Intl.NumberFormat('en-US');
const compactFormat = new Intl.NumberFormat('en', {
  notation: 'compact',
  maximumFractionDigits: 1,
});

function toDate(value) {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

// "12 Dec 2026"; an empty string for a missing or broken date
export function formatDate(value) {
  const date = toDate(value);
  return date ? dateFormat.format(date) : '';
}

// "12 Dec 2026, 14:05"
export function formatDateTime(value) {
  const date = toDate(value);
  return date ? dateTimeFormat.format(date) : '';
}

// "just now", "5 minutes ago", "yesterday", "3 weeks ago"; older than a year shows the date
const UNITS = [
  ['year', 365 * 24 * 3600],
  ['month', 30 * 24 * 3600],
  ['week', 7 * 24 * 3600],
  ['day', 24 * 3600],
  ['hour', 3600],
  ['minute', 60],
];
export function formatRelativeTime(value, now = Date.now()) {
  const date = toDate(value);
  if (!date) return '';
  const seconds = Math.round((date.getTime() - now) / 1000);
  if (Math.abs(seconds) < 45) return 'just now';
  if (Math.abs(seconds) >= 365 * 24 * 3600) return formatDate(date);
  for (const [unit, size] of UNITS) {
    if (Math.abs(seconds) >= size) return relativeFormat.format(Math.round(seconds / size), unit);
  }
  return relativeFormat.format(Math.round(seconds / 60), 'minute');
}

// 1204 -> "1,204"
export function formatNumber(value) {
  return numberFormat.format(Number(value) || 0);
}

// 1204 -> "1.2K" (for small counters such as likes and views)
export function formatCompactNumber(value) {
  return compactFormat.format(Number(value) || 0);
}

// (1, 'like') -> "1 like", (3, 'like') -> "3 likes"
export function pluralize(count, singular, plural = `${singular}s`) {
  return `${formatNumber(count)} ${Number(count) === 1 ? singular : plural}`;
}
