import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { PostStatus } from '../../common/enums/post-status.enum';

export const POST_CATEGORIES = [
  'Engineering',
  'Architecture',
  'Security',
  'Product',
  'Analytics',
  'DevOps',
] as const;

export class CreatePostDto {
  @ApiProperty({ example: 'Zero-Trust JWT Rotation Architecture' })
  @IsString()
  @MinLength(3)
  @MaxLength(180)
  title: string;

  @ApiProperty({
    example:
      'Detailed breakdown of short-lived in-memory access tokens paired with HttpOnly rotating refresh cookies.',
  })
  @IsString()
  @MinLength(10)
  @MaxLength(10000)
  description: string;

  @ApiPropertyOptional({ example: 'Security', default: 'Engineering' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  category?: string = 'Engineering';

  @ApiPropertyOptional({ enum: PostStatus, default: PostStatus.PUBLISHED })
  @IsOptional()
  @IsEnum(PostStatus)
  status?: PostStatus = PostStatus.PUBLISHED;
}
