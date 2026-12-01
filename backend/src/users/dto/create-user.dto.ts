import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { Role } from '../../common/enums/role.enum';

export class CreateUserDto {
  @ApiProperty({ example: 'Divya Nair' })
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  name: string;

  @ApiProperty({ example: 'divya@pulseboard.dev' })
  @IsEmail()
  @MaxLength(255)
  email: string;

  @ApiProperty({ example: 'Moderator@123' })
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/, {
    message:
      'Password must include uppercase, lowercase, and numeric characters',
  })
  password: string;

  @ApiPropertyOptional({ enum: Role, default: Role.USER })
  @IsOptional()
  @IsEnum(Role)
  role?: Role = Role.USER;

  @ApiPropertyOptional({ example: 'Product Engineering' })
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

  @ApiPropertyOptional({ example: 'Leads technical content moderation' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  bio?: string;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean = true;
}
