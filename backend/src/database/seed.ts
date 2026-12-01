import 'dotenv/config';
import * as bcrypt from 'bcryptjs';
import { DataSource } from 'typeorm';
import { AppDataSource } from './data-source';
import { PostStatus } from '../common/enums/post-status.enum';
import { Role } from '../common/enums/role.enum';
import { PostLike } from '../posts/entities/post-like.entity';
import { Post } from '../posts/entities/post.entity';
import { User } from '../users/entities/user.entity';

async function ensureDatabaseExists() {
  const dbName = process.env.DB_NAME || 'pulseboard';
  if (!/^[a-zA-Z0-9_]+$/.test(dbName)) {
    throw new Error(`Invalid DB_NAME "${dbName}"`);
  }

  const adminSource = new DataSource({
    type: 'postgres',
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432', 10),
    username: process.env.DB_USERNAME || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres',
    database: 'postgres',
    ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false,
  });

  await adminSource.initialize();
  try {
    const existing: unknown[] = await adminSource.query(
      'SELECT 1 FROM pg_database WHERE datname = $1',
      [dbName],
    );
    if (existing.length === 0) {
      await adminSource.query(`CREATE DATABASE "${dbName}"`);
      console.log(`Created database "${dbName}".`);
    }
  } finally {
    await adminSource.destroy();
  }
}

