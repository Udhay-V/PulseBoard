import { StrictMode } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { authApi } from '../api/auth.api';
import { getAccessToken, setAccessToken } from '../api/client';
import { AuthProvider, useAuth } from '../context/AuthContext';

vi.mock('../api/auth.api', () => ({
  authApi: {
    refresh: vi.fn(),
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
    logoutAll: vi.fn(),
    me: vi.fn(),
  },
}));

function Probe() {
  const { user, isInitializing, login, logout } = useAuth();
  if (isInitializing) return <div>Loading...</div>;
  return (
    <div>
      <div data-testid="user-email">{user ? user.email : 'anonymous'}</div>
      <button onClick={() => login('admin@pulseboard.dev', 'DemoPass@123')}>
        Login
      </button>
      <button onClick={() => logout()}>Logout</button>
    </div>
  );
}

describe('AuthContext', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setAccessToken(null);
  });

  it('stores JWT in memory only (not localStorage) on login and clears on logout', async () => {
    vi.mocked(authApi.refresh).mockRejectedValueOnce(new Error('No cookie'));
    vi.mocked(authApi.login).mockResolvedValueOnce({
      accessToken: 'memory-jwt-123',
      user: {
        id: 'u1',
        name: 'Elena',
        email: 'admin@pulseboard.dev',
        role: 'ADMIN',
        isActive: true,
        createdAt: new Date().toISOString(),
      },
    });
    vi.mocked(authApi.logout).mockResolvedValueOnce(undefined);

    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );

    await waitFor(() =>
      expect(screen.getByTestId('user-email')).toHaveTextContent('anonymous'),
    );

    const user = userEvent.setup();
    await user.click(screen.getByText('Login'));

    await waitFor(() =>
      expect(screen.getByTestId('user-email')).toHaveTextContent(
        'admin@pulseboard.dev',
      ),
    );
    expect(getAccessToken()).toBe('memory-jwt-123');
    expect(window.sessionStorage?.length ?? 0).toBe(0);
    if (typeof window.localStorage?.getItem === 'function') {
      expect(window.localStorage.length).toBe(0);
    }

    await user.click(screen.getByText('Logout'));

    await waitFor(() =>
      expect(screen.getByTestId('user-email')).toHaveTextContent('anonymous'),
    );
    expect(getAccessToken()).toBeNull();
  });

  it('coalesces StrictMode double-mount refresh into a single request', async () => {
    vi.mocked(authApi.refresh).mockResolvedValueOnce({
      accessToken: 'strict-jwt-1',
      user: {
        id: 'u1',
        name: 'Ananya Krishnan',
        email: 'admin@pulseboard.dev',
        role: 'ADMIN',
        isActive: true,
        createdAt: new Date().toISOString(),
      },
    });

    render(
      <StrictMode>
        <AuthProvider>
          <Probe />
        </AuthProvider>
      </StrictMode>,
    );

    await waitFor(() =>
      expect(screen.getByTestId('user-email')).toHaveTextContent(
        'admin@pulseboard.dev',
      ),
    );
    expect(authApi.refresh).toHaveBeenCalledTimes(1);
  });
});
