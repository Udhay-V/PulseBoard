import { ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { PostStatus } from '../common/enums/post-status.enum';
import { Role } from '../common/enums/role.enum';
import { PostLike } from './entities/post-like.entity';
import { Post } from './entities/post.entity';
import { PostsService } from './posts.service';

describe('PostsService', () => {
  let service: PostsService;
  let postsRepo: Record<string, jest.Mock>;
  let postLikesRepo: Record<string, jest.Mock>;
  let mockManager: { getRepository: jest.Mock };

  beforeEach(async () => {
    postsRepo = {
      create: jest.fn((data) => ({ id: 'post-1', ...data })),
      save: jest.fn(async (data) => data),
      findOne: jest.fn(),
      increment: jest.fn(),
      remove: jest.fn(),
    };

    postLikesRepo = {
      find: jest.fn().mockResolvedValue([]),
      findOne: jest.fn().mockResolvedValue(null),
      create: jest.fn((data) => data),
      save: jest.fn(async (data) => data),
      remove: jest.fn(),
    };

    mockManager = {
      getRepository: jest.fn((entity) =>
        entity === Post ? postsRepo : postLikesRepo,
      ),
    };

    const dataSourceMock = {
      transaction: jest.fn((cb) => cb(mockManager)),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PostsService,
        { provide: getRepositoryToken(Post), useValue: postsRepo },
        { provide: getRepositoryToken(PostLike), useValue: postLikesRepo },
        { provide: DataSource, useValue: dataSourceMock },
      ],
    }).compile();

    service = module.get<PostsService>(PostsService);
  });

  it('likes a published post when not yet liked', async () => {
    postsRepo.findOne
      .mockResolvedValueOnce({
        id: 'post-1',
        status: PostStatus.PUBLISHED,
        authorId: 'author-1',
        likesCount: 4,
      })
      .mockResolvedValueOnce({
        id: 'post-1',
        likesCount: 5,
      });

    postLikesRepo.findOne.mockResolvedValueOnce(null);

    const res = await service.toggleLike('post-1', {
      id: 'user-2',
      email: 'u2@test.dev',
      name: 'User Two',
      role: Role.USER,
    });

    expect(res).toEqual({ postId: 'post-1', liked: true, likesCount: 5 });
    expect(postLikesRepo.save).toHaveBeenCalledTimes(1);
    expect(postsRepo.increment).toHaveBeenCalledWith(
      { id: 'post-1' },
      'likesCount',
      1,
    );
  });

  it('blocks non-author regular user from deleting someone else post', async () => {
    postsRepo.findOne.mockResolvedValue({
      id: 'post-1',
      authorId: 'author-1',
      status: PostStatus.PUBLISHED,
    });

    await expect(
      service.remove('post-1', {
        id: 'other-user',
        email: 'other@test.dev',
        name: 'Other',
        role: Role.USER,
      }),
    ).rejects.toThrow(ForbiddenException);
  });
});
