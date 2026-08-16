# 💳 Production-Ready Payment Microservice for Logistics Platform

A production-grade, highly resilient Payment Microservice built for a distributed Logistics Platform using **Node.js**, **Express.js**, **TypeScript**, **PostgreSQL**, **Prisma ORM**, **Clean Architecture**, **Domain-Driven Design (DDD)**, and **SOLID** principles.

---

## 🏛️ High-Level System Architecture

```mermaid
graph TD
    Client[Mobile / Web App] -->|HTTP / REST| Gateway[API Gateway]
    Gateway -->|REST + S2S Auth| PaymentService[Payment Microservice]
    
    subgraph Payment Microservice Boundary
        API[Express HTTP Controllers] --> UseCases[Application Use Cases]
        UseCases --> Domain[Payment Domain Core]
        UseCases --> Outbox[Outbox Service]
        UseCases --> ProviderAbs[PaymentProvider Interface]
        ProviderAbs --> MoyasarAdapter[Moyasar Provider Adapter]
        MoyasarAdapter --> MoyasarAPI[Moyasar Gateway API]
        
        UseCases --> Prisma[Prisma ORM]
        Prisma --> DB[(Payment PostgreSQL DB)]
        
        Outbox --> OutboxWorker[Outbox Publisher Worker]
        OutboxWorker --> EventBus[BullMQ / Redis Event Bus]
    end
    
    EventBus -->|Async Event: PaymentPaid| OrderService[Order Microservice]
    EventBus -->|Async Event: PaymentPaid| NotificationService[Notification Service]
    OrderService -->|Async Event: OrderConfirmed| ShipmentService[Shipment Microservice]
    
    MoyasarWebhook[Moyasar Webhook Sender] -->|POST /api/v1/webhooks/moyasar| API
```

---

## 🔄 Payment Lifecycle State Machine

The Payment Aggregate enforces a **13-state transition model** with a precedence matrix that protects against duplicate, late, or out-of-order webhooks from corrupting or rewinding payment states.

```mermaid
stateDiagram-v2
    [*] --> CREATED
    CREATED --> INITIATED: Start Payment Attempt
    INITIATED --> PENDING: Provider Redirect / Challenge
    
    PENDING --> AUTHORIZED: Auth Success
    PENDING --> PAID: Payment Success
    PENDING --> FAILED: Provider Rejected / Cancelled
    PENDING --> EXPIRED: Session Expired
    
    AUTHORIZED --> CAPTURED: Capture Authorized Payment
    AUTHORIZED --> VOIDED: Void Authorization
    AUTHORIZED --> EXPIRED: Auth Timeout
    
    PAID --> REFUND_PENDING: Initiated Refund
    REFUND_PENDING --> PARTIALLY_REFUNDED: Partial Refund Processed
    REFUND_PENDING --> REFUNDED: Full Refund Processed
    
    FAILED --> INITIATED: Retry Payment Attempt
    EXPIRED --> INITIATED: Retry Payment Attempt
    CANCELLED --> INITIATED: Retry Payment Attempt
```

### Out-of-Order Webhook Protection Matrix
- **Precedence Rule**: Terminal / Advanced states (`PAID`, `CAPTURED`, `PARTIALLY_REFUNDED`, `REFUNDED`, `VOIDED`) cannot be regressed to earlier states (`INITIATED`, `PENDING`) by delayed or duplicate webhooks.

---

## 🗄️ Database Entity-Relationship Diagram (ERD)

The Payment database is **100% isolated** from Order, User, or Shipment databases.

```mermaid
erDiagram
    Payment ||--o{ PaymentAttempt : "has attempts"
    Payment ||--o{ Refund : "has refunds"
    Payment ||--o{ PaymentTransaction : "has ledger transactions"
    Payment ||--o{ PaymentWebhookEvent : "receives webhooks"

    Payment {
        string id PK
        string orderId
        string customerId
        int amount
        string currency
        string status
        string provider
        string providerPaymentId
        string idempotencyKey UK
        string description
        json metadata
        datetime createdAt
        datetime updatedAt
    }

    PaymentAttempt {
        string id PK
        string paymentId FK
        int attemptNumber
        string provider
        string providerPaymentId
        string status
        json rawResponse
        datetime createdAt
    }

    Refund {
        string id PK
        string paymentId FK
        string providerRefundId
        int amount
        string currency
        string status
        string reason
        string idempotencyKey UK
        datetime createdAt
        datetime updatedAt
    }

    PaymentTransaction {
        string id PK
        string paymentId FK
        string type
        int amount
        string currency
        string providerTransactionId
        string status
        json metadata
        datetime createdAt
    }

    PaymentWebhookEvent {
        string id PK
        string provider
        string externalEventId UK
        string eventType
        string paymentId
        json payload
        string status
        datetime receivedAt
        datetime processedAt
        int retryCount
        string errorMessage
    }

    OutboxEvent {
        string id PK
        string aggregateType
        string aggregateId
        string eventType
        json payload
        string status
        int attempts
        datetime availableAt
        datetime createdAt
        datetime publishedAt
    }

    ProcessedEvent {
        string id PK
        string eventId UK
        string consumerName
        datetime processedAt
    }
```

