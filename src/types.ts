// Commands (intent to do something)
export type Command =
  | { type: 'CreateAccount'; accountId?: string; userName: string; userAddress: string; }
  | { type: 'DepositMoney'; accountId: string; amount: number }
  | { type: 'WithdrawMoney'; accountId: string; amount: number };

// Events (represent something that has already happened)
export type AccountCreated = {
  type: 'AccountCreated';
  accountId: string;
  userName: string;
  userAddress: string;
  timestamp: number;
};

export type MoneyDeposited = {
  type: 'MoneyDeposited';
  accountId: string;
  amount: number;
  timestamp: number;
};

export type MoneyWithdrawn = {
  type: 'MoneyWithdrawn';
  accountId: string;
  amount: number;
  timestamp: number;
};

export type DomainEvent = AccountCreated | MoneyDeposited | MoneyWithdrawn;
