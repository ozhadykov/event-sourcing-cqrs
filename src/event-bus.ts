import type { DomainEvent } from './types';

export type EventCallback = (event: DomainEvent) => void;

export class EventBus {
  private subscribers: EventCallback[] = [];

  public subscribe(callback: EventCallback): void {
    this.subscribers.push(callback);
  }

  public publish(event: DomainEvent): void {
    // Purely synchronous loop execution
    this.subscribers.forEach(callback => callback(event));
  }
}
