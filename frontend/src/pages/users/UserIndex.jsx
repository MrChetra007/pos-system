import { useEffect, useMemo, useState } from 'react';
import api from '../../api/axios.js';
import ErrorModal from '../../components/ErrorModal.jsx';
import SuccessModal from '../../components/SuccessModal.jsx';
import { getErrorMessage } from '../../utils/errors.js';
import { formatDateTime } from '../../utils/format.js';

const emptyForm = {
  username: '',
  email: '',
  role: 'cashier',
  password: '',
};

export default function UserIndex() {
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [editing, setEditing] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const loadUsers = async () => {
    setLoading(true);
    setError('');

    try {
      const res = await api.get('/users');
      setUsers(res.data.data.users);
    } catch (err) {
      setError(getErrorMessage(err, 'Could not load users.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;

    const loadInitialUsers = async () => {
      try {
        const res = await api.get('/users');
        if (active) setUsers(res.data.data.users);
      } catch (err) {
        if (active) setError(getErrorMessage(err, 'Could not load users.'));
      } finally {
        if (active) setLoading(false);
      }
    };

    loadInitialUsers();
    return () => {
      active = false;
    };
  }, []);

  const filteredUsers = useMemo(() => {
    const query = search.trim().toLowerCase();

    return users.filter((item) => {
      const matchesRole = !roleFilter || item.role === roleFilter;
      const searchableText = [item.username, item.email, item.role]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return matchesRole && (!query || searchableText.includes(query));
    });
  }, [users, search, roleFilter]);

  const openEdit = (user) => {
    setEditing(user);
    setForm({
      username: user.username || '',
      email: user.email || '',
      role: user.role || 'cashier',
      password: '',
    });
    setFormOpen(true);
  };

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setFormOpen(true);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setSuccess('');

    if (!form.username.trim() || !form.email.trim()) {
      setError('Username and email are required.');
      return;
    }
    if (!editing && !form.password) {
      setError('Password is required for a new user.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        username: form.username.trim(),
        email: form.email.trim(),
        role: form.role,
      };
      if (form.password.trim()) payload.password = form.password;

      if (editing) {
        await api.put(`/users/${editing._id}`, payload);
        setSuccess('User updated.');
      } else {
        await api.post('/users', payload);
        setSuccess('User created.');
      }
      setFormOpen(false);
      setEditing(null);
      setForm(emptyForm);
      await loadUsers();
    } catch (err) {
      setError(getErrorMessage(err, 'Could not update the user.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold">Users</h1>
          <p className="text-sm text-base-content/60">
            Manage account details and access roles.
          </p>
        </div>
        <button type="button" className="btn btn-primary btn-sm" onClick={openCreate}>
          Add user
        </button>
      </div>

      <SuccessModal open={Boolean(success)} message={success} onClose={() => setSuccess('')} />
      <ErrorModal open={Boolean(error)} message={error} onClose={() => setError('')} />

      <div className="mb-4 grid gap-3 sm:grid-cols-2">
        <input
          type="search"
          className="input input-bordered w-full"
          placeholder="Search username or email"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <select
          className="select select-bordered w-full"
          value={roleFilter}
          onChange={(event) => setRoleFilter(event.target.value)}
        >
          <option value="">All roles</option>
          <option value="admin">Admin</option>
          <option value="cashier">Cashier</option>
        </select>
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <span className="loading loading-spinner loading-lg"></span>
        </div>
      ) : filteredUsers.length === 0 ? (
        <div className="rounded-lg border border-dashed border-base-300 bg-base-100 p-8 text-center text-base-content/60">
          {users.length ? 'No users match these filters.' : 'No users yet.'}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-base-300 bg-base-100">
          <table className="table">
            <thead>
              <tr>
                <th>Username</th>
                <th>Email</th>
                <th>Role</th>
                <th>Created</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredUsers.map((user) => (
                <tr key={user._id}>
                  <td className="font-medium">{user.username}</td>
                  <td>{user.email}</td>
                  <td>
                    <span className={`badge badge-sm ${
                      user.role === 'admin' ? 'badge-primary' : 'badge-ghost'
                    }`}>
                      {user.role}
                    </span>
                  </td>
                  <td className="whitespace-nowrap">
                    {formatDateTime(user.createdAt)}
                  </td>
                  <td>
                    <div className="flex justify-end">
                      <button
                        type="button"
                        className="btn btn-ghost btn-xs"
                        onClick={() => openEdit(user)}
                      >
                        Edit
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {formOpen && (
        <div className="modal modal-open">
          <div className="modal-box">
            <h3 className="text-lg font-bold">
              {editing ? 'Edit user' : 'New user'}
            </h3>

            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <div className="form-control">
                <label className="label" htmlFor="user-username">
                  <span className="label-text">Username</span>
                </label>
                <input
                  id="user-username"
                  type="text"
                  className="input input-bordered w-full"
                  value={form.username}
                  onChange={(event) => setForm({ ...form, username: event.target.value })}
                  required
                />
              </div>

              <div className="form-control">
                <label className="label" htmlFor="user-email">
                  <span className="label-text">Email</span>
                </label>
                <input
                  id="user-email"
                  type="email"
                  className="input input-bordered w-full"
                  value={form.email}
                  onChange={(event) => setForm({ ...form, email: event.target.value })}
                  required
                />
              </div>

              <div className="form-control">
                <label className="label" htmlFor="user-role">
                  <span className="label-text">Role</span>
                </label>
                <select
                  id="user-role"
                  className="select select-bordered w-full"
                  value={form.role}
                  onChange={(event) => setForm({ ...form, role: event.target.value })}
                >
                  <option value="cashier">Cashier</option>
                  <option value="admin">Admin</option>
                </select>
              </div>

              <div className="form-control">
                <label className="label" htmlFor="user-password">
                  <span className="label-text">
                    {editing ? 'New password (optional)' : 'Password'}
                  </span>
                </label>
                <input
                  id="user-password"
                  type="password"
                  minLength="6"
                  className="input input-bordered w-full"
                  value={form.password}
                  onChange={(event) => setForm({ ...form, password: event.target.value })}
                  placeholder={editing ? 'Leave blank to keep current password' : ''}
                  required={!editing}
                />
              </div>

              <div className="modal-action">
                <button
                  type="button"
                  className="btn"
                  onClick={() => setFormOpen(false)}
                  disabled={saving}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving && <span className="loading loading-spinner loading-sm"></span>}
                  {editing ? 'Save changes' : 'Create user'}
                </button>
              </div>
            </form>
          </div>
          <button
            type="button"
            className="modal-backdrop"
            onClick={() => setFormOpen(false)}
          >
            close
          </button>
        </div>
      )}
    </div>
  );
}
