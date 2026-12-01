import { PaginatedResponse, PostItem, PostStatus } from '../types';
import { apiClient } from './client';

export interface QueryPostsParams {
  search?: string;
  category?: string;
  status?: PostStatus | '';
  authorId?: string;
  sortBy?: 'createdAt' | 'likesCount' | 'viewsCount' | 'title';
  sortOrder?: 'ASC' | 'DESC';
  page?: number;
  limit?: number;
}

export const postsApi = {
  async list(params: QueryPostsParams) {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(
        ([, val]) => val !== '' && val !== undefined && val !== null,
      ),
    );
    const { data } = await apiClient.get<PaginatedResponse<PostItem>>(
      '/posts',
      { params: cleanParams },
    );
    return data;
  },

  async getById(id: string, trackView = false) {
    const { data } = await apiClient.get<PostItem>(`/posts/${id}`, {
      params: { trackView },
    });
    return data;
  },

  async create(payload: {
    title: string;
    description: string;
    category: string;
    status: PostStatus;
  }) {
    const { data } = await apiClient.post<PostItem>('/posts', payload);
    return data;
  },

  async update(
    id: string,
    payload: Partial<{
      title: string;
      description: string;
      category: string;
      status: PostStatus;
    }>,
  ) {
    const { data } = await apiClient.patch<PostItem>(`/posts/${id}`, payload);
    return data;
  },

  async remove(id: string) {
    const { data } = await apiClient.delete<{ message: string; id: string }>(
      `/posts/${id}`,
    );
    return data;
  },

  async toggleLike(id: string) {
    const { data } = await apiClient.post<{
      postId: string;
      liked: boolean;
      likesCount: number;
    }>(`/posts/${id}/like`);
    return data;
  },

  async recordView(id: string) {
    const { data } = await apiClient.post<{
      postId: string;
      viewsCount: number;
    }>(`/posts/${id}/view`);
    return data;
  },
};
