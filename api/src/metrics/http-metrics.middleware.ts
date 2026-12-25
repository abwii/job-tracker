import { Injectable, NestMiddleware } from '@nestjs/common';
import { NextFunction, Request, Response } from 'express';
import { MetricsService } from './metrics.service';

/**
 * Mesure la latence et le code de statut de chaque requête HTTP via
 * l'événement `finish` de la réponse, qui ne se déclenche qu'une fois le
 * filtre d'exceptions passé : le code de statut final (y compris les
 * 4xx/5xx levés par les handlers) est donc toujours correct, contrairement
 * à un intercepteur Nest classique exécuté avant ce filtre.
 */
@Injectable()
export class HttpMetricsMiddleware implements NestMiddleware {
  constructor(private readonly metricsService: MetricsService) {}

  use(req: Request, res: Response, next: NextFunction): void {
    const start = process.hrtime.bigint();

    res.on('finish', () => {
      const durationSeconds =
        Number(process.hrtime.bigint() - start) / 1_000_000_000;
      const route = req.route?.path ?? req.path;

      this.metricsService.recordHttpRequest(
        req.method,
        route,
        res.statusCode,
        durationSeconds,
      );
    });

    next();
  }
}
