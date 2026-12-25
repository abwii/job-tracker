import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, OpenAPIObject, SwaggerModule } from '@nestjs/swagger';

export function buildOpenApiDocument(app: INestApplication): OpenAPIObject {
  const config = new DocumentBuilder()
    .setTitle('Suivi de candidatures — API')
    .setDescription(
      "API de gestion des candidatures d'emploi : CRUD, historique des " +
        "changements de statut et publication d'événements Kafka " +
        '(`application.status.changed`).',
    )
    .setVersion('0.1.0')
    .addTag(
      'candidatures',
      'Gestion des candidatures et de leur historique de statut',
    )
    .addTag('health', "Vérification de l'état de l'API")
    .build();

  return SwaggerModule.createDocument(app, config);
}
