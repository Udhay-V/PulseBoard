import { Calendar, Eye, Heart, User as UserIcon } from 'lucide-react';
import { PostItem } from '../../types';
import { RoleBadge, StatusBadge } from '../common/Badge';
import { Modal } from '../common/Modal';

interface PostDetailModalProps {
  post: PostItem | null;
  onClose: () => void;
  onToggleLike: (postId: string) => void;
}

export function PostDetailModal({
  post,
  onClose,
  onToggleLike,
}: PostDetailModalProps) {
  if (!post) return null;

  return (
    <Modal
      isOpen={Boolean(post)}
      onClose={onClose}
      title={post.title}
      maxWidth="max-w-2xl"
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700">
            {post.category}
          </span>
          <StatusBadge status={post.status} />
          <span className="inline-flex items-center gap-1 text-xs text-slate-500">
            <Calendar className="h-3.5 w-3.5" />
            {new Date(post.createdAt).toLocaleString()}
          </span>
        </div>

        <p className="whitespace-pre-line text-sm leading-7 text-slate-700">
          {post.description}
        </p>

        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-100 text-indigo-700">
              <UserIcon className="h-4 w-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-slate-900">
                  {post.author?.name || 'Unknown'}
                </span>
                {post.author && <RoleBadge role={post.author.role} />}
              </div>
              <p className="text-xs text-slate-500">
                {post.author?.department || post.author?.email}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600">
              <Eye className="h-4 w-4 text-slate-400" />
              {post.viewsCount} views
            </span>
            <button
              type="button"
              disabled={post.status !== 'PUBLISHED'}
              onClick={() => onToggleLike(post.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-1.5 text-sm font-semibold transition disabled:opacity-50 ${
                post.isLikedByCurrentUser
                  ? 'border-rose-200 bg-rose-100 text-rose-700'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-rose-50 hover:text-rose-600'
              }`}
            >
              <Heart
                className={`h-4 w-4 ${
                  post.isLikedByCurrentUser ? 'fill-rose-500 text-rose-500' : ''
                }`}
              />
              {post.likesCount} likes
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
