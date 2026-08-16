import { Response } from 'express';
import { CustomRequest } from '../../../shared/types';
import { CreatePaymentUseCase } from '../../../application/payment/use-cases/create-payment.use-case';
import { VerifyPaymentUseCase } from '../../../application/payment/use-cases/verify-payment.use-case';
import { RefundPaymentUseCase } from '../../../application/payment/use-cases/refund-payment.use-case';
import { CapturePaymentUseCase } from '../../../application/payment/use-cases/capture-payment.use-case';
import { VoidPaymentUseCase } from '../../../application/payment/use-cases/void-payment.use-case';
import { RetryPaymentUseCase } from '../../../application/payment/use-cases/retry-payment.use-case';
import { IPaymentRepository } from '../../../domain/payment/repositories/payment.repository.interface';
import { createPaymentSchema, refundPaymentSchema, capturePaymentSchema } from '../validators/payment.validator';
import { authorizePaymentOwner } from '../middlewares/auth.middleware';
import { NotFoundError } from '../../../shared/errors/application.error';

export class PaymentController {
  constructor(
    private readonly createPaymentUseCase: CreatePaymentUseCase,
    private readonly verifyPaymentUseCase: VerifyPaymentUseCase,
    private readonly refundPaymentUseCase: RefundPaymentUseCase,
    private readonly capturePaymentUseCase: CapturePaymentUseCase,
    private readonly voidPaymentUseCase: VoidPaymentUseCase,
    private readonly retryPaymentUseCase: RetryPaymentUseCase,
    private readonly paymentRepository: IPaymentRepository
  ) {}

  public createPayment = async (req: CustomRequest, res: Response): Promise<void> => {
    const validatedData = createPaymentSchema.parse({
      ...req.body,
      idempotencyKey: req.idempotencyKey || req.body.idempotencyKey,
    });

    authorizePaymentOwner(req, validatedData.customerId);

    const result = await this.createPaymentUseCase.execute(validatedData);
    res.status(201).json({
      success: true,
      data: result,
    });
  };

  public getPaymentById = async (req: CustomRequest, res: Response): Promise<void> => {
    const { id } = req.params;
    const payment = await this.paymentRepository.findById(id);
    if (!payment) {
      throw new NotFoundError(`Payment with ID ${id} not found.`);
    }

    authorizePaymentOwner(req, payment.customerId);

    res.status(200).json({
      success: true,
      data: {
        paymentId: payment.id,
        orderId: payment.orderId,
        customerId: payment.customerId,
        amount: payment.money.amount,
        currency: payment.money.currency,
        status: payment.status,
        provider: payment.provider,
        providerPaymentId: payment.providerPaymentId,
        attempts: payment.attempts,
        refunds: payment.refunds,
        createdAt: payment.createdAt.toISOString(),
        updatedAt: payment.updatedAt.toISOString(),
      },
    });
  };

  public verifyPayment = async (req: CustomRequest, res: Response): Promise<void> => {
    const { id } = req.params;
    const result = await this.verifyPaymentUseCase.execute({ paymentId: id });
    res.status(200).json({
      success: true,
      data: result,
    });
  };

  public refundPayment = async (req: CustomRequest, res: Response): Promise<void> => {
    const { id } = req.params;
    const validated = refundPaymentSchema.parse({
      ...req.body,
      idempotencyKey: req.idempotencyKey || req.body.idempotencyKey,
    });

    const result = await this.refundPaymentUseCase.execute({
      paymentId: id,
      amount: validated.amount,
      currency: validated.currency,
      reason: validated.reason,
      idempotencyKey: validated.idempotencyKey,
    });

    res.status(200).json({
      success: true,
      data: result,
    });
  };

  public capturePayment = async (req: CustomRequest, res: Response): Promise<void> => {
    const { id } = req.params;
    const validated = capturePaymentSchema.parse(req.body);
    const result = await this.capturePaymentUseCase.execute(id, validated.amount);
    res.status(200).json({
      success: true,
      data: result,
    });
  };

  public voidPayment = async (req: CustomRequest, res: Response): Promise<void> => {
    const { id } = req.params;
    const result = await this.voidPaymentUseCase.execute(id);
    res.status(200).json({
      success: true,
      data: result,
    });
  };

  public retryPayment = async (req: CustomRequest, res: Response): Promise<void> => {
    const { id } = req.params;
    const { callbackUrl } = req.body;
    const result = await this.retryPaymentUseCase.execute(id, callbackUrl);
    res.status(200).json({
      success: true,
      data: result,
    });
  };
}
