import { EventStore } from './src/event-store';
import { EventBus } from './src/event-bus';
import { AccountProjection } from './src/projection';
import { AccountService } from './src/account-service';

// ==========================================
// ENTRY POINT (Execution / Test Flow)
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
