import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Role } from '../common/enums/role.enum';
import { User } from './entities/user.entity';
import { UsersService } from './users.service';

describe('UsersService', () => {
  let service: UsersService;
  let usersRepo: Record<string, jest.Mock>;
  let qbMock: Record<string, jest.Mock>;

  beforeEach(async () => {
    qbMock = {
      loadRelationCountAndMap: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      getManyAndCount: jest.fn().mockResolvedValue([[], 0]),
      getOne: jest.fn(),
      getCount: jest.fn().mockResolvedValue(0),
    };

    usersRepo = {
      findOne: jest.fn(),
      create: jest.fn((data) => data),
      save: jest.fn(async (data) => data),
      remove: jest.fn(),
      createQueryBuilder: jest.fn(() => qbMock),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: getRepositoryToken(User), useValue: usersRepo },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
  });

  it('applies search, name, email, role, and active filters in findAll', async () => {
    const result = await service.findAll({
      search: 'elena',
      name: 'Elena',
      email: 'pulseboard',
      role: Role.ADMIN,
      isActive: true,
      page: 2,
      limit: 5,
    });

    expect(qbMock.andWhere).toHaveBeenCalledTimes(5);
    expect(qbMock.skip).toHaveBeenCalledWith(5);
    expect(qbMock.take).toHaveBeenCalledWith(5);
    expect(result.meta).toEqual({
      total: 0,
      page: 2,
      limit: 5,
      totalPages: 1,
    });
  });

  it('prevents non-admin/non-moderator from viewing another user profile', async () => {
    await expect(
      service.findOne('user-2', {
        id: 'user-1',
        email: 'u1@test.dev',
        name: 'U1',
        role: Role.USER,
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('prevents an admin from deleting their own account', async () => {
    await expect(service.remove('admin-1', 'admin-1')).rejects.toThrow(
      BadRequestException,
    );
  });

  it('prevents demoting the last active admin', async () => {
    usersRepo.findOne.mockResolvedValue({
      id: 'admin-2',
      role: Role.ADMIN,
      isActive: true,
    });
    qbMock.getCount.mockResolvedValue(0);

    await expect(
      service.updateRole('admin-2', Role.USER, 'admin-1'),
    ).rejects.toThrow(BadRequestException);
  });
});
