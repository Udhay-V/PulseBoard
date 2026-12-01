import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../common/decorators/current-user.decorator';
import { AnalyticsService } from './analytics.service';

@ApiTags('Analytics')
@ApiBearerAuth()
@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Get('dashboard')
  @ApiOperation({ summary: 'Get post engagement, views, likes, and platform analytics' })
  @ApiQuery({ name: 'days', required: false, enum: [7, 30, 90] })
  @ApiQuery({ name: 'scope', required: false, enum: ['all', 'mine'] })
  getDashboard(
    @CurrentUser() user: AuthenticatedUser,
    @Query('days') days?: string,
    @Query('scope') scope?: 'all' | 'mine',
  ) {
    const parsedDays = days ? parseInt(days, 10) : 30;
    const validScope = scope === 'mine' ? 'mine' : 'all';
    return this.analyticsService.getDashboard(user, parsedDays, validScope);
  }
}
