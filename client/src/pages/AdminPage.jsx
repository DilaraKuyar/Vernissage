// Admin panel (/admin): stats, user list with role change and delete, and featuring, unpublishing or
// deleting exhibitions. Every delete and unpublish asks first in a dialog.
// AdminRoute makes sure only admins can open this page; the server checks it again.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import {
  deleteUser,
  getStats,
  getUsers,
  setFeatured,
  setUserRole,
  unpublishExhibition,
} from '../api/admin.js';
import { getErrorMessage } from '../api/collection.js';
import { deleteExhibition, listExhibitions } from '../api/exhibitions.js';
import Button from '../components/ui/Button.jsx';
import ErrorMessage from '../components/ui/ErrorMessage.jsx';
import Modal from '../components/ui/Modal.jsx';
import Pagination from '../components/ui/Pagination.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { formatDate, formatNumber } from '../utils/format.js';
import { curatorPath } from '../utils/paths.js';

const PAGE_SIZE = 10;

// value undefined: the stats are still loading (a warm shimmer bar in place of the number)
function StatCard({ label, value }) {
  return (
    <div className="rounded-2xl border border-ink/10 bg-ivory/86 p-5 shadow-sm shadow-ink/5 backdrop-blur-sm">
      <p className="text-xs font-medium tracking-widest text-brass uppercase">{label}</p>
      {value === undefined ? (
        <div className="mt-2 h-8 w-14 animate-pulse rounded bg-cream-dark" aria-hidden="true" />
      ) : (
        <p className="mt-1.5 font-serif text-3xl text-ink">{formatNumber(value)}</p>
      )}
    </div>
  );
}

// Warm skeleton rows in place of a table while it loads
function TableSkeleton({ label, columns = 5 }) {
  return (
    <div
      className="overflow-hidden rounded-2xl border border-ink/10 bg-cream"
      aria-busy="true"
    >
      <span className="sr-only" role="status">
        {label}
      </span>
      {[0, 1, 2].map((row) => (
        <div
          key={row}
          className="flex animate-pulse gap-4 border-t border-ink/10 px-4 py-3.5 first:border-t-0"
          aria-hidden="true"
        >
          {Array.from({ length: columns }, (_, col) => (
            <div key={col} className="h-4 flex-1 rounded bg-cream-dark" />
          ))}
        </div>
      ))}
    </div>
  );
}

// What each confirm dialog says and does. target is the user or the exhibition.
const CONFIRMS = {
  deleteUser: {
    title: 'Delete this user?',
    confirmLabel: 'Delete user',
    variant: 'danger',
    body: (user) => (
      <>
        <span className="font-medium text-ink">{user.username}</span> ({user.email}) will be deleted
        together with their exhibitions, photos, likes, comments and reactions. This cannot be
        undone.
      </>
    ),
  },
  deleteExhibition: {
    title: 'Delete this exhibition?',
    confirmLabel: 'Delete exhibition',
    variant: 'danger',
    body: (exhibition) => (
      <>
        “<span className="font-medium text-ink">{exhibition.title}</span>” will be deleted with its
        likes, comments and reactions. This cannot be undone.
      </>
    ),
  },
  unpublish: {
    title: 'Unpublish this exhibition?',
    confirmLabel: 'Unpublish',
    variant: 'primary',
    body: (exhibition) => (
      <>
        “<span className="font-medium text-ink">{exhibition.title}</span>” goes back to a draft:
        only its curator and admins will see it, and it stops being featured. The curator can
        publish it again.
      </>
    ),
  },
};

