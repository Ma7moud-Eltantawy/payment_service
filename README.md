# Production-Ready Payment Microservice

A production-grade, highly resilient Payment Microservice built for a Logistics Platform using **Node.js**, **Express.js**, **TypeScript**, **PostgreSQL**, **Prisma ORM**, **Clean Architecture**, **Domain-Driven Design (DDD)**, and **SOLID** principles.

---

## 🚀 Key Architectural Features

- **Provider-Agnostic Core (`PaymentProvider` interface)**: Application logic is totally decoupled from payment gateway implementations. Default implementation uses **Moyasar API**, with seamless support for Stripe, Paymob, or MyFatoorah without touching business logic.
- **Strict Microservice Isolation**: Pure Payment context ownership. Zero direct DB calls to Order, User, or Shipment databases. Communicates synchronously via S2S REST and asynchronously via **Domain/Integration Events** (`PaymentPaid`, `PaymentRefunded`).
- **13-State Resilient Payment State Machine**: Comprehensive status lifecycle (`CREATED`, `INITIATED`, `PENDING`, `AUTHORIZED`, `PAID`, `CAPTURED`, `FAILED`, `CANCELLED`, `VOIDED`, `REFUND_PENDING`, `PARTIALLY_REFUNDED`, `REFUNDED`, `EXPIRED`). Implements state precedence logic to reject out-of-order, duplicate, or stale webhooks.
- **Strict Idempotency & Concurrency Safety**: Guaranteed by PostgreSQL `UNIQUE(idempotency_key)` constraints and atomic database transactions. Prevents double-charging even under high concurrent HTTP requests.
- **Financial Integrity**: Enforces integer minor units (e.g. `10050` for `100.50 SAR`). Automatically verifies authoritative order amounts against Order Microservice S2S APIs to prevent public client tampering.
- **Transactional Outbox Pattern**: Payment state mutations and outbox event insertions execute within a single DB transaction. An background worker publishes pending events to **BullMQ / Redis**, ensuring zero event loss.
- **Full & Partial Refunds**: Safe refund calculations with maximum balance checks and idempotency keys to prevent duplicate refund payouts.
- **Scheduled Reconciliation Worker**: Auto-corrects inconsistent payment states (e.g., lost webhooks or server downtime) by syncing with provider APIs on a cron schedule.
- **Enterprise Security & Observability**: S2S Authentication, Zod Request Validation, Helmet, Rate Limiting, Pino Structured Logging with correlation ID tracking, and OpenAPI/Swagger Documentation (`/docs`).

---

## 🏗️ Clean Architecture Directory Structure

```
payment-service/
├── docker-compose.yml
├── Dockerfile
├── package.json
├── tsconfig.json
├── prisma/
│   └── schema.prisma
├── src/
│   ├── domain/
│   │   └── payment/
│   │       ├── entities/               # Aggregate Root & Entities (Payment, Attempt, Refund, Transaction)
│   │       ├── value-objects/          # Money, IdempotencyKey, PaymentStatusVO
│   │       ├── enums/                 # PaymentStatus, PaymentProviderType, TransactionType
│   │       ├── events/                # Provider-Agnostic Domain Events (PaymentPaid, PaymentCreated, etc.)
│   │       ├── repositories/          # Domain Repository Interfaces
│   │       └── errors/                # Domain & State Transition Errors
│   ├── application/
│   │   └── payment/
│   │       ├── ports/                 # PaymentProvider, EventBus, OrderServiceClient Interfaces
│   │       ├── dto/                   # Request/Response DTOs
│   │       └── use-cases/             # Create, Verify, ProcessWebhook, Refund, Capture, Void, Retry, Reconcile
│   ├── infrastructure/
│   │   ├── database/                  # Prisma Client & Repository Implementations
│   │   ├── payment-providers/moyasar/ # Moyasar REST Client, Adapter, Mapper, Webhook Handler
│   │   ├── messaging/                 # BullMQ EventBus, Transactional Outbox Worker, Reconciliation Job
│   │   └── http-clients/              # S2S Order Service Client
│   ├── interfaces/
│   │   └── http/
│   │       ├── controllers/           # HTTP Controllers (Payment, Webhook)
│   │       ├── routes/                # Express API Routers
│   │       ├── validators/            # Zod Validation Schemas
│   │       ├── middlewares/           # Auth, Idempotency, Correlation, Error Handler
│   │       └── swagger/               # OpenAPI Swagger Spec
│   ├── shared/                        # Environment config, Pino Logger, Base Application Errors
│   ├── composition/                   # DI Container & Wiring
│   ├── app.ts                         # Express App Config
│   └── server.ts                      # Server Entrypoint & Graceful Shutdown
└── tests/                             # Vitest Unit & Integration Test Suite
```

---

## ⚡ Quick Start & Local Setup

### Prerequisites
- Node.js >= 20
- Docker & Docker Compose
- PostgreSQL & Redis (or run via Docker Compose)

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment
Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```

### 3. Database Migration
Run Prisma migrations to create the Payment database schema:
```bash
npx prisma migrate dev --name init
```

### 4. Run Development Server
```bash
npm run dev
```
The server will start at `http://localhost:3000`. Access Swagger UI documentation at `http://localhost:3000/docs`.

---

## 🧪 Running Tests

Run the Vitest test suite covering Money Value Objects, State Machine transitions, and Use Case idempotency:

```bash
# Run tests once
npm test

# Run tests in watch mode
npm run test:watch
```

---

## 🐳 Docker Deployment

To launch PostgreSQL, Redis, and the Payment Microservice together in containers:

```bash
docker-compose up --build -d
```

---

## 📡 REST API Contract Highlights

| Endpoint | Method | Description |
| :--- | :--- | :--- |
| `POST /api/v1/payments` | `POST` | Create Payment (Requires `Idempotency-Key` header) |
| `GET /api/v1/payments/:id` | `GET` | Get Payment details & attempts |
| `POST /api/v1/payments/:id/verify` | `POST` | S2S Direct Provider Verification |
| `POST /api/v1/payments/:id/refund` | `POST` | Full / Partial Refund (Requires `Idempotency-Key`) |
| `POST /api/v1/payments/:id/capture` | `POST` | Capture Authorized Payment |
| `POST /api/v1/payments/:id/void` | `POST` | Void Authorized Payment |
| `POST /api/v1/payments/:id/retry` | `POST` | Retry Failed Payment Attempt |
| `POST /api/v1/webhooks/moyasar` | `POST` | Moyasar Asynchronous Webhook Endpoint |

---

## 📄 License
UNLICENSED - Proprietary Logistics Platform Microservice.
