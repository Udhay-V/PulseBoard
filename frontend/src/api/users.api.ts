import { PaginatedResponse, Role, User } from '../types';
import { apiClient } from './client';

export interface QueryUsersParams {
  search?: string;
  name?: string;
  email?: string;
  role?: Role | '';
  isActive?: '' | 'true' | 'false';
  sortBy?: 'createdAt' | 'name' | 'email' | 'role';
  sortOrder?: 'ASC' | 'DESC';
  page?: number;
  limit?: number;
}

export const usersApi = {
  async list(params: QueryUsersParams) {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(
        ([, val]) => val !== '' && val !== undefined && val !== null,
      ),
    );
    const { data } = await apiClient.get<PaginatedResponse<User>>('/users', {
      params: cleanParams,
    });
    return data;
  },

  async create(payload: {
    name: string;
    email: string;
    password: string;
    role: Role;
    department?: string;
    mobileNumber?: string;
    bio?: string;
  }) {
    const { data } = await apiClient.post<User>('/users', payload);
    return data;
  },

  async update(
    id: string,
    payload: Partial<{
      name: string;
      department: string;
      mobileNumber: string;
      bio: string;
      role: Role;
      isActive: boolean;
    }>,
  ) {
    const { data } = await apiClient.patch<User>(`/users/${id}`, payload);
    return data;
  },

  async updateRole(id: string, role: Role) {
    const { data } = await apiClient.patch<User>(`/users/${id}/role`, { role });
    return data;
  },

  async updateProfile(payload: {
    name?: string;
    department?: string;
    mobileNumber?: string;
    bio?: string;
  }) {
    const { data } = await apiClient.patch<User>('/users/me', payload);
    return data;
  },

  async remove(id: string) {
    const { data } = await apiClient.delete<{ message: string; id: string }>(
      `/users/${id}`,
    );
    return data;
  },
};