export default function AdminPage() {
  useDocumentTitle('Admin panel');
  const [stats, setStats] = useState(null);
  const [statsError, setStatsError] = useState('');

  const [users, setUsers] = useState({ items: [], total: 0 });
  const [userPage, setUserPage] = useState(1);
  const [userQuery, setUserQuery] = useState('');
  const [usersLoading, setUsersLoading] = useState(true);
  const [usersError, setUsersError] = useState('');

  const [exhibitions, setExhibitions] = useState({ items: [], total: 0 });
  const [exPage, setExPage] = useState(1);
  const [exLoading, setExLoading] = useState(true);
  const [exError, setExError] = useState('');

  const [actionError, setActionError] = useState('');

  // The dialog waiting for a confirm: { kind: 'deleteUser' | 'deleteExhibition' | 'unpublish', target }
  const { user: me } = useAuth();
  const [confirm, setConfirm] = useState(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [confirmError, setConfirmError] = useState('');
  // Where the focus goes after a dialog whose row disappeared (the deleted user or exhibition)
  const usersHeadingRef = useRef(null);
  const exhibitionsHeadingRef = useRef(null);
  const returnFocusRef = useRef(null);

  const loadStats = useCallback(() => {
    setStatsError('');
    getStats()
      .then(setStats)
      .catch((err) => setStatsError(getErrorMessage(err)));
  }, []);

  const loadUsers = useCallback(() => {
    setUsersLoading(true);
    setUsersError('');
    getUsers({ page: userPage, limit: PAGE_SIZE, q: userQuery || undefined })
      .then(setUsers)
      .catch((err) => setUsersError(getErrorMessage(err)))
      .finally(() => setUsersLoading(false));
  }, [userPage, userQuery]);

  const loadExhibitions = useCallback(() => {
    setExLoading(true);
    setExError('');
    listExhibitions({ page: exPage, limit: PAGE_SIZE, sort: 'newest' })
      .then(setExhibitions)
      .catch((err) => setExError(getErrorMessage(err)))
      .finally(() => setExLoading(false));
  }, [exPage]);

  useEffect(loadStats, [loadStats]);
  useEffect(loadUsers, [loadUsers]);
  useEffect(loadExhibitions, [loadExhibitions]);

  async function changeRole(user, role) {
    setActionError('');
    try {
      const updated = await setUserRole(user._id, role);
      setUsers((old) => ({
        ...old,
        items: old.items.map((u) => (u._id === updated._id ? updated : u)),
      }));
    } catch (err) {
      setActionError(getErrorMessage(err));
    }
  }

  async function toggleFeatured(exhibition) {
    setActionError('');
    try {
      const result = await setFeatured(exhibition._id, !exhibition.featured);
      setExhibitions((old) => ({
        ...old,
        items: old.items.map((e) =>
          e._id === result._id ? { ...e, featured: result.featured } : e
        ),
      }));
    } catch (err) {
      setActionError(getErrorMessage(err));
    }
  }

  function askToConfirm(kind, target) {
    returnFocusRef.current =
      kind === 'deleteUser' ? usersHeadingRef.current : exhibitionsHeadingRef.current;
    setConfirmError('');
    setConfirm({ kind, target });
  }

  function closeConfirm() {
    if (!confirmBusy) setConfirm(null);
  }

  async function runConfirmed() {
    const { kind, target } = confirm;
    setConfirmBusy(true);
    setConfirmError('');
    try {
      if (kind === 'deleteUser') {
        await deleteUser(target._id);
        loadUsers();
        loadExhibitions(); // their exhibitions are gone too
      } else if (kind === 'deleteExhibition') {
        await deleteExhibition(target._id);
        loadExhibitions();
      } else {
        await unpublishExhibition(target._id);
        loadExhibitions(); // the list shows published exhibitions only
      }
      loadStats();
      setConfirm(null);
    } catch (err) {
      setConfirmError(getErrorMessage(err));
    } finally {
      setConfirmBusy(false);
    }
  }

  const confirmText = confirm ? CONFIRMS[confirm.kind] : null;

  return (
    <main className="mx-auto max-w-6xl space-y-12 px-4 py-12">
      <header>
        <div className="flex items-center gap-4">
          <p className="text-xs font-medium tracking-[0.24em] text-ink-soft uppercase">
            Curatorial Administration
          </p>
          <span
            aria-hidden="true"
            className="h-px w-20 bg-linear-to-r from-antique-gold/80 via-sand to-transparent"
          />
        </div>
        <h1 className="mt-3 font-serif text-4xl font-normal tracking-tight text-ink sm:text-5xl">
          Admin panel
        </h1>
        <p className="mt-2 text-ink-soft">
          Monitor gallery activity, manage curator roles, and feature standout exhibitions.
        </p>
      </header>

      {/* Stats */}
      <section>
        {statsError ? (
          <ErrorMessage message={statsError} onRetry={loadStats} />
        ) : (
          <div
            className="grid grid-cols-2 gap-4 sm:grid-cols-5"
            aria-busy={stats ? undefined : true}
          >
            {!stats && (
              <span className="sr-only" role="status">
                Loading the numbers…
              </span>
            )}
            <StatCard label="Users" value={stats?.users} />
            <StatCard label="Exhibitions" value={stats?.exhibitions} />
            <StatCard label="Published" value={stats?.published} />
            <StatCard label="Comments" value={stats?.comments} />
            <StatCard label="Likes" value={stats?.likes} />
          </div>
        )}
      </section>

      <ErrorMessage message={actionError} />

      {/* Users */}
      <section>
        <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <h2
            ref={usersHeadingRef}
            tabIndex={-1}
            className="font-serif text-2xl text-ink outline-none"
          >
            Users
          </h2>
          <input
            type="search"
            aria-label="Search users by name or email"
            placeholder="Search by name or email…"
            value={userQuery}
            onChange={(e) => {
              setUserQuery(e.target.value);
              setUserPage(1);
            }}
            className="rounded-lg border border-ink/20 bg-cream px-3.5 py-2 text-sm text-ink placeholder:text-ink-soft/60 focus:border-brass focus:outline-2 focus:outline-offset-0 focus:outline-brass sm:w-64"
          />
        </div>
        {usersError ? (
          <ErrorMessage message={usersError} onRetry={loadUsers} />
        ) : usersLoading ? (
          <TableSkeleton label="Loading users…" columns={5} />
        ) : users.items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-ink/20 px-6 py-10 text-center">
            <p className="font-serif text-lg text-ink-soft">No users found.</p>
          </div>
        ) : (
          <div className="relative overflow-x-auto rounded-2xl border border-ink/12 bg-cream shadow-sm shadow-ink/5">
            <table className="w-full text-left text-sm">
              <thead className="bg-cream-dark/65 text-xs font-medium tracking-wider text-ink-soft uppercase">
                <tr>
                  <th className="px-4 py-3">Username</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Joined</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {users.items.map((user) => (
                  <tr
                    key={user._id}
                    className="border-t border-ink/10 transition-colors hover:bg-cream-dark/35"
                  >
                    <td className="px-4 py-3 font-medium text-ink">
                      <Link
                        to={curatorPath(user.username)}
                        className="underline decoration-ink/30 underline-offset-2 hover:text-brass hover:decoration-brass"
                      >
                        {user.username}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-ink-soft">{user.email}</td>
                    <td className="px-4 py-3 text-ink-soft">{formatDate(user.createdAt)}</td>
                    <td className="px-4 py-3">
                      <select
                        value={user.role}
                        onChange={(e) => changeRole(user, e.target.value)}
                        aria-label={`Role of ${user.username}`}
                        className="rounded-lg border border-ink/20 bg-cream px-2.5 py-1 text-ink focus:border-brass focus:outline-2 focus:outline-offset-0 focus:outline-brass"
                      >
                        <option value="user">user</option>
                        <option value="admin">admin</option>
                      </select>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {user._id === me?._id ? (
                        <span className="rounded-full bg-brass/15 px-2.5 py-1 text-xs font-medium text-brass">
                          You
                        </span>
                      ) : (
                        <Button
                          size="sm"
                          variant="dangerGhost"
                          onClick={() => askToConfirm('deleteUser', user)}
                          aria-label={`Delete ${user.username}`}
                        >
                          Delete
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination
          page={userPage}
          total={users.total}
          limit={PAGE_SIZE}
          onPageChange={setUserPage}
          className="mt-5"
        />
      </section>

      {/* Exhibitions */}
      <section>
        <h2
          ref={exhibitionsHeadingRef}
          tabIndex={-1}
          className="mb-4 font-serif text-2xl text-ink outline-none"
        >
          Published exhibitions
        </h2>
        {exError ? (
          <ErrorMessage message={exError} onRetry={loadExhibitions} />
        ) : exLoading ? (
          <TableSkeleton label="Loading exhibitions…" columns={5} />
        ) : exhibitions.items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-ink/20 px-6 py-10 text-center">
            <p className="font-serif text-lg text-ink-soft">No published exhibitions yet.</p>
          </div>
        ) : (
          <div className="relative overflow-x-auto rounded-2xl border border-ink/12 bg-cream shadow-sm shadow-ink/5">
            <table className="w-full text-left text-sm">
              <thead className="bg-cream-dark/65 text-xs font-medium tracking-wider text-ink-soft uppercase">
                <tr>
                  <th className="px-4 py-3">Title</th>
                  <th className="px-4 py-3">Owner</th>
                  <th className="px-4 py-3">Likes</th>
                  <th className="px-4 py-3">Featured</th>
                  <th className="px-4 py-3">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {exhibitions.items.map((ex) => (
                  <tr
                    key={ex._id}
                    className="border-t border-ink/10 transition-colors hover:bg-cream-dark/35"
                  >
                    <td className="px-4 py-3">
                      <Link
                        to={`/exhibitions/${ex._id}`}
                        className="font-serif text-base text-ink underline decoration-ink/30 underline-offset-2 hover:text-brass hover:decoration-brass"
                      >
                        {ex.title}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-ink-soft">
                      {ex.owner?.username && (
                        <Link
                          to={curatorPath(ex.owner.username)}
                          className="underline decoration-ink/30 underline-offset-2 hover:text-ink"
                        >
                          {ex.owner.username}
                        </Link>
                      )}
                    </td>
                    <td className="px-4 py-3 text-ink-soft">{formatNumber(ex.likesCount)}</td>
                    <td className="px-4 py-3">
                      <label className="inline-flex cursor-pointer items-center gap-2 text-ink">
                        <input
                          type="checkbox"
                          checked={ex.featured}
                          onChange={() => toggleFeatured(ex)}
                          className="accent-brass"
                        />
                        <span>{ex.featured ? 'Featured' : 'Standard'}</span>
                      </label>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => askToConfirm('unpublish', ex)}
                          aria-label={`Unpublish “${ex.title}”`}
                          className="whitespace-nowrap"
                        >
                          Unpublish
                        </Button>
                        <Button
                          size="sm"
                          variant="dangerGhost"
                          onClick={() => askToConfirm('deleteExhibition', ex)}
                          aria-label={`Delete “${ex.title}”`}
                        >
                          Delete
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination
          page={exPage}
          total={exhibitions.total}
          limit={PAGE_SIZE}
          onPageChange={setExPage}
          className="mt-5"
        />
      </section>

      <Modal
        open={Boolean(confirm)}
        onClose={closeConfirm}
        title={confirmText?.title}
        returnFocusRef={returnFocusRef}
      >
        {confirm && (
          <>
            <p className="text-ink-soft">{confirmText.body(confirm.target)}</p>
            <ErrorMessage message={confirmError} className="mt-4" />
            <div className="mt-6 flex flex-wrap justify-end gap-3">
              <Button variant="secondary" onClick={closeConfirm} disabled={confirmBusy}>
                Cancel
              </Button>
              <Button variant={confirmText.variant} onClick={runConfirmed} loading={confirmBusy}>
                {confirmText.confirmLabel}
              </Button>
            </div>
          </>
        )}
      </Modal>
    </main>
  );
}
