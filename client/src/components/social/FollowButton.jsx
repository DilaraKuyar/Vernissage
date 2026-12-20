// Follow / Unfollow button for curator profiles, follow lists, and suggested curators.
// Redirects guests to /login; hides itself on the logged-in user's own profile.
import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { followCurator, unfollowCurator } from '../../api/curators.js';
import { getApiError } from '../../api/http.js';
import { useAuth } from '../../hooks/useAuth.js';
import Button from '../ui/Button.jsx';

export default function FollowButton({
  username,
  isFollowing = false,
  onChange,
  onError,
  size = 'sm',
  className = '',
}) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [busy, setBusy] = useState(false);

  if (!username || user?.username === username) return null;

  async function handleClick() {
    if (!user) {
      navigate('/login', { state: { from: location } });
      return;
    }
    setBusy(true);
    onError?.('');
    try {
      const result = isFollowing
        ? await unfollowCurator(username)
        : await followCurator(username);
      onChange?.(result.following, result.followersCount);
    } catch (err) {
      onError?.(getApiError(err, 'Could not update follow status.').message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button
      variant={isFollowing ? 'secondary' : 'primary'}
      size={size}
      loading={busy}
      onClick={handleClick}
      aria-pressed={isFollowing}
      className={className}
    >
      {isFollowing ? 'Following' : 'Follow'}
    </Button>
  );
}
