import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { PostStatus } from '../common/enums/post-status.enum';
import { Role } from '../common/enums/role.enum';
import { PostLike } from '../posts/entities/post-like.entity';
import { Post } from '../posts/entities/post.entity';
import { User } from '../users/entities/user.entity';

@Injectable()
export class AnalyticsService {
  constructor(
    @InjectRepository(Post)
    private readonly postsRepository: Repository<Post>,
    @InjectRepository(PostLike)
    private readonly postLikesRepository: Repository<PostLike>,
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
  ) {}

  async getDashboard(
    actor: AuthenticatedUser,
    days = 30,
    scope: 'all' | 'mine' = 'all',
  ) {
    const safeDays = [7, 30, 90].includes(days) ? days : 30;
    const isPrivileged =
      actor.role === Role.ADMIN || actor.role === Role.MODERATOR;

    const postsQb = this.postsRepository
      .createQueryBuilder('post')
      .leftJoinAndSelect('post.author', 'author');

    if (scope === 'mine') {
      postsQb.where('post.authorId = :actorId', { actorId: actor.id });
    } else if (!isPrivileged) {
      postsQb.where(
        '(post.status = :published OR post.authorId = :actorId)',
        { published: PostStatus.PUBLISHED, actorId: actor.id },
      );
    }

    const posts = await postsQb.getMany();
    const postIds = posts.map((p) => p.id);

    const totalPosts = posts.length;
    const publishedPosts = posts.filter(
      (p) => p.status === PostStatus.PUBLISHED,
    ).length;
    const draftPosts = posts.filter((p) => p.status === PostStatus.DRAFT).length;
    const totalLikes = posts.reduce((sum, p) => sum + p.likesCount, 0);
    const totalViews = posts.reduce((sum, p) => sum + p.viewsCount, 0);
    const avgLikesPerPost =
      totalPosts > 0 ? Number((totalLikes / totalPosts).toFixed(2)) : 0;
    const engagementRate =
      totalViews > 0 ? Number(((totalLikes / totalViews) * 100).toFixed(2)) : 0;

    // Build daily timeline buckets
    const cutoff = new Date();
    cutoff.setHours(0, 0, 0, 0);
    cutoff.setDate(cutoff.getDate() - (safeDays - 1));

    const likesInWindow =
      postIds.length > 0
        ? await this.postLikesRepository
            .createQueryBuilder('like')
            .where('like.postId IN (:...postIds)', { postIds })
            .andWhere('like.createdAt >= :cutoff', { cutoff })
            .getMany()
        : [];

    const bucketMap = new Map<
      string,
      { date: string; posts: number; likes: number; views: number }
    >();
    for (let i = 0; i < safeDays; i++) {
      const d = new Date(cutoff);
      d.setDate(cutoff.getDate() + i);
      const key = d.toISOString().slice(0, 10);
      bucketMap.set(key, { date: key, posts: 0, likes: 0, views: 0 });
    }

    for (const post of posts) {
      const key = new Date(post.createdAt).toISOString().slice(0, 10);
      const bucket = bucketMap.get(key);
      if (bucket) {
        bucket.posts += 1;
        bucket.views += post.viewsCount;
      }
    }

    for (const like of likesInWindow) {
      const key = new Date(like.createdAt).toISOString().slice(0, 10);
      const bucket = bucketMap.get(key);
      if (bucket) {
        bucket.likes += 1;
      }
    }

    // Category aggregation
    const categoryMap = new Map<
      string,
      { category: string; posts: number; likes: number; views: number }
    >();
    for (const post of posts) {
      const cat = post.category || 'Uncategorized';
      const entry = categoryMap.get(cat) || {
        category: cat,
        posts: 0,
        likes: 0,
        views: 0,
      };
      entry.posts += 1;
      entry.likes += post.likesCount;
      entry.views += post.viewsCount;
      categoryMap.set(cat, entry);
    }

    // Status distribution
    const statusMap = new Map<string, number>();
    for (const status of Object.values(PostStatus)) {
      statusMap.set(status, 0);
    }
    for (const post of posts) {
      statusMap.set(post.status, (statusMap.get(post.status) ?? 0) + 1);
    }

    // Top posts leaderboard
    const topPosts = [...posts]
      .sort(
        (a, b) =>
          b.likesCount * 3 + b.viewsCount - (a.likesCount * 3 + a.viewsCount),
      )
      .slice(0, 5)
      .map((p) => ({
        id: p.id,
        title: p.title,
        category: p.category,
        status: p.status,
        likesCount: p.likesCount,
        viewsCount: p.viewsCount,
        authorName: p.author?.name ?? 'Unknown',
        engagementRate:
          p.viewsCount > 0
            ? Number(((p.likesCount / p.viewsCount) * 100).toFixed(1))
            : 0,
        createdAt: p.createdAt,
      }));

    let userMetrics: {
      totalUsers: number;
      activeUsers: number;
      roleDistribution: { role: string; count: number }[];
    } | null = null;

    if (isPrivileged) {
      const allUsers = await this.usersRepository.find({
        select: ['id', 'role', 'isActive'],
      });
      const roleCounts = new Map<string, number>();
      for (const r of Object.values(Role)) {
        roleCounts.set(r, 0);
      }
      for (const u of allUsers) {
        roleCounts.set(u.role, (roleCounts.get(u.role) ?? 0) + 1);
      }
      userMetrics = {
        totalUsers: allUsers.length,
        activeUsers: allUsers.filter((u) => u.isActive).length,
        roleDistribution: Array.from(roleCounts.entries()).map(
          ([role, count]) => ({ role, count }),
        ),
      };
    }

    return {
      scope,
      days: safeDays,
      summary: {
        totalPosts,
        publishedPosts,
        draftPosts,
        totalLikes,
        totalViews,
        avgLikesPerPost,
        engagementRate,
        ...(userMetrics
          ? {
              totalUsers: userMetrics.totalUsers,
              activeUsers: userMetrics.activeUsers,
            }
          : {}),
      },
      timeline: Array.from(bucketMap.values()),
      byCategory: Array.from(categoryMap.values()).sort(
        (a, b) => b.likes + b.views - (a.likes + a.views),
      ),
      byStatus: Array.from(statusMap.entries()).map(([status, count]) => ({
        status,
        count,
      })),
      topPosts,
      roleDistribution: userMetrics?.roleDistribution ?? [],
    };
  }
}
