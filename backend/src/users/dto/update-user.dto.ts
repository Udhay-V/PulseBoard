import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEnum,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { Role } from '../../common/enums/role.enum';

export class UpdateProfileDto {
  @ApiPropertyOptional({ example: 'Aarav Sharma' })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  name?: string;

  @ApiPropertyOptional({ example: 'Platform Architecture' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  department?: string;

  @ApiPropertyOptional({ example: '+91 98401 23456' })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  @Matches(/^(\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}$|^\+?[1-9]\d{9,14}$/, {
    message: 'Mobile number must be a valid Indian or international phone number',
  })
  mobileNumber?: string;

  @ApiPropertyOptional({ example: 'Building resilient distributed systems.' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  bio?: string;
}

export class UpdateUserDto extends UpdateProfileDto {
  @ApiPropertyOptional({ enum: Role })
  @IsOptional()
  @IsEnum(Role)
  role?: Role;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
