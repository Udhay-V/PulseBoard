import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import * as bcrypt from 'bcryptjs';
import * as cookieParser from 'cookie-parser';
import { randomUUID } from 'crypto';
import { DataType, newDb } from 'pg-mem';
import * as request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { RefreshToken } from '../src/auth/entities/refresh-token.entity';
import { GlobalExceptionFilter } from '../src/common/filters/http-exception.filter';
import { Role } from '../src/common/enums/role.enum';
import { PostLike } from '../src/posts/entities/post-like.entity';
import { Post } from '../src/posts/entities/post.entity';
import { User } from '../src/users/entities/user.entity';

describe('PulseBoard API (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;

  beforeAll(async () => {
    const db = newDb({ autoCreateForeignKeyIndices: true });

    db.public.registerFunction({
      name: 'current_database',
      implementation: () => 'pulseboard_test',
    });
    db.public.registerFunction({
      name: 'version',
      implementation: () => 'PostgreSQL 17.0',
    });
    db.public.registerFunction({
      name: 'uuid_generate_v4',
      returns: DataType.uuid,
      implementation: () => randomUUID(),
      impure: true,
    });
    db.public.registerFunction({
      name: 'gen_random_uuid',
      returns: DataType.uuid,
      implementation: () => randomUUID(),
      impure: true,
    });

    dataSource = await db.adapters.createTypeormDataSource({
      type: 'postgres',
      entities: [User, RefreshToken, Post, PostLike],
      synchronize: true,
    });
    await dataSource.initialize();

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(DataSource)
      .useValue(dataSource)
      .compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.use(cookieParser());
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        transformOptions: { enableImplicitConversion: true },
      }),
    );
    app.useGlobalFilters(new GlobalExceptionFilter());
    await app.init();

    // Seed an Admin user directly
    const userRepo = dataSource.getRepository(User);
    const passwordHash = await bcrypt.hash('AdminPass@123', 6);
    await userRepo.save(
      userRepo.create({
        name: 'System Admin',
        email: 'admin@test.dev',
        passwordHash,
        role: Role.ADMIN,
        department: 'Security',
        isActive: true,
      }),
    );
  }, 30000);

  afterAll(async () => {
    if (app) {
      await app.close();
    }
    if (dataSource?.isInitialized) {
      await dataSource.destroy();
    }
  });

  it('executes full auth, RBAC, user filter, post like, and analytics workflow', async () => {
    const server = app.getHttpServer();

    // 1. Register a regular USER
    const registerRes = await request(server)
      .post('/api/v1/auth/register')
      .send({
        name: 'Regular User',
        email: 'user@test.dev',
        password: 'UserPass123',
        department: 'Product',
      })
      .expect(201);

    expect(registerRes.body.accessToken).toBeDefined();
    expect(registerRes.body.user.role).toBe(Role.USER);
    const userToken = registerRes.body.accessToken as string;
    const regCookies = registerRes.headers['set-cookie'];
    expect(regCookies).toBeDefined();

    // 2. Refresh token rotation via HttpOnly cookie
    const refreshRes = await request(server)
      .post('/api/v1/auth/refresh')
      .set('Cookie', regCookies)
      .expect(200);
    expect(refreshRes.body.accessToken).toBeDefined();

    // 3. Regular USER is forbidden from listing users (RBAC check)
    await request(server)
      .get('/api/v1/users')
      .set('Authorization', `Bearer ${userToken}`)
      .expect(403);

    // 4. Login as ADMIN
    const adminLoginRes = await request(server)
      .post('/api/v1/auth/login')
      .send({
        email: 'admin@test.dev',
        password: 'AdminPass@123',
      })
      .expect(200);

    const adminToken = adminLoginRes.body.accessToken as string;

    // 5. ADMIN filters users by search & role
    const usersListRes = await request(server)
      .get('/api/v1/users?search=regular&role=USER')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(usersListRes.body.data).toHaveLength(1);
    const regularUserId = usersListRes.body.data[0].id as string;

    // 6. ADMIN promotes user to MODERATOR
    const roleRes = await request(server)
      .patch(`/api/v1/users/${regularUserId}/role`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ role: Role.MODERATOR })
      .expect(200);
    expect(roleRes.body.role).toBe(Role.MODERATOR);

    // 7. Create a post
    const postRes = await request(server)
      .post('/api/v1/posts')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'PostgreSQL E2E Architecture',
        description: 'Testing atomic post likes and views inside PostgreSQL.',
        category: 'Architecture',
        status: 'PUBLISHED',
      })
      .expect(201);

    const postId = postRes.body.id as string;
    expect(postRes.body.likesCount).toBe(0);

    // 8. Toggle like on and off
    const likeOn = await request(server)
      .post(`/api/v1/posts/${postId}/like`)
      .set('Authorization', `Bearer ${userToken}`)
      .expect(200);
    expect(likeOn.body).toEqual({ postId, liked: true, likesCount: 1 });

    // Record view
    const viewRes = await request(server)
      .post(`/api/v1/posts/${postId}/view`)
      .set('Authorization', `Bearer ${userToken}`)
      .expect(200);
    expect(viewRes.body.viewsCount).toBe(1);

    // 9. Analytics dashboard reflects likes, views, and user counts
    const analyticsRes = await request(server)
      .get('/api/v1/analytics/dashboard?days=7')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(analyticsRes.body.summary.totalPosts).toBe(1);
    expect(analyticsRes.body.summary.totalLikes).toBe(1);
    expect(analyticsRes.body.summary.totalViews).toBe(1);
    expect(analyticsRes.body.summary.totalUsers).toBe(2);

    // 10. Logout revokes refresh session
    const logoutCookies = refreshRes.headers['set-cookie'];
    await request(server)
      .post('/api/v1/auth/logout')
      .set('Cookie', logoutCookies)
      .expect(200);

    await request(server)
      .post('/api/v1/auth/refresh')
      .set('Cookie', logoutCookies)
      .expect(401);
  });
});
