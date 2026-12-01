import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { createHash, randomUUID } from 'crypto';
import { Repository } from 'typeorm';
import { Role } from '../common/enums/role.enum';
import { User } from '../users/entities/user.entity';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { RefreshToken } from './entities/refresh-token.entity';
import { JwtPayload } from './strategies/jwt.strategy';

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface AuthUserResponse {
  id: string;
  name: string;
  email: string;
  role: Role;
  department?: string;
  mobileNumber?: string;
  bio?: string;
  isActive: boolean;
  lastLoginAt?: Date;
  createdAt: Date;
}

export interface SessionMeta {
  userAgent?: string;
  ipAddress?: string;
}

@Injectable()
export class AuthService {
  private readonly BCRYPT_ROUNDS = 12;

  constructor(
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
    @InjectRepository(RefreshToken)
    private readonly refreshTokensRepository: Repository<RefreshToken>,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async register(
    dto: RegisterDto,
    meta: SessionMeta = {},
  ): Promise<{ user: AuthUserResponse; tokens: AuthTokens }> {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const existing = await this.usersRepository.findOne({
      where: { email: normalizedEmail },
    });

    if (existing) {
      throw new ConflictException('An account with this email already exists');
    }

    const passwordHash = await bcrypt.hash(dto.password, this.BCRYPT_ROUNDS);
    const user = this.usersRepository.create({
      name: dto.name.trim(),
      email: normalizedEmail,
      passwordHash,
      department: dto.department?.trim(),
      mobileNumber: dto.mobileNumber?.trim(),
      role: Role.USER,
      isActive: true,
      lastLoginAt: new Date(),
    });

    const savedUser = await this.usersRepository.save(user);
    const tokens = await this.issueSessionTokens(savedUser, meta);

    return {
      user: this.sanitizeUser(savedUser),
      tokens,
    };
  }

  async login(
    dto: LoginDto,
    meta: SessionMeta = {},
  ): Promise<{ user: AuthUserResponse; tokens: AuthTokens }> {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const user = await this.usersRepository
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .where('user.email = :email', { email: normalizedEmail })
      .getOne();

    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const isPasswordValid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    if (!user.isActive) {
      throw new UnauthorizedException(
        'Your account has been deactivated. Please contact an administrator.',
      );
    }

    user.lastLoginAt = new Date();
    await this.usersRepository.update(user.id, { lastLoginAt: user.lastLoginAt });

    const tokens = await this.issueSessionTokens(user, meta);
    return {
      user: this.sanitizeUser(user),
      tokens,
    };
  }

  async refresh(
    rawRefreshToken: string,
    meta: SessionMeta = {},
  ): Promise<{ user: AuthUserResponse; tokens: AuthTokens }> {
    if (!rawRefreshToken) {
      throw new UnauthorizedException('Refresh token is missing');
    }

    let payload: JwtPayload & { jti?: string };
    try {
      payload = await this.jwtService.verifyAsync(rawRefreshToken, {
        secret: this.configService.get<string>('jwt.refreshSecret'),
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    if (payload.type !== 'refresh') {
      throw new UnauthorizedException('Invalid token type');
    }

    const tokenHash = this.hashToken(rawRefreshToken);
    const storedToken = await this.refreshTokensRepository.findOne({
      where: { tokenHash },
      relations: ['user'],
    });

    if (!storedToken) {
      throw new UnauthorizedException('Refresh session not found');
    }

    // Reuse detection: if a previously revoked refresh token is replayed, revoke all user sessions
    if (storedToken.revoked) {
      await this.refreshTokensRepository.update(
        { userId: storedToken.userId, revoked: false },
        { revoked: true },
      );
      throw new UnauthorizedException(
        'Refresh token reuse detected; all sessions revoked for security',
      );
    }

    if (storedToken.expiresAt.getTime() <= Date.now()) {
      throw new UnauthorizedException('Refresh token has expired');
    }

    const user = storedToken.user;
    if (!user || !user.isActive) {
      throw new UnauthorizedException('User account is inactive or missing');
    }

    // Rotate refresh token atomically
    await this.refreshTokensRepository.update(storedToken.id, { revoked: true });
    const tokens = await this.issueSessionTokens(user, meta);

    return {
      user: this.sanitizeUser(user),
      tokens,
    };
  }

  async logout(rawRefreshToken?: string): Promise<void> {
    if (!rawRefreshToken) return;
    const tokenHash = this.hashToken(rawRefreshToken);
    await this.refreshTokensRepository.update({ tokenHash }, { revoked: true });
  }

  async logoutAll(userId: string): Promise<void> {
    await this.refreshTokensRepository.update(
      { userId, revoked: false },
      { revoked: true },
    );
  }

  async getMe(userId: string): Promise<AuthUserResponse> {
    const user = await this.usersRepository.findOne({ where: { id: userId } });
    if (!user || !user.isActive) {
      throw new UnauthorizedException('User not found or inactive');
    }
    return this.sanitizeUser(user);
  }

  private async issueSessionTokens(
    user: User,
    meta: SessionMeta,
  ): Promise<AuthTokens> {
    const accessSecret = this.configService.get<string>('jwt.accessSecret')!;
    const accessExpiresIn =
      this.configService.get<string>('jwt.accessExpiresIn') || '15m';
    const refreshSecret = this.configService.get<string>('jwt.refreshSecret')!;
    const refreshExpiresIn =
      this.configService.get<string>('jwt.refreshExpiresIn') || '7d';

    const accessPayload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
      type: 'access',
    };

    const refreshPayload: JwtPayload & { jti: string } = {
      sub: user.id,
      email: user.email,
      role: user.role,
      type: 'refresh',
      jti: randomUUID(),
    };

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(accessPayload, {
        secret: accessSecret,
        expiresIn: accessExpiresIn as `${number}${'s' | 'm' | 'h' | 'd'}`,
      }),
      this.jwtService.signAsync(refreshPayload, {
        secret: refreshSecret,
        expiresIn: refreshExpiresIn as `${number}${'s' | 'm' | 'h' | 'd'}`,
      }),
    ]);

    const expiresAt = new Date(
      Date.now() + this.parseDurationMs(refreshExpiresIn),
    );

    const tokenEntity = this.refreshTokensRepository.create({
      userId: user.id,
      tokenHash: this.hashToken(refreshToken),
      expiresAt,
      revoked: false,
      userAgent: meta.userAgent?.slice(0, 250),
      ipAddress: meta.ipAddress?.slice(0, 64),
    });

    await this.refreshTokensRepository.save(tokenEntity);
    return { accessToken, refreshToken };
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  private parseDurationMs(duration: string): number {
    const match = /^(\d+)([smhd])$/.exec(duration.trim());
    if (!match) return 7 * 24 * 60 * 60 * 1000;
    const value = parseInt(match[1], 10);
    const unit = match[2];
    const multipliers: Record<string, number> = {
      s: 1000,
      m: 60 * 1000,
      h: 60 * 60 * 1000,
      d: 24 * 60 * 60 * 1000,
    };
    return value * (multipliers[unit] || 1000);
  }

  private sanitizeUser(user: User): AuthUserResponse {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      department: user.department,
      mobileNumber: user.mobileNumber,
      bio: user.bio,
      isActive: user.isActive,
      lastLoginAt: user.lastLoginAt,
      createdAt: user.createdAt,
    };
  }
}
