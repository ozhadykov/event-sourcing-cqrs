# Event Sourcing & CQRS in TypeScript

Welcome! This repository serves as a personal hands-on playground for learning and exploring the **Event Sourcing (ES)** and **Command Query Responsibility Segregation (CQRS)** patterns in TypeScript.

It is designed to be a lightweight, "framework-less", and touchable implementation that can be understood in detail and at a small scale.

---

## Why This Project?

In many modern production environments, application state is managed using standard CRUD (Create, Read, Update, Delete) patterns backed by relational databases (e.g., PostgreSQL). While this approach is direct, it comes with limitations:
* **Loss of History**: We only store the *latest* state. We lose the context of how we got there.
* **Auditability & Reproducibility**: Reproducing data states at arbitrary points in time to debug issues, audit balances, or recover from errors is extremely difficult.
* **Complex Schema Mutations**: Changing schema or state rules across historic data sets is often prone to errors.

To address these challenges, we can leverage Event Sourcing (storing every change as an immutable event) and CQRS (separating read and write concerns).

Instead of starting with a heavy framework, this project was built from scratch. As senior engineers advise: **the best engineers should be able to build a minimal version of their tools from first principles to truly master them.**

---

## How to Run

You can run the interactive test flow in the console with:

```bash
pnpm dlx tsx index.ts
```

This runs the entry point, handles a few commands, persists events, updates the read model, and queries the final state.

---

## How It Works

The architecture separation consists of two primary ideas: **Event Sourcing** (writing state as a stream of events) and **CQRS** (maintaining separate models for writing and reading). 

The implementation is split into a modular directory structure under [src/](./src/):

### 1. Domain Core (Commands & Events)
* **Commands** (in [types.ts](./src/types.ts)): The intent to change system state (e.g., `CreateAccount`, `DepositMoney`, `WithdrawMoney`).
* **Events** (in [types.ts](./src/types.ts)): Immutable facts representing something that has already happened (e.g., `AccountCreated`, `MoneyDeposited`, `MoneyWithdrawn`).

### 2. Write Side (Command Handling & Aggregate State)
* **[AccountAggregate](./src/aggregate.ts)**:
  * Encapsulates the domain business rules.
  * **`apply(event)`**: Mutates the aggregate's internal state synchronously when replaying events.
  * **`process(command)`**: Evaluates business invariants against the current state and returns a new `DomainEvent` if successful, or throws an error.
* **[AccountService](./src/account-service.ts)**:
  * Co-ordinates the lifecycle of a command:
    1. **Hydration**: Retrieves historical events from the store.
    2. **Replay**: Applies all past events to a fresh `AccountAggregate` instance to restore it to the latest state.
    3. **Process**: Calls the aggregate's processing logic with the new command.
    4. **Persist & Publish**: Saves the generated event and publishes it.

### 3. Infrastructure
* **[EventStore](./src/event-store.ts)**: Stored history database of all events indexed by aggregate ID (simulated using an in-memory `Map`).
* **[EventBus](./src/event-bus.ts)**: A messaging hub that broadcasts published events to any registered subscribers.

### 4. Read Side (CQRS Projections)
* **[AccountProjection](./src/projection.ts)**:
  * Listens to the `EventBus` for domain events.
  * Projects them into a denormalized read model (`viewDb`) optimized for fast query lookups.
  * Separates reads from writes, meaning the read system can run completely independently or query a cached view of the current state without needing to replay event streams.

---

## Conceptual Flow Chart

```mermaid
sequenceDiagram
    actor Client
    participant Service as AccountService
    participant Store as EventStore
    participant Aggregate as AccountAggregate
    participant Bus as EventBus
    participant Projection as AccountProjection

    Client->>Service: handleCommand(Command)
    activate Service
    Service->>Store: getEventsForAggregate(id)
    Store-->>Service: Event History Stream
    
    Service->>Aggregate: instantiate & apply(history)
    Note over Aggregate: State is reconstructed (Hydrated)

    Service->>Aggregate: process(Command)
    Aggregate-->>Service: new DomainEvent
    
    Service->>Store: saveEvent(newEvent)
    Service->>Bus: publish(newEvent)
    
    Bus->>Projection: handleEvent(newEvent)
    Note over Projection: Updates fast cache read model (viewDb)
    
    Service-->>Client: accountId
    deactivate Service

    Client->>Projection: getAccountView(id)
    Projection-->>Client: AccountReadModel (Fast Query)
```
