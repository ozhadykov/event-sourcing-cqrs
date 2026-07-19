import type { DomainEvent } from './types';

export interface AccountReadModel {
  id: string;
  name: string;
  balance: number;
}

export class AccountProjection {
  // The fast read cache
  private viewDb: Map<string, AccountReadModel> = new Map();

  public handleEvent(event: DomainEvent): void {
    switch (event.type) {
      case 'AccountCreated':
        this.viewDb.set(event.accountId, {
          id: event.accountId,
          name: event.userName,
          balance: 0
        });
        break;

      case 'MoneyDeposited': {
        const view = this.viewDb.get(event.accountId);
        if (view) {
          view.balance += event.amount;
          this.viewDb.set(event.accountId, view);
        }
        break;
      }

      case 'MoneyWithdrawn': {
        const view = this.viewDb.get(event.accountId);
        if (view) {
          view.balance -= event.amount;
          this.viewDb.set(event.accountId, view);
        }
        break;
      }
    }
    console.log(`[ReadModel] Updated view state:`, this.viewDb.get(event.accountId));
  }

  // Pure query handler
  public getAccountView(accountId: string): AccountReadModel | undefined {
    return this.viewDb.get(accountId);
  }
}
