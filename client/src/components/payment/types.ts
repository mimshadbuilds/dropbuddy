// Mirrors PaymentSummary from server/src/modules/payment/payment.service.ts.
// `amount` is an integer number of poisha (1 BDT = 100 poisha).
export type PaymentStatus = "initiated" | "pending" | "success" | "failed" | "canceled";

export type PaymentSummary = {
    id: string;
    userId: string;
    tranId: string;
    amount: number;
    currency: string;
    gateway: string;
    status: PaymentStatus;
    createdAt: string;
    updatedAt: string;
};
