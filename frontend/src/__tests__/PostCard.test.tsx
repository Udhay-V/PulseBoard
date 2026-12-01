import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { PostCard } from '../components/posts/PostCard';
import { PostItem } from '../types';

const samplePost: PostItem = {
  id: 'post-1',
  title: 'JWT Security Best Practices',
  description: 'Keep access tokens in memory and refresh tokens in HttpOnly cookies.',
  category: 'Security',
  status: 'PUBLISHED',
  viewsCount: 42,
  likesCount: 7,
  authorId: 'author-1',
  author: {
    id: 'author-1',
    name: 'Elena Vance',
    email: 'elena@pulseboard.dev',
    role: 'ADMIN',
  },
  isLikedByCurrentUser: false,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

describe('PostCard', () => {
  it('renders post metrics and triggers toggleLike when clicked', async () => {
    const onToggleLike = vi.fn();
    const onView = vi.fn();
    const onEdit = vi.fn();
    const onDelete = vi.fn();

    render(
      <PostCard
        post={samplePost}
        currentUserId="user-2"
        currentUserRole="USER"
        onToggleLike={onToggleLike}
        onView={onView}
        onEdit={onEdit}
        onDelete={onDelete}
      />,
    );

    expect(screen.getByText('JWT Security Best Practices')).toBeInTheDocument();
    expect(screen.getByText('7')).toBeInTheDocument();
    expect(screen.getByText('42')).toBeInTheDocument();

    // Non-author USER should not see edit/delete buttons
    expect(screen.queryByLabelText('Edit post')).not.toBeInTheDocument();

    const user = userEvent.setup();
    await user.click(screen.getByLabelText('Like post'));
    expect(onToggleLike).toHaveBeenCalledWith('post-1');
  });
});
