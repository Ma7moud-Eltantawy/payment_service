import { PaymentStatus } from '../../../domain/payment/enums/payment-status.enum';
import { PaymentProviderResponse, RefundProviderResponse } from '../../../application/payment/ports/payment-provider.interface';

export class MoyasarMapper {
  public static mapStatus(moyasarStatus: string): PaymentStatus {
    switch (moyasarStatus.toLowerCase()) {
      case 'initiated':
        return PaymentStatus.INITIATED;
      case 'pending':
        return PaymentStatus.PENDING;
      case 'authorized':
        return PaymentStatus.AUTHORIZED;
      case 'paid':
        return PaymentStatus.PAID;
      case 'captured':
        return PaymentStatus.CAPTURED;
      case 'failed':
        return PaymentStatus.FAILED;
      case 'voided':
        return PaymentStatus.VOIDED;
      case 'refunded':
        return PaymentStatus.REFUNDED;
      case 'expired':
        return PaymentStatus.EXPIRED;
      default:
        return PaymentStatus.PENDING;
    }
  }

  public static mapPaymentResponse(moyasarPayment: Record<string, any>): PaymentProviderResponse {
    return {
      providerPaymentId: moyasarPayment.id,
      status: MoyasarMapper.mapStatus(moyasarPayment.status),
      paymentUrl: moyasarPayment.source?.transaction_url || moyasarPayment.url,
      rawResponse: moyasarPayment,
    };
  }

  public static mapRefundResponse(moyasarRefund: Record<string, any>): RefundProviderResponse {
    const statusStr = (moyasarRefund.status || 'success').toUpperCase();
    return {
      providerRefundId: moyasarRefund.id || moyasarRefund.refund_id || `ref_${Date.now()}`,
      status: statusStr === 'SUCCESS' || statusStr === 'REFUNDED' ? 'SUCCESS' : 'PENDING',
      rawResponse: moyasarRefund,
    };
  }
}
