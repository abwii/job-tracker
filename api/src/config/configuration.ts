export interface AppConfig {
  port: number;
  corsOrigin: string;
  database: {
    host: string;
    port: number;
    username: string;
    password: string;
    database: string;
  };
  kafka: {
    brokers: string[];
    topicStatusChanged: string;
  };
}

export default (): AppConfig => ({
  port: parseInt(process.env.APP_PORT ?? '3000', 10),
  corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:5173',
  database: {
    host: process.env.DB_HOST ?? 'localhost',
    port: parseInt(process.env.DB_PORT ?? '5432', 10),
    username: process.env.DB_USERNAME ?? 'job_tracker',
    password: process.env.DB_PASSWORD ?? '',
    database: process.env.DB_DATABASE ?? 'job_tracker',
  },
  kafka: {
    brokers: (process.env.KAFKA_BROKERS ?? 'localhost:9092').split(','),
    topicStatusChanged:
      process.env.KAFKA_TOPIC_STATUS_CHANGED ?? 'application.status.changed',
  },
});
