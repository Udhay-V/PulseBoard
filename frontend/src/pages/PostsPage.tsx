import { useCallback, useEffect, useState } from 'react';
import { FileText, Plus, Search } from 'lucide-react';
import { extractErrorMessage } from '../api/client';
import { postsApi } from '../api/posts.api';
import { EmptyState } from '../components/common/EmptyState';
import { PostCard } from '../components/posts/PostCard';
import { PostDetailModal } from '../components/posts/PostDetailModal';
import { PostFormModal } from '../components/posts/PostFormModal';
import { useAuth } from '../context/AuthContext';
import { PostItem, PostStatus } from '../types';

const CATEGORIES = [
  '',
  'Engineering',
  'Architecture',
  'Security',
  'Product',
  'Analytics',
  'DevOps',
];

export function PostsPage() {
  const { user } = useAuth();
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState<PostStatus | ''>('');
  const [sortBy, setSortBy] = useState<'createdAt' | 'likesCount' | 'viewsCount'>('createdAt');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [likingIds, setLikingIds] = useState<Record<string, boolean>>({});

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingPost, setEditingPost] = useState<PostItem | null>(null);
  const [viewingPost, setViewingPost] = useState<PostItem | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadPosts = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await postsApi.list({
        search,
        category,
        status,
        sortBy,
        sortOrder: 'DESC',
        page,
        limit: 9,
      });
      setPosts(res.data);
      setTotal(res.meta.total);
      setTotalPages(res.meta.totalPages);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [search, category, status, sortBy, page]);

  useEffect(() => {
    loadPosts();
  }, [loadPosts]);

  const handleCreateOrEdit = async (payload: {
    title: string;
    description: string;
    category: string;
    status: PostStatus;
  }) => {
    if (editingPost) {
      await postsApi.update(editingPost.id, payload);
    } else {
      await postsApi.create(payload);
    }
    await loadPosts();
  };

  const handleToggleLike = async (postId: string) => {
    setLikingIds((prev) => ({ ...prev, [postId]: true }));
    try {
      const result = await postsApi.toggleLike(postId);
      setPosts((prev) =>
        prev.map((p) =>
          p.id === postId
            ? {
                ...p,
                likesCount: result.likesCount,
                isLikedByCurrentUser: result.liked,
              }
            : p,
        ),
      );
      setViewingPost((prev) =>
        prev && prev.id === postId
          ? {
              ...prev,
              likesCount: result.likesCount,
              isLikedByCurrentUser: result.liked,
            }
          : prev,
      );
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLikingIds((prev) => ({ ...prev, [postId]: false }));
    }
  };

  const handleOpenPost = async (post: PostItem) => {
    setViewingPost(post);
    try {
      const res = await postsApi.recordView(post.id);
      setPosts((prev) =>
        prev.map((p) =>
          p.id === post.id ? { ...p, viewsCount: res.viewsCount } : p,
        ),
      );
      setViewingPost((prev) =>
        prev && prev.id === post.id
          ? { ...prev, viewsCount: res.viewsCount }
          : prev,
      );
    } catch {
      // View tracking failure should not block reading
    }
  };

  const handleDelete = async (post: PostItem) => {
    if (!window.confirm(`Delete post "${post.title}"?`)) return;
    try {
      await postsApi.remove(post.id);
      await loadPosts();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  if (!user) return null;

  return (
    <div className="space-y-6">
      {/* Header & Create CTA */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            Community &amp; Engineering Posts
          </h2>
          <p className="text-sm text-slate-500">
            Showing {posts.length} of {total} posts
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingPost(null);
            setIsFormOpen(true);
          }}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          New Post
        </button>
      </div>

      {/* Filters Toolbar */}
      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search posts..."
            className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <select
          value={category}
          onChange={(e) => {
            setCategory(e.target.value);
            setPage(1);
          }}
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        >
          <option value="">All Categories</option>
          {CATEGORIES.filter(Boolean).map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>

        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value as PostStatus | '');
            setPage(1);
          }}
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        >
          <option value="">All Visible Statuses</option>
          <option value="PUBLISHED">Published</option>
          <option value="DRAFT">Draft</option>
          <option value="ARCHIVED">Archived</option>
        </select>

        <select
          value={sortBy}
          onChange={(e) => {
            setSortBy(e.target.value as 'createdAt' | 'likesCount' | 'viewsCount');
            setPage(1);
          }}
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        >
          <option value="createdAt">Sort: Newest</option>
          <option value="likesCount">Sort: Most Liked</option>
          <option value="viewsCount">Sort: Most Viewed</option>
        </select>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-56 animate-pulse rounded-2xl border border-slate-200 bg-white"
            />
          ))}
        </div>
      ) : posts.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No posts match your filters"
          description="Try clearing your search query or create the first post in this category."
          action={
            <button
              type="button"
              onClick={() => {
                setEditingPost(null);
                setIsFormOpen(true);
              }}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Create Post
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {posts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              currentUserId={user.id}
              currentUserRole={user.role}
              onToggleLike={handleToggleLike}
              onView={handleOpenPost}
              onEdit={(p) => {
                setEditingPost(p);
                setIsFormOpen(true);
              }}
              onDelete={handleDelete}
              isLiking={Boolean(likingIds[post.id])}
            />
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 pt-2">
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

      <PostFormModal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        initialPost={editingPost}
        onSubmit={handleCreateOrEdit}
      />

      <PostDetailModal
        post={viewingPost}
        onClose={() => setViewingPost(null)}
        onToggleLike={handleToggleLike}
      />
    </div>
  );
}
