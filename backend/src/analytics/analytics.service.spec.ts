import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { PostStatus } from '../common/enums/post-status.enum';
import { Role } from '../common/enums/role.enum';
import { PostLike } from '../posts/entities/post-like.entity';
import { Post } from '../posts/entities/post.entity';
import { User } from '../users/entities/user.entity';
import { AnalyticsService } from './analytics.service';

describe('AnalyticsService', () => {
  let service: AnalyticsService;

  const samplePosts = [
    {
      id: 'p1',
      title: 'JWT Security',
      category: 'Security',
      status: PostStatus.PUBLISHED,
      likesCount: 10,
      viewsCount: 100,
      authorId: 'u1',
      author: { name: 'Elena' },
      createdAt: new Date(),
    },
    {
      id: 'p2',
      title: 'Postgres Tuning',
      category: 'Engineering',
      status: PostStatus.DRAFT,
      likesCount: 0,
      viewsCount: 20,
      authorId: 'u1',
      author: { name: 'Elena' },
      createdAt: new Date(),
    },
  ];

  beforeEach(async () => {
    const postsQb = {
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      getMany: jest.fn().mockResolvedValue(samplePosts),
    };
    const likesQb = {
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      getMany: jest.fn().mockResolvedValue([]),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AnalyticsService,
        {
          provide: getRepositoryToken(Post),
          useValue: { createQueryBuilder: jest.fn(() => postsQb) },
        },
        {
          provide: getRepositoryToken(PostLike),
          useValue: { createQueryBuilder: jest.fn(() => likesQb) },
        },
        {
          provide: getRepositoryToken(User),
          useValue: {
            find: jest.fn().mockResolvedValue([
              { id: 'u1', role: Role.ADMIN, isActive: true },
              { id: 'u2', role: Role.USER, isActive: true },
            ]),
          },
        },
      ],
    }).compile();

    service = module.get<AnalyticsService>(AnalyticsService);
  });

  it('computes summary KPIs, category breakdown, and admin user metrics', async () => {
    const dashboard = await service.getDashboard(
      { id: 'u1', email: 'a@test.dev', name: 'Elena', role: Role.ADMIN },
      7,
      'all',
    );

    expect(dashboard.timeline).toHaveLength(7);
    expect(dashboard.summary.totalPosts).toBe(2);
    expect(dashboard.summary.publishedPosts).toBe(1);
    expect(dashboard.summary.draftPosts).toBe(1);
    expect(dashboard.summary.totalLikes).toBe(10);
    expect(dashboard.summary.totalViews).toBe(120);
    expect(dashboard.summary.totalUsers).toBe(2);
    expect(dashboard.byCategory).toHaveLength(2);
    expect(dashboard.roleDistribution.length).toBeGreaterThan(0);
  });
});
