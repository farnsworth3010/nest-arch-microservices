# Microservices (NestJS)

A deliberately minimal example of **microservices**: several small applications, each its own process, package and data store, talking over the network. Data is in-memory per service (no database), notifications are a `console.log` stub. Two variants of the same scenario: direct **TCP** calls, and an **MQTT broker** with events.

## Idea

The system is split by business capability into independently run services:

| Service | Role | Owns |
| --- | --- | --- |
| `api-gateway` | the only public entry point (HTTP `:3000`), forwards to backends | nothing |
| `users-service` | users (1 and 2 preloaded) | its own users array |
| `orders-service` | creates and lists orders | its own orders array |
| `notifications-service` | reacts to created orders (log stub) | nothing |
| `broker` | tiny `aedes` MQTT broker on `:1883` (broker variant only) | nothing |

Services **do not import each other's code** and share no database. The only thing they share is the *contract*: message pattern names and payload shapes. Each side declares them itself (a few duplicated string constants, e.g. `'users.find'` appears in `users-service` and `orders-service`). That duplication is part of the lesson: it is the price of independence.

## Layout

```
apps/
  api-gateway/            # HTTP -> messages (404/503/504 mapping)
  users-service/          # @MessagePattern users.list / users.find
  orders-service/         # @MessagePattern orders.list / orders.create
  notifications-service/  # @MessagePattern notify.order (TCP) / @EventPattern order.created (broker)
  broker/                 # aedes MQTT broker
pnpm-workspace.yaml       # one workspace, one package.json per service
```

Each service's `transport.ts` is the only place that differs between the variants.

## Variant 1: TCP (no broker)

`Transport.TCP`, request-response. Every caller must know the address of the callee.

```mermaid
graph LR
  C[Client] -- "HTTP :3000" --> G[api-gateway]
  G -- "TCP :4001 users.list" --> U[users-service]
  G -- "TCP :4002 orders.*" --> O[orders-service]
  O -- "TCP :4001 users.find" --> U
  O -- "TCP :4003 notify.order" --> N[notifications-service]
```

```mermaid
sequenceDiagram
  participant C as Client
  participant G as api-gateway
  participant O as orders-service
  participant U as users-service
  participant N as notifications-service
  C->>G: POST /orders {userId, item}
  G->>O: send orders.create
  O->>U: send users.find
  alt user not found
    U-->>O: null
    O-->>G: error 404
    G-->>C: 404 Not Found
  else user exists
    U-->>O: user
    O->>O: save order (own memory)
    O->>N: send notify.order (waits for answer)
    N->>N: console.log (stub)
    N-->>O: delivered
    O-->>G: order
    G-->>C: 201 order
  end
```

The notification is a direct call: `orders-service` knows `notifications-service` exists and waits for it. If notifications is down, the call fails and the client gets `503`, **although the order is already saved** (inconsistent state, no transaction spans the two services).

## Variant 2: MQTT broker

`Transport.MQTT` with the `aedes` broker. Every service only knows the broker.

```mermaid
graph LR
  C[Client] -- "HTTP :3000" --> G[api-gateway]
  G <-- "request-response" --> B((MQTT broker :1883))
  B <-- "users.*" --> U[users-service]
  B <-- "orders.*" --> O[orders-service]
  O -. "event order.created" .-> B
  B -. "event order.created" .-> N[notifications-service]
```

```mermaid
sequenceDiagram
  participant C as Client
  participant G as api-gateway
  participant B as MQTT broker
  participant O as orders-service
  participant U as users-service
  participant N as notifications-service
  C->>G: POST /orders {userId, item}
  G->>B: orders.create
  B->>O: orders.create
  O->>B: users.find
  B->>U: users.find
  U->>B: reply (user or null)
  B->>O: reply
  alt user not found
    O->>B: error 404
    B->>G: error 404
    G-->>C: 404 Not Found
  else user exists
    O->>O: save order (own memory)
    O-)B: emit order.created (fire and forget)
    O->>B: reply (order)
    B->>G: reply (order)
    G-->>C: 201 order
    B-)N: order.created
    N->>N: console.log (stub)
  end
```

Request-response (`users.find`, `orders.*`) also goes through MQTT (`@MessagePattern`, Nest creates a reply topic per request). It was chosen over mixing in TCP because it keeps one transport, one connection per process and no peer addresses; for this size it works reliably. `orders-service` publishes `order.created` with `client.emit` and has no idea that `notifications-service` exists: adding another subscriber needs no change in orders.

