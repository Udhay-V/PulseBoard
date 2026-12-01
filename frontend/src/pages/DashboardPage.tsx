import { useCallback, useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  Eye,
  FileText,
  Heart,
  TrendingUp,
  Users,
} from 'lucide-react';
import { analyticsApi } from '../api/analytics.api';
import { extractErrorMessage } from '../api/client';
import { StatusBadge } from '../components/common/Badge';
import { StatCard } from '../components/common/StatCard';
import { AnalyticsDashboardResponse } from '../types';

const PIE_COLORS = ['#4f46e5', '#10b981', '#f59e0b', '#ec4899', '#06b6d4'];

export function DashboardPage() {
  const [days, setDays] = useState<7 | 30 | 90>(30);
  const [scope, setScope] = useState<'all' | 'mine'>('all');
  const [data, setData] = useState<AnalyticsDashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchAnalytics = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await analyticsApi.getDashboard(days, scope);
      setData(res);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [days, scope]);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  if (loading && !data) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((idx) => (
          <div
            key={idx}
            className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-white"
          />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Controls Bar */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Post Engagement &amp; Growth Metrics
          </h2>
          <p className="text-xs text-slate-500">
            Real-time aggregation across likes, views, categories, and authors.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
            <button
              type="button"
              onClick={() => setScope('all')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                scope === 'all'
                  ? 'bg-white text-indigo-600 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All Posts
            </button>
            <button
              type="button"
              onClick={() => setScope('mine')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                scope === 'mine'
                  ? 'bg-white text-indigo-600 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              My Posts
            </button>
          </div>

          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
            {([7, 30, 90] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDays(d)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  days === d
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {d}d
              </button>
            ))}
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {data && (
        <>
          {/* KPI Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              title="Total Posts"
              value={data.summary.totalPosts}
              subtitle={`${data.summary.publishedPosts} published • ${data.summary.draftPosts} drafts`}
              icon={FileText}
              accent="indigo"
            />
            <StatCard
              title="Total Likes"
              value={data.summary.totalLikes}
              subtitle={`Avg ${data.summary.avgLikesPerPost} likes / post`}
              icon={Heart}
              accent="rose"
            />
            <StatCard
              title="Total Views"
              value={data.summary.totalViews.toLocaleString()}
              subtitle="Cumulative post impressions"
              icon={Eye}
              accent="sky"
            />
            <StatCard
              title="Engagement Rate"
              value={`${data.summary.engagementRate}%`}
              subtitle={
                data.summary.totalUsers !== undefined
                  ? `${data.summary.activeUsers}/${data.summary.totalUsers} active users`
                  : 'Likes-to-views ratio'
              }
              icon={data.summary.totalUsers !== undefined ? Users : TrendingUp}
              accent="emerald"
            />
          </div>

          {/* Primary Charts Grid */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-2">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Views &amp; Likes Trend ({days} Days)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Daily activity across published and tracked content
                  </p>
                </div>
                <Activity className="h-4 w-4 text-indigo-500" />
              </div>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.timeline}>
                    <defs>
                      <linearGradient id="viewsGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.25} />
                        <stop offset="95%" stopColor="#4f46e5" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="likesGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#e11d48" stopOpacity={0.25} />
                        <stop offset="95%" stopColor="#e11d48" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis
                      dataKey="date"
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      tickFormatter={(val: string) => val.slice(5)}
                    />
                    <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                    <Tooltip />
                    <Legend />
                    <Area
                      type="monotone"
                      dataKey="views"
                      name="Views"
                      stroke="#4f46e5"
                      fillOpacity={1}
                      fill="url(#viewsGrad)"
                      strokeWidth={2}
                    />
                    <Area
                      type="monotone"
                      dataKey="likes"
                      name="Likes"
                      stroke="#e11d48"
                      fillOpacity={1}
                      fill="url(#likesGrad)"
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <h3 className="text-sm font-semibold text-slate-900">
                {data.roleDistribution.length > 0
                  ? 'RBAC User Distribution'
                  : 'Post Status Breakdown'}
              </h3>
              <p className="mb-4 text-xs text-slate-500">
                {data.roleDistribution.length > 0
                  ? 'Active roles across the workspace'
                  : 'Distribution by publication state'}
              </p>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={
                        data.roleDistribution.length > 0
                          ? data.roleDistribution
                          : data.byStatus
                      }
                      dataKey="count"
                      nameKey={
                        data.roleDistribution.length > 0 ? 'role' : 'status'
                      }
                      cx="50%"
                      cy="45%"
                      innerRadius={55}
                      outerRadius={85}
                      paddingAngle={4}
                    >
                      {(data.roleDistribution.length > 0
                        ? data.roleDistribution
                        : data.byStatus
                      ).map((_, index) => (
                        <Cell
                          key={`cell-${index}`}
                          fill={PIE_COLORS[index % PIE_COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Category Performance + Top Posts */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <h3 className="text-sm font-semibold text-slate-900">
                Engagement by Category
              </h3>
              <p className="mb-4 text-xs text-slate-500">
                Comparing views and likes across content categories
              </p>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.byCategory}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis
                      dataKey="category"
                      tick={{ fontSize: 11, fill: '#64748b' }}
                    />
                    <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                    <Tooltip />
                    <Legend />
                    <Bar
                      dataKey="views"
                      name="Views"
                      fill="#4f46e5"
                      radius={[6, 6, 0, 0]}
                    />
                    <Bar
                      dataKey="likes"
                      name="Likes"
                      fill="#ec4899"
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <h3 className="text-sm font-semibold text-slate-900">
                Top Performing Posts
              </h3>
              <p className="mb-4 text-xs text-slate-500">
                Ranked by weighted likes and view engagement
              </p>
              {data.topPosts.length === 0 ? (
                <p className="py-12 text-center text-sm text-slate-500">
                  No posts yet to rank.
                </p>
              ) : (
                <div className="space-y-3">
                  {data.topPosts.map((post, idx) => (
                    <div
                      key={post.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-[11px] font-bold text-indigo-700">
                            {idx + 1}
                          </span>
                          <p className="truncate text-sm font-semibold text-slate-900">
                            {post.title}
                          </p>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span>{post.authorName}</span>
                          <span>•</span>
                          <span>{post.category}</span>
                          <StatusBadge status={post.status} />
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-3 text-xs font-semibold">
                        <span className="inline-flex items-center gap-1 text-rose-600">
                          <Heart className="h-3.5 w-3.5 fill-rose-500" />
                          {post.likesCount}
                        </span>
                        <span className="inline-flex items-center gap-1 text-slate-600">
                          <Eye className="h-3.5 w-3.5" />
                          {post.viewsCount}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
