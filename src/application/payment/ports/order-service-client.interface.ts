export interface AuthoritativeOrderDetails {
  orderId: string;
  customerId: string;
  amount: number; // Minor units
  currency: string;
  status: string;
}

export interface IOrderServiceClient {
  getOrderDetails(orderId: string): Promise<AuthoritativeOrderDetails>;
}