---

## 📄 Complete Prisma Schema Definition

```prisma
generator client {
  provider      = "prisma-client-js"
  binaryTargets = ["native", "linux-musl-openssl-3.0.x"]
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

enum PaymentStatus {
  CREATED
  INITIATED
  PENDING
  AUTHORIZED
  PAID
  CAPTURED
  FAILED
  CANCELLED
  VOIDED
  REFUND_PENDING
  PARTIALLY_REFUNDED
  REFUNDED
  EXPIRED
}

enum PaymentProviderType {
  MOYASAR
  STRIPE
  PAYMOB
  MYFATOORAH
}

enum TransactionType {
  INITIATED
  AUTHORIZED
  CAPTURED
  PAID
  REFUNDED
  VOIDED
  FAILED
}

enum WebhookProcessingStatus {
  PENDING
  PROCESSED
  FAILED
  SKIPPED
}

enum RefundStatus {
  PENDING
  SUCCESS
  FAILED
}

model Payment {
  id                String              @id @default(uuid())
  orderId           String
  customerId        String
  amount            Int                 // Stored in minor units (e.g. 10050 = 100.50 SAR)
  currency          String              @default("SAR")
  status            PaymentStatus       @default(CREATED)
  provider          PaymentProviderType @default(MOYASAR)
  providerPaymentId String?
  idempotencyKey    String              @unique
  description       String?
  metadata          Json?
  createdAt         DateTime            @default(now())
  updatedAt         DateTime            @updatedAt

  attempts     PaymentAttempt[]
  refunds      Refund[]
  transactions PaymentTransaction[]
  webhooks     PaymentWebhookEvent[]

  @@index([orderId])
  @@index([customerId])
  @@index([status])
  @@map("payments")
}

model PaymentAttempt {
  id                String              @id @default(uuid())
  paymentId         String
  attemptNumber     Int
  provider          PaymentProviderType
  providerPaymentId String?
  status            PaymentStatus
  rawResponse       Json?
  createdAt         DateTime            @default(now())

  payment Payment @relation(fields: [paymentId], references: [id], onDelete: Cascade)

  @@index([paymentId])
  @@map("payment_attempts")
}

model Refund {
  id               String       @id @default(uuid())
  paymentId        String
  providerRefundId String?
  amount           Int          // Minor units
  currency         String       @default("SAR")
  status           RefundStatus @default(PENDING)
  reason           String?
  idempotencyKey   String       @unique
  createdAt        DateTime     @default(now())
  updatedAt        DateTime     @updatedAt

  payment Payment @relation(fields: [paymentId], references: [id], onDelete: Cascade)

  @@index([paymentId])
  @@map("refunds")
}

model PaymentTransaction {
  id                    String          @id @default(uuid())
  paymentId             String
  type                  TransactionType
  amount                Int
  currency              String          @default("SAR")
  providerTransactionId String?
  status                PaymentStatus
  metadata              Json?
  createdAt             DateTime        @default(now())

  payment Payment @relation(fields: [paymentId], references: [id], onDelete: Cascade)

  @@index([paymentId])
  @@map("payment_transactions")
}

model PaymentWebhookEvent {
  id              String                  @id @default(uuid())
  provider        PaymentProviderType
  externalEventId String
  eventType       String
  paymentId       String?
  payload         Json
  status          WebhookProcessingStatus @default(PENDING)
  receivedAt      DateTime                @default(now())
  processedAt     DateTime?
  retryCount      Int                     @default(0)
  errorMessage    String?

  payment Payment? @relation(fields: [paymentId], references: [id], onDelete: SetNull)

  @@unique([provider, externalEventId])
  @@index([status])
  @@map("payment_webhook_events")
}

model OutboxEvent {
  id            String    @id @default(uuid())
  aggregateType String
  aggregateId   String
  eventType     String
  payload       Json
  status        String    @default("PENDING")
  attempts      Int       @default(0)
  availableAt   DateTime  @default(now())
  createdAt     DateTime  @default(now())
  publishedAt   DateTime?

  @@index([status, availableAt])
  @@map("outbox_events")
}

model ProcessedEvent {
  id           String   @id @default(uuid())
  eventId      String   @unique
  consumerName String
  processedAt  DateTime @default(now())

  @@map("processed_events")
}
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
