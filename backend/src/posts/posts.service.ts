import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { PostStatus } from '../common/enums/post-status.enum';
import { Role } from '../common/enums/role.enum';
import { CreatePostDto } from './dto/create-post.dto';
import { QueryPostsDto } from './dto/query-posts.dto';
import { UpdatePostDto } from './dto/update-post.dto';
import { PostLike } from './entities/post-like.entity';
import { Post } from './entities/post.entity';

export interface PostResponse {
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
  createdAt: Date;
  updatedAt: Date;
}

@Injectable()
export class PostsService {
  constructor(
    @InjectRepository(Post)
    private readonly postsRepository: Repository<Post>,
    @InjectRepository(PostLike)
    private readonly postLikesRepository: Repository<PostLike>,
    private readonly dataSource: DataSource,
  ) {}

  async create(dto: CreatePostDto, actor: AuthenticatedUser): Promise<PostResponse> {
    const post = this.postsRepository.create({
      title: dto.title.trim(),
      description: dto.description.trim(),
      category: dto.category?.trim() || 'Engineering',
      status: dto.status ?? PostStatus.PUBLISHED,
      authorId: actor.id,
      viewsCount: 0,
      likesCount: 0,
    });

    const saved = await this.postsRepository.save(post);
    const fullPost = await this.postsRepository.findOne({
      where: { id: saved.id },
      relations: ['author'],
    });

    return this.formatPost(fullPost!, false);
  }

  async findAll(query: QueryPostsDto, actor: AuthenticatedUser) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const sortBy = query.sortBy ?? 'createdAt';
    const sortOrder = query.sortOrder ?? 'DESC';

    const qb = this.postsRepository
      .createQueryBuilder('post')
      .leftJoinAndSelect('post.author', 'author');

    const isPrivileged =
      actor.role === Role.ADMIN || actor.role === Role.MODERATOR;

    if (!isPrivileged) {
      qb.andWhere(
        '(post.status = :publishedStatus OR post.authorId = :actorId)',
        {
          publishedStatus: PostStatus.PUBLISHED,
          actorId: actor.id,
        },
      );
    }

    if (query.status) {
      qb.andWhere('post.status = :status', { status: query.status });
    }

    if (query.category?.trim()) {
      qb.andWhere('LOWER(post.category) = :category', {
        category: query.category.trim().toLowerCase(),
      });
    }

    if (query.authorId) {
      qb.andWhere('post.authorId = :authorId', { authorId: query.authorId });
    }

    if (query.search?.trim()) {
      const search = `%${query.search.trim().toLowerCase()}%`;
      qb.andWhere(
        '(LOWER(post.title) LIKE :search OR LOWER(post.description) LIKE :search OR LOWER(post.category) LIKE :search)',
        { search },
      );
    }

    qb.orderBy(`post.${sortBy}`, sortOrder)
      .skip((page - 1) * limit)
      .take(limit);

    const [posts, total] = await qb.getManyAndCount();

    const likedPostIds = new Set<string>();
    if (posts.length > 0) {
      const likes = await this.postLikesRepository.find({
        where: {
          userId: actor.id,
          postId: In(posts.map((p) => p.id)),
        },
        select: ['postId'],
      });
      for (const like of likes) {
        likedPostIds.add(like.postId);
      }
    }

