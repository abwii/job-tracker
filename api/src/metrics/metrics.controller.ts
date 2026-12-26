import { Controller, Get, Res } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { Response } from 'express';
import { MetricsService } from './metrics.service';

@ApiExcludeController()
@Controller('metrics')
export class MetricsController {
  constructor(private readonly metricsService: MetricsService) {}

  @Get()
  async getMetrics(@Res({ passthrough: true }) res: Response): Promise<string> {
    res.setHeader('Content-Type', this.metricsService.contentType);
    return this.metricsService.getMetrics();
  }

  @Get('json')
  getMetricsAsJson(): ReturnType<MetricsService['getMetricsAsJson']> {
    return this.metricsService.getMetricsAsJson();
  }
}
