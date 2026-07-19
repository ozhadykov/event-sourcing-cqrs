import type { DomainEvent } from './types';

export class EventStore {
  // Key: accountId, Value: Array of events for that account
  private db: Map<string, DomainEvent[]> = new Map();

  public saveEvent(event: DomainEvent): void {
    const history = this.db.get(event.accountId) || [];
    history.push(event);
    this.db.set(event.accountId, history);
    console.log(`[EventStore] Saved: ${event.type} for Aggregate ${event.accountId}`);
  }

  public getEventsForAggregate(accountId?: string): DomainEvent[] {
    if (!accountId || !accountId.length) {
      return [];
    }

    // Return a shallow copy so the outside world can't accidentally mutate our DB array
    return [...(this.db.get(accountId) || [])];
  }
}
