import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { Repository } from 'typeorm';
import { AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { Role } from '../common/enums/role.enum';
import { CreateUserDto } from './dto/create-user.dto';
import { QueryUsersDto } from './dto/query-users.dto';
import { UpdateProfileDto, UpdateUserDto } from './dto/update-user.dto';
import { User } from './entities/user.entity';

@Injectable()
export class UsersService {
  private readonly BCRYPT_ROUNDS = 12;

  constructor(
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
  ) {}

  async findAll(query: QueryUsersDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const sortBy = query.sortBy ?? 'createdAt';
    const sortOrder = query.sortOrder ?? 'DESC';

    const qb = this.usersRepository
      .createQueryBuilder('user')
      .loadRelationCountAndMap('user.postsCount', 'user.posts');

    if (query.search?.trim()) {
      const search = `%${query.search.trim().toLowerCase()}%`;
      qb.andWhere(
        '(LOWER(user.name) LIKE :search OR LOWER(user.email) LIKE :search OR LOWER(COALESCE(user.department, \'\')) LIKE :search OR LOWER(COALESCE(user.mobileNumber, \'\')) LIKE :search)',
        { search },
      );
    }

    if (query.name?.trim()) {
      qb.andWhere('LOWER(user.name) LIKE :name', {
        name: `%${query.name.trim().toLowerCase()}%`,
      });
    }

    if (query.email?.trim()) {
      qb.andWhere('LOWER(user.email) LIKE :email', {
        email: `%${query.email.trim().toLowerCase()}%`,
      });
    }

    if (query.role) {
      qb.andWhere('user.role = :role', { role: query.role });
    }

    if (query.isActive !== undefined) {
      qb.andWhere('user.isActive = :isActive', { isActive: query.isActive });
    }

    qb.orderBy(`user.${sortBy}`, sortOrder)
      .skip((page - 1) * limit)
      .take(limit);

    const [data, total] = await qb.getManyAndCount();

    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async findOne(id: string, actor: AuthenticatedUser) {
    if (
      actor.role !== Role.ADMIN &&
      actor.role !== Role.MODERATOR &&
      actor.id !== id
    ) {
      throw new ForbiddenException('You can only view your own user profile');
    }

    const user = await this.usersRepository
      .createQueryBuilder('user')
      .loadRelationCountAndMap('user.postsCount', 'user.posts')
      .where('user.id = :id', { id })
      .getOne();

    if (!user) {
      throw new NotFoundException(`User with id "${id}" not found`);
    }

    return user;
  }

  async create(dto: CreateUserDto) {
    const email = dto.email.trim().toLowerCase();
    const existing = await this.usersRepository.findOne({ where: { email } });
    if (existing) {
      throw new ConflictException('A user with this email already exists');
    }

    const passwordHash = await bcrypt.hash(dto.password, this.BCRYPT_ROUNDS);
    const user = this.usersRepository.create({
      name: dto.name.trim(),
      email,
      passwordHash,
      role: dto.role ?? Role.USER,
      department: dto.department?.trim(),
      mobileNumber: dto.mobileNumber?.trim(),
      bio: dto.bio?.trim(),
      isActive: dto.isActive ?? true,
    });

    const saved = await this.usersRepository.save(user);
    const { passwordHash: _removed, ...sanitized } = saved;
    return sanitized;
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const user = await this.usersRepository.findOne({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (dto.name !== undefined) user.name = dto.name.trim();
    if (dto.department !== undefined) user.department = dto.department.trim();
    if (dto.mobileNumber !== undefined) user.mobileNumber = dto.mobileNumber.trim();
    if (dto.bio !== undefined) user.bio = dto.bio.trim();

    return this.usersRepository.save(user);
  }

  async updateUser(id: string, dto: UpdateUserDto, actorId: string) {
    const user = await this.usersRepository.findOne({ where: { id } });
    if (!user) {
      throw new NotFoundException(`User with id "${id}" not found`);
    }

    if (id === actorId) {
      if (dto.isActive === false) {
        throw new BadRequestException('You cannot deactivate your own account');
      }
      if (dto.role !== undefined && dto.role !== user.role) {
        throw new BadRequestException('You cannot change your own role');
      }
    }

    const isDemotingAdmin =
      user.role === Role.ADMIN &&
      ((dto.role !== undefined && dto.role !== Role.ADMIN) ||
        dto.isActive === false);

    if (isDemotingAdmin) {
      await this.ensureAnotherActiveAdminExists(id);
    }

    if (dto.name !== undefined) user.name = dto.name.trim();
    if (dto.department !== undefined) user.department = dto.department.trim();
    if (dto.mobileNumber !== undefined) user.mobileNumber = dto.mobileNumber.trim();
    if (dto.bio !== undefined) user.bio = dto.bio.trim();
    if (dto.role !== undefined) user.role = dto.role;
    if (dto.isActive !== undefined) user.isActive = dto.isActive;

    return this.usersRepository.save(user);
  }

  async updateRole(id: string, role: Role, actorId: string) {
    return this.updateUser(id, { role }, actorId);
  }

  async remove(id: string, actorId: string) {
    if (id === actorId) {
      throw new BadRequestException('You cannot delete your own account');
    }

    const user = await this.usersRepository.findOne({ where: { id } });
    if (!user) {
      throw new NotFoundException(`User with id "${id}" not found`);
    }

    if (user.role === Role.ADMIN && user.isActive) {
      await this.ensureAnotherActiveAdminExists(id);
    }

    await this.usersRepository.remove(user);
    return { message: 'User deleted successfully', id };
  }

  private async ensureAnotherActiveAdminExists(excludeUserId: string) {
    const remainingAdmins = await this.usersRepository
      .createQueryBuilder('user')
      .where('user.role = :role', { role: Role.ADMIN })
      .andWhere('user.isActive = true')
      .andWhere('user.id != :excludeUserId', { excludeUserId })
      .getCount();

    if (remainingAdmins === 0) {
      throw new BadRequestException(
        'Cannot demote, deactivate, or delete the last active administrator',
      );
    }
  }
}
