import type { Command } from './types';
import { EventStore } from './event-store';
import { EventBus } from './event-bus';
import { AccountAggregate } from './aggregate';

export class AccountService {
  constructor(
    private eventStore: EventStore,
    private eventBus: EventBus
  ) {}

  public handleCommand(command: Command): string {
    console.log("----------- Handling new Command -----------");
    console.log(command);
    console.log();

    // Determine the ID: Generate if creating, otherwise use the provided one
    const accountId = command.type === 'CreateAccount'
      ? crypto.randomUUID()
      : command.accountId;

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