async function seed() {
  await ensureDatabaseExists();
  await AppDataSource.initialize();

  const userRepo = AppDataSource.getRepository(User);
  const postRepo = AppDataSource.getRepository(Post);
  const likeRepo = AppDataSource.getRepository(PostLike);

  const existingUsers = await userRepo.count();
  if (existingUsers > 0) {
    const demoUpdates = [
      {
        email: 'admin@pulseboard.dev',
        name: 'Ananya Krishnan',
        mobileNumber: '+91 98401 23456',
      },
      {
        email: 'moderator@pulseboard.dev',
        name: 'Karthik Subramanian',
        mobileNumber: '+91 98802 34567',
      },
      {
        email: 'user@pulseboard.dev',
        name: 'Priya Nair',
        mobileNumber: '+91 97903 45678',
      },
      {
        email: 'liam@pulseboard.dev',
        newEmail: 'rohan@pulseboard.dev',
        name: 'Rohan Deshmukh',
        mobileNumber: '+91 99404 56789',
      },
      {
        email: 'rohan@pulseboard.dev',
        name: 'Rohan Deshmukh',
        mobileNumber: '+91 99404 56789',
      },
    ];

    for (const item of demoUpdates) {
      const existing = await userRepo.findOne({ where: { email: item.email } });
      if (existing) {
        existing.name = item.name;
        existing.mobileNumber = item.mobileNumber;
        if (item.newEmail) {
          existing.email = item.newEmail;
        }
        await userRepo.save(existing);
      }
    }

    console.log('Updated demo users with Indian-origin names and mobile numbers.');
    await AppDataSource.destroy();
    return;
  }

  const passwordHash = await bcrypt.hash('DemoPass@123', 12);

  const users = await userRepo.save([
    userRepo.create({
      name: 'Ananya Krishnan',
      email: 'admin@pulseboard.dev',
      mobileNumber: '+91 98401 23456',
      passwordHash,
      role: Role.ADMIN,
      department: 'Platform Security',
      bio: 'Principal systems architect overseeing access control and platform governance.',
      isActive: true,
    }),
    userRepo.create({
      name: 'Karthik Subramanian',
      email: 'moderator@pulseboard.dev',
      mobileNumber: '+91 98802 34567',
      passwordHash,
      role: Role.MODERATOR,
      department: 'Developer Relations',
      bio: 'Community moderator and technical content curator.',
      isActive: true,
    }),
    userRepo.create({
      name: 'Priya Nair',
      email: 'user@pulseboard.dev',
      mobileNumber: '+91 97903 45678',
      passwordHash,
      role: Role.USER,
      department: 'Frontend Engineering',
      bio: 'UI engineer focused on React performance and accessible design systems.',
      isActive: true,
    }),
    userRepo.create({
      name: 'Rohan Deshmukh',
      email: 'rohan@pulseboard.dev',
      mobileNumber: '+91 99404 56789',
      passwordHash,
      role: Role.USER,
      department: 'Data Infrastructure',
      bio: 'PostgreSQL internals & observability enthusiast.',
      isActive: true,
    }),
  ]);

  const [admin, mod, user1, user2] = users;
  const daysAgo = (n: number) => new Date(Date.now() - n * 24 * 60 * 60 * 1000);

  const posts = await postRepo.save([
    postRepo.create({
      title: 'Zero-Trust JWT Rotation: In-Memory Access + HttpOnly Refresh',
      description:
        'Why storing JWT access tokens in localStorage exposes apps to XSS exfiltration, and how silent refresh with rotating HttpOnly cookies eliminates that attack surface while preserving seamless UX.',
      category: 'Security',
      status: PostStatus.PUBLISHED,
      viewsCount: 412,
      likesCount: 3,
      authorId: admin.id,
      createdAt: daysAgo(12),
    }),
    postRepo.create({
      title: 'PostgreSQL Indexing Patterns for Multi-Filter User Directories',
      description:
        'Designing composite B-tree and trigram indexes in PostgreSQL 17 so RBAC user tables stay sub-10ms under combined search, role, and status filters.',
      category: 'Engineering',
      status: PostStatus.PUBLISHED,
      viewsCount: 289,
      likesCount: 2,
      authorId: user2.id,
      createdAt: daysAgo(8),
    }),
    postRepo.create({
      title: 'Building Responsive Analytics Dashboards with React & Recharts',
      description:
        'Practical layout patterns for responsive metric cards, accessible color palettes, and fluid chart containers across mobile, tablet, and widescreen monitors.',
      category: 'Analytics',
      status: PostStatus.PUBLISHED,
      viewsCount: 356,
      likesCount: 3,
      authorId: user1.id,
      createdAt: daysAgo(5),
    }),
    postRepo.create({
      title: 'Preventing Race Conditions on Toggle-Like Counters',
      description:
        'Using database unique constraints combined with serialized transactions in TypeORM to guarantee accurate like counts under concurrent bursts.',
      category: 'Architecture',
      status: PostStatus.PUBLISHED,
      viewsCount: 194,
      likesCount: 2,
      authorId: mod.id,
      createdAt: daysAgo(3),
    }),
    postRepo.create({
      title: 'Q4 Security Audit & Role Governance Checklist',
      description:
        'Internal draft covering quarterly role audits, least-privilege defaults, and automated session revocation drills.',
      category: 'Security',
      status: PostStatus.DRAFT,
      viewsCount: 27,
      likesCount: 0,
      authorId: admin.id,
      createdAt: daysAgo(1),
    }),
  ]);

  await likeRepo.save([
    likeRepo.create({ postId: posts[0].id, userId: mod.id }),
    likeRepo.create({ postId: posts[0].id, userId: user1.id }),
    likeRepo.create({ postId: posts[0].id, userId: user2.id }),
    likeRepo.create({ postId: posts[1].id, userId: admin.id }),
    likeRepo.create({ postId: posts[1].id, userId: user1.id }),
    likeRepo.create({ postId: posts[2].id, userId: admin.id }),
    likeRepo.create({ postId: posts[2].id, userId: mod.id }),
    likeRepo.create({ postId: posts[2].id, userId: user2.id }),
    likeRepo.create({ postId: posts[3].id, userId: admin.id }),
    likeRepo.create({ postId: posts[3].id, userId: user1.id }),
  ]);

  console.log('Seeded users, posts, and likes successfully!');
  console.log('Demo credentials (password: DemoPass@123):');
  console.log('  Admin:     admin@pulseboard.dev');
  console.log('  Moderator: moderator@pulseboard.dev');
  console.log('  User:      user@pulseboard.dev');
  await AppDataSource.destroy();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
