import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseBoolPipe,
  ParseUUIDPipe,
  Patch,
  Post as HttpPost,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../common/decorators/current-user.decorator';
import { CreatePostDto } from './dto/create-post.dto';
import { QueryPostsDto } from './dto/query-posts.dto';
import { UpdatePostDto } from './dto/update-post.dto';
import { PostsService } from './posts.service';

@ApiTags('Posts')
@ApiBearerAuth()
@Controller('posts')
export class PostsController {
  constructor(private readonly postsService: PostsService) {}

  @HttpPost()
  @ApiOperation({ summary: 'Create a new post' })
  create(
    @Body() dto: CreatePostDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.postsService.create(dto, user);
  }

  @Get()
  @ApiOperation({ summary: 'List posts with search, filters, sorting, and pagination' })
  findAll(
    @Query() query: QueryPostsDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.postsService.findAll(query, user);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get post details by ID (optionally increments views)' })
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Query('trackView', new ParseBoolPipe({ optional: true })) trackView?: boolean,
  ) {
    return this.postsService.findOne(id, user, trackView ?? false);
  }

  @HttpPost(':id/view')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Record a view on a post' })
  recordView(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.postsService.recordView(id, user);
  }

  @HttpPost(':id/like')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Toggle like on a post atomically' })
  toggleLike(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.postsService.toggleLike(id, user);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a post (Author, Moderator, or Admin)' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePostDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.postsService.update(id, dto, user);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a post (Author, Moderator, or Admin)' })
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.postsService.remove(id, user);
  }
}
