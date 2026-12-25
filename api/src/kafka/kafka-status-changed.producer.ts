import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Kafka, Producer } from 'kafkajs';
import { StatusChangedEvent } from './status-changed-event.interface';
import { StatusChangedProducer } from './status-changed-producer.interface';

/**
 * Publie les événements de changement de statut sur Kafka. Une erreur de
 * publication (broker indisponible, par exemple) est journalisée mais ne
 * doit jamais faire échouer la requête HTTP à l'origine de l'événement :
 * la cohérence des statistiques du worker est une préoccupation secondaire
 * par rapport à la disponibilité de l'API de gestion des candidatures.
 * C'est une limite assumée, documentée dans docs/decisions.md.
 */
@Injectable()
export class KafkaStatusChangedProducer
  implements StatusChangedProducer, OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(KafkaStatusChangedProducer.name);
  private readonly kafka: Kafka;
  private readonly producer: Producer;
  private readonly topic: string;
  private connected = false;

  constructor(private readonly configService: ConfigService) {
    this.topic = this.configService.get<string>(
      'kafka.topicStatusChanged',
    ) as string;

    this.kafka = new Kafka({
      clientId: 'job-tracker-api',
      brokers: this.configService.get<string[]>('kafka.brokers') as string[],
    });
    this.producer = this.kafka.producer();
  }

  async onModuleInit(): Promise<void> {
    try {
      await this.producer.connect();
      this.connected = true;
    } catch (error) {
      this.logger.error(
        `Impossible de se connecter au broker Kafka, les événements de statut ne seront pas publiés : ${(error as Error).message}`,
      );
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.connected) {
      await this.producer.disconnect();
    }
  }

  async publish(event: StatusChangedEvent): Promise<void> {
    try {
      await this.producer.send({
        topic: this.topic,
        messages: [
          {
            key: event.candidatureId,
            value: JSON.stringify(event),
          },
        ],
      });
    } catch (error) {
      this.logger.error(
        `Échec de publication de l'événement ${event.correlationId} sur le topic ${this.topic} : ${(error as Error).message}`,
      );
    }
  }
}
