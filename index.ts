// ==========================================
// 1. DOMAIN CORE (Types, Commands, Events)
// ==========================================

// Commands (intent to do something)

export type Command =
  { type: 'CreateAccount'; accountId?: string; userName: string; userAddress: string; } |
  { type: 'DepositMoney', accountId: string; amount: number } |
  { type: 'WithdrawMoney', accountId: string; amount: number }

// Events (represent somthing what's already happened)

export type AccountCreated = {
  type: 'AccountCreated';
  accountId: string;
  userName: string;
  userAddress: string;
  timestamp: number;
}

export type MoneyDeposited = {
  type: 'MoneyDeposited';
  accountId: string;
  amount: number;
  timestamp: number;
}

export type MoneyWithdrawn = {
  type: 'MoneyWithdrawn';
  accountId: string;
  amount: number;
  timestamp: number;
}

export type DomainEvent = AccountCreated | MoneyDeposited | MoneyWithdrawn;


// ==========================================
// 2. WRITE SIDE (Command Handling & Logic)
// ==========================================

class AccountAggregate {
  private accountId: string | null = null;
  private balance: number = 0;
  private isOpen: boolean = false;

  constructor() { }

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
        // We generate the ID here since the command didn't have it
        return {
          type: 'AccountCreated',
          accountId: command.accountId, // or any string generator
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

// ==========================================
// 3. INFRASTRUCTURE (Storage & Transport)
// ==========================================

/**
* This calss stores all the evenet for any account by it's ID
* */
class EventStore {
  // Key: accountId, Value: Array of events for that account
  private db: Map<string, DomainEvent[]> = new Map();

  public saveEvent(event: DomainEvent): void {
    const history = this.db.get(event.accountId) || [];
    history.push(event);
    this.db.set(event.accountId, history);
    console.log(`[EventStore] Saved: ${event.type} for Aggregate ${event.accountId}`);
  }

  public getEventsForAggregate(accountId?: string): DomainEvent[] {
    if (!accountId || !accountId.length)
      return [];

    // Return a shallow copy so the outside world can't accidentally mutate our DB array
    return [...(this.db.get(accountId) || [])];
  }
}

type EventCallback = (event: DomainEvent) => void;

class EventBus {
  private subscribers: EventCallback[] = [];

  public subscribe(callback: EventCallback): void {
    this.subscribers.push(callback);
  }

  public publish(event: DomainEvent): void {
    // Purely synchronous loop execution
    this.subscribers.forEach(callback => callback(event));
  }
}

class AccountService {
  constructor(private eventStore: EventStore, private eventBus: EventBus) { }

  public handleCommand(command: Command): string {

    console.log("----------- Handling new Command -----------");
    console.log(command);
    console.log();


    // Determine the ID: Generate if creating, otherwise use the provided one
    const accountId = command.type === 'CreateAccount'
      ? crypto.randomUUID()
      : (command.accountId);

    // 1. Hydrate (Fetch history)
    const history = this.eventStore.getEventsForAggregate(accountId);
    console.log("[Account Serivce]: history for account with ID: ", accountId, history);


    // 2. Instantiate Aggregate
    const aggregate = new AccountAggregate();

    // 3. Replay history (The loop!)
    history.forEach(event => aggregate.apply(event));

    // 4. Process the command
    const commandWithId = command.type === 'CreateAccount'
      ? { ...command, accountId }
      : command;

    const newEvent = aggregate.process(commandWithId);

    // 5. Persist and Publish
    this.eventStore.saveEvent(newEvent);
    this.eventBus.publish(newEvent);

    return accountId; // Return ID so the client knows what was created
  }
}
// ==========================================
// 4. READ SIDE (Projections & Queries)
// ==========================================

interface AccountReadModel {
  id: string;
  name: string;
  balance: number;
}

class AccountProjection {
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

// ==========================================
// 5. ENTRY POINT (Execution / Test Flow)
// ==========================================

const store = new EventStore();
const bus = new EventBus();
const projection = new AccountProjection();

// Link Read Side to the Infrastructure via the Bus
bus.subscribe(event => projection.handleEvent(event));

const service = new AccountService(store, bus);

console.log("--- Starting CQRS/ES Execution ---");

// 1. Create Account
const accId = service.handleCommand({
  type: 'CreateAccount',
  userName: 'John Doe',
  userAddress: '123 Tech St'
});

// Trying to deposit negative money
// service.handleCommand({ type: 'DepositMoney', accountId: accId, amount: -100 })

// 2. Deposit Money
service.handleCommand({ type: 'DepositMoney', accountId: accId, amount: 250 });

// 3. Withdraw Money
service.handleCommand({ type: 'WithdrawMoney', accountId: accId, amount: 100 });



// 4. Final Query directly against the Read Model
const finalState = projection.getAccountView(accId);
console.log("\n--- Final Read Model State ---", finalState);
