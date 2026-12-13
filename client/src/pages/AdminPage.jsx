// Admin panel (/admin): stats, user list with role change and delete, and featuring, unpublishing or
// deleting exhibitions. Every delete and unpublish asks first in a dialog.
// AdminRoute (D) makes sure only admins can open this page; the server checks it again.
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
import { useAuth } from '../hooks/useAuth.js';
import { curatorPath } from '../utils/paths.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';

const PAGE_SIZE = 10;

// value undefined: the stats are still loading (a grey bar in place of the number)
function StatCard({ label, value }) {
  return (
    <div className="rounded-xl border border-neutral-200 bg-white p-4">
      <p className="text-xs uppercase tracking-wide text-neutral-500">{label}</p>
      {value === undefined ? (
        <div className="mt-2 h-8 w-12 animate-pulse rounded bg-neutral-200" aria-hidden="true" />
      ) : (
        <p className="mt-1 font-serif text-3xl text-neutral-900">{value}</p>
      )}
    </div>
  );
}

// Grey rows in place of a table while it loads
function TableSkeleton({ label, columns }) {
  return (
    <div className="rounded-xl border border-neutral-200" aria-busy="true">
      <span className="sr-only" role="status">
        {label}
      </span>
      {[0, 1, 2].map((row) => (
        <div
          key={row}
          className="flex animate-pulse gap-4 border-t border-neutral-100 px-3 py-3 first:border-t-0"
          aria-hidden="true"
        >
          {Array.from({ length: columns }, (_, col) => (
            <div key={col} className="h-4 flex-1 rounded bg-neutral-200" />
          ))}
        </div>
      ))}
    </div>
  );
}

