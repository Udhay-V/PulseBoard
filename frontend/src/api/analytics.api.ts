import { AnalyticsDashboardResponse } from '../types';
import { apiClient } from './client';

export const analyticsApi = {
  async getDashboard(days: 7 | 30 | 90 = 30, scope: 'all' | 'mine' = 'all') {
    const { data } = await apiClient.get<AnalyticsDashboardResponse>(
      '/analytics/dashboard',
      {
        params: { days, scope },
      },
    );
    return data;
  },
};