    return {
      data: posts.map((post) =>
        this.formatPost(post, likedPostIds.has(post.id)),
      ),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async findOne(
    id: string,
    actor: AuthenticatedUser,
    incrementView = false,
  ): Promise<PostResponse> {
    const post = await this.postsRepository.findOne({
      where: { id },
      relations: ['author'],
    });

    if (!post) {
      throw new NotFoundException(`Post with id "${id}" not found`);
    }

    this.assertCanView(post, actor);

    if (incrementView) {
      await this.postsRepository.increment({ id }, 'viewsCount', 1);
      post.viewsCount += 1;
    }

    const liked = await this.postLikesRepository.findOne({
      where: { postId: id, userId: actor.id },
    });

    return this.formatPost(post, Boolean(liked));
  }

  async recordView(id: string, actor: AuthenticatedUser) {
    const post = await this.postsRepository.findOne({ where: { id } });
    if (!post) {
      throw new NotFoundException(`Post with id "${id}" not found`);
    }
    this.assertCanView(post, actor);

    await this.postsRepository.increment({ id }, 'viewsCount', 1);
    return { postId: id, viewsCount: post.viewsCount + 1 };
  }

  async toggleLike(id: string, actor: AuthenticatedUser) {
    return this.dataSource.transaction(async (manager) => {
      const postRepo = manager.getRepository(Post);
      const likeRepo = manager.getRepository(PostLike);

      const post = await postRepo.findOne({ where: { id } });
      if (!post) {
        throw new NotFoundException(`Post with id "${id}" not found`);
      }

      this.assertCanView(post, actor);

      if (post.status !== PostStatus.PUBLISHED) {
        throw new BadRequestException('Only published posts can be liked');
      }

      const existingLike = await likeRepo.findOne({
        where: { postId: id, userId: actor.id },
      });

      let liked: boolean;
      if (existingLike) {
        await likeRepo.remove(existingLike);
        await postRepo
          .createQueryBuilder()
          .update(Post)
          .set({ likesCount: () => 'CASE WHEN "likesCount" > 0 THEN "likesCount" - 1 ELSE 0 END' })
          .where('id = :id', { id })
          .execute();
        liked = false;
      } else {
        const newLike = likeRepo.create({
          postId: id,
          userId: actor.id,
        });
        await likeRepo.save(newLike);
        await postRepo.increment({ id }, 'likesCount', 1);
        liked = true;
      }

      const updatedPost = await postRepo.findOne({ where: { id } });
      return {
        postId: id,
        liked,
        likesCount: updatedPost ? updatedPost.likesCount : post.likesCount,
      };
    });
  }

  async update(
    id: string,
    dto: UpdatePostDto,
    actor: AuthenticatedUser,
  ): Promise<PostResponse> {
    const post = await this.postsRepository.findOne({
      where: { id },
      relations: ['author'],
    });

    if (!post) {
      throw new NotFoundException(`Post with id "${id}" not found`);
    }

    this.assertCanMutate(post, actor);

    if (dto.title !== undefined) post.title = dto.title.trim();
    if (dto.description !== undefined) post.description = dto.description.trim();
    if (dto.category !== undefined) post.category = dto.category.trim();
    if (dto.status !== undefined) post.status = dto.status;

    const saved = await this.postsRepository.save(post);
    const liked = await this.postLikesRepository.findOne({
      where: { postId: id, userId: actor.id },
    });

    return this.formatPost(saved, Boolean(liked));
  }

  async remove(id: string, actor: AuthenticatedUser) {
    const post = await this.postsRepository.findOne({ where: { id } });
    if (!post) {
      throw new NotFoundException(`Post with id "${id}" not found`);
    }

    this.assertCanMutate(post, actor);
    await this.postsRepository.remove(post);
    return { message: 'Post deleted successfully', id };
  }

  private assertCanView(post: Post, actor: AuthenticatedUser) {
    const isPrivileged =
      actor.role === Role.ADMIN || actor.role === Role.MODERATOR;
    if (
      post.status !== PostStatus.PUBLISHED &&
      post.authorId !== actor.id &&
      !isPrivileged
    ) {
      throw new ForbiddenException('You do not have permission to view this post');
    }
  }

  private assertCanMutate(post: Post, actor: AuthenticatedUser) {
    const isPrivileged =
      actor.role === Role.ADMIN || actor.role === Role.MODERATOR;
    if (post.authorId !== actor.id && !isPrivileged) {
      throw new ForbiddenException(
        'Only the post author, a moderator, or an admin can modify this post',
      );
    }
  }

  private formatPost(post: Post, isLikedByCurrentUser: boolean): PostResponse {
    return {
      id: post.id,
      title: post.title,
      description: post.description,
      category: post.category,
      status: post.status,
      viewsCount: post.viewsCount,
      likesCount: post.likesCount,
      authorId: post.authorId,
      author: post.author
        ? {
            id: post.author.id,
            name: post.author.name,
            email: post.author.email,
            role: post.author.role,
            department: post.author.department,
          }
        : null,
      isLikedByCurrentUser,
      createdAt: post.createdAt,
      updatedAt: post.updatedAt,
    };
  }
}
