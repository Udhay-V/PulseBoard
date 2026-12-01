import { PostStatus, Role } from '../../types';

export function RoleBadge({ role }: { role: Role }) {
  const styles: Record<Role, string> = {
    ADMIN: 'bg-purple-100 text-purple-800 border-purple-200',
    MODERATOR: 'bg-sky-100 text-sky-800 border-sky-200',
    USER: 'bg-slate-100 text-slate-700 border-slate-200',
  };

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${styles[role]}`}
    >
      {role}
    </span>
  );
}

export function StatusBadge({ status }: { status: PostStatus }) {
  const styles: Record<PostStatus, string> = {
    PUBLISHED: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    DRAFT: 'bg-amber-100 text-amber-800 border-amber-200',
    ARCHIVED: 'bg-slate-200 text-slate-700 border-slate-300',
  };

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${styles[status]}`}
    >
      {status}
    </span>
  );
}

export function ActiveBadge({ isActive }: { isActive: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${
        isActive
          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
          : 'border-rose-200 bg-rose-50 text-rose-700'
      }`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          isActive ? 'bg-emerald-500' : 'bg-rose-500'
        }`}
      />
      {isActive ? 'Active' : 'Inactive'}
    </span>
  );
}
