import { AuthResponse, User } from '../types';
import { apiClient } from './client';

export const authApi = {
  async login(payload: { email: string; password: string }) {
    const { data } = await apiClient.post<AuthResponse>('/auth/login', payload);
    return data;
  },

  async register(payload: {
    name: string;
    email: string;
    password: string;
    department?: string;
    mobileNumber?: string;
  }) {
    const { data } = await apiClient.post<AuthResponse>('/auth/register', payload);
    return data;
  },

  async refresh() {
    const { data } = await apiClient.post<AuthResponse>('/auth/refresh');
    return data;
  },

  async logout() {
    await apiClient.post('/auth/logout');
  },

  async logoutAll() {
    await apiClient.post('/auth/logout-all');
  },

  async me() {
    const { data } = await apiClient.get<User>('/auth/me');
    return data;
  },
};
