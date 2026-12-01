export type Role = 'ADMIN' | 'MODERATOR' | 'USER';
export type PostStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  department?: string;
  mobileNumber?: string;
  bio?: string;
  isActive: boolean;
  lastLoginAt?: string;
  createdAt: string;
  updatedAt?: string;
  postsCount?: number;
}

export interface AuthResponse {
  accessToken: string;
  user: User;
}

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: PaginationMeta;
}

export interface PostItem {
  id: string;
  title: string;
  description: string;
  category: string;
  status: PostStatus;
  viewsCount: number;
  likesCount: number;
  authorId: string;
  author: {
    id: string;
    name: string;
    email: string;
    role: Role;
    department?: string;
  } | null;
  isLikedByCurrentUser: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AnalyticsDashboardResponse {
  scope: 'all' | 'mine';
  days: number;
  summary: {
    totalPosts: number;
    publishedPosts: number;
    draftPosts: number;
    totalLikes: number;
    totalViews: number;
    avgLikesPerPost: number;
    engagementRate: number;
    totalUsers?: number;
    activeUsers?: number;
  };
  timeline: {
    date: string;
    posts: number;
    likes: number;
    views: number;
  }[];
  byCategory: {
    category: string;
    posts: number;
    likes: number;
    views: number;
  }[];
  byStatus: {
    status: PostStatus;
    count: number;
  }[];
  topPosts: {
    id: string;
    title: string;
    category: string;
    status: PostStatus;
    likesCount: number;
    viewsCount: number;
    authorName: string;
    engagementRate: number;
    createdAt: string;
  }[];
  roleDistribution: {
    role: Role;
    count: number;
  }[];
}
