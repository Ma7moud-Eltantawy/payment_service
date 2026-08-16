import axios, { AxiosInstance } from 'axios';
import { config } from '../../../shared/config/environment';
import { logger } from '../../../shared/logger/pino-logger';

export class MoyasarClient {
  private readonly client: AxiosInstance;

  constructor() {
    this.client = axios.create({
      baseURL: config.moyasar.baseUrl,
      auth: {
        username: config.moyasar.apiKey,
        password: '',
      },
      timeout: 10000,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    // Axios retry interceptor for transient errors
    this.client.interceptors.response.use(
      (response) => response,
      async (error) => {
        const config = error.config;
        if (!config || config._retryCount >= 3) {
          return Promise.reject(error);
        }

        const isTransient =
          !error.response ||
          error.response.status === 429 ||
          (error.response.status >= 500 && error.response.status <= 599) ||
          error.code === 'ECONNABORTED';

        if (isTransient) {
          config._retryCount = (config._retryCount || 0) + 1;
          const delay = Math.pow(2, config._retryCount) * 500; // Exponential backoff: 1s, 2s, 4s
          logger.warn({ retryCount: config._retryCount, delay, url: config.url }, 'Retrying transient Moyasar API error');
          await new Promise((resolve) => setTimeout(resolve, delay));
          return this.client(config);
        }

        return Promise.reject(error);
      }
    );
  }

  public async fetchPayment(paymentId: string): Promise<Record<string, any>> {
    const res = await this.client.get(`/payments/${paymentId}`);
    return res.data;
  }

  public async createInvoice(data: {
    amount: number;
    currency: string;
    description?: string;
    callback_url?: string;
    metadata?: Record<string, unknown>;
  }): Promise<Record<string, any>> {
    const res = await this.client.post('/invoices', data);
    return res.data;
  }

  public async createPayment(data: {
    amount: number;
    currency: string;
    description?: string;
    callback_url?: string;
    metadata?: Record<string, unknown>;
    source?: Record<string, unknown>;
  }): Promise<Record<string, any>> {
    const res = await this.client.post('/payments', data);
    return res.data;
  }

  public async capturePayment(paymentId: string, amount?: number): Promise<Record<string, any>> {
    const body: Record<string, any> = {};
    if (amount) body.amount = amount;
    const res = await this.client.post(`/payments/${paymentId}/capture`, body);
    return res.data;
  }

  public async voidPayment(paymentId: string): Promise<Record<string, any>> {
    const res = await this.client.post(`/payments/${paymentId}/void`);
    return res.data;
  }

  public async refundPayment(paymentId: string, amount: number, reason?: string): Promise<Record<string, any>> {
    const body: Record<string, any> = { amount };
    if (reason) body.reason = reason;
    const res = await this.client.post(`/payments/${paymentId}/refund`, body);
    return res.data;
  }
}
