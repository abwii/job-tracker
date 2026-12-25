import { Module } from '@nestjs/common';
import { KafkaStatusChangedProducer } from './kafka-status-changed.producer';
import { STATUS_CHANGED_PRODUCER } from './status-changed-producer.interface';

@Module({
  providers: [
    {
      provide: STATUS_CHANGED_PRODUCER,
      useClass: KafkaStatusChangedProducer,
    },
  ],
  exports: [STATUS_CHANGED_PRODUCER],
})
export class KafkaModule {}
