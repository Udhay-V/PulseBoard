import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class RegisterDto {
  @ApiProperty({ example: 'Aarav Sharma' })
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  name: string;

  @ApiProperty({ example: 'aarav@pulseboard.dev' })
  @IsEmail()
  @MaxLength(255)
  email: string;

  @ApiProperty({
    example: 'StrongPass123!',
    description: 'Minimum 8 characters, at least 1 uppercase, 1 lowercase, and 1 number',
  })
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/, {
    message:
      'Password must include uppercase, lowercase, and numeric characters',
  })
  password: string;

  @ApiPropertyOptional({ example: 'Platform Engineering' })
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
}
