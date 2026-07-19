import type { Command, DomainEvent } from './types';

export class AccountAggregate {
  private accountId: string | null = null;
  private balance: number = 0;
  private isOpen: boolean = false;

  constructor() {}

  public apply(event: DomainEvent): void {
    switch (event.type) {
      case 'AccountCreated':
        this.accountId = event.accountId;
        this.isOpen = true;
        this.balance = 0;
        break;
      case 'MoneyDeposited':
        this.balance += event.amount;
        break;
      case 'MoneyWithdrawn':
        this.balance -= event.amount;
        break;
    }
  }

  public process(command: Command): DomainEvent {
    switch (command.type) {
      case 'CreateAccount':
        if (this.isOpen) throw new Error("Account already exists");
        if (!command.accountId) throw new Error("Account doesn't have an ID");
        return {
          type: 'AccountCreated',
          accountId: command.accountId,
          userName: command.userName,
          userAddress: command.userAddress,
          timestamp: Date.now()
        };

      case 'DepositMoney':
        if (!this.isOpen) throw new Error("Account is closed or not initialized");
        if (command.amount <= 0) throw new Error("Amount must be positive");

        return {
          type: 'MoneyDeposited',
          accountId: command.accountId,
          amount: command.amount,
          timestamp: Date.now()
        };

      case 'WithdrawMoney':
        if (!this.isOpen) throw new Error("Account is closed or not initialized");
        if (command.amount > this.balance) throw new Error("Insufficient funds");

        return {
          type: 'MoneyWithdrawn',
          accountId: command.accountId,
          amount: command.amount,
          timestamp: Date.now()
        };
    }
  }
}
