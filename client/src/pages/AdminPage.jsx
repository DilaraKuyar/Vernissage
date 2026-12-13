// Admin panel (/admin): stats, user list with role change, and featuring or deleting exhibitions.
// AdminRoute (D) makes sure only admins can open this page; the server checks it again.
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { getStats, getUsers, setFeatured, setUserRole } from '../api/admin.js';
import { getErrorMessage } from '../api/collection.js';
import { deleteExhibition, listExhibitions } from '../api/exhibitions.js';

const PAGE_SIZE = 10;

function StatCard({ label, value }) {
  return (
    <div className="rounded-xl border border-neutral-200 bg-white p-4">
      <p className="text-xs uppercase tracking-wide text-neutral-500">{label}</p>
      <p className="mt-1 font-serif text-3xl text-neutral-900">{value ?? '–'}</p>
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

  async function removeExhibition(exhibition) {
    // Ask first, because deleting also removes its likes, comments and reactions
    if (
      !window.confirm(
        `Delete “${exhibition.title}”? Its likes, comments and reactions will be deleted too.`
      )
    ) {
      return;
    }
    setActionError('');
    try {
      await deleteExhibition(exhibition._id);
      loadExhibitions();
      loadStats();
    } catch (err) {
      setActionError(getErrorMessage(err));
    }
  }

  return (
    <main className="mx-auto max-w-6xl space-y-10 px-4 py-8">
      <h1 className="font-serif text-3xl text-neutral-900">Admin panel</h1>

      {/* Stats */}
      <section>
        {statsError ? (
          <ErrorBox text={statsError} onRetry={loadStats} />
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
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
          <h2 className="font-serif text-2xl text-neutral-900">Users</h2>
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
          <p className="text-neutral-500">Loading…</p>
        ) : users.items.length === 0 ? (
          <p className="text-neutral-500">No users found.</p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-neutral-200">
            <table className="w-full text-left text-sm">
              <thead className="bg-neutral-50 text-neutral-500">
                <tr>
                  <th className="px-3 py-2">Username</th>
                  <th className="px-3 py-2">Email</th>
                  <th className="px-3 py-2">Joined</th>
                  <th className="px-3 py-2">Role</th>
                </tr>
              </thead>
              <tbody>
                {users.items.map((user) => (
                  <tr key={user._id} className="border-t border-neutral-100">
                    <td className="px-3 py-2 font-medium">{user.username}</td>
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
        <h2 className="mb-3 font-serif text-2xl text-neutral-900">Published exhibitions</h2>
        {exError ? (
          <ErrorBox text={exError} onRetry={loadExhibitions} />
        ) : exLoading ? (
          <p className="text-neutral-500">Loading…</p>
        ) : exhibitions.items.length === 0 ? (
          <p className="text-neutral-500">No published exhibitions yet.</p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-neutral-200">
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
                    <td className="px-3 py-2">{ex.owner?.username}</td>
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
                    <td className="px-3 py-2 text-right">
                      <button
                        type="button"
                        onClick={() => removeExhibition(ex)}
                        className="rounded-md border border-red-200 px-3 py-1 text-red-700 hover:bg-red-50"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pager page={exPage} total={exhibitions.total} onChange={setExPage} />
      </section>
    </main>
  );
}