**Notifications down:** the order is still created and the client gets `201`, but the event is **lost**. With plain MQTT QoS 0 and no persistent session the broker does not store it for an absent subscriber, so after notifications restarts nothing is delivered (verified). Real brokers (RabbitMQ, Kafka, NATS JetStream, MQTT with persistent sessions and QoS 1) offer durable queues, acknowledgements and retries; that is what you would use in production.

## Run

```bash
pnpm install
pnpm start:tcp        # builds, starts gateway + 3 services (TCP)
pnpm start:broker     # builds, starts broker + gateway + 3 services (MQTT)
```

Run one variant at a time (both use port 3000). Logs of every process are prefixed with its package name. Stop with Ctrl+C. `pnpm build` builds all packages. The package manager is pinned in `packageManager` (`pnpm@12.26.0`); run `corepack enable` once if your pnpm differs.

```bash
# create an order (users 1 and 2 exist)
curl -X POST localhost:3000/orders -H 'content-type: application/json' \
  -d '{"userId":1,"item":"book"}'

# unknown user -> 404
curl -X POST localhost:3000/orders -H 'content-type: application/json' \
  -d '{"userId":99,"item":"book"}'

curl localhost:3000/orders
curl localhost:3000/users
```

`notifications-service` prints `[notification stub] Alice: order #1 "book" created`. Try stopping one service (its `node` process) and repeat the requests to see how each variant fails.

## How services interact

- **Request-response (`@MessagePattern` + `client.send`):** the caller needs an answer now (`users.find`). It is synchronous in spirit: the caller waits, and is affected by the callee's latency and failures. The gateway adds a 3 s timeout and turns errors into HTTP codes.
- **Events (`@EventPattern` + `client.emit`):** the sender announces a fact and moves on; zero or many subscribers react (`order.created`). Sender and receivers are decoupled in time and knowledge.
- **Contracts are duplicated:** pattern names and payload shapes are declared on both sides. No shared library, no shared types; a breaking change must be coordinated (versioning, tolerant readers).
- **No shared code, no shared DB:** each service owns its data. To get a user's name, orders asks `users-service`; it never reads its array.

## Scaling

- **Each service independently:** scale only the hot one (e.g. orders), not the whole system.
- **Several instances:** run N copies of a service. With **TCP** a caller points at one `host:port`, so you need a load balancer or service discovery in front of the instances. With a **broker**, consumers of the same queue share the load: real brokers do it with shared subscriptions (MQTT 5 `$share/group/topic`), consumer groups (Kafka) or competing consumers (RabbitMQ). Without it, every instance would get every event, so notifications would be sent N times.
- **Gateway:** stateless, so put several copies behind an HTTP load balancer.
- **Own DB per service:** instances of a service must share that service's database (here the in-memory array would first have to move to a store); different services must not share one.

## Pros

- Independent deploys, releases and scaling per service.
- Fault isolation: a crash in one service does not take the others down (but see cons).
- Teams own services end to end; technology can differ per service.
- Small codebases that are easier to understand one at a time.

## Cons

- The network is unreliable: timeouts, partial failures, retries, idempotency.
- Latency: every call is a network hop instead of a function call.
- No distributed transaction: the order can be saved while the notification fails (TCP), or the event can be lost (broker QoS 0). Needs sagas, outbox, eventual consistency.
- Operational overhead: many processes to build, deploy, configure, monitor and secure (and a broker to run).
- Harder debugging: one request spans several logs; you need correlation ids and tracing.
- Duplicated contracts and versioning pain between services.

## TCP vs broker

| | TCP | Broker (MQTT) |
| --- | --- | --- |
| Coupling | caller knows callee address and existence | everyone knows only the broker and message names |
| Style here | request-response | request-response + events |
| Callee down | caller gets an error (`503`) | request times out (`504`); events are lost or queued depending on the broker |
| Adding a listener | edit the caller | subscribe; sender unchanged |
| Scaling instances | load balancer / service discovery | broker distributes (shared subscriptions, consumer groups) |
| Moving parts | none extra | broker is one more critical component |
| Latency | one hop | two hops (via broker) |
| Debugging | simple call chain | indirection, harder to follow |

## Difference from the modular monolith

The modular monolith has the same boundaries (users, orders, notifications, events), but in **one process and one deployable**: calls are in-process method calls, events are in-memory, and a crash or deploy affects everything. Microservices turn each boundary into a **network boundary**: separate processes, separate data, independent deploys and scaling, at the price of all the distributed-system problems above. Boundaries first (modular monolith), network later (microservices).

## When to choose it

Several teams that must deploy independently, parts of the system with very different load or reliability needs, and enough operational maturity (CI/CD, monitoring, tracing). For a small team or an unclear domain, a modular monolith is usually the better start.
