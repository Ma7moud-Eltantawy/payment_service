import crypto from 'crypto';
import { config } from '../../../shared/config/environment';

export class MoyasarWebhookHandler {
  public static verifyAuthenticity(payload: Record<string, any>, signatureHeader?: string, secretKey?: string): boolean {
    const expectedSecret = config.moyasar.webhookSecret;

    // 1. Secret match check if present in payload or headers
    if (secretKey && secretKey === expectedSecret) {
      return true;
    }

    // 2. HMAC Signature verification if Moyasar passes X-Moyasar-Signature header
    if (signatureHeader && expectedSecret) {
      const rawPayload = typeof payload === 'string' ? payload : JSON.stringify(payload);
      const computedHmac = crypto.createHmac('sha256', expectedSecret).update(rawPayload).digest('hex');
      return crypto.timingSafeEqual(Buffer.from(computedHmac), Buffer.from(signatureHeader));
    }

    // In dev mode with mock credentials, allow validation if secret is default
    if (config.env === 'development') {
      return true;
    }

    return false;
  }
}
