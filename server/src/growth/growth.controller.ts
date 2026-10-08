import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
  UseGuards
} from '@nestjs/common'

import { AuthGuard } from '../common/auth.guard'
import { CurrentUser } from '../common/current-user.decorator'
import { CHECK_IN_KINDS, CheckInDto } from './dto/check-in.dto'
import { GrowthService } from './growth.service'

/** 成长记录：打卡日历与每周周报 */
@Controller('growth')
@UseGuards(AuthGuard)
export class GrowthController {
  constructor(private readonly growth: GrowthService) {}

  @Get('check-in-kinds')
  kinds() {
    return CHECK_IN_KINDS
  }

  /** GET /api/growth/calendar?month=YYYY-MM */
  @Get('calendar')
  calendar(@CurrentUser() userId: string, @Query('month') month: string) {
    const fallback = new Date().toISOString().slice(0, 7)
    return this.growth.calendar(userId, month || fallback)
  }

  @Post('check-ins')
  checkIn(@CurrentUser() userId: string, @Body() dto: CheckInDto) {
    return this.growth.checkIn(userId, dto)
  }

  @Delete('check-ins/:date')
  removeCheckIn(@CurrentUser() userId: string, @Param('date') date: string) {
    return this.growth.removeCheckIn(userId, date)
  }

  /** GET /api/growth/weekly-report?week=YYYY-MM-DD（周一），缺省为本周 */
  @Get('weekly-report')
  weeklyReport(@CurrentUser() userId: string, @Query('week') week?: string) {
    return this.growth.weeklyReport(userId, week)
  }
}
