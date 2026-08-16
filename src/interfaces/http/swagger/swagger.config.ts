export const swaggerSpec = {
  openapi: '3.0.0',
  info: {
    title: 'Payment Microservice API Documentation',
    version: '1.0.0',
    description:
      'Production-ready Payment Microservice for Logistics Platform using Node.js, Clean Architecture, DDD, Moyasar Provider Adapter, Transactional Outbox, and Idempotency.',
  },
  servers: [
    {
      url: 'http://localhost:3000/api/v1',
      description: 'Local Development Server',
    },
  ],
  components: {
    securitySchemes: {
      ApiKeyAuth: {
        type: 'apiKey',
        in: 'header',
        name: 'X-Service-Api-Key',
        description: 'Internal Service-to-Service authentication token',
      },
      IdempotencyHeader: {
        type: 'apiKey',
        in: 'header',
        name: 'Idempotency-Key',
        description: 'Mandatory unique key for idempotent state-mutating requests',
      },
    },
    schemas: {
      CreatePaymentRequest: {
        type: 'object',
        required: ['orderId', 'customerId', 'amount', 'idempotencyKey'],
        properties: {
          orderId: { type: 'string', example: 'ord_987654' },
          customerId: { type: 'string', example: 'cust_123456' },
          amount: { type: 'integer', example: 10050, description: 'Amount in minor units (e.g. 10050 = 100.50 SAR)' },
          currency: { type: 'string', example: 'SAR', default: 'SAR' },
          description: { type: 'string', example: 'Payment for shipment delivery #987654' },
          provider: { type: 'string', enum: ['MOYASAR', 'STRIPE', 'PAYMOB', 'MYFATOORAH'], default: 'MOYASAR' },
          idempotencyKey: { type: 'string', example: 'idemp_unique_key_99887766' },
          callbackUrl: { type: 'string', example: 'https://logistics.app/payment/callback' },
          metadata: { type: 'object', example: { shipmentId: 'shp_112233' } },
        },
      },
      RefundPaymentRequest: {
        type: 'object',
        required: ['amount', 'idempotencyKey'],
        properties: {
          amount: { type: 'integer', example: 5000, description: 'Refund amount in minor units' },
          currency: { type: 'string', example: 'SAR' },
          reason: { type: 'string', example: 'Customer requested cancellation' },
          idempotencyKey: { type: 'string', example: 'idemp_refund_key_1122' },
        },
      },
      PaymentResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          data: {
            type: 'object',
            properties: {
              paymentId: { type: 'string', example: 'd0b8f411-4560-4e3a-b8ff-543210' },
              orderId: { type: 'string', example: 'ord_987654' },
              customerId: { type: 'string', example: 'cust_123456' },
              amount: { type: 'integer', example: 10050 },
              currency: { type: 'string', example: 'SAR' },
              status: { type: 'string', example: 'INITIATED' },
              provider: { type: 'string', example: 'MOYASAR' },
              providerPaymentId: { type: 'string', example: 'moy_pay_88776655' },
              paymentUrl: { type: 'string', example: 'https://api.moyasar.com/v1/invoices/inv_123/pay' },
              createdAt: { type: 'string', example: '2026-08-16T08:00:00.000Z' },
              updatedAt: { type: 'string', example: '2026-08-16T08:00:00.000Z' },
            },
          },
        },
      },
    },
  },
  security: [{ ApiKeyAuth: [] }],
  paths: {
    '/payments': {
      post: {
        summary: 'Create a new Payment',
        description: 'Creates a provider-agnostic payment object, verifies order financial integrity, and generates provider checkout URL.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/CreatePaymentRequest' },
            },
          },
        },
        responses: {
          '201': { description: 'Payment successfully created', content: { 'application/json': { schema: { $ref: '#/components/schemas/PaymentResponse' } } } },
          '400': { description: 'Bad Request / Validation Error' },
          '409': { description: 'Duplicate Idempotency Key' },
        },
      },
    },
    '/payments/{id}': {
      get: {
        summary: 'Get Payment Details',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '200': { description: 'Payment details retrieved' },
          '404': { description: 'Payment not found' },
        },
      },
    },
    '/payments/{id}/verify': {
      post: {
        summary: 'Verify Payment Status',
        description: 'Direct S2S verification with payment provider gateway',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '200': { description: 'Payment status verified and updated' },
        },
      },
    },
    '/payments/{id}/refund': {
      post: {
        summary: 'Refund Payment',
        description: 'Processes full or partial refund for a paid/captured payment.',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/RefundPaymentRequest' } } },
        },
        responses: {
          '200': { description: 'Refund processed successfully' },
        },
      },
    },
    '/webhooks/moyasar': {
      post: {
        summary: 'Moyasar Webhook Receiver',
        description: 'Asynchronous webhook receiver for Moyasar payment status updates',
        responses: {
          '200': { description: 'Webhook received and queued for processing' },
        },
      },
    },
  },
};
