import 'reflect-metadata';
import * as fs from 'fs';
import * as path from 'path';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../src/app.module';
import { buildOpenApiDocument } from '../src/swagger';

/**
 * Génère le schéma OpenAPI statique versionné (api/openapi.json) à partir
 * des décorateurs des contrôleurs et DTO. Nécessite que PostgreSQL et
 * Kafka soient accessibles (mêmes variables d'environnement que
 * `npm run start:dev`), puisque le script démarre l'application Nest
 * complète pour inspecter ses routes.
 */
async function generate(): Promise<void> {
  const app = await NestFactory.create(AppModule, { logger: false });
  const document = buildOpenApiDocument(app);

  const outputPath = path.resolve(__dirname, '..', 'openapi.json');
  fs.writeFileSync(outputPath, JSON.stringify(document, null, 2) + '\n');

  await app.close();

  console.log(`Schéma OpenAPI généré : ${outputPath}`);
}

generate().catch((error) => {
  console.error(error);
  process.exit(1);
});
