import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { usersApi } from '../api/users.api';
import { UsersPage } from '../pages/UsersPage';

vi.mock('../api/users.api', () => ({
  usersApi: {
    list: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    updateRole: vi.fn(),
    remove: vi.fn(),
  },
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    user: {
      id: 'admin-1',
      name: 'System Admin',
      email: 'admin@pulseboard.dev',
      role: 'ADMIN',
    },
  }),
}));

describe('UsersPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(usersApi.list).mockResolvedValue({
      data: [
        {
          id: 'u-2',
          name: 'Aria Patel',
          email: 'aria@pulseboard.dev',
          role: 'USER',
          department: 'Frontend',
          isActive: true,
          postsCount: 3,
          createdAt: new Date().toISOString(),
        },
      ],
      meta: { total: 1, page: 1, limit: 10, totalPages: 1 },
    });
  });

  it('loads users and applies role filter', async () => {
    render(<UsersPage />);

    await waitFor(() => {
      expect(screen.getAllByText('Aria Patel').length).toBeGreaterThan(0);
    });

    const user = userEvent.setup();
    await user.selectOptions(screen.getByLabelText('Filter by role'), 'ADMIN');

    await waitFor(() => {
      expect(usersApi.list).toHaveBeenLastCalledWith(
        expect.objectContaining({ role: 'ADMIN' }),
      );
    });
  });
});
