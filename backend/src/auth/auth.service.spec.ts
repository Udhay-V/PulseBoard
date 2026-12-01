import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { Role } from '../common/enums/role.enum';
import { User } from '../users/entities/user.entity';
import { AuthService } from './auth.service';
import { RefreshToken } from './entities/refresh-token.entity';

describe('AuthService', () => {
  let service: AuthService;
  let usersRepo: Record<string, jest.Mock>;
  let refreshRepo: Record<string, jest.Mock>;
  let jwtService: Record<string, jest.Mock>;

  const mockUser: User = {
    id: 'user-1',
    name: 'Elena Vance',
    email: 'elena@pulseboard.dev',
    passwordHash: '',
    role: Role.USER,
    isActive: true,
    posts: [],
    likes: [],
    refreshTokens: [],
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(async () => {
    mockUser.passwordHash = await bcrypt.hash('StrongPass123', 4);

    usersRepo = {
      findOne: jest.fn(),
      create: jest.fn((data) => ({ id: 'user-1', createdAt: new Date(), ...data })),
      save: jest.fn(async (data) => data),
      update: jest.fn(),
      createQueryBuilder: jest.fn(() => ({
        addSelect: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        getOne: jest.fn().mockResolvedValue(mockUser),
      })),
    };

    refreshRepo = {
      create: jest.fn((data) => ({ id: 'rt-1', ...data })),
      save: jest.fn(async (data) => data),
      findOne: jest.fn(),
      update: jest.fn(),
    };

    jwtService = {
      signAsync: jest
        .fn()
        .mockResolvedValueOnce('access-jwt-token')
        .mockResolvedValueOnce('refresh-jwt-token'),
      verifyAsync: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: getRepositoryToken(User), useValue: usersRepo },
        { provide: getRepositoryToken(RefreshToken), useValue: refreshRepo },
        { provide: JwtService, useValue: jwtService },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string) => {
              const map: Record<string, string> = {
                'jwt.accessSecret': 'test-access-secret-123456',
                'jwt.accessExpiresIn': '15m',
                'jwt.refreshSecret': 'test-refresh-secret-123456',
                'jwt.refreshExpiresIn': '7d',
              };
              return map[key];
            }),
          },
        },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  it('registers a new user and issues access & refresh tokens', async () => {
    usersRepo.findOne.mockResolvedValue(null);

    const result = await service.register({
      name: 'Elena Vance',
      email: 'Elena@Pulseboard.dev',
      password: 'StrongPass123',
    });

    expect(result.user.email).toBe('elena@pulseboard.dev');
    expect(result.user.role).toBe(Role.USER);
    expect(result.tokens.accessToken).toBe('access-jwt-token');
    expect(result.tokens.refreshToken).toBe('refresh-jwt-token');
    expect(refreshRepo.save).toHaveBeenCalledTimes(1);
  });

  it('throws ConflictException when registering duplicate email', async () => {
    usersRepo.findOne.mockResolvedValue(mockUser);

    await expect(
      service.register({
        name: 'Elena',
        email: 'elena@pulseboard.dev',
        password: 'StrongPass123',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('rejects invalid password on login', async () => {
    await expect(
      service.login({
        email: 'elena@pulseboard.dev',
        password: 'WrongPassword',
      }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('logs in valid user and updates lastLoginAt', async () => {
    const result = await service.login({
      email: 'elena@pulseboard.dev',
      password: 'StrongPass123',
    });

    expect(result.user.id).toBe('user-1');
    expect(result.tokens.accessToken).toBe('access-jwt-token');
    expect(usersRepo.update).toHaveBeenCalledTimes(1);
  });

  it('revokes all sessions when reused (revoked) refresh token is detected', async () => {
    jwtService.verifyAsync.mockResolvedValue({
      sub: 'user-1',
      email: 'elena@pulseboard.dev',
      role: Role.USER,
      type: 'refresh',
    });

    refreshRepo.findOne.mockResolvedValue({
      id: 'rt-1',
      userId: 'user-1',
      revoked: true,
      expiresAt: new Date(Date.now() + 60000),
      user: mockUser,
    });

    await expect(service.refresh('replayed-token')).rejects.toThrow(
      UnauthorizedException,
    );
    expect(refreshRepo.update).toHaveBeenCalledWith(
      { userId: 'user-1', revoked: false },
      { revoked: true },
    );
  });

  it('revokes refresh token on logout', async () => {
    await service.logout('some-refresh-token');
    expect(refreshRepo.update).toHaveBeenCalledTimes(1);
  });
});
