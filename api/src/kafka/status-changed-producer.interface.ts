import { StatusChangedEvent } from './status-changed-event.interface';

export interface StatusChangedProducer {
  publish(event: StatusChangedEvent): Promise<void>;
}

export const STATUS_CHANGED_PRODUCER = Symbol('STATUS_CHANGED_PRODUCER');
