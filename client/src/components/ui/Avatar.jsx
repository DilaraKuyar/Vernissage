// Circular curator avatar: shows the uploaded profile picture when available, otherwise falls
// back to a warm museum monogram medallion with the user's first initial.
import { useState } from 'react';
import { apiAssetUrl } from '../../api/collection.js';

const SIZES = {
  sm: 'size-8 text-sm',
  md: 'size-10 text-base',
  lg: 'size-12 text-lg',
  xl: 'size-20 text-3xl',
};

export default function Avatar({ username, avatarUrl, size = 'sm', className = '' }) {
  const [failedFor, setFailedFor] = useState(null);
  const resolved = avatarUrl ? apiAssetUrl(avatarUrl) : '';
  const showImage = Boolean(resolved) && failedFor !== resolved;
  const initial = username?.trim().charAt(0).toUpperCase() || 'V';
  const dim = SIZES[size] ?? SIZES.sm;

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-linear-to-br from-cream to-cream-dark font-serif font-semibold text-ink ring-1 ring-brass/60 shadow-inner ${dim} ${className}`}
    >
      {showImage ? (
        <img
          src={resolved}
          alt={username ? `${username}'s profile picture` : 'Profile picture'}
          onError={() => setFailedFor(resolved)}
          className="size-full object-cover"
        />
      ) : (
        <span aria-hidden="true">{initial}</span>
      )}
    </span>
  );
}
