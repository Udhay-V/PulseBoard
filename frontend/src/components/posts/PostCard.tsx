import { Edit2, Eye, Heart, Trash2, User as UserIcon } from 'lucide-react';
import { PostItem, Role } from '../../types';
import { StatusBadge } from '../common/Badge';

interface PostCardProps {
  post: PostItem;
  currentUserId: string;
  currentUserRole: Role;
  onToggleLike: (postId: string) => void;
  onView: (post: PostItem) => void;
  onEdit: (post: PostItem) => void;
  onDelete: (post: PostItem) => void;
  isLiking?: boolean;
}

export function PostCard({
  post,
  currentUserId,
  currentUserRole,
  onToggleLike,
  onView,
  onEdit,
  onDelete,
  isLiking = false,
}: PostCardProps) {
  const canManage =
    post.authorId === currentUserId ||
    currentUserRole === 'ADMIN' ||
    currentUserRole === 'MODERATOR';

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-indigo-200 hover:shadow-md">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700">
            {post.category}
          </span>
          <StatusBadge status={post.status} />
        </div>

        <button
          type="button"
          onClick={() => onView(post)}
          className="mt-3 block text-left"
        >
          <h3 className="line-clamp-2 text-lg font-semibold text-slate-900 transition hover:text-indigo-600">
            {post.title}
          </h3>
        </button>

        <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-slate-600">
          {post.description}
        </p>
      </div>

      <div className="mt-5 border-t border-slate-100 pt-4">
        <div className="flex items-center justify-between text-xs text-slate-500">
          <div className="flex items-center gap-1.5 truncate">
            <UserIcon className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span className="truncate font-medium text-slate-700">
              {post.author?.name || 'Unknown'}
            </span>
          </div>
          <span>{new Date(post.createdAt).toLocaleDateString()}</span>
        </div>

        <div className="mt-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isLiking || post.status !== 'PUBLISHED'}
              onClick={() => onToggleLike(post.id)}
              aria-label={post.isLikedByCurrentUser ? 'Unlike post' : 'Like post'}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${
                post.isLikedByCurrentUser
                  ? 'border-rose-200 bg-rose-50 text-rose-600'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600'
              }`}
            >
              <Heart
                className={`h-3.5 w-3.5 ${
                  post.isLikedByCurrentUser ? 'fill-rose-500 text-rose-500' : ''
                }`}
              />
              <span>{post.likesCount}</span>
            </button>

            <button
              type="button"
              onClick={() => onView(post)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
            >
              <Eye className="h-3.5 w-3.5" />
              <span>{post.viewsCount}</span>
            </button>
          </div>

          {canManage && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onEdit(post)}
                aria-label="Edit post"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-indigo-50 hover:text-indigo-600"
              >
                <Edit2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onDelete(post)}
                aria-label="Delete post"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
