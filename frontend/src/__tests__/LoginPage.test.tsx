import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { LoginPage } from '../pages/LoginPage';

const mockLogin = vi.fn();

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    login: mockLogin,
    isAuthenticated: false,
    isInitializing: false,
    user: null,
  }),
}));

describe('LoginPage', () => {
  it('autofills demo account and submits login credentials', async () => {
    mockLogin.mockResolvedValueOnce({ id: '1', role: 'ADMIN' });

    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>,
    );

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Admin' }));

    expect(screen.getByLabelText(/Email Address/i)).toHaveValue(
      'admin@pulseboard.dev',
    );

    await user.click(screen.getByRole('button', { name: 'Sign In' }));

    await waitFor(() => {
      expect(mockLogin).toHaveBeenCalledWith(
        'admin@pulseboard.dev',
        'DemoPass@123',
      );
    });
  });

  it('displays server error message when login fails', async () => {
    mockLogin.mockRejectedValueOnce(new Error('Invalid email or password'));

    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>,
    );

    const user = userEvent.setup();
    await user.type(
      screen.getByLabelText(/Email Address/i),
      'bad@pulseboard.dev',
    );
    await user.type(screen.getByLabelText(/^Password$/i), 'WrongPass');
    await user.click(screen.getByRole('button', { name: 'Sign In' }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Invalid email or password',
      );
    });
  });
});
