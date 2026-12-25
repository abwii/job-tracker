import { ConfigService } from '@nestjs/config';
import { KafkaStatusChangedProducer } from './kafka-status-changed.producer';
import { StatusChangedEvent } from './status-changed-event.interface';

const mockProducerInstance = {
  connect: jest.fn(),
  disconnect: jest.fn(),
  send: jest.fn(),
};

jest.mock('kafkajs', () => ({
  Kafka: jest.fn().mockImplementation(() => ({
    producer: () => mockProducerInstance,
  })),
}));

describe('KafkaStatusChangedProducer', () => {
  let producer: KafkaStatusChangedProducer;
  let configService: jest.Mocked<ConfigService>;

  const event: StatusChangedEvent = {
    correlationId: 'corr-1',
    candidatureId: 'cand-1',
    ancienStatut: null,
    nouveauStatut: 'envoyee',
    horodatage: '2026-12-01T00:00:00.000Z',
  };

  beforeEach(() => {
    jest.clearAllMocks();
    configService = {
      get: jest.fn((key: string) => {
        if (key === 'kafka.topicStatusChanged') {
          return 'application.status.changed';
        }
        if (key === 'kafka.brokers') {
          return ['localhost:9092'];
        }
        return undefined;
      }),
    } as unknown as jest.Mocked<ConfigService>;

    producer = new KafkaStatusChangedProducer(configService);
  });

  it('se connecte au démarrage du module', async () => {
    mockProducerInstance.connect.mockResolvedValue(undefined);

    await producer.onModuleInit();

    expect(mockProducerInstance.connect).toHaveBeenCalled();
  });

  it("n'interrompt pas le démarrage de l'application si la connexion échoue", async () => {
    mockProducerInstance.connect.mockRejectedValue(
      new Error('Connection error'),
    );

    await expect(producer.onModuleInit()).resolves.toBeUndefined();
  });

  it('publie un message sur le topic configuré, sans broker réel', async () => {
    mockProducerInstance.connect.mockResolvedValue(undefined);
    mockProducerInstance.send.mockResolvedValue(undefined);
    await producer.onModuleInit();

    await producer.publish(event);

    expect(mockProducerInstance.send).toHaveBeenCalledWith({
      topic: 'application.status.changed',
      messages: [{ key: 'cand-1', value: JSON.stringify(event) }],
    });
  });

  it("n'interrompt pas l'appelant si la publication échoue (broker indisponible)", async () => {
    mockProducerInstance.send.mockRejectedValue(new Error('ECONNREFUSED'));

    await expect(producer.publish(event)).resolves.toBeUndefined();
  });

  it('ne se déconnecte pas à la fermeture du module si jamais connecté', async () => {
    await producer.onModuleDestroy();

    expect(mockProducerInstance.disconnect).not.toHaveBeenCalled();
  });

  it('se déconnecte à la fermeture du module si connecté', async () => {
    mockProducerInstance.connect.mockResolvedValue(undefined);
    await producer.onModuleInit();

    await producer.onModuleDestroy();

    expect(mockProducerInstance.disconnect).toHaveBeenCalled();
  });
});
