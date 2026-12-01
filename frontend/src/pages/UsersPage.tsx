import { useCallback, useEffect, useState } from 'react';
import {
  Search,
  Shield,
  Trash2,
  UserCheck,
  UserPlus,
  UserX,
  Users as UsersIcon,
} from 'lucide-react';
import { extractErrorMessage } from '../api/client';
import { usersApi } from '../api/users.api';
import { ActiveBadge, RoleBadge } from '../components/common/Badge';
import { EmptyState } from '../components/common/EmptyState';
import { RoleModal } from '../components/users/RoleModal';
import { UserFormModal } from '../components/users/UserFormModal';
import { useAuth } from '../context/AuthContext';
import { Role, User } from '../types';

export function UsersPage() {
  const { user: currentUser } = useAuth();
  const isAdmin = currentUser?.role === 'ADMIN';

  const [users, setUsers] = useState<User[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [nameFilter, setNameFilter] = useState('');
  const [emailFilter, setEmailFilter] = useState('');
  const [roleFilter, setRoleFilter] = useState<Role | ''>('');
  const [statusFilter, setStatusFilter] = useState<'' | 'true' | 'false'>('');
  const [sortBy, setSortBy] = useState<'createdAt' | 'name' | 'email' | 'role'>('createdAt');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [roleTarget, setRoleTarget] = useState<User | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await usersApi.list({
        search,
        name: nameFilter,
        email: emailFilter,
        role: roleFilter,
        isActive: statusFilter,
        sortBy,
        sortOrder: 'DESC',
        page,
        limit: 10,
      });
      setUsers(res.data);
      setTotal(res.meta.total);
      setTotalPages(res.meta.totalPages);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [search, nameFilter, emailFilter, roleFilter, statusFilter, sortBy, page]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleCreateUser = async (payload: {
    name: string;
    email: string;
    password: string;
    role: Role;
    department?: string;
    mobileNumber?: string;
  }) => {
    await usersApi.create(payload);
    await loadUsers();
  };

  const handleRoleUpdate = async (userId: string, role: Role) => {
    await usersApi.updateRole(userId, role);
    await loadUsers();
  };

  const handleToggleActive = async (target: User) => {
    setError('');
    try {
      await usersApi.update(target.id, { isActive: !target.isActive });
      await loadUsers();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const handleDelete = async (target: User) => {
    if (!window.confirm(`Permanently delete user "${target.name}"?`)) return;
    setError('');
    try {
      await usersApi.remove(target.id);
      await loadUsers();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const clearFilters = () => {
    setSearchInput('');
    setSearch('');
    setNameFilter('');
    setEmailFilter('');
    setRoleFilter('');
    setStatusFilter('');
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            User &amp; RBAC Directory
          </h2>
          <p className="text-sm text-slate-500">
            {total} registered workspace account{total === 1 ? '' : 's'}
            {!isAdmin && ' (Read-only Moderator view)'}
          </p>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={() => setIsCreateOpen(true)}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
          >
            <UserPlus className="h-4 w-4" />
            Add User
          </button>
        )}
      </div>

      {/* Multi-Filter Search Panel */}
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              aria-label="Global user search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search name, email, mobile, department..."
              className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <input
            type="text"
            aria-label="Filter by name"
            value={nameFilter}
            onChange={(e) => {
              setNameFilter(e.target.value);
              setPage(1);
            }}
            placeholder="Filter by exact/partial name..."
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          />

          <input
            type="text"
            aria-label="Filter by email"
            value={emailFilter}
            onChange={(e) => {
              setEmailFilter(e.target.value);
              setPage(1);
            }}
            placeholder="Filter by email..."
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Filter by role"
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value as Role | '');
              setPage(1);
            }}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          >
            <option value="">All Roles</option>
            <option value="ADMIN">ADMIN</option>
            <option value="MODERATOR">MODERATOR</option>
            <option value="USER">USER</option>
          </select>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as '' | 'true' | 'false');
              setPage(1);
            }}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          >
            <option value="">All Statuses</option>
            <option value="true">Active Only</option>
            <option value="false">Inactive Only</option>
          </select>

          <select
            aria-label="Sort users"
            value={sortBy}
            onChange={(e) => {
              setSortBy(
                e.target.value as 'createdAt' | 'name' | 'email' | 'role',
              );
              setPage(1);
            }}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          >
            <option value="createdAt">Sort: Newest</option>
            <option value="name">Sort: Name</option>
            <option value="email">Sort: Email</option>
            <option value="role">Sort: Role</option>
          </select>

          <button
            type="button"
            onClick={clearFilters}
            className="ml-auto rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
          >
            Reset Filters
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      ) : users.length === 0 ? (
        <EmptyState
          icon={UsersIcon}
          title="No matching users"
          description="Adjust your name, email, role, or status filters to view accounts."
        />
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs lg:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">User</th>
                  <th className="px-5 py-3.5">Mobile</th>
                  <th className="px-5 py-3.5">Department</th>
                  <th className="px-5 py-3.5">Role</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5">Posts</th>
                  <th className="px-5 py-3.5">Joined</th>
                  {isAdmin && <th className="px-5 py-3.5 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => {
                  const isSelf = u.id === currentUser?.id;
                  return (
                    <tr key={u.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-4">
                        <p className="font-semibold text-slate-900">
                          {u.name}{' '}
                          {isSelf && (
                            <span className="ml-1 text-xs font-normal text-indigo-600">
                              (You)
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-slate-500">{u.email}</p>
                      </td>
                      <td className="px-5 py-4 text-slate-600 whitespace-nowrap">
                        {u.mobileNumber || '—'}
                      </td>
                      <td className="px-5 py-4 text-slate-600">
                        {u.department || '—'}
                      </td>
                      <td className="px-5 py-4">
                        <RoleBadge role={u.role} />
                      </td>
                      <td className="px-5 py-4">
                        <ActiveBadge isActive={u.isActive} />
                      </td>
                      <td className="px-5 py-4 font-medium text-slate-700">
                        {u.postsCount ?? 0}
                      </td>
                      <td className="px-5 py-4 text-xs text-slate-500">
                        {new Date(u.createdAt).toLocaleDateString()}
                      </td>
                      {isAdmin && (
                        <td className="px-5 py-4">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              disabled={isSelf}
                              onClick={() => setRoleTarget(u)}
                              title="Change role"
                              className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <Shield className="inline h-3.5 w-3.5 mr-1" />
                              Role
                            </button>
                            <button
                              type="button"
                              disabled={isSelf}
                              onClick={() => handleToggleActive(u)}
                              title={
                                u.isActive ? 'Deactivate user' : 'Activate user'
                              }
                              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              {u.isActive ? (
                                <UserX className="h-4 w-4 text-amber-600" />
                              ) : (
                                <UserCheck className="h-4 w-4 text-emerald-600" />
                              )}
                            </button>
                            <button
                              type="button"
                              disabled={isSelf}
                              onClick={() => handleDelete(u)}
                              title="Delete user"
                              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-rose-50 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile/Tablet Card List */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:hidden">
            {users.map((u) => {
              const isSelf = u.id === currentUser?.id;
              return (
                <div
                  key={u.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-900">
                        {u.name}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {u.email}
                      </p>
                    </div>
                    <RoleBadge role={u.role} />
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                    <ActiveBadge isActive={u.isActive} />
                    <span>{u.mobileNumber || 'No mobile'}</span>
                    <span>{u.department || 'No department'}</span>
                    <span>{u.postsCount ?? 0} posts</span>
                  </div>

                  {isAdmin && !isSelf && (
                    <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-3">
                      <button
                        type="button"
                        onClick={() => setRoleTarget(u)}
                        className="flex-1 rounded-xl border border-slate-200 py-1.5 text-xs font-semibold text-slate-700 hover:bg-indigo-50"
                      >
                        Change Role
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleActive(u)}
                        className="flex-1 rounded-xl border border-slate-200 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        {u.isActive ? 'Deactivate' : 'Activate'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(u)}
                        className="rounded-xl border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="rounded-xl border border-slate-300 bg-white px-3.5 py-1.5 text-sm font-medium text-slate-700 disabled:opacity-50"
          >
            Previous
          </button>
          <span className="text-sm text-slate-600">
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="rounded-xl border border-slate-300 bg-white px-3.5 py-1.5 text-sm font-medium text-slate-700 disabled:opacity-50"
          >
            Next
          </button>
        </div>
      )}

      <UserFormModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onSubmit={handleCreateUser}
      />

      <RoleModal
        user={roleTarget}
        onClose={() => setRoleTarget(null)}
        onConfirm={handleRoleUpdate}
      />
    </div>
  );
}