function Pager({ page, total, onChange }) {
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  if (totalPages <= 1) return null;
  return (
    <div className="mt-3 flex items-center justify-end gap-3 text-sm">
      <button
        type="button"
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
        className="underline disabled:opacity-40"
      >
        Previous
      </button>
      <span className="text-neutral-500">
        {page} / {totalPages}
      </span>
      <button
        type="button"
        disabled={page >= totalPages}
        onClick={() => onChange(page + 1)}
        className="underline disabled:opacity-40"
      >
        Next
      </button>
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

function ErrorBox({ text, onRetry }) {
  return (
    <div role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
      {text}{' '}
      {onRetry && (
        <button type="button" onClick={onRetry} className="font-medium underline">
          Try again
        </button>
      )}
    </div>
  );
}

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
    <main className="mx-auto max-w-6xl space-y-10 px-4 py-8">
      <h1 className="font-serif text-3xl text-neutral-900">Admin panel</h1>

      {/* Stats */}
      <section>
        {statsError ? (
          <ErrorBox text={statsError} onRetry={loadStats} />
        ) : (
          <div
            className="grid grid-cols-2 gap-3 sm:grid-cols-5"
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

      {actionError && <ErrorBox text={actionError} />}

      {/* Users */}
      <section>
        <div className="mb-3 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <h2
            ref={usersHeadingRef}
            tabIndex={-1}
            className="font-serif text-2xl text-neutral-900 outline-none"
          >
            Users
          </h2>
          <input
            type="search"
            placeholder="Search by name or email"
            value={userQuery}
            onChange={(e) => {
              setUserQuery(e.target.value);
              setUserPage(1);
            }}
            className="rounded-lg border border-neutral-300 px-3 py-2 text-sm"
          />
        </div>
        {usersError ? (
          <ErrorBox text={usersError} onRetry={loadUsers} />
        ) : usersLoading ? (
          <TableSkeleton label="Loading users…" columns={4} />
        ) : users.items.length === 0 ? (
          <p className="text-neutral-500">No users found.</p>
        ) : (
          <div className="relative overflow-x-auto rounded-xl border border-neutral-200">
            <table className="w-full text-left text-sm">
              <thead className="bg-neutral-50 text-neutral-500">
                <tr>
                  <th className="px-3 py-2">Username</th>
                  <th className="px-3 py-2">Email</th>
                  <th className="px-3 py-2">Joined</th>
                  <th className="px-3 py-2">Role</th>
                  <th className="px-3 py-2">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {users.items.map((user) => (
                  <tr key={user._id} className="border-t border-neutral-100">
                    <td className="px-3 py-2 font-medium">
                      <Link to={curatorPath(user.username)} className="underline">
                        {user.username}
                      </Link>
                    </td>
                    <td className="px-3 py-2">{user.email}</td>
                    <td className="px-3 py-2">{new Date(user.createdAt).toLocaleDateString()}</td>
                    <td className="px-3 py-2">
                      <select
                        value={user.role}
                        onChange={(e) => changeRole(user, e.target.value)}
                        aria-label={`Role of ${user.username}`}
                        className="rounded border border-neutral-300 px-2 py-1"
                      >
                        <option value="user">user</option>
                        <option value="admin">admin</option>
                      </select>
                    </td>
                    <td className="px-3 py-2 text-right">
                      {user._id === me?._id ? (
                        <span className="text-neutral-500">You</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => askToConfirm('deleteUser', user)}
                          aria-label={`Delete ${user.username}`}
                          className="rounded-md border border-red-200 px-3 py-1 text-red-700 hover:bg-red-50"
                        >
                          Delete
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pager page={userPage} total={users.total} onChange={setUserPage} />
      </section>

      {/* Exhibitions */}
      <section>
        <h2
          ref={exhibitionsHeadingRef}
          tabIndex={-1}
          className="mb-3 font-serif text-2xl text-neutral-900 outline-none"
        >
          Published exhibitions
        </h2>
        {exError ? (
          <ErrorBox text={exError} onRetry={loadExhibitions} />
        ) : exLoading ? (
          <TableSkeleton label="Loading exhibitions…" columns={4} />
        ) : exhibitions.items.length === 0 ? (
          <p className="text-neutral-500">No published exhibitions yet.</p>
        ) : (
          <div className="relative overflow-x-auto rounded-xl border border-neutral-200">
            <table className="w-full text-left text-sm">
              <thead className="bg-neutral-50 text-neutral-500">
                <tr>
                  <th className="px-3 py-2">Title</th>
                  <th className="px-3 py-2">Owner</th>
                  <th className="px-3 py-2">Likes</th>
                  <th className="px-3 py-2">Featured</th>
                  <th className="px-3 py-2" />
                </tr>
              </thead>
              <tbody>
                {exhibitions.items.map((ex) => (
                  <tr key={ex._id} className="border-t border-neutral-100">
                    <td className="px-3 py-2">
                      <Link to={`/exhibitions/${ex._id}`} className="font-medium underline">
                        {ex.title}
                      </Link>
                    </td>
                    <td className="px-3 py-2">
                      {ex.owner?.username && (
                        <Link to={curatorPath(ex.owner.username)} className="underline">
                          {ex.owner.username}
                        </Link>
                      )}
                    </td>
                    <td className="px-3 py-2">{ex.likesCount}</td>
                    <td className="px-3 py-2">
                      <label className="inline-flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={ex.featured}
                          onChange={() => toggleFeatured(ex)}
                        />
                        <span>{ex.featured ? 'Yes' : 'No'}</span>
                      </label>
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => askToConfirm('unpublish', ex)}
                          aria-label={`Unpublish “${ex.title}”`}
                          className="rounded-md border border-neutral-300 px-3 py-1 whitespace-nowrap hover:bg-neutral-50"
                        >
                          Unpublish
                        </button>
                        <button
                          type="button"
                          onClick={() => askToConfirm('deleteExhibition', ex)}
                          aria-label={`Delete “${ex.title}”`}
                          className="rounded-md border border-red-200 px-3 py-1 text-red-700 hover:bg-red-50"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pager page={exPage} total={exhibitions.total} onChange={setExPage} />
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
