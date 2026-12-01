import { useEffect, useState } from 'react';
import { Role, User } from '../../types';
import { Modal } from '../common/Modal';

interface RoleModalProps {
  user: User | null;
  onClose: () => void;
  onConfirm: (userId: string, role: Role) => Promise<void>;
}

const ROLE_DESCRIPTIONS: Record<Role, string> = {
  ADMIN: 'Full RBAC control: manage users, roles, all posts, and platform analytics.',
  MODERATOR: 'View user directory, moderate/edit/delete any post, and view all analytics.',
  USER: 'Create & manage own posts, like published posts, and explore analytics.',
};

export function RoleModal({ user, onClose, onConfirm }: RoleModalProps) {
  const [selectedRole, setSelectedRole] = useState<Role>('USER');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (user) {
      setSelectedRole(user.role);
      setError('');
    }
  }, [user]);

  if (!user) return null;

  const handleSave = async () => {
    setError('');
    setSaving(true);
    try {
      await onConfirm(user.id, selectedRole);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Role update failed');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={Boolean(user)}
      onClose={onClose}
      title={`Manage Role for ${user.name}`}
      subtitle={user.email}
    >
      <div className="space-y-4">
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        )}

        <div className="space-y-2.5">
          {(['USER', 'MODERATOR', 'ADMIN'] as Role[]).map((role) => (
            <label
              key={role}
              className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition ${
                selectedRole === role
                  ? 'border-indigo-500 bg-indigo-50/70'
                  : 'border-slate-200 hover:bg-slate-50'
              }`}
            >
              <input
                type="radio"
                name="role"
                value={role}
                checked={selectedRole === role}
                onChange={() => setSelectedRole(role)}
                className="mt-1 accent-indigo-600"
              />
              <div>
                <p className="text-sm font-semibold text-slate-900">{role}</p>
                <p className="text-xs text-slate-600">{ROLE_DESCRIPTIONS[role]}</p>
              </div>
            </label>
          ))}
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {saving ? 'Updating...' : 'Update Role'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
