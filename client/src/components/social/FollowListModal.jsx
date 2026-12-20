// Modal showing a curator's followers or following list, with inline Follow / Following toggles.
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { getCuratorFollowers, getCuratorFollowing } from '../../api/curators.js';
import { getApiError, isCanceled } from '../../api/http.js';
import { curatorPath } from '../../utils/paths.js';
import Avatar from '../ui/Avatar.jsx';
import ErrorMessage from '../ui/ErrorMessage.jsx';
import Modal from '../ui/Modal.jsx';
import Spinner from '../ui/Spinner.jsx';
import FollowButton from './FollowButton.jsx';

export default function FollowListModal({ open, onClose, username, kind = 'followers' }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open || !username) return undefined;
    const controller = new AbortController();
    setLoading(true);
    setError('');
    const loader = kind === 'following' ? getCuratorFollowing : getCuratorFollowers;
    loader(username, { signal: controller.signal })
      .then((res) => setItems(res.items ?? []))
      .catch((err) => {
        if (!isCanceled(err)) {
          setError(getApiError(err, 'Could not load list.').message);
        }
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [open, username, kind]);

  function handleToggle(targetId, nextFollowing) {
    setItems((prev) =>
      prev.map((person) =>
        person._id === targetId ? { ...person, isFollowing: nextFollowing } : person
      )
    );
  }

  const title =
    kind === 'following' ? `${username} is following` : `Followers of ${username}`;

  return (
    <Modal open={open} onClose={onClose} title={title}>
      {error && <ErrorMessage message={error} className="mb-3" />}
      {loading ? (
        <div className="py-6">
          <Spinner label="Loading…" />
        </div>
      ) : items.length === 0 ? (
        <p className="py-4 text-sm text-ink-soft">
          {kind === 'following'
            ? `${username} is not following anyone yet.`
            : `${username} has no followers yet.`}
        </p>
      ) : (
        <ul className="max-h-96 divide-y divide-ink/10 overflow-y-auto">
          {items.map((person) => (
            <li key={person._id} className="flex items-center justify-between gap-3 py-3">
              <Link
                to={curatorPath(person.username)}
                onClick={onClose}
                className="flex min-w-0 items-center gap-3 rounded-lg hover:opacity-85"
              >
                <Avatar username={person.username} avatarUrl={person.avatarUrl} size="sm" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-ink">{person.username}</p>
                  {person.bio && (
                    <p className="truncate text-xs text-ink-soft">{person.bio}</p>
                  )}
                </div>
              </Link>
              <FollowButton
                username={person.username}
                isFollowing={person.isFollowing}
                onChange={(next) => handleToggle(person._id, next)}
              />
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}
